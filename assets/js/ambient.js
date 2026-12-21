/* ambient.js — записанная музыка галереи.
   Каждая картина выбирает трек по паре «эпоха + тон» из window.ART.music.
   Для страниц без картины — общий пул lyric-треков (gallery).
   Два HTMLAudio-элемента дают плавную смену сцены без резкого обрыва. */

window.Ambient = (function () {
  'use strict';

  const DATA = (window.ART && window.ART.music) || {};
  const TRACKS = Array.isArray(DATA.tracks) ? DATA.tracks.filter((track) => track && track.id && track.file) : [];
  const BY_ID = new Map(TRACKS.map((track) => [track.id, track]));
  let galleryIds = (Array.isArray(DATA.gallery) ? DATA.gallery : []).filter((id) => BY_ID.has(id));
  if (!galleryIds.length) galleryIds = TRACKS.map((track) => track.id);

  const FADE_MS = 1500;
  const START_MS = 2200;
  const DUCK_FACTOR = 0.4;
  const OFF_MS = 850;

  let enabled = readPref();
  let ducked = false;
  let mood = 'gallery';
  let desiredTrack = '';
  let started = false;
  let initialized = false;
  let active = null;
  let decks = [];
  let sequence = 0;

  function readPref() {
    try { return localStorage.getItem('art.sound') !== '0'; } catch (e) { return true; }
  }

  function savePref() {
    try { localStorage.setItem('art.sound', enabled ? '1' : '0'); } catch (e) { /* storage may be unavailable */ }
  }

  function getState() {
    return enabled && active && !active.el.paused ? 'running' : 'suspended';
  }

  function notify() {
    try {
      document.dispatchEvent(new CustomEvent('art:audio', { detail: { enabled, state: getState() } }));
    } catch (e) { /* ignore */ }
  }

  function poolFor(key) {
    if (key === 'gallery') return galleryIds;
    return BY_ID.has(key) ? [key] : [];
  }

  function normalizeMood(name) {
    return name === 'gallery' || BY_ID.has(name) ? name : 'gallery';
  }

  function chooseTrack(key, avoidId) {
    const pool = poolFor(key);
    if (!pool.length) return '';
    const choices = pool.length > 1 && avoidId ? pool.filter((id) => id !== avoidId) : pool;
    return choices[Math.floor(Math.random() * choices.length)] || pool[0];
  }

  function stopFade(deck) {
    if (deck.fadeTimer) {
      clearInterval(deck.fadeTimer);
      deck.fadeTimer = 0;
    }
  }

  function fade(deck, target, duration, done) {
    stopFade(deck);
    target = Math.max(0, Math.min(1, target));
    if (!duration) {
      try { deck.el.volume = target; } catch (e) { /* ignore */ }
      if (done) done();
      return;
    }
    const from = deck.el.volume;
    const startedAt = performance.now();
    deck.fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - startedAt) / duration);
      try { deck.el.volume = from + (target - from) * k; } catch (e) { /* ignore */ }
      if (k >= 1) {
        stopFade(deck);
        if (done) done();
      }
    }, 30);
  }

  function targetVolume() {
    if (!enabled) return 0;
    return ducked ? DUCK_FACTOR : 1;
  }

  function init() {
    if (initialized) return;
    initialized = true;
    if (!TRACKS.length || !window.Audio) return;
    decks = [0, 1].map((index) => {
      const el = new Audio();
      el.preload = 'auto';
      el.playsInline = true;
      el.loop = false;
      el.volume = 0;
      const deck = { el, track: null, fadeTimer: 0, pending: false, index };
      el.addEventListener('ended', () => {
        if (deck !== active || !enabled) return;
        const pool = poolFor(mood);
        if (pool.length > 1) {
          const next = chooseTrack(mood, desiredTrack);
          if (next) {
            desiredTrack = next;
            switchTo(next, FADE_MS);
          }
        } else {
          // A single track is normally looped; this covers a loop flag reset.
          try { el.currentTime = 0; } catch (e) { /* ignore */ }
          beginPlay(deck, START_MS, null);
        }
      });
      el.addEventListener('error', () => {
        if (deck !== active || !enabled || !el.getAttribute('src')) return;
        // A broken file must not leave a mapped painting silent.
        const fallback = chooseTrack('gallery', deck.track ? deck.track.id : '');
        if (fallback) {
          mood = 'gallery';
          desiredTrack = fallback;
          switchTo(fallback, FADE_MS);
        } else {
          notify();
        }
      });
      return deck;
    });
  }

  function beginPlay(deck, fadeMs, previous) {
    const token = ++sequence;
    deck.pending = true;
    let promise;
    try { promise = deck.el.play(); } catch (e) { promise = Promise.reject(e); }
    if (!promise || typeof promise.then !== 'function') {
      deck.pending = false;
      return;
    }
    promise.then(() => {
      deck.pending = false;
      if (token !== sequence || deck !== active || !enabled) return;
      fade(deck, targetVolume(), fadeMs);
      if (previous && previous !== deck) {
        fade(previous, 0, fadeMs, () => {
          if (previous !== active) {
            try { previous.el.pause(); } catch (e) { /* ignore */ }
          }
        });
      }
      notify();
    }).catch(() => {
      deck.pending = false;
      if (token !== sequence || deck !== active) return;
      // Autoplay can be blocked until the first gesture; start() retries it.
      if (previous && previous !== deck) {
        try { previous.el.pause(); } catch (e) { /* ignore */ }
      }
      notify();
    });
  }

  function switchTo(trackId, fadeMs) {
    const track = BY_ID.get(trackId);
    if (!track) return;
    init();
    if (!decks.length) return;
    const old = active;
    const next = old === decks[0] ? decks[1] : decks[0];
    stopFade(next);
    next.pending = false;
    try { next.el.pause(); } catch (e) { /* ignore */ }
    next.track = track;
    next.el.src = track.file;
    next.el.loop = poolFor(mood).length <= 1;
    next.el.volume = 0;
    try { next.el.currentTime = 0; } catch (e) { /* ignore */ }
    active = next;
    desiredTrack = track.id;
    beginPlay(next, fadeMs, old);
  }

  function start() {
    enabled = true;
    init();
    if (!TRACKS.length) {
      notify();
      return;
    }
    started = true;
    if (!desiredTrack || !poolFor(mood).includes(desiredTrack)) {
      desiredTrack = chooseTrack(mood, active && active.track ? active.track.id : '');
    }
    if (!active || !active.track || active.track.id !== desiredTrack) {
      switchTo(desiredTrack, START_MS);
      return;
    }
    if (active.pending) return;
    if (active.el.paused) {
      beginPlay(active, START_MS, null);
    } else {
      fade(active, targetVolume(), FADE_MS);
      notify();
    }
  }

  function setMood(name) {
    const next = normalizeMood(name);
    if (next === mood) return;
    mood = next;
    if (!enabled || !started) {
      desiredTrack = '';
      return;
    }
    desiredTrack = chooseTrack(mood, active && active.track ? active.track.id : '');
    switchTo(desiredTrack, FADE_MS);
  }

  function setEnabled(value) {
    value = Boolean(value);
    if (value === enabled) {
      if (value) start();
      return;
    }
    enabled = value;
    savePref();
    if (enabled) {
      start();
      return;
    }
    started = false;
    for (const deck of decks) {
      if (!deck.el.paused || deck.el.volume > 0) {
        fade(deck, 0, OFF_MS, () => {
          if (!enabled) {
            try { deck.el.pause(); } catch (e) { /* ignore */ }
          }
        });
      }
    }
    notify();
  }

  function pause() {
    for (const deck of decks) {
      if (!deck.el.paused) {
        stopFade(deck);
        try { deck.el.pause(); } catch (e) { /* ignore */ }
      }
    }
    notify();
  }

  function resume() {
    if (!enabled) return;
    start();
  }

  function duck(value) {
    ducked = Boolean(value);
    if (!active || !enabled) return;
    fade(active, targetVolume(), 900);
  }

  return {
    start,
    setEnabled,
    setMood,
    pause,
    resume,
    duck,
    get enabled() { return enabled; },
    get ready() { return TRACKS.length > 0; },
    get state() { return getState(); },
    get mood() { return mood; },
    get track() { return active && active.track ? active.track : null; },
    get volume() { return active ? active.el.volume : 0; },
  };
})();
