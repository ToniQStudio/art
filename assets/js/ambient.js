/* ambient.js — тихая генеративная музыка галереи.
   Никаких файлов и лицензий: три аккорда, редкие колокольчики и длинный реверб. */

window.Ambient = (function () {
  const SCENES = {
    gallery: {
      chords: [[146.83, 174.61, 220.0, 293.66], [116.54, 146.83, 174.61, 233.08], [130.81, 164.81, 196.0, 261.63], [110.0, 130.81, 164.81, 220.0]],
      bells: [293.66, 349.23, 392.0, 440.0, 523.25, 587.33],
      chordLen: 13, level: 0.2, bell: [2400, 6600],
    },
    romantic: {
      chords: [[146.83, 185.0, 220.0, 293.66], [123.47, 146.83, 185.0, 246.94], [98.0, 123.47, 146.83, 196.0], [110.0, 138.59, 164.81, 220.0]],
      bells: [293.66, 369.99, 440.0, 493.88, 587.33, 739.99],
      chordLen: 12, level: 0.18, bell: [1800, 4200],
    },
    military: {
      chords: [[110.0, 130.81, 164.81, 220.0], [98.0, 116.54, 146.83, 196.0], [87.31, 110.0, 130.81, 174.61], [103.83, 130.81, 155.56, 207.65]],
      bells: [110.0, 130.81, 146.83, 164.81, 220.0],
      chordLen: 9, level: 0.17, bell: [900, 2100],
    },
    tragic: {
      chords: [[110.0, 130.81, 164.81, 196.0], [98.0, 116.54, 146.83, 185.0], [87.31, 103.83, 130.81, 164.81], [82.41, 98.0, 123.47, 155.56]],
      bells: [146.83, 164.81, 196.0, 220.0, 246.94],
      chordLen: 16, level: 0.15, bell: [4200, 7800],
    },
    sacred: {
      chords: [[130.81, 164.81, 196.0, 261.63], [174.61, 220.0, 261.63, 349.23], [110.0, 130.81, 164.81, 220.0], [196.0, 246.94, 293.66, 392.0]],
      bells: [261.63, 329.63, 392.0, 523.25, 659.25],
      chordLen: 15, level: 0.17, bell: [2200, 4800],
    },
    landscape: {
      chords: [[146.83, 185.0, 220.0, 293.66], [164.81, 196.0, 246.94, 329.63], [130.81, 164.81, 196.0, 261.63], [196.0, 246.94, 293.66, 392.0]],
      bells: [293.66, 349.23, 440.0, 523.25, 587.33, 783.99],
      chordLen: 14, level: 0.16, bell: [3000, 6500],
    },
    still: {
      chords: [[174.61, 220.0, 261.63, 329.63], [196.0, 246.94, 293.66, 349.23], [146.83, 185.0, 220.0, 277.18], [130.81, 164.81, 196.0, 246.94]],
      bells: [349.23, 392.0, 440.0, 523.25],
      chordLen: 15, level: 0.13, bell: [4800, 9000],
    },
    modern: {
      chords: [[130.81, 155.56, 196.0, 233.08], [146.83, 174.61, 220.0, 261.63], [110.0, 138.59, 164.81, 207.65], [123.47, 155.56, 185.0, 246.94]],
      bells: [196.0, 233.08, 311.13, 392.0, 466.16],
      chordLen: 9, level: 0.16, bell: [1200, 3000],
    },
    portrait: {
      chords: [[146.83, 174.61, 220.0, 261.63], [130.81, 164.81, 196.0, 246.94], [110.0, 138.59, 164.81, 220.0], [123.47, 155.56, 185.0, 233.08]],
      bells: [293.66, 349.23, 440.0, 523.25],
      chordLen: 12, level: 0.16, bell: [2800, 5200],
    },
  };

  const CHARACTER = {
    gallery: { wave: 'sine', over: 'triangle', filter: 900, attack: 3.2, release: 3.6, lead: null, leadEvery: 0, leadGain: 0, pulse: 0 },
    romantic: { wave: 'triangle', over: 'sine', filter: 1500, attack: 2.1, release: 2.2, lead: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23], leadEvery: 4.0, leadGain: 0.03, pulse: 0 },
    military: { wave: 'sawtooth', over: 'square', filter: 380, attack: 0.12, release: 0.35, lead: [146.83, 164.81, 220.0, 196.0], leadEvery: 7.5, leadGain: 0.012, pulse: 1.55 },
    tragic: { wave: 'sawtooth', over: 'sine', filter: 300, attack: 4.8, release: 4.2, lead: [146.83, 155.56, 146.83, 130.81], leadEvery: 7.0, leadGain: 0.018, pulse: 0 },
    sacred: { wave: 'sine', over: 'triangle', filter: 1200, attack: 3.8, release: 3.4, lead: [261.63, 329.63, 392.0, 523.25], leadEvery: 5.2, leadGain: 0.02, pulse: 0 },
    landscape: { wave: 'sine', over: 'triangle', filter: 1700, attack: 2.5, release: 2.6, lead: [440.0, 523.25, 587.33, 783.99, 659.25], leadEvery: 3.6, leadGain: 0.018, pulse: 0 },
    still: { wave: 'triangle', over: 'sine', filter: 1300, attack: 0.7, release: 1.2, lead: [349.23, 440.0, 523.25], leadEvery: 5.5, leadGain: 0.022, pulse: 0 },
    modern: { wave: 'square', over: 'sawtooth', filter: 1100, attack: 0.08, release: 0.3, lead: [233.08, 311.13, 392.0, 466.16], leadEvery: 2.4, leadGain: 0.014, pulse: 1.15 },
    portrait: { wave: 'triangle', over: 'sine', filter: 1400, attack: 2.2, release: 2.4, lead: [293.66, 349.23, 440.0, 392.0], leadEvery: 4.6, leadGain: 0.02, pulse: 0 },
  };

  let scene = SCENES.gallery;
  let sceneName = 'gallery';
  // Calibrated base. Normal site background is 20% quieter; the guide's ducked
  // level stays at its already configured value.
  const SCENE_GAIN = {
    gallery: 5.5, romantic: 5.85, military: 5.2, tragic: 7.0, sacred: 5.0,
    landscape: 5.6, still: 5.5, modern: 3.9, portrait: 5.5,
  };
  const NORMAL_FACTOR = 0.421362;
  const DUCK_FACTOR = (1 / 3) * 0.8 * 0.5;

  let ctx = null;
  let master = null;
  let dry = null;
  let wet = null;
  let started = false;
  let enabled = (() => {
    try { return localStorage.getItem('art.sound') !== '0'; } catch (e) { return true; }
  })();
  let ducked = false;
  let chordIndex = 0;
  let chordTimer = 0;
  let bellTimer = 0;
  let leadTimer = 0;
  let pulseTimer = 0;
  let leadIndex = 0;
  const activeVoices = [];

  function notify() {
    const state = ctx ? ctx.state : 'none';
    try {
      document.dispatchEvent(new CustomEvent('art:audio', { detail: { enabled, state } }));
    } catch (e) { /* ignore */ }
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

  function traits() { return CHARACTER[sceneName] || CHARACTER.gallery; }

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

  function voice(freq, at, duration, gainValue, panValue, type) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    osc.type = type;
    osc.frequency.value = freq;
    osc.detune.value = (Math.random() - 0.5) * 7;
    filter.type = 'lowpass';
    filter.frequency.value = traits().filter + Math.random() * 420;
    filter.Q.value = 0.4;

    const peak = gainValue;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(peak, at + (traits().attack || 3.2));
    gain.gain.setValueAtTime(peak, at + Math.max(duration - 0.1, duration - (traits().release || 3.6)));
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

  let sendBus = null;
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

  function chord() {
    if (!ctx || !enabled) return;
    const at = ctx.currentTime + 0.05;
    const notes = scene.chords[chordIndex % scene.chords.length];
    chordIndex += 1;
    notes.forEach((freq, i) => {
      voice(freq, at, scene.chordLen, i === 0 ? 0.032 : 0.022, (i % 2 ? 0.35 : -0.35), traits().wave);
      voice(freq * 2, at, scene.chordLen, 0.008, (i % 2 ? -0.3 : 0.3), traits().over);
    });
    if (notes[0]) voice(notes[0] / 2, at, scene.chordLen, 0.022, 0, traits().wave);
  }

  function bell() {
    if (!ctx || !enabled) return;
    const at = ctx.currentTime + 0.02;
    const freq = scene.bells[Math.floor(Math.random() * scene.bells.length)] * (Math.random() < 0.25 ? 2 : 1);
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

  function pluck(freq, at, duration, gainValue, panValue, type) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    osc.type = type;
    osc.frequency.value = freq;
    filter.type = 'lowpass';
    filter.frequency.value = traits().filter * 1.7;
    filter.Q.value = 0.7;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(gainValue, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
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
    osc.stop(at + duration + 0.1);
  }

  function lead() {
    if (!ctx || !enabled) return;
    const t = traits();
    if (!t.lead || !t.lead.length) return;
    const at = ctx.currentTime + 0.04;
    const freq = t.lead[leadIndex % t.lead.length];
    leadIndex += 1;
    pluck(freq, at, 2.4, t.leadGain, (leadIndex % 2 ? 0.3 : -0.3), t.wave);
    scheduleLead();
  }

  function scheduleLead() {
    clearTimeout(leadTimer);
    if (!enabled) return;
    const t = traits();
    if (!t.leadEvery) return;
    leadTimer = window.setTimeout(lead, t.leadEvery * 1000 + Math.random() * 700);
  }

  function pulse() {
    if (!ctx || !enabled) return;
    const t = traits();
    if (!t.pulse) return;
    const at = ctx.currentTime + 0.02;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(58, at);
    osc.frequency.exponentialRampToValueAtTime(38, at + 0.22);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(0.07, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
    osc.connect(gain);
    gain.connect(dry);
    trackVoice(osc, gain);
    osc.start(at);
    osc.stop(at + 0.36);
    pulseTimer = window.setTimeout(pulse, t.pulse * 1000);
  }

  function schedulePulse() {
    clearTimeout(pulseTimer);
    if (!enabled) return;
    if (!traits().pulse) return;
    pulseTimer = window.setTimeout(pulse, 300);
  }

  function scheduleBell() {
    clearTimeout(bellTimer);
    if (!enabled) return;
    const next = scene.bell[0] + Math.random() * (scene.bell[1] - scene.bell[0]);
    bellTimer = window.setTimeout(bell, next);
  }

  function applyGain(smooth) {
    if (!ctx) return;
    // While the guide speaks, keep the music at one third, then 20% lower, then half.
    const target = enabled
      ? (SCENE_GAIN[sceneName] ?? scene.level * 1.8) * (ducked ? DUCK_FACTOR : NORMAL_FACTOR)
      : 0;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(target, now + smooth);
  }

  function start() {
    enabled = true;
    if (!ctx && !init()) return;
    if (ctx.state === 'suspended') {
      const resumed = ctx.resume();
      if (resumed && resumed.then) resumed.then(notify).catch(() => {});
    }
    if (!started) {
      started = true;
      chord();
      chordTimer = window.setInterval(chord, scene.chordLen * 1000 - 2600);
      scheduleBell();
      scheduleLead();
      schedulePulse();
    }
    applyGain(4.5);
    notify();
  }

  function setMood(name) {
    const next = SCENES[name] || SCENES.gallery;
    if (next === scene) return;
    scene = next;
    sceneName = name in SCENES ? name : 'gallery';
    if (!enabled || !started) return;
    clearInterval(chordTimer);
    clearTimeout(bellTimer);
    clearTimeout(leadTimer);
    clearTimeout(pulseTimer);
    stopVoices(1.0);
    chordIndex = 0;
    leadIndex = 0;
    chord();
    chordTimer = window.setInterval(chord, scene.chordLen * 1000 - 2600);
    scheduleBell();
    scheduleLead();
    schedulePulse();
    applyGain(1.4);
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    try { localStorage.setItem('art.sound', enabled ? '1' : '0'); } catch (e) { /* ignore */ }
    if (enabled) {
      start();
    } else {
      applyGain(1.2);
      clearInterval(chordTimer);
      clearTimeout(bellTimer);
      clearTimeout(leadTimer);
      clearTimeout(pulseTimer);
      stopVoices();
      chordTimer = 0;
      started = false;
      window.setTimeout(() => {
        if (!enabled && ctx && ctx.state === 'running') ctx.suspend();
      }, 1400);
    }
    notify();
  }

  function pause() {
    if (ctx && ctx.state === 'running') {
      const suspended = ctx.suspend();
      if (suspended && suspended.then) suspended.then(notify).catch(() => {});
    }
  }

  function resume() {
    if (enabled && ctx && ctx.state === 'suspended') {
      const resumed = ctx.resume();
      if (resumed && resumed.then) resumed.then(notify).catch(() => {});
    }
  }

  function duck(value) {
    ducked = Boolean(value);
    applyGain(1.0);
  }

  return {
    start,
    setEnabled,
    setMood,
    pause,
    resume,
    duck,
    get enabled() { return enabled; },
    get ready() { return Boolean(ctx); },
    get state() { return ctx ? ctx.state : 'none'; },
    get mood() { return sceneName; },
  };
})();
