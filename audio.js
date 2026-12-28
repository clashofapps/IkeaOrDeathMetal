/* Effetti sonori + "IKEA Relaxing Café" (Smooth Jazz Piano, Upright Bass, Spazzole,
 * Riverbero sala & Ambience da caffetteria) sintetizzati al 100% via Web Audio API — zero file esterni, 100% offline. */
(function () {
  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  // Progressione 16 battute Smooth Café Jazz in Fa maggiore (warm ii–V–I–vi, turnarounds rilassati)
  const JAZZ_BARS = [
    { chord: [53, 57, 60, 64, 67], bass: [41, 43, 45, 48] }, // Fmaj9
    { chord: [50, 57, 60, 64, 65], bass: [45, 43, 41, 40] }, // Dm9
    { chord: [55, 58, 62, 65, 69], bass: [43, 45, 46, 47] }, // Gm9
    { chord: [52, 58, 62, 65, 69], bass: [48, 46, 45, 43] }, // C13sus4 / C13
    { chord: [53, 57, 60, 64, 67], bass: [41, 44, 45, 48] }, // Fmaj9
    { chord: [55, 60, 64, 67, 71], bass: [45, 48, 50, 49] }, // Am9
    { chord: [50, 53, 57, 60, 64], bass: [50, 48, 46, 45] }, // Dm9
    { chord: [55, 58, 62, 65, 67], bass: [43, 41, 43, 47] }, // Gm7 -> walk up
    { chord: [52, 58, 62, 64, 67], bass: [48, 43, 46, 44] }, // C9
    { chord: [53, 57, 60, 64, 69], bass: [41, 45, 48, 47] }, // Fmaj13
    { chord: [51, 55, 58, 62, 65], bass: [46, 45, 44, 43] }, // Bbmaj9/Eb color -> soft drop
    { chord: [53, 57, 60, 62, 65], bass: [46, 43, 41, 40] }, // Bbmaj7/F feel
    { chord: [52, 57, 60, 64, 67], bass: [45, 43, 42, 41] }, // Am7 (walking down)
    { chord: [50, 57, 60, 64, 65], bass: [38, 41, 43, 44] }, // Dm9
    { chord: [55, 58, 62, 65, 69], bass: [43, 46, 48, 47] }, // Gm9
    { chord: [52, 58, 62, 67, 69], bass: [48, 46, 43, 40] }  // C13 turnaround -> F
  ];

  // Frasi melodiche morbide (pianoforte lounge / sax soffuso) su griglia di 128 ottavi (16 battute × 8)
  const JAZZ_MELODY = [
    { step: 2, midi: 76, len: 3.0, vel: 0.085 },
    { step: 6, midi: 74, len: 2.2, vel: 0.075 },
    { step: 10, midi: 72, len: 3.6, vel: 0.08 },
    { step: 18, midi: 74, len: 2.6, vel: 0.08 },
    { step: 21, midi: 72, len: 2.0, vel: 0.07 },
    { step: 24, midi: 70, len: 2.4, vel: 0.075 },
    { step: 28, midi: 69, len: 3.5, vel: 0.075 },
    { step: 36, midi: 72, len: 2.8, vel: 0.08 },
    { step: 40, midi: 76, len: 2.6, vel: 0.09 },
    { step: 43, midi: 79, len: 3.4, vel: 0.08 },
    { step: 50, midi: 77, len: 2.8, vel: 0.08 },
    { step: 54, midi: 74, len: 2.5, vel: 0.072 },
    { step: 58, midi: 72, len: 3.2, vel: 0.075 },
    { step: 66, midi: 74, len: 2.4, vel: 0.08 },
    { step: 70, midi: 76, len: 3.6, vel: 0.085 },
    { step: 76, midi: 74, len: 2.6, vel: 0.075 },
    { step: 80, midi: 70, len: 3.2, vel: 0.08 },
    { step: 86, midi: 72, len: 2.6, vel: 0.075 },
    { step: 92, midi: 69, len: 3.2, vel: 0.075 },
    { step: 100, midi: 72, len: 2.8, vel: 0.082 },
    { step: 104, midi: 74, len: 2.2, vel: 0.075 },
    { step: 107, midi: 76, len: 3.0, vel: 0.085 },
    { step: 112, midi: 77, len: 3.4, vel: 0.08 },
    { step: 118, midi: 74, len: 2.6, vel: 0.075 },
    { step: 122, midi: 72, len: 4.5, vel: 0.085 }
  ];

  const MELODY_BY_STEP = new Map();
  JAZZ_MELODY.forEach((n) => MELODY_BY_STEP.set(n.step, n));

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.musicEnabled = true;
      this.noiseBuffer = null;
      this.brownNoiseBuffer = null;

      // Bus musica & ambience da caffetteria
      this.musicBus = null;
      this.musicFilter = null;
      this.reverbSend = null;
      this.convolver = null;
      this.ambienceSource = null;
      this.ambienceGain = null;
      this.ambienceLfo = null;
      this.cupTimer = null;

      // Scheduler jazz
      this.musicScheduler = null;
      this.musicRunning = false;
      this.musicStep = 0;
      this.nextNoteTime = 0;
      this.musicDuckTimeout = null;
      this.musicMode = 'on'; // 'on' | 'duck' | 'muted' | 'cut'

      // Intrusioni random Death/Thrash Metal (45s–120s)
      this.intrusionTimer = null;
      this.intrusionEndTimeout = null;
      this.intrusionClinkTimeout = null;
      this.intrusionActive = false;
      this.lastIntrusionIdx = -1;
      this.intrusionBus = null;
      this.onIntrusion = null;
    }

    ensure() {
      if (!this.enabled && !this.musicEnabled) return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.musicBus && this.ctx) {
        this.setupCafeBus(this.ctx);
      }
      return this.ctx;
    }

    setupCafeBus(ctx) {
      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.frequency.value = 1750;
      this.musicFilter.Q.value = 0.55;

      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 0.0001;

      // Riverbero caldo da caffè in legno sintetizzato offline (Impulse Response 1.5s)
      this.convolver = ctx.createConvolver();
      this.convolver.buffer = this.createRoomImpulse(ctx, 1.5, 2.8);

      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 0.34;

      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.78;

      this.musicFilter.connect(dryGain);
      dryGain.connect(this.musicBus);

      this.musicFilter.connect(this.reverbSend);
      this.reverbSend.connect(this.convolver);
      this.convolver.connect(this.musicBus);

      this.musicBus.connect(ctx.destination);

      // Bus separato per le intrusioni random Death/Thrash (così si silenziano all'istante su mute)
      this.intrusionBus = ctx.createGain();
      this.intrusionBus.gain.value = 0.88;
      this.intrusionBus.connect(ctx.destination);
    }

    createRoomImpulse(ctx, seconds, decay) {
      const length = Math.floor(ctx.sampleRate * seconds);
      const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch += 1) {
        const data = impulse.getChannelData(ch);
        let prev = 0;
        for (let i = 0; i < length; i += 1) {
          const t = i / length;
          const env = Math.pow(1 - t, decay);
          // Rumore leggermente scurito (legno/sala caffè, mai metallico)
          const white = Math.random() * 2 - 1;
          prev = prev * 0.62 + white * 0.38;
          data[i] = prev * env * 0.55;
        }
      }
      return impulse;
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      if (!this.enabled) {
        this.cancelIntrusion(false);
        this.applyMusicTarget(0.0001, 0.08);
      } else if (this.musicEnabled && this.musicRunning) {
        this.applyCurrentMusicMode();
        this.scheduleNextIntrusion();
      }
    }

    setMusicEnabled(flag) {
      this.musicEnabled = Boolean(flag);
      if (!this.musicEnabled) {
        this.stopMuzak();
      } else if (this.enabled && this.ctx) {
        this.startMuzak();
        this.applyCurrentMusicMode();
      }
    }

    applyMusicTarget(val, tau) {
      if (!this.ctx || !this.musicBus) return;
      const now = this.ctx.currentTime;
      const g = this.musicBus.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(Math.max(0.0001, val), now, tau);
    }

    applyCurrentMusicMode() {
      if (!this.enabled || !this.musicEnabled) {
        this.applyMusicTarget(0.0001, 0.06);
        return;
      }
      if (this.musicMode === 'on') {
        this.applyMusicTarget(0.32, 0.35);
      } else if (this.musicMode === 'duck') {
        this.applyMusicTarget(0.11, 0.14);
      } else if (this.musicMode === 'cut') {
        this.applyMusicTarget(0.0001, 0.014);
      } else {
        this.applyMusicTarget(0.0001, 0.18);
      }
    }

    startCafeAmbience(ctx) {
      if (this.ambienceSource) return;
      const src = ctx.createBufferSource();
      src.buffer = this.getBrownNoiseBuffer(ctx);
      src.loop = true;

      // Rumore di sala caffetteria caldo e morbidissimo (lontano chiacchiericcio/aria condizionata lounge)
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 340;
      bp.Q.value = 0.65;

      const gain = ctx.createGain();
      gain.gain.value = 0.032;

      // Lenta modulazione organica della frequenza per evitare l'effetto "rumore fisso"
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.14;
      lfoGain.gain.value = 85;
      lfo.connect(lfoGain);
      lfoGain.connect(bp.frequency);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.musicBus);

      src.start();
      lfo.start();
      this.ambienceSource = src;
      this.ambienceGain = gain;
      this.ambienceLfo = lfo;

      this.scheduleNextCupClink();
    }

    stopCafeAmbience() {
      if (this.cupTimer) {
        clearTimeout(this.cupTimer);
        this.cupTimer = null;
      }
      if (this.ambienceSource) {
        try { this.ambienceSource.stop(); } catch (_) {}
        this.ambienceSource.disconnect();
        this.ambienceSource = null;
      }
      if (this.ambienceLfo) {
        try { this.ambienceLfo.stop(); } catch (_) {}
        this.ambienceLfo.disconnect();
        this.ambienceLfo = null;
      }
      if (this.ambienceGain) {
        this.ambienceGain.disconnect();
        this.ambienceGain = null;
      }
    }

    scheduleNextCupClink() {
      if (this.cupTimer) clearTimeout(this.cupTimer);
      const delayMs = 6500 + Math.random() * 8500;
      this.cupTimer = setTimeout(() => {
        if (!this.musicRunning || !this.enabled || !this.musicEnabled) return;
        if (this.musicMode === 'on' && this.ctx) {
          this.playCupClink(this.ctx.currentTime + 0.04);
        }
        this.scheduleNextCupClink();
      }, delayMs);
    }

    /* Tintinnio lontano di tazzina in porcellana sul piattino */
    playCupClink(time) {
      const ctx = this.ctx;
      if (!ctx || !this.musicBus) return;
      const base = 2450 + Math.random() * 480;
      [1, 1.51, 2.08].forEach((mult, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * mult, time + idx * 0.002);
        const amp = idx === 0 ? 0.011 : 0.006;
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(amp, time + 0.003);
        g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14 / (idx + 1));
        osc.connect(g);
        g.connect(this.reverbSend);
        osc.start(time);
        osc.stop(time + 0.18);
      });
    }

    startMuzak() {
      if (!this.enabled || !this.musicEnabled) return;
      const ctx = this.ensure();
      if (!ctx) return;

      if (this.musicRunning) {
        if (this.musicMode === 'cut' || this.musicMode === 'muted') {
          this.musicMode = 'on';
          this.applyCurrentMusicMode();
        }
        return;
      }

      this.musicRunning = true;
      this.musicMode = 'on';
      this.musicStep = 0;
      this.nextNoteTime = ctx.currentTime + 0.06;
      this.startCafeAmbience(ctx);
      this.applyCurrentMusicMode();
      this.scheduleNextIntrusion();

      const eighthSec = 60 / 82 / 2; // 82 BPM: tempo caldo e rilassato da coffee shop jazz
      const lookaheadSec = 0.22;

      this.musicScheduler = setInterval(() => {
        if (!this.ctx || !this.musicRunning || !this.enabled || !this.musicEnabled) return;
        while (this.nextNoteTime < this.ctx.currentTime + lookaheadSec) {
          // Leggero swing jazz sugli ottavi dispari
          const swingOffset = this.musicStep % 2 === 1 ? eighthSec * 0.26 : 0;
          this.scheduleJazzStep(this.musicStep, this.nextNoteTime + swingOffset, eighthSec);
          this.nextNoteTime += eighthSec;
          this.musicStep = (this.musicStep + 1) % 128;
        }
      }, 45);
    }

    stopMuzak() {
      if (this.musicDuckTimeout) {
        clearTimeout(this.musicDuckTimeout);
        this.musicDuckTimeout = null;
      }
      if (this.musicScheduler) {
        clearInterval(this.musicScheduler);
        this.musicScheduler = null;
      }
      this.stopCafeAmbience();
      this.cancelIntrusion(false);
      this.musicRunning = false;
      this.musicMode = 'muted';
      this.applyMusicTarget(0.0001, 0.08);
    }

    /* ===================== INTRUSIONI RANDOM DEATH/THRASH METAL ===================== */
    setIntrusionCallback(fn) {
      this.onIntrusion = typeof fn === 'function' ? fn : null;
    }

    scheduleNextIntrusion() {
      if (this.intrusionTimer) clearTimeout(this.intrusionTimer);
      if (!this.musicRunning || !this.enabled || !this.musicEnabled) return;
      // Casuale tra 45s e 120s
      const delayMs = 45000 + Math.floor(Math.random() * 75001);
      this.intrusionTimer = setTimeout(() => {
        this.intrusionTimer = null;
        if (!this.musicRunning || !this.enabled || !this.musicEnabled) return;
        // Scatta solo quando la caffetteria è in modalità normale 'on' (mai durante un reveal!)
        if (this.musicMode === 'on' && !this.intrusionActive) {
          this.triggerMetalIntrusion();
        } else {
          this.scheduleNextIntrusion();
        }
      }, delayMs);
    }

    cancelIntrusion(resumeMusic) {
      if (this.intrusionTimer) {
        clearTimeout(this.intrusionTimer);
        this.intrusionTimer = null;
      }
      if (this.intrusionEndTimeout) {
        clearTimeout(this.intrusionEndTimeout);
        this.intrusionEndTimeout = null;
      }
      if (this.intrusionClinkTimeout) {
        clearTimeout(this.intrusionClinkTimeout);
        this.intrusionClinkTimeout = null;
      }
      if (this.intrusionActive && this.ctx && this.intrusionBus) {
        const now = this.ctx.currentTime;
        this.intrusionBus.gain.cancelScheduledValues(now);
        this.intrusionBus.gain.setTargetAtTime(0.0001, now, 0.02);
      }
      this.intrusionActive = false;
      if (resumeMusic && this.musicRunning && this.enabled && this.musicEnabled) {
        this.musicMode = 'on';
        this.applyCurrentMusicMode();
        this.scheduleNextIntrusion();
      }
    }

    triggerMetalIntrusion(forcedIdx) {
      if (!this.enabled) return null;
      const ctx = this.ensure();
      if (!ctx || !this.intrusionBus) return null;
      if (this.intrusionTimer) {
        clearTimeout(this.intrusionTimer);
        this.intrusionTimer = null;
      }
      if (this.intrusionEndTimeout) {
        clearTimeout(this.intrusionEndTimeout);
        this.intrusionEndTimeout = null;
      }
      if (this.intrusionClinkTimeout) {
        clearTimeout(this.intrusionClinkTimeout);
        this.intrusionClinkTimeout = null;
      }

      // Sceglie una delle 4 esplosioni evitando di ripetere sempre la stessa
      let idx;
      if (typeof forcedIdx === 'number' && forcedIdx >= 0 && forcedIdx < 4) {
        idx = forcedIdx;
      } else {
        idx = Math.floor(Math.random() * 4);
        if (idx === this.lastIntrusionIdx) idx = (idx + 1) % 4;
      }
      this.lastIntrusionIdx = idx;

      const wasRunning = this.musicRunning && this.musicMode === 'on';
      this.intrusionActive = true;

      // Taglio secco istantaneo del caffè jazz + ambience
      if (this.musicRunning) {
        this.musicMode = 'cut';
        this.applyCurrentMusicMode();
      }

      const now = ctx.currentTime + 0.02;
      this.intrusionBus.gain.cancelScheduledValues(ctx.currentTime);
      this.intrusionBus.gain.setValueAtTime(0.88, ctx.currentTime);

      const durationSec = idx === 0
        ? this.playBlastChugStinger(ctx, now)
        : idx === 1
          ? this.playShredSoloStinger(ctx, now)
          : idx === 2
            ? this.playBarbaricGrowlStinger(ctx, now)
            : this.playThrashChaosStinger(ctx, now);

      const names = ['blast-chug', 'shred-solo', 'barbaric-growl', 'thrash-chaos'];
      if (this.onIntrusion) {
        try { this.onIntrusion(names[idx], durationSec); } catch (_) {}
      }

      // Breve silenzio drammatico, poi il caffè jazz torna candidamente come se nulla fosse!
      this.intrusionEndTimeout = setTimeout(() => {
        this.intrusionEndTimeout = null;
        this.intrusionActive = false;
        if (wasRunning && this.musicRunning && this.enabled && this.musicEnabled && this.musicMode === 'cut') {
          this.musicMode = 'on';
          this.applyCurrentMusicMode();
          // Tazzina in porcellana sfacciata subito dopo la sfuriata death metal!
          this.intrusionClinkTimeout = setTimeout(() => {
            this.intrusionClinkTimeout = null;
            if (this.musicRunning && this.musicMode === 'on' && this.ctx) {
              this.playCupClink(this.ctx.currentTime + 0.03);
            }
          }, 420);
        }
        this.scheduleNextIntrusion();
      }, Math.round((durationSec + 0.16) * 1000));

      return names[idx];
    }

    createMetalGuitarChain(ctx, dest, gainVal) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.makeDistortionCurve(135);
      shaper.oversample = '2x';

      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 110;

      // Cabinet mid-scoop aggressivo da thrash/death metal
      const scoop = ctx.createBiquadFilter();
      scoop.type = 'peaking';
      scoop.frequency.value = 720;
      scoop.Q.value = 1.2;
      scoop.gain.value = -7.5;

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 3400;

      const out = ctx.createGain();
      out.gain.value = gainVal;

      shaper.connect(hp);
      hp.connect(scoop);
      scoop.connect(lp);
      lp.connect(out);
      out.connect(dest);
      return shaper;
    }

    playMetalKick(ctx, dest, t, vel) {
      const osc = ctx.createOscillator();
      const click = ctx.createOscillator();
      const g = ctx.createGain();
      const cg = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.09);
      g.gain.setValueAtTime(vel, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      click.type = 'triangle';
      click.frequency.setValueAtTime(1900, t);
      click.frequency.exponentialRampToValueAtTime(380, t + 0.02);
      cg.gain.setValueAtTime(vel * 0.25, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      osc.connect(g);
      click.connect(cg);
      g.connect(dest);
      cg.connect(dest);
      osc.start(t);
      click.start(t);
      osc.stop(t + 0.12);
      click.stop(t + 0.03);
    }

    playMetalSnare(ctx, dest, t, vel) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2100, t);
      bp.Q.setValueAtTime(0.7, t);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(vel, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(dest);

      const body = ctx.createOscillator();
      const bg = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(210, t);
      body.frequency.exponentialRampToValueAtTime(115, t + 0.06);
      bg.gain.setValueAtTime(vel * 0.7, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
      body.connect(bg);
      bg.connect(dest);

      noise.start(t);
      body.start(t);
      noise.stop(t + 0.13);
      body.stop(t + 0.085);
    }

    playMetalCrash(ctx, dest, t, dur, vel) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4600, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vel, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      noise.connect(hp);
      hp.connect(g);
      g.connect(dest);
      noise.start(t);
      noise.stop(t + dur + 0.03);
    }

    playChugPowerChord(ctx, chain, rootFreq, t, dur, vel) {
      [rootFreq, rootFreq * 1.498, rootFreq * 2].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = i === 1 ? 'square' : 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(vel * (i === 0 ? 0.45 : 0.32), t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(g);
        g.connect(chain);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      });
    }

    /* Growl gutturale sintetizzato (formanti vocali + sub-sawtooth + respiro distorto) */
    playGrowlBurst(ctx, dest, t, dur, startPitch, endPitch, vel) {
      const src = ctx.createOscillator();
      src.type = 'sawtooth';
      src.frequency.setValueAtTime(startPitch, t);
      src.frequency.linearRampToValueAtTime(endPitch, t + dur * 0.85);

      // Vibrato ruvido/gutturale ad alta frequenza (simulazione false-cord distortion!)
      const growlMod = ctx.createOscillator();
      const modGain = ctx.createGain();
      growlMod.type = 'square';
      growlMod.frequency.value = 34;
      modGain.gain.value = 18;
      growlMod.connect(modGain);
      modGain.connect(src.frequency);

      const grit = ctx.createBufferSource();
      grit.buffer = this.getNoiseBuffer(ctx);
      grit.loop = true;

      const mix = ctx.createGain();
      mix.gain.value = 0.85;

      const ng = ctx.createGain();
      ng.gain.value = 0.42;

      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.Q.value = 3.8;
      f1.frequency.setValueAtTime(320, t);
      f1.frequency.linearRampToValueAtTime(660, t + dur * 0.28);
      f1.frequency.linearRampToValueAtTime(420, t + dur * 0.8);

      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.Q.value = 4.2;
      f2.frequency.setValueAtTime(860, t);
      f2.frequency.linearRampToValueAtTime(1320, t + dur * 0.35);
      f2.frequency.linearRampToValueAtTime(920, t + dur * 0.85);

      const shaper = ctx.createWaveShaper();
      shaper.curve = this.makeDistortionCurve(70);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(vel, t + 0.045);
      env.gain.setValueAtTime(vel * 0.92, t + dur * 0.72);
      env.gain.exponentialRampToValueAtTime(0.001, t + dur);

      src.connect(mix);
      grit.connect(ng);
      ng.connect(mix);
      mix.connect(f1);
      mix.connect(f2);
      f1.connect(shaper);
      f2.connect(shaper);
      shaper.connect(env);
      env.connect(dest);

      src.start(t);
      growlMod.start(t);
      grit.start(t);
      src.stop(t + dur + 0.03);
      growlMod.stop(t + dur + 0.03);
      grit.stop(t + dur + 0.03);
    }

    /* A) Blast beat + riff palm-muted death/thrash */
    playBlastChugStinger(ctx, now) {
      const chain = this.createMetalGuitarChain(ctx, this.intrusionBus, 0.26);
      const step = 0.075; // ~200 BPM sedicesimi
      const roots = [65.41, 65.41, 65.41, 69.3, 65.41, 65.41, 92.5, 65.41]; // C2–Db2–F#2 cattivissimo
      this.playMetalCrash(ctx, this.intrusionBus, now, 0.7, 0.14);
      for (let i = 0; i < 32; i += 1) {
        const t = now + i * step;
        this.playMetalKick(ctx, this.intrusionBus, t, i % 2 === 0 ? 0.34 : 0.28);
        if (i % 4 === 2) this.playMetalSnare(ctx, this.intrusionBus, t, 0.2);
        const r = roots[i % roots.length];
        this.playChugPowerChord(ctx, chain, r, t, i % 4 === 3 ? step * 1.4 : step * 0.88, i % 4 === 0 ? 0.95 : 0.72);
      }
      this.playMetalCrash(ctx, this.intrusionBus, now + 28 * step, 0.45, 0.15);
      return 32 * step + 0.2;
    }

    /* B) Assolo shred thrash/death + dive-bomb whammy finale */
    playShredSoloStinger(ctx, now) {
      const chain = this.createMetalGuitarChain(ctx, this.intrusionBus, 0.24);
      const step = 0.068;
      // Scala Frigia dominante / minore armonica alta per shred feroce
      const shredNotes = [69, 70, 73, 74, 76, 77, 81, 82, 85, 86, 82, 81, 77, 76, 74, 73, 74, 76, 77, 81, 82, 85, 86, 89];
      this.playMetalCrash(ctx, this.intrusionBus, now, 0.75, 0.14);
      for (let i = 0; i < shredNotes.length; i += 1) {
        const t = now + i * step;
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(midiToFreq(shredNotes[i]), t);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.55, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.001, t + step * 1.15);
        osc.connect(g);
        g.connect(chain);
        osc.start(t);
        osc.stop(t + step * 1.25);

        if (i % 2 === 0) this.playMetalKick(ctx, this.intrusionBus, t, 0.28);
        if (i % 4 === 2) this.playMetalSnare(ctx, this.intrusionBus, t, 0.18);
        if (i % 4 === 0) this.playChugPowerChord(ctx, chain, 73.42, t, step * 2.2, 0.55);
      }

      // Pinched harmonic + whammy dive-bomb!
      const dt = now + shredNotes.length * step;
      const dive = ctx.createOscillator();
      const dg = ctx.createGain();
      dive.type = 'sawtooth';
      dive.frequency.setValueAtTime(midiToFreq(86), dt);
      dive.frequency.exponentialRampToValueAtTime(midiToFreq(41), dt + 0.72);
      dg.gain.setValueAtTime(0.58, dt);
      dg.gain.exponentialRampToValueAtTime(0.001, dt + 0.78);
      dive.connect(dg);
      dg.connect(chain);
      dive.start(dt);
      dive.stop(dt + 0.8);
      this.playMetalCrash(ctx, this.intrusionBus, dt, 0.65, 0.16);
      this.playMetalKick(ctx, this.intrusionBus, dt, 0.36);

      return shredNotes.length * step + 0.82;
    }

    /* C) Urlo barbaro / death growl con breakdown pesantissimo */
    playBarbaricGrowlStinger(ctx, now) {
      const chain = this.createMetalGuitarChain(ctx, this.intrusionBus, 0.26);
      this.playMetalCrash(ctx, this.intrusionBus, now, 0.7, 0.15);
      this.playGrowlBurst(ctx, this.intrusionBus, now + 0.04, 1.55, 86, 54, 0.34);

      const hits = [0, 0.28, 0.56, 0.92, 1.2, 1.48, 1.72];
      hits.forEach((offset, idx) => {
        const t = now + offset;
        this.playMetalKick(ctx, this.intrusionBus, t, 0.36);
        if (idx === 2 || idx === 5) this.playMetalSnare(ctx, this.intrusionBus, t, 0.22);
        this.playChugPowerChord(ctx, chain, idx % 3 === 1 ? 61.74 : 65.41, t, 0.24, 0.98);
      });
      this.playMetalCrash(ctx, this.intrusionBus, now + 1.48, 0.6, 0.16);
      return 2.15;
    }

    /* D) Caos thrash/death completo: blast beat + riff tremolo + doppio ruggito */
    playThrashChaosStinger(ctx, now) {
      const chain = this.createMetalGuitarChain(ctx, this.intrusionBus, 0.25);
      const step = 0.07;
      const tremolo = [65.41, 65.41, 77.78, 65.41, 92.5, 87.31, 77.78, 69.3];
      this.playMetalCrash(ctx, this.intrusionBus, now, 0.75, 0.15);
      for (let i = 0; i < 36; i += 1) {
        const t = now + i * step;
        this.playMetalKick(ctx, this.intrusionBus, t, 0.32);
        if (i % 2 === 1) this.playMetalSnare(ctx, this.intrusionBus, t, 0.19);
        this.playChugPowerChord(ctx, chain, tremolo[i % tremolo.length], t, step * 0.95, 0.78);
      }
      this.playGrowlBurst(ctx, this.intrusionBus, now + 0.1, 0.9, 92, 62, 0.32);
      this.playGrowlBurst(ctx, this.intrusionBus, now + 1.25, 1.15, 78, 50, 0.35);
      this.playMetalCrash(ctx, this.intrusionBus, now + 1.25, 0.7, 0.16);
      return 36 * step + 0.28;
    }

    /* Riduce dolcemente il caffè jazz durante il jingle IKEA, poi lo riporta su */
    duckMuzakForIkea() {
      this.cancelIntrusion(false);
      if (this.musicDuckTimeout) clearTimeout(this.musicDuckTimeout);
      if (!this.musicRunning) return;
      this.musicMode = 'duck';
      this.applyCurrentMusicMode();
      this.musicDuckTimeout = setTimeout(() => {
        if (this.musicRunning && this.musicMode === 'duck') {
          this.musicMode = 'on';
          this.applyCurrentMusicMode();
          this.scheduleNextIntrusion();
        }
      }, 1000);
    }

    /* Taglio netto di musica + ambience caffetteria sul reveal Death Metal */
    cutMuzakForMetal() {
      this.cancelIntrusion(false);
      if (this.musicDuckTimeout) {
        clearTimeout(this.musicDuckTimeout);
        this.musicDuckTimeout = null;
      }
      this.musicMode = 'cut';
      this.applyCurrentMusicMode();
    }

    setMuzakSuspense(active) {
      if (!this.musicRunning || this.musicMode === 'cut') return;
      this.musicMode = active ? 'duck' : 'on';
      this.applyCurrentMusicMode();
      if (!active) this.scheduleNextIntrusion();
    }

    resumeMuzakSoftly() {
      if (!this.enabled || !this.musicEnabled) return;
      if (!this.musicRunning) {
        this.startMuzak();
        return;
      }
      if (this.musicDuckTimeout) {
        clearTimeout(this.musicDuckTimeout);
        this.musicDuckTimeout = null;
      }
      this.musicMode = 'on';
      this.applyCurrentMusicMode();
      if (!this.intrusionActive) this.scheduleNextIntrusion();
    }

    scheduleJazzStep(step, time, eighthSec) {
      const bar = Math.floor(step / 8);
      const sub = step % 8; // 0..7 ottavi nella battuta
      const barData = JAZZ_BARS[bar];

      // Contrabbasso walking jazz su ogni quarto (0, 2, 4, 6)
      if (sub % 2 === 0) {
        const beat = sub / 2;
        const bassMidi = barData.bass[beat];
        const vel = beat === 0 ? 0.28 : 0.21;
        this.playUprightBass(bassMidi, time, eighthSec * 1.9, vel);
      }

      // Comping pianoforte / Rhodes morbido con voicing jazz aperti (comping variato)
      const compBar = bar % 2 === 0;
      if (compBar && (sub === 0 || sub === 5)) {
        const dur = sub === 0 ? eighthSec * 4.4 : eighthSec * 2.8;
        this.playCafePianoChord(barData.chord, time, dur, sub === 0 ? 0.16 : 0.105);
      } else if (!compBar && (sub === 0 || sub === 3 || sub === 6)) {
        const dur = sub === 3 ? eighthSec * 2.6 : eighthSec * 2.4;
        this.playCafePianoChord(barData.chord, time, dur, sub === 0 ? 0.145 : 0.095);
      }

      // Spazzole jazz ultra-delicate: ride swing sui quarti + skip note, brush sweep sul 2 e 4
      if (sub === 0 || sub === 2 || sub === 4 || sub === 6) {
        this.playBrushRide(time, sub === 2 || sub === 6 ? 0.026 : 0.018);
      }
      if (sub === 3 || sub === 7) {
        this.playBrushRide(time, 0.015);
      }
      if (sub === 2 || sub === 6) {
        this.playBrushSweep(time, eighthSec * 0.9, 0.022);
      }

      // Melodia morbida solista (pianoforte caldo / vibrato delicato)
      const mel = MELODY_BY_STEP.get(step);
      if (mel) {
        this.playCafeLead(mel.midi, time, eighthSec * mel.len, mel.vel);
      }
    }

    playCafePianoChord(notes, time, dur, vel) {
      const ctx = this.ctx;
      notes.forEach((midi, idx) => {
        const freq = midiToFreq(midi);
        const osc = ctx.createOscillator();
        const harmonic = ctx.createOscillator();
        const g = ctx.createGain();
        const hg = ctx.createGain();

        // Suono caldo da pianoforte acustico morbido / Rhodes vintage
        osc.type = 'triangle';
        harmonic.type = 'sine';
        osc.frequency.setValueAtTime(freq, time);
        harmonic.frequency.setValueAtTime(freq * 2, time);

        // Micro-roll naturale della mano sinistra
        const t = time + idx * 0.014 + Math.random() * 0.006;
        const perNote = vel / notes.length;

        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(perNote, t + 0.022);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        hg.gain.setValueAtTime(0.28, t);
        hg.gain.exponentialRampToValueAtTime(0.01, t + Math.min(0.45, dur));

        osc.connect(g);
        harmonic.connect(hg);
        hg.connect(g);
        g.connect(this.musicFilter);

        osc.start(t);
        harmonic.start(t);
        osc.stop(t + dur + 0.05);
        harmonic.stop(t + dur + 0.05);
      });
    }

    playCafeLead(midi, time, dur, vel) {
      const ctx = this.ctx;
      const freq = midiToFreq(midi);
      const osc = ctx.createOscillator();
      const overtone = ctx.createOscillator();
      const vibrato = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const g = ctx.createGain();
      const og = ctx.createGain();

      osc.type = 'sine';
      overtone.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      overtone.frequency.setValueAtTime(freq * 2, time);

      // Vibrato lievissimo tipo lounge sax / Rhodes
      vibrato.type = 'sine';
      vibrato.frequency.value = 4.6;
      vibGain.gain.setValueAtTime(0.0, time);
      vibGain.gain.linearRampToValueAtTime(freq * 0.004, time + Math.min(0.35, dur * 0.5));
      vibrato.connect(vibGain);
      vibGain.connect(osc.frequency);

      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vel, time + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      og.gain.setValueAtTime(0.2, time);
      og.gain.exponentialRampToValueAtTime(0.01, time + dur * 0.5);

      osc.connect(g);
      overtone.connect(og);
      og.connect(g);
      g.connect(this.musicFilter);

      osc.start(time);
      overtone.start(time);
      vibrato.start(time);
      osc.stop(time + dur + 0.05);
      overtone.stop(time + dur + 0.05);
      vibrato.stop(time + dur + 0.05);
    }

    playUprightBass(midi, time, dur, vel) {
      const ctx = this.ctx;
      const freq = midiToFreq(midi);
      const osc = ctx.createOscillator();
      const pluck = ctx.createOscillator();
      const pg = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, time);
      pluck.type = 'triangle';
      pluck.frequency.setValueAtTime(freq * 2, time);

      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, time);
      lp.frequency.exponentialRampToValueAtTime(160, time + dur * 0.7);

      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vel, time + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

      pg.gain.setValueAtTime(0.22, time);
      pg.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

      osc.connect(lp);
      pluck.connect(pg);
      pg.connect(lp);
      lp.connect(g);
      g.connect(this.musicBus);

      osc.start(time);
      pluck.start(time);
      osc.stop(time + dur + 0.04);
      pluck.stop(time + 0.11);
    }

    playBrushRide(time, vel) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(7600, time);
      hp.Q.setValueAtTime(2.6, time);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vel, time + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, time + 0.085);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.musicFilter);
      src.start(time);
      src.stop(time + 0.095);
    }

    playBrushSweep(time, dur, vel) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3400, time);
      bp.frequency.exponentialRampToValueAtTime(2100, time + dur);
      bp.Q.setValueAtTime(1.1, time);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vel, time + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.musicFilter);
      src.start(time);
      src.stop(time + dur + 0.03);
    }

    getNoiseBuffer(ctx) {
      if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
        return this.noiseBuffer;
      }
      const len = ctx.sampleRate * 0.8;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
      return buf;
    }

    getBrownNoiseBuffer(ctx) {
      if (this.brownNoiseBuffer && this.brownNoiseBuffer.sampleRate === ctx.sampleRate) {
        return this.brownNoiseBuffer;
      }
      const len = ctx.sampleRate * 4;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < len; i += 1) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 3.2;
      }
      this.brownNoiseBuffer = buf;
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
      if (!this.enabled) return;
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
      if (!this.enabled) return;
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
      if (!this.enabled) return;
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
      this.duckMuzakForIkea();
      if (!this.enabled) return;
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

    /* Power chord distorto + sub-kick da cantina black/death metal (taglia il caffè jazz di netto!) */
    playMetalReveal() {
      this.cutMuzakForMetal();
      if (!this.enabled) return;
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
      if (!this.enabled) return;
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
      if (!this.enabled) return;
      const ctx = this.ensure();
      if (!ctx) return;
      if (highScore) {
        this.playIkeaReveal();
        setTimeout(() => this.playMetalReveal(), 360);
      } else {
        this.resumeMuzakSoftly();
        this.playOutcome(false);
      }
    }
  }

  window.IODM_SOUND = new SoundEngine();
})();
