/* Effetti sonori sintetizzati al 100% via Web Audio API: zero file mp3, 100% offline. */
(function () {
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.noiseBuffer = null;
    }

    ensure() {
      if (!this.enabled) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
    }

    getNoiseBuffer(ctx) {
      if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
        return this.noiseBuffer;
      }
      const len = ctx.sampleRate * 0.6;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
      return buf;
    }

    makeDistortionCurve(amount) {
      const k = amount;
      const n = 256;
      const curve = new Float32Array(n);
      for (let i = 0; i < n; i += 1) {
        const x = (i * 2) / n - 1;
        curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
      }
      return curve;
    }

    playClick() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    }

    playTick(urgent) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = urgent ? 'square' : 'sine';
      const freq = urgent ? 980 : 620;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.06);
      gain.gain.setValueAtTime(urgent ? 0.09 : 0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    }

    playTimerEnd() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      [440, 330].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(f, now + idx * 0.14);
        gain.gain.setValueAtTime(0.11, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.26);
      });
    }

    /* Ding-dong allegro da magazzino svedese! */
    playIkeaReveal() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const notes = [
        { f: 523.25, t: 0.0, d: 0.22 },   // C5
        { f: 659.25, t: 0.10, d: 0.22 },  // E5
        { f: 783.99, t: 0.20, d: 0.30 },  // G5
        { f: 1046.5, t: 0.30, d: 0.55 }   // C6
      ];
      notes.forEach(({ f, t, d }) => {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        overtone.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + t);
        overtone.frequency.setValueAtTime(f * 2, now + t);
        const og = ctx.createGain();
        og.gain.setValueAtTime(0.2, now + t);
        gain.gain.setValueAtTime(0.001, now + t);
        gain.gain.linearRampToValueAtTime(0.15, now + t + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + t + d);
        osc.connect(gain);
        overtone.connect(og);
        og.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + t);
        overtone.start(now + t);
        osc.stop(now + t + d + 0.03);
        overtone.stop(now + t + d + 0.03);
      });
    }

    /* Power chord distorto + sub-kick da cantina black/death metal! */
    playMetalReveal() {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.24, now);
      master.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

      const shaper = ctx.createWaveShaper();
      shaper.curve = this.makeDistortionCurve(85);
      shaper.oversample = '2x';

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, now);
      lp.frequency.exponentialRampToValueAtTime(850, now + 0.95);

      shaper.connect(lp);
      lp.connect(master);
      master.connect(ctx.destination);

      // Power chord drop-D / tritone-ish crunch (D2, A2, D3, F2 slight grit)
      [73.42, 110.0, 146.83, 73.9].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'sawtooth' : 'square';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.97, now + 0.95);
        const g = ctx.createGain();
        g.gain.setValueAtTime(i === 3 ? 0.35 : 0.45, now);
        osc.connect(g);
        g.connect(shaper);
        osc.start(now);
        osc.stop(now + 1.05);
      });

      // Kick slam
      const kick = ctx.createOscillator();
      const kg = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(145, now);
      kick.frequency.exponentialRampToValueAtTime(36, now + 0.24);
      kg.gain.setValueAtTime(0.32, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      kick.connect(kg);
      kg.connect(ctx.destination);
      kick.start(now);
      kick.stop(now + 0.28);

      // Crash cymbal noise burst
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4200, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.11, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.5);
    }

    playOutcome(correct) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const seq = correct ? [587.33, 880] : [220, 196];
      seq.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = correct ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(f, now + idx * 0.085);
        g.gain.setValueAtTime(0.09, now + idx * 0.085);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.18);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + idx * 0.085);
        osc.stop(now + idx * 0.085 + 0.2);
      });
    }

    playFanfare(highScore) {
      const ctx = this.ensure();
      if (!ctx) return;
      if (highScore) {
        this.playIkeaReveal();
        setTimeout(() => this.playMetalReveal(), 360);
      } else {
        this.playOutcome(false);
      }
    }
  }

  window.IODM_SOUND = new SoundEngine();
})();
