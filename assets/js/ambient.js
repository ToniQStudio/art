/* ambient.js — музыка art!.
   Обычные страницы слушают прежний ненавязчивый генеративный gallery (Web Audio).
   В полноэкранном просмотре после «Воспроизвести» звучит записанный трек картины
   по ключу p.music из window.ART.music. Два HTMLAudio-элемента дают плавную смену. */

window.Ambient = (function () {
  'use strict';

  const DATA = (window.ART && window.ART.music) || {};
  const TRACKS = Array.isArray(DATA.tracks) ? DATA.tracks.filter((track) => track && track.id && track.file) : [];
  const BY_ID = new Map(TRACKS.map((track) => [track.id, track]));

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

  const gallery = createGallery();

  function readPref() {
    try { return localStorage.getItem('art.sound') !== '0'; } catch (e) { return true; }
  }

  function savePref() {
    try { localStorage.setItem('art.sound', enabled ? '1' : '0'); } catch (e) { /* storage may be unavailable */ }
  }

  function getState() {
    if (!enabled) return 'suspended';
    if (mood === 'gallery') return gallery.running ? 'running' : 'suspended';
    return active && !active.el.paused ? 'running' : 'suspended';
  }

  function notify() {
    try {
      document.dispatchEvent(new CustomEvent('art:audio', { detail: { enabled, state: getState() } }));
    } catch (e) { /* ignore */ }
  }

  /* ---------- прежний нейтральный gallery (Web Audio) ---------- */

  function createGallery() {
    const CHORDS = [
      [146.83, 174.61, 220.0, 293.66],
      [116.54, 146.83, 174.61, 233.08],
      [130.81, 164.81, 196.0, 261.63],
      [110.0, 130.81, 164.81, 220.0],
    ];
    const BELLS = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33];
    const CHORD_LEN = 13;
    const STYLE = { wave: 'sine', over: 'triangle', filter: 900, attack: 3.2, release: 3.6 };
    const GALLERY_GAIN = 5.5;
    const NORMAL_FACTOR = 0.3370896;
    const DUCK_FACTOR = (1 / 3) * 0.8 * 0.5;

    let ctx = null;
    let master = null;
    let dry = null;
    let wet = null;
    let sendBus = null;
    let playing = false;
    let started = false;
    let duckedLocal = false;
    let chordIndex = 0;
    let chordTimer = 0;
    let bellTimer = 0;
    const activeVoices = [];

    function init() {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = 0;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -22;
      comp.knee.value = 18;
      comp.ratio.value = 2.4;
      comp.attack.value = 0.05;
      comp.release.value = 0.8;

      const convolver = ctx.createConvolver();
      convolver.buffer = makeImpulse(3.4, 2.8);

      dry = ctx.createGain();
      dry.gain.value = 0.55;
      wet = ctx.createGain();
      wet.gain.value = 0.5;

      dry.connect(comp);
      convolver.connect(wet);
      wet.connect(comp);
      comp.connect(master);
      master.connect(ctx.destination);
      ctx.addEventListener('statechange', notify);
      notify();
      return true;
    }

    function trackVoice(osc, gain) {
      if (!ctx) return;
      activeVoices.push({ osc, gain });
      osc.addEventListener('ended', () => {
        const i = activeVoices.findIndex((v) => v.osc === osc);
        if (i >= 0) activeVoices.splice(i, 1);
      }, { once: true });
    }

    function stopVoices(fade = 0.14) {
      if (!ctx) return;
      const now = ctx.currentTime;
      activeVoices.splice(0).forEach(({ osc, gain }) => {
        try {
          gain.gain.cancelScheduledValues(now);
          gain.gain.setValueAtTime(gain.gain.value, now);
          gain.gain.linearRampToValueAtTime(0.0001, now + fade);
          osc.stop(now + fade + 0.02);
        } catch (e) { /* already stopped */ }
      });
    }

    function makeImpulse(seconds, decay) {
      const rate = ctx.sampleRate;
      const length = Math.floor(rate * seconds);
      const buffer = ctx.createBuffer(2, length, rate);
      for (let ch = 0; ch < 2; ch += 1) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < length; i += 1) {
          data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
        }
      }
      return buffer;
    }

    function convolverSend() {
      if (!sendBus) {
        sendBus = ctx.createGain();
        sendBus.gain.value = 0.85;
        const conv = ctx.createConvolver();
        conv.buffer = makeImpulse(3.4, 2.8);
        sendBus.connect(conv);
        conv.connect(wet);
      }
      return sendBus;
    }

    function voice(freq, at, duration, gainValue, panValue, type) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = (Math.random() - 0.5) * 7;
      filter.type = 'lowpass';
      filter.frequency.value = STYLE.filter + Math.random() * 420;
      filter.Q.value = 0.4;

      const peak = gainValue;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(peak, at + STYLE.attack);
      gain.gain.setValueAtTime(peak, at + Math.max(duration - 0.1, duration - STYLE.release));
      gain.gain.linearRampToValueAtTime(0.0001, at + duration);

      osc.connect(filter);
      filter.connect(gain);
      if (panner) {
        panner.pan.value = panValue;
        gain.connect(panner);
        panner.connect(dry);
        panner.connect(convolverSend());
      } else {
        gain.connect(dry);
        gain.connect(convolverSend());
      }
      trackVoice(osc, gain);
      osc.start(at);
      osc.stop(at + duration + 0.2);
    }

    function chord() {
      if (!ctx || !playing) return;
      const at = ctx.currentTime + 0.05;
      const notes = CHORDS[chordIndex % CHORDS.length];
      chordIndex += 1;
      notes.forEach((freq, i) => {
        voice(freq, at, CHORD_LEN, i === 0 ? 0.032 : 0.022, (i % 2 ? 0.35 : -0.35), STYLE.wave);
        voice(freq * 2, at, CHORD_LEN, 0.008, (i % 2 ? -0.3 : 0.3), STYLE.over);
      });
      if (notes[0]) voice(notes[0] / 2, at, CHORD_LEN, 0.022, 0, STYLE.wave);
    }

    function bell() {
      if (!ctx || !playing) return;
      const at = ctx.currentTime + 0.02;
      const freq = BELLS[Math.floor(Math.random() * BELLS.length)] * (Math.random() < 0.25 ? 2 : 1);
      const gain = ctx.createGain();
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

      osc.type = 'sine';
      osc.frequency.value = freq;
      osc2.type = 'sine';
      osc2.frequency.value = freq * 2.01;
      const g2 = ctx.createGain();
      g2.gain.value = 0.18;
      osc2.connect(g2);

      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(0.05, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 5.5);

      osc.connect(gain);
      g2.connect(gain);
      if (pan) {
        pan.pan.value = Math.random() * 1.2 - 0.6;
        gain.connect(pan);
        pan.connect(dry);
        pan.connect(convolverSend());
      } else {
        gain.connect(dry);
        gain.connect(convolverSend());
      }
      trackVoice(osc, gain);
      trackVoice(osc2, gain);
      osc.start(at);
      osc2.start(at);
      osc.stop(at + 5.6);
      osc2.stop(at + 5.6);
      scheduleBell();
    }

    function scheduleBell() {
      clearTimeout(bellTimer);
      if (!playing) return;
      const next = 2400 + Math.random() * (6600 - 2400);
      bellTimer = window.setTimeout(bell, next);
    }

    function applyGain(smooth) {
      if (!ctx) return;
      const target = playing ? GALLERY_GAIN * (duckedLocal ? DUCK_FACTOR : NORMAL_FACTOR) : 0;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setValueAtTime(master.gain.value, now);
      master.gain.linearRampToValueAtTime(target, now + smooth);
    }

    function start(fade = 4.5) {
      playing = true;
      if (!ctx && !init()) return;
      if (ctx.state === 'suspended') {
        const resumed = ctx.resume();
        if (resumed && resumed.then) resumed.then(notify).catch(() => {});
      }
      if (!started) {
        started = true;
        chord();
        chordTimer = window.setInterval(chord, CHORD_LEN * 1000 - 2600);
        scheduleBell();
      }
      applyGain(fade);
      notify();
    }

    function stop(fade = 1.0) {
      if (!ctx) return;
      playing = false;
      applyGain(fade);
      clearInterval(chordTimer);
      clearTimeout(bellTimer);
      chordTimer = 0;
      bellTimer = 0;
      stopVoices(Math.max(0.05, fade));
      started = false;
      chordIndex = 0;
    }

    function pause() {
      if (ctx && ctx.state === 'running') {
        const suspended = ctx.suspend();
        if (suspended && suspended.then) suspended.then(notify).catch(() => {});
      }
    }

    function setDucked(value) {
      duckedLocal = Boolean(value);
      if (playing) applyGain(1.0);
    }

    return {
      start,
      stop,
      pause,
      setDucked,
      get running() { return Boolean(playing && ctx && ctx.state === 'running'); },
      get state() { return ctx ? ctx.state : 'suspended'; },
    };
  }

  /* ---------- записанные треки картин (HTMLAudio, два дека) ---------- */

  function normalizeMood(name) {
    return name === 'gallery' || BY_ID.has(name) ? name : 'gallery';
  }

  function targetVolume() {
    if (!enabled) return 0;
    return ducked ? DUCK_FACTOR : 1;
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

  function init() {
    if (initialized) return;
    initialized = true;
    if (!TRACKS.length || !window.Audio) return;
    decks = [0, 1].map((index) => {
      const el = new Audio();
      el.preload = 'auto';
      el.playsInline = true;
      el.loop = true;
      el.volume = 0;
      const deck = { el, track: null, fadeTimer: 0, pending: false, index };
      el.addEventListener('ended', () => {
        if (deck !== active || !enabled) return;
        // One listed recording per cell: restart it if a browser ends a looped element.
        try { el.currentTime = 0; } catch (e) { /* ignore */ }
        beginPlay(deck, START_MS, null);
      });
      el.addEventListener('error', () => {
        if (deck !== active || !enabled || !el.getAttribute('src')) return;
        // A broken file returns to the neutral gallery instead of leaving a silent scene.
        if (mood !== 'gallery') setMood('gallery');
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
    next.el.loop = true;
    next.el.volume = 0;
    try { next.el.currentTime = 0; } catch (e) { /* ignore */ }
    active = next;
    desiredTrack = track.id;
    beginPlay(next, fadeMs, old);
  }

  function stopTrack(fadeMs) {
    if (!decks.length) { active = null; return; }
    sequence += 1;
    active = null;
    for (const deck of decks) {
      if (deck.el.paused && deck.el.volume === 0) continue;
      fade(deck, 0, fadeMs, () => {
        if (active !== deck) {
          try { deck.el.pause(); } catch (e) { /* ignore */ }
        }
      });
    }
  }

  function startGallery(fadeMs) {
    gallery.setDucked(ducked);
    gallery.start(fadeMs / 1000);
  }

  function start() {
    enabled = true;
    started = true;
    if (mood === 'gallery') {
      startGallery(START_MS);
      return;
    }
    init();
    if (!TRACKS.length) {
      mood = 'gallery';
      startGallery(START_MS);
      return;
    }
    if (!desiredTrack || !BY_ID.has(desiredTrack) || desiredTrack !== mood) desiredTrack = mood;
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
    const previous = mood;
    mood = next;
    if (!enabled || !started) {
      desiredTrack = next === 'gallery' ? '' : next;
      return;
    }
    if (next === 'gallery') {
      stopTrack(FADE_MS);
      startGallery(FADE_MS);
    } else {
      if (previous === 'gallery') gallery.stop(FADE_MS / 1000);
      desiredTrack = next;
      switchTo(next, FADE_MS);
    }
    notify();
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
    if (mood === 'gallery') {
      gallery.stop(OFF_MS / 1000);
      notify();
      return;
    }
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
    if (mood === 'gallery') {
      gallery.pause();
    } else {
      for (const deck of decks) {
        if (!deck.el.paused) {
          stopFade(deck);
          try { deck.el.pause(); } catch (e) { /* ignore */ }
        }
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
    if (mood === 'gallery') {
      gallery.setDucked(ducked);
      return;
    }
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
    get ready() { return TRACKS.length > 0 || Boolean(window.AudioContext || window.webkitAudioContext); },
    get state() { return getState(); },
    get mood() { return mood; },
    get track() { return mood !== 'gallery' && active && active.track ? active.track : null; },
    get volume() {
      if (mood === 'gallery') return gallery.running ? (ducked ? DUCK_FACTOR : 1) : 0;
      return active ? active.el.volume : 0;
    },
  };
})();
