/* ambient.js — тихая генеративная музыка галереи.
   Никаких файлов и лицензий: три аккорда, редкие колокольчики и длинный реверб. */

window.Ambient = (function () {
  const CHORDS = [
    [146.83, 174.61, 220.0, 293.66], // Dm
    [116.54, 146.83, 174.61, 233.08], // Bb
    [130.81, 164.81, 196.0, 261.63], // C
    [110.0, 130.81, 164.81, 220.0], // Am
  ];
  const BELLS = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33];
  const CHORD_LEN = 13;
  const LEVEL = 0.2;

  let ctx = null;
  let master = null;
  let dry = null;
  let wet = null;
  let started = false;
  let enabled = false;
  let ducked = false;
  let chordIndex = 0;
  let chordTimer = 0;
  let bellTimer = 0;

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
    filter.frequency.value = 900 + Math.random() * 500;
    filter.Q.value = 0.4;

    const peak = gainValue;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.linearRampToValueAtTime(peak, at + 3.2);
    gain.gain.setValueAtTime(peak, at + duration - 3.6);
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
    const notes = CHORDS[chordIndex % CHORDS.length];
    chordIndex += 1;
    notes.forEach((freq, i) => {
      voice(freq, at, CHORD_LEN, i === 0 ? 0.032 : 0.022, (i % 2 ? 0.35 : -0.35), 'sine');
      voice(freq * 2, at, CHORD_LEN, 0.008, (i % 2 ? -0.3 : 0.3), 'triangle');
    });
    if (notes[0]) voice(notes[0] / 2, at, CHORD_LEN, 0.022, 0, 'sine');
  }

  function bell() {
    if (!ctx || !enabled) return;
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
    osc.start(at);
    osc2.start(at);
    osc.stop(at + 5.6);
    osc2.stop(at + 5.6);
    scheduleBell();
  }

  function scheduleBell() {
    clearTimeout(bellTimer);
    if (!enabled) return;
    const next = 2400 + Math.random() * 4200;
    bellTimer = window.setTimeout(bell, next);
  }

  function applyGain(smooth) {
    if (!ctx) return;
    const target = enabled ? (ducked ? LEVEL * 0.16 : LEVEL) : 0;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(target, now + smooth);
  }

  function start() {
    if (!ctx && !init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (!started) {
      started = true;
      chord();
      chordTimer = window.setInterval(chord, CHORD_LEN * 1000 - 2600);
      scheduleBell();
    }
    applyGain(4.5);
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
      chordTimer = 0;
      started = false;
      window.setTimeout(() => {
        if (!enabled && ctx && ctx.state === 'running') ctx.suspend();
      }, 1400);
    }
  }

  function duck(value) {
    ducked = Boolean(value);
    applyGain(0.5);
  }

  return {
    start,
    setEnabled,
    duck,
    get enabled() { return enabled; },
    get ready() { return Boolean(ctx); },
  };
})();
