// High-Fidelity Cricket Audio Synthesizer (Web Audio API)
// Organized bus routing (SFX, Crowd, UI -> Master -> Limiter), dB/squared volume curve,
// subtle pitch/gain variation on repeated SFX, and tab-visibility suspension.

class CricketAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterLimiter = null;
    this.masterGain = null;
    this.sfxBus = null;
    this.crowdBus = null;
    this.uiBus = null;
    this.ambientGain = null;

    this.muted = false;
    this.volume = 0.85;
    this.initialized = false;

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden && this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        } else if (!document.hidden && !this.muted && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Safety limiter prevents clipping when crowd roar + stadium horn + bat crack stack
      this.masterLimiter = this.ctx.createDynamicsCompressor();
      this.masterLimiter.threshold.setValueAtTime(-4, this.ctx.currentTime);
      this.masterLimiter.knee.setValueAtTime(6, this.ctx.currentTime);
      this.masterLimiter.ratio.setValueAtTime(12, this.ctx.currentTime);
      this.masterLimiter.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.masterLimiter.release.setValueAtTime(0.15, this.ctx.currentTime);
      this.masterLimiter.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.masterLimiter);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.setValueAtTime(1.0, this.ctx.currentTime);
      this.sfxBus.connect(this.masterGain);

      this.crowdBus = this.ctx.createGain();
      this.crowdBus.gain.setValueAtTime(0.85, this.ctx.currentTime);
      this.crowdBus.connect(this.masterGain);

      this.uiBus = this.ctx.createGain();
      this.uiBus.gain.setValueAtTime(0.6, this.ctx.currentTime);
      this.uiBus.connect(this.masterGain);

      this._applyMasterGain();
      this.startCrowdMurmur();
      this.initialized = true;
    } catch (e) {
      console.warn('AudioContext not available:', e);
    }
  }

  ensureContext() {
    if (!this.initialized) this.init();
    if (this.ctx && this.ctx.state === 'suspended' && !document.hidden) {
      this.ctx.resume().catch(() => {});
    }
  }

  _applyMasterGain() {
    if (!this.masterGain || !this.ctx) return;
    // Squared slider curve maps 0..1 perceptually (true silence at 0 / muted)
    const effective = this.muted || this.volume <= 0 ? 0 : this.volume * this.volume;
    this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.015);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this._applyMasterGain();
  }

  setVolume(vol01) {
    this.volume = Math.max(0, Math.min(1, Number(vol01) || 0));
    this._applyMasterGain();
  }

  // Subtle pitch/gain multiplier to prevent repetitive "machine-gun" SFX
  _jitter(pitchRange = 0.06, gainRange = 0.08) {
    return {
      pitch: 1 + (Math.random() * 2 - 1) * pitchRange,
      gain: 1 + (Math.random() * 2 - 1) * gainRange
    };
  }

  // Crisp subtle UI feedback tick
  playUIClick() {
    if (this.muted || this.volume <= 0) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(720 * this._jitter(0.05, 0).pitch, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.03);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
    osc.connect(gain);
    gain.connect(this.uiBus);
    osc.start(t);
    osc.stop(t + 0.032);
  }

  // Realistic Willow Bat crack: sharp high-pressure impulse + body resonance of English Willow
  playBatHit(quality = 'perfect', power = 1.0) {
    if (this.muted || this.volume <= 0) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const j = this._jitter(0.06, 0.08);

    // 1. Transient click (ball hitting hard grain)
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();
    clickOsc.type = 'triangle';

    let baseFreq = 950;
    let decayTime = 0.08;
    if (quality === 'perfect') {
      baseFreq = 820;
      decayTime = 0.12;
    } else if (quality === 'edge') {
      baseFreq = 1600;
      decayTime = 0.05;
    } else if (quality === 'defend') {
      baseFreq = 540;
      decayTime = 0.06;
    }

    clickOsc.frequency.setValueAtTime(baseFreq * j.pitch, t);
    clickOsc.frequency.exponentialRampToValueAtTime(180, t + decayTime);

    clickGain.gain.setValueAtTime(0.9 * power * j.gain, t);
    clickGain.gain.exponentialRampToValueAtTime(0.001, t + decayTime);

    clickOsc.connect(clickGain);
    clickGain.connect(this.sfxBus);
    clickOsc.start(t);
    clickOsc.stop(t + decayTime);

    // 2. White noise burst (burst of friction/impact)
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.04);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.setValueAtTime((quality === 'edge' ? 3200 : 1800) * j.pitch, t);
    noiseFilter.Q.setValueAtTime(3.0, t);

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime((quality === 'perfect' ? 0.7 : 0.4) * power, t);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);

    noise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.sfxBus);
    noise.start(t);

    // 3. Bat body resonance (low frequency thump)
    if (quality === 'perfect') {
      const thump = this.ctx.createOscillator();
      const thumpGain = this.ctx.createGain();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(210 * j.pitch, t);
      thump.frequency.exponentialRampToValueAtTime(60, t + 0.15);

      thumpGain.gain.setValueAtTime(0.6 * power, t);
      thumpGain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

      thump.connect(thumpGain);
      thumpGain.connect(this.sfxBus);
      thump.start(t);
      thump.stop(t + 0.15);
    }
  }

  // Pitch bounce sound (leather ball striking clay pitch)
  playPitchBounce(speedNorm = 1.0) {
    if (this.muted || this.volume <= 0) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const j = this._jitter(0.08, 0.1);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140 * j.pitch, t);
    osc.frequency.exponentialRampToValueAtTime(45, t + 0.07);

    gain.gain.setValueAtTime(0.35 * Math.min(speedNorm, 1.2) * j.gain, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  // Bowled / Stumps clatter & Zing LED beep
  playStumpsShatter() {
    if (this.muted || this.volume <= 0) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;

    for (let i = 0; i < 3; i++) {
      const delay = i * 0.035;
      const j = this._jitter(0.07, 0.08);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((700 + i * 220) * j.pitch, t + delay);
      osc.frequency.exponentialRampToValueAtTime(160, t + delay + 0.12);

      gain.gain.setValueAtTime(0.5 * j.gain, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.12);

      osc.connect(gain);
      gain.connect(this.sfxBus);
      osc.start(t + delay);
      osc.stop(t + delay + 0.12);
    }

    const zing = this.ctx.createOscillator();
    const zingGain = this.ctx.createGain();
    zing.type = 'sawtooth';
    zing.frequency.setValueAtTime(2400, t);
    zing.frequency.linearRampToValueAtTime(3200, t + 0.18);
    zingGain.gain.setValueAtTime(0.22, t);
    zingGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    zing.connect(zingGain);
    zingGain.connect(this.sfxBus);
    zing.start(t);
    zing.stop(t + 0.22);
  }

  // Crowd Roar (when 4 or 6 or match win)
  playCrowdRoar(intensity = 'six') {
    if (this.muted || this.volume <= 0) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const dur = intensity === 'six' ? 3.5 : 2.2;
    const peakVol = intensity === 'six' ? 0.65 : 0.45;

    // Duck ambient murmur cleanly while roar peaks
    if (this.ambientGain) {
      this.ambientGain.gain.setTargetAtTime(0.02, t, 0.15);
      this.ambientGain.gain.setTargetAtTime(0.08, t + dur * 0.7, 0.4);
    }

    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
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
    gain.connect(this.crowdBus);
    noise.start(t);

    if (intensity === 'six') {
      this.playStadiumHorn(t + 0.3);
    }
  }

  // Stadium DJ Horn
  playStadiumHorn(startTime) {
    const t = startTime || (this.ctx ? this.ctx.currentTime : 0);
    if (!this.ctx) return;

    const notes = [440, 554.37, 659.25];
    notes.forEach((freq) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.07, t);
      gain.gain.setValueAtTime(0.07, t + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1800, t);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.crowdBus);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  // Crowd Gasp / "OOOH" on play-and-miss or wicket
  playCrowdGasp() {
    if (this.muted || this.volume <= 0) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const dur = 1.2;

    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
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
    gain.connect(this.crowdBus);
    noise.start(t);
  }

  // Bowler run-up whoosh
  playWhoosh() {
    if (this.muted || this.volume <= 0) return;
    this.ensureContext();
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const j = this._jitter(0.07, 0.08);
    const dur = 0.28;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180 * j.pitch, t);
    osc.frequency.exponentialRampToValueAtTime(420 * j.pitch, t + dur * 0.6);
    osc.frequency.exponentialRampToValueAtTime(120, t + dur);

    gain.gain.setValueAtTime(0.01, t);
    gain.gain.linearRampToValueAtTime(0.18 * j.gain, t + dur * 0.5);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    osc.connect(gain);
    gain.connect(this.sfxBus);
    osc.start(t);
    osc.stop(t + dur);
  }

  // Background stadium hum
  startCrowdMurmur() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const dur = 4.0;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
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
    this.ambientGain.connect(this.crowdBus);
    noise.start(t);
  }
}

export const sound = new CricketAudioEngine();
