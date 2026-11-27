// High-Fidelity Cricket Audio Synthesizer (Web Audio API)
// Delivers realistic wooden bat cracks, edge snicks, stump shatters, crowd roars, and umpire calls.

class CricketAudioEngine {
  constructor() {
    this.ctx = null;
    this.ambientGain = null;
    this.masterGain = null;
    this.muted = false;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.85, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.startCrowdMurmur();
      this.initialized = true;
    } catch (e) {
      console.warn('AudioContext not available:', e);
    }
  }

  ensureContext() {
    if (!this.initialized) this.init();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 0.85, this.ctx.currentTime);
    }
  }

  // Realistic Willow Bat crack: sharp high-pressure impulse + body resonance of English Willow
  playBatHit(quality = 'perfect', power = 1.0) {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;

    // 1. Transient click (ball hitting hard grain)
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'triangle';
    
    // Pitch varies depending on whether it's sweet spot, edge, or defensive
    let baseFreq = 950;
    let decayTime = 0.08;
    if (quality === 'perfect') {
      baseFreq = 820; // Deeper, more authoritative sweet-spot punch
      decayTime = 0.12;
    } else if (quality === 'edge') {
      baseFreq = 1600; // Sharp woody snick
      decayTime = 0.05;
    } else if (quality === 'defend') {
      baseFreq = 540;
      decayTime = 0.06;
    }

    clickOsc.frequency.setValueAtTime(baseFreq * (1 + (Math.random() - 0.5) * 0.1), t);
    clickOsc.frequency.exponentialRampToValueAtTime(180, t + decayTime);

    clickGain.gain.setValueAtTime(0.9 * power, t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + decayTime);

    clickOsc.connect(clickGain);
    clickGain.connect(this.masterGain);
    clickOsc.start(t);
    clickOsc.stop(t + decayTime);

    // 2. White noise burst (burst of friction/impact)
    const bufferSize = this.ctx.sampleRate * 0.04;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime(quality === 'edge' ? 3200 : 1800, t);
    noiseFilter.Q.setValueAtTime(3.0, t);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime((quality === 'perfect' ? 0.7 : 0.4) * power, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    noise.start(t);

    // 3. Bat body resonance (low frequency thump)
    if (quality === 'perfect') {
      const thump = this.ctx.createOscillator();
      const thumpGain = this.ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(210, t);
      thump.frequency.exponentialRampToValueAtTime(60, t + 0.15);

      thumpGain.gain.setValueAtTime(0.6 * power, t);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

      thump.connect(thumpGain);
      thumpGain.connect(this.masterGain);
      thump.start(t);
      thump.stop(t + 0.15);
    }
  }

  // Pitch bounce sound (leather ball striking clay pitch)
  playPitchBounce(speedNorm = 1.0) {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.07);

    gain.gain.setValueAtTime(0.35 * Math.min(speedNorm, 1.2), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  // Bowled / Stumps clatter & Zing LED beep
  playStumpsShatter() {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;

    // Wooden timber clatter
    for (let i = 0; i < 3; i++) {
      const delay = i * 0.035;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(700 + i * 220, t + delay);
      osc.frequency.exponentialRampToValueAtTime(160, t + delay + 0.12);

      gain.gain.setValueAtTime(0.5, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.12);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t + delay);
      osc.stop(t + delay + 0.12);
    }

    // Zing bail electronic chirp
    const zing = this.ctx.createOscillator();
    const zingGain = this.ctx.createGain();
    zing.type = 'sawtooth';
    zing.frequency.setValueAtTime(2400, t);
    zing.frequency.linearRampToValueAtTime(3200, t + 0.18);
    zingGain.gain.setValueAtTime(0.25, t);
    zingGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    zing.connect(zingGain);
    zingGain.connect(this.masterGain);
    zing.start(t);
    zing.stop(t + 0.22);
  }

  // Crowd Roar (when 4 or 6 or match win)
  playCrowdRoar(intensity = 'six') {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const dur = intensity === 'six' ? 3.5 : 2.2;
    const peakVol = intensity === 'six' ? 0.65 : 0.45;

    const bufferSize = this.ctx.sampleRate * dur;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(450, t);
    filter.frequency.linearRampToValueAtTime(800, t + 0.6);
    filter.frequency.exponentialRampToValueAtTime(350, t + dur);
    filter.Q.setValueAtTime(1.2, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(peakVol, t + 0.4);
    gain.gain.exponentialRampToValueAtTime(0.01, t + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(t);

    if (intensity === 'six') {
      this.playStadiumHorn(t + 0.3);
    }
  }

  // Stadium DJ Horn
  playStadiumHorn(startTime) {
    const t = startTime || (this.ctx ? this.ctx.currentTime : 0);
    if (!this.ctx) return;

    const notes = [440, 554.37, 659.25]; // A major chord
    notes.forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.08, t);
      gain.gain.setValueAtTime(0.08, t + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, t);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  // Crowd Gasp / "OOOH" on play-and-miss or wicket
  playCrowdGasp() {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const dur = 1.2;

    const bufferSize = this.ctx.sampleRate * dur;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, t);
    filter.frequency.linearRampToValueAtTime(320, t + 0.5);
    filter.Q.setValueAtTime(2.2, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.4, t + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.01, t + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(t);
  }

  // Bowler run-up whoosh
  playWhoosh() {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const dur = 0.28;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + dur * 0.6);
    osc.frequency.exponentialRampToValueAtTime(120, t + dur);

    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.18, t + dur * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur);
  }

  // Background stadium hum
  startCrowdMurmur() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dur = 4.0;
    const bufferSize = this.ctx.sampleRate * dur;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(380, t);

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.setValueAtTime(0.08, t);

    noise.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);
    noise.start(t);
  }
}

export const sound = new CricketAudioEngine();
