// Retro Amiga 500 inspired Web Audio API synthesizer & SFX engine
// Zero external audio files — works 100% offline in browser, file://, and Android APK

window.Silkworm = window.Silkworm || {};

window.Silkworm.RetroAudio = class RetroAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.bossMode = false;
    this.noiseBuffer = null;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this._createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  _createNoiseBuffer() {
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopMusic();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopMusic();
    }
    return this.muted;
  }

  _tone(type, freqStart, freqEnd, duration, volume = 0.12, delay = 0) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise(duration, filterFreqStart, filterFreqEnd, volume = 0.2, delay = 0) {
    if (this.muted || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreqStart, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreqEnd), now + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  shoot(upgraded = false) {
    if (upgraded) {
      this._tone('sawtooth', 760, 210, 0.075, 0.075);
      this._tone('square', 1120, 320, 0.055, 0.04);
    } else {
      this._tone('square', 640, 190, 0.06, 0.06);
    }
  }

  rocket() {
    this._tone('sawtooth', 260, 95, 0.18, 0.09);
    this._noise(0.18, 1800, 420, 0.09);
  }

  jump() {
    this._tone('triangle', 170, 520, 0.15, 0.12);
    this._tone('square', 220, 620, 0.09, 0.04, 0.02);
  }

  hit() {
    this._tone('square', 980, 420, 0.04, 0.055);
  }

  explode(big = false) {
    if (big) {
      this._noise(0.52, 1400, 110, 0.26);
      this._tone('sawtooth', 140, 32, 0.45, 0.18);
      this._noise(0.28, 2200, 200, 0.16, 0.08);
    } else {
      this._noise(0.22, 1600, 180, 0.17);
      this._tone('triangle', 160, 48, 0.18, 0.11);
    }
  }

  smartBomb() {
    this._noise(0.85, 2400, 90, 0.3);
    this._tone('sawtooth', 320, 35, 0.75, 0.2);
    this._tone('square', 190, 28, 0.6, 0.12, 0.06);
  }

  powerup() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone('square', n, n * 1.01, 0.09, 0.08, i * 0.055);
    });
  }

  playerHit() {
    this._noise(0.32, 950, 120, 0.24);
    this._tone('sawtooth', 240, 65, 0.3, 0.16);
  }

  bossWarning() {
    for (let i = 0; i < 3; i++) {
      this._tone('sawtooth', 440, 660, 0.18, 0.1, i * 0.26);
      this._tone('square', 330, 495, 0.18, 0.07, i * 0.26 + 0.06);
    }
  }

  stageClear() {
    const notes = [392, 523.25, 659.25, 783.99, 659.25, 1046.5];
    notes.forEach((n, i) => {
      this._tone('square', n, n, 0.13, 0.085, i * 0.09);
    });
  }

  startMusic(bossMode = false) {
    this.bossMode = bossMode;
    if (this.muted || !this.ctx) return;
    if (this.musicTimer) return;

    // 138 BPM 16th-note Amiga tracker style loop
    const stepMs = 110;
    const bassMain = [
      110, 110, 220, 110, 130.8, 110, 146.8, 130.8,
      98, 98, 196, 98, 110, 98, 130.8, 110,
      87.3, 87.3, 174.6, 87.3, 98, 87.3, 110, 98,
      98, 110, 130.8, 146.8, 164.8, 146.8, 130.8, 110
    ];
    const leadMain = [
      440, 0, 523.2, 0, 659.2, 587.3, 523.2, 0,
      392, 0, 440, 0, 523.2, 0, 0, 0,
      349.2, 0, 440, 0, 523.2, 440, 392, 0,
      392, 440, 493.8, 0, 587.3, 523.2, 493.8, 0
    ];
    const bassBoss = [
      82.4, 82.4, 164.8, 82.4, 92.5, 82.4, 98, 92.5,
      82.4, 82.4, 164.8, 82.4, 110, 98, 92.5, 82.4
    ];
    const leadBoss = [
      329.6, 0, 369.9, 329.6, 392, 0, 440, 392,
      493.8, 0, 440, 392, 369.9, 329.6, 293.6, 0
    ];

    this.musicTimer = setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      const s = this.musicStep++;
      const bassArr = this.bossMode ? bassBoss : bassMain;
      const leadArr = this.bossMode ? leadBoss : leadMain;
      const bNote = bassArr[s % bassArr.length];
      const lNote = leadArr[s % leadArr.length];

      // Driving Amiga synth bass
      if (bNote > 0) {
        this._tone('sawtooth', bNote, bNote * 0.99, 0.09, 0.042);
      }
      // Heroic arpeggio lead
      if (lNote > 0) {
        this._tone('square', lNote, lNote, 0.095, 0.028);
      }
      // Kick on 0, 4, 8, 12; hi-hat/snare accents
      const beat = s % 8;
      if (beat === 0 || beat === 4) {
        this._tone('sine', 135, 42, 0.08, 0.08);
      }
      if (beat === 2 || beat === 6) {
        this._noise(0.055, 3200, 900, 0.04);
      }
    }, stepMs);
  }

  setBossMusic(isBoss) {
    this.bossMode = isBoss;
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
};
