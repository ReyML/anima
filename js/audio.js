// Generative harmonic soundscape for Anima using Web Audio API.
// Produces a breathing just-intonation chord bed, companion counterpoint,
// subtle atmospheric air shimmer, and glass-harmonic imprint chimes.

import { MOODS } from './presets.js';

export class SoulAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.filter = null;
    this.voices = [];
    this.mateVoices = [];
    this.mateGain = null;
    this.airGain = null;
    this.airFilter = null;
    this.delaySend = null;
    this.currentMood = 'stillness';
  }

  _init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;

    // Master bus with gentle soft-knee compressor to stay lush and clean
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.05;
    comp.release.value = 0.35;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(comp);
    comp.connect(ctx.destination);

    // Stereo ping-pong feedback delay (creates spacious acoustic halo)
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.34;

    const delayL = ctx.createDelay(1.5);
    const delayR = ctx.createDelay(1.5);
    delayL.delayTime.value = 0.43;
    delayR.delayTime.value = 0.61;

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.46;
    fbR.gain.value = 0.44;

    const dampL = ctx.createBiquadFilter();
    dampL.type = 'lowpass';
    dampL.frequency.value = 1800;

    const dampR = ctx.createBiquadFilter();
    dampR.type = 'lowpass';
    dampR.frequency.value = 1650;

    const panL = ctx.createStereoPanner();
    const panR = ctx.createStereoPanner();
    panL.pan.value = -0.65;
    panR.pan.value = 0.65;

    this.delaySend.connect(delayL);
    delayL.connect(dampL);
    dampL.connect(panL);
    panL.connect(this.masterGain);
    dampL.connect(fbL);
    fbL.connect(delayR);

    delayR.connect(dampR);
    dampR.connect(panR);
    panR.connect(this.masterGain);
    dampR.connect(fbR);
    fbR.connect(delayL);

    // Primary soul resonant filter bus
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 540;
    this.filter.Q.value = 1.3;
    this.filter.connect(this.masterGain);
    this.filter.connect(this.delaySend);

    // Primary soul harmonic chord (6 detuned voices)
    const chord = MOODS[this.currentMood].chord;
    const pans = [-0.28, 0.24, -0.45, 0.42, -0.15, 0.18];
    const gains = [0.16, 0.13, 0.11, 0.085, 0.065, 0.045];
    const types = ['sine', 'triangle', 'sine', 'sine', 'triangle', 'sine'];

    for (let i = 0; i < chord.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = types[i];
      osc.frequency.value = chord[i];
      osc.detune.value = (i % 2 === 0 ? 1 : -1) * (2.5 + i * 1.1);

      const vGain = ctx.createGain();
      vGain.gain.value = gains[i];

      const panner = ctx.createStereoPanner();
      panner.pan.value = pans[i];

      osc.connect(vGain);
      vGain.connect(panner);
      panner.connect(this.filter);
      osc.start();

      this.voices.push({ osc, gain: vGain, baseGain: gains[i] });
    }

    // Companion soul counterpoint bed (for Two Souls Encounter mode)
    this.mateGain = ctx.createGain();
    this.mateGain.gain.value = 0.0001;
    const mateFilter = ctx.createBiquadFilter();
    mateFilter.type = 'lowpass';
    mateFilter.frequency.value = 1100;
    mateFilter.Q.value = 1.1;
    this.mateGain.connect(mateFilter);
    mateFilter.connect(this.masterGain);
    mateFilter.connect(this.delaySend);

    const mateChord = MOODS[this.currentMood].mateChord;
    for (let i = 0; i < mateChord.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = mateChord[i];
      osc.detune.value = (i - 1.5) * 3.2;

      const vGain = ctx.createGain();
      vGain.gain.value = 0.055 / (1 + i * 0.25);

      const panner = ctx.createStereoPanner();
      panner.pan.value = 0.25 + i * 0.14;

      osc.connect(vGain);
      vGain.connect(panner);
      panner.connect(this.mateGain);
      osc.start();

      this.mateVoices.push({ osc, gain: vGain });
    }

    // Subtle filtered pink noise for electric outer weather / startle whisper
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.02) * 0.45;
    }

    const noiseSrc = ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    this.airFilter = ctx.createBiquadFilter();
    this.airFilter.type = 'bandpass';
    this.airFilter.frequency.value = 1200;
    this.airFilter.Q.value = 2.4;

    this.airGain = ctx.createGain();
    this.airGain.gain.value = 0.002;

    noiseSrc.connect(this.airFilter);
    this.airFilter.connect(this.airGain);
    this.airGain.connect(this.masterGain);
    noiseSrc.start();
  }

  toggle() {
    this._init();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.enabled ? 0.36 : 0.0001, now, 0.32);
    return this.enabled;
  }

  setMood(moodId) {
    this.currentMood = moodId;
    if (!this.ctx) return;
    const m = MOODS[moodId];
    if (!m) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < this.voices.length; i++) {
      const targetFreq = m.chord[i % m.chord.length];
      this.voices[i].osc.frequency.setTargetAtTime(targetFreq, now, 0.75);
    }
    for (let i = 0; i < this.mateVoices.length; i++) {
      const targetFreq = m.mateChord[i % m.mateChord.length];
      this.mateVoices[i].osc.frequency.setTargetAtTime(targetFreq, now, 0.75);
    }
  }

  update(sim) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    // Breathing filter opening & subtle warmth/agitation response
    const breath = 0.5 + 0.5 * Math.sin(sim.time * sim.cur.breathRate * 2.2);
    const baseCut = 340 + sim.traits.permeability * 260 + sim.traits.tempo * 220;
    const targetCut = baseCut + breath * 260 + sim.warmth * 380 + sim.agitation * 950 + sim.bridgeIntimacy * 420;
    this.filter.frequency.setTargetAtTime(Math.min(targetCut, 2800), now, 0.14);

    // Subtle shimmer on outer edge agitation
    const airTarget = 0.004 + sim.agitation * 0.055 + sim.holdCharge * 0.032 + sim.bridgeIntimacy * 0.015;
    this.airGain.gain.setTargetAtTime(airTarget, now, 0.12);
    this.airFilter.frequency.setTargetAtTime(900 + sim.agitation * 1600 + sim.holdCharge * 700, now, 0.12);

    // Companion soul voice rises in Encounter mode
    const mateTarget = sim.encounter * (0.28 + sim.bridgeIntimacy * 0.52);
    this.mateGain.gain.setTargetAtTime(Math.max(mateTarget, 0.0001), now, 0.25);

    // Gentle conviction harmonic weight on sub-voices
    if (this.voices[0]) {
      this.voices[0].gain.gain.setTargetAtTime(this.voices[0].baseGain * (0.75 + sim.traits.conviction * 0.55), now, 0.2);
    }
  }

  playImprintChime(worldX, strength = 0.8) {
    if (!this.ctx || !this.enabled) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const scale = MOODS[this.currentMood].chimeScale;
    const idx = Math.floor(Math.random() * scale.length);
    const freq = scale[idx] * (strength > 0.85 ? 0.5 : 1.0); // Deeper bell for deep held imprints

    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.85, Math.min(0.85, worldX * 0.6));
    panner.connect(this.masterGain);
    panner.connect(this.delaySend);

    // Glass bowl / resonant harmonic partials
    const partials = [
      { mult: 1.0, amp: 0.16 * strength, decay: 3.4 },
      { mult: 2.0, amp: 0.075 * strength, decay: 2.4 },
      { mult: 2.756, amp: 0.038 * strength, decay: 1.6 }
    ];

    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * p.mult, now);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(p.amp, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(g);
      g.connect(panner);
      osc.start(now);
      osc.stop(now + p.decay + 0.08);
    }
  }
}
