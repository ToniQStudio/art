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
  let started = false;
  let record = null;
  let recordLoadingId = '';
  let recordToken = 0;
  let cachedBufferId = '';
  let cachedBuffer = null;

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
    if (record) return record.ctx.state === 'running' ? 'running' : 'suspended';
    // While a recorded buffer is loading, the neutral gallery can still be audible.
    return gallery.running ? 'running' : 'suspended';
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
      ensureContext() { if (!ctx && !init()) return null; return ctx; },
      get running() { return Boolean(playing && ctx && ctx.state === 'running'); },
      get state() { return ctx ? ctx.state : 'suspended'; },
    };
  }

  /* ---------- записанные треки картин (Web Audio) ---------- */

  function normalizeMood(name) {
    return name === 'gallery' || BY_ID.has(name) ? name : 'gallery';
  }

  function targetVolume() {
    if (!enabled) return 0;
    return ducked ? DUCK_FACTOR : 1;
  }

  function ensureAudioContext() {
    const ctx = gallery.ensureContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      const resumed = ctx.resume();
      if (resumed && resumed.then) resumed.then(notify).catch(() => {});
    }
    return ctx;
  }

  function rampGain(node, ctx, target, seconds) {
    const now = ctx.currentTime;
    const param = node.gain;
    try {
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(Math.max(0.0001, target), now + Math.max(0.02, seconds));
    } catch (e) { /* ignore */ }
  }

  function fadeRecordTo(target, fadeMs) {
    if (!record) return;
    rampGain(record.gain, record.ctx, target, fadeMs / 1000);
  }

  function stopRecord(fadeMs) {
    recordToken += 1;
    recordLoadingId = '';
    if (!record) return;
    const old = record;
    record = null;
    const now = old.ctx.currentTime;
    try {
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setValueAtTime(old.gain.gain.value, now);
      old.gain.gain.linearRampToValueAtTime(0.0001, now + Math.max(0.02, fadeMs / 1000));
      old.source.stop(now + Math.max(0.02, fadeMs / 1000) + 0.02);
    } catch (e) { /* source may already have stopped */ }
  }

  function decodeAudio(ctx, bytes) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const ok = (buffer) => { if (!settled) { settled = true; resolve(buffer); } };
      const fail = (error) => { if (!settled) { settled = true; reject(error || new Error('decode')); } };
      try {
        const maybe = ctx.decodeAudioData(bytes, ok, fail);
        if (maybe && typeof maybe.then === 'function') maybe.then(ok, fail);
      } catch (e) { fail(e); }
    });
  }

  function loadBuffer(track) {
    if (cachedBufferId === track.id && cachedBuffer) return Promise.resolve(cachedBuffer);
    const ctx = gallery.ensureContext();
    if (!ctx) return Promise.reject(new Error('no audio context'));
    return fetch(track.file, { cache: 'force-cache' })
      .then((response) => {
        if (!response.ok) throw new Error('music ' + response.status);
        return response.arrayBuffer();
      })
      .then((bytes) => decodeAudio(ctx, bytes))
      .then((buffer) => {
        cachedBufferId = track.id;
        cachedBuffer = buffer;
        return buffer;
      });
  }

  function startTrack(trackId, fadeMs) {
    const track = BY_ID.get(trackId);
    if (!track) {
      mood = 'gallery';
      startGallery(fadeMs);
      notify();
      return;
    }
    const ctx = ensureAudioContext();
    if (!ctx) {
      mood = 'gallery';
      startGallery(fadeMs);
      notify();
      return;
    }
    if (record) stopRecord(fadeMs);
    const token = ++recordToken;
    recordLoadingId = trackId;
    loadBuffer(track).then((buffer) => {
      if (token !== recordToken || mood !== trackId || !enabled || !started) return;
      recordLoadingId = '';
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      source.connect(gain);
      gain.connect(ctx.destination);
      record = { id: trackId, track, source, gain, ctx };
      source.onended = () => {
        try { source.disconnect(); gain.disconnect(); } catch (e) { /* ignore */ }
      };
      try { source.start(0); } catch (e) { /* ignore */ }
      rampGain(gain, ctx, targetVolume(), fadeMs / 1000);
      gallery.stop(fadeMs / 1000);
      notify();
    }).catch(() => {
      if (token !== recordToken || mood !== trackId) return;
      recordLoadingId = '';
      mood = 'gallery';
      startGallery(fadeMs);
      notify();
    });
    notify();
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
    if (!BY_ID.has(mood)) {
      mood = 'gallery';
      startGallery(START_MS);
      return;
    }
    const ctx = ensureAudioContext();
    if (!ctx) {
      mood = 'gallery';
      startGallery(START_MS);
      return;
    }
    if (record && record.id === mood) {
      rampGain(record.gain, record.ctx, targetVolume(), FADE_MS / 1000);
      notify();
      return;
    }
    if (recordLoadingId === mood) return;
    startTrack(mood, START_MS);
  }

  function setMood(name) {
    const next = normalizeMood(name);
    if (next === mood) return;
    mood = next;
    if (!enabled || !started) return;
    if (next === 'gallery') {
      stopRecord(FADE_MS);
      startGallery(FADE_MS);
    } else {
      startTrack(next, FADE_MS);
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
    if (mood === 'gallery') gallery.stop(OFF_MS / 1000);
    else stopRecord(OFF_MS);
    notify();
  }

  function pause() {
    if (mood === 'gallery') {
      gallery.pause();
    } else if (record && record.ctx.state === 'running') {
      const suspended = record.ctx.suspend();
      if (suspended && suspended.then) suspended.then(notify).catch(() => {});
    }
    notify();
  }

  function resume() {
    if (!enabled) return;
    start();
  }

  function duck(value) {
    ducked = Boolean(value);
    gallery.setDucked(ducked);
    if (record) {
      fadeRecordTo(targetVolume(), 900);
    }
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
    get ducked() { return ducked; },
    get track() { return mood !== 'gallery' && record ? record.track : null; },
    get volume() {
      if (record) return record.gain.gain.value;
      if (gallery.running) return ducked ? DUCK_FACTOR : 1;
      return 0;
    },
  };
})();
