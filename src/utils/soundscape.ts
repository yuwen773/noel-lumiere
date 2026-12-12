/**
 * Pure Web Audio API Oriental Winter Soundscape:
 * Sparse Pentatonic Guzheng (古筝) harmonics + Ice-Jade Wind Chime (清冷风铃).
 * Zero external MP3 dependencies.
 */

// D Yu / Gong Pentatonic frequencies (Hz): D4, F4, G4, A4, C5, D5, F5, G5, A5, C6
const PENTATONIC_SCALE = [
  293.66, // D4
  349.23, // F4
  392.0,  // G4
  440.0,  // A4
  523.25, // C5
  587.33, // D5
  698.46, // F5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
];

// Contemplative sparse snow-night phrases (indices into PENTATONIC_SCALE, -1 = rest)
const MELODY_PHRASES: number[][] = [
  [5, -1, 3, 2, -1, 0, -1, -1],
  [7, -1, 5, -1, 4, 3, -1, -1],
  [2, 3, 5, -1, 7, -1, 5, -1],
  [8, -1, 7, 5, -1, 3, -1, -1],
];

class OrientalSoundscape {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private isPlaying = false;
  private timerId: number | null = null;
  private phraseIndex = 0;
  private noteIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.32;

      // Subtle cold temple/courtyard echo tail
      this.delayNode = this.ctx.createDelay(1.2);
      this.delayNode.delayTime.value = 0.42;
      const feedback = this.ctx.createGain();
      feedback.gain.value = 0.34;
      const wetFilter = this.ctx.createBiquadFilter();
      wetFilter.type = 'lowpass';
      wetFilter.frequency.value = 2100;

      this.delayNode.connect(wetFilter);
      wetFilter.connect(feedback);
      feedback.connect(this.delayNode);
      wetFilter.connect(this.masterGain);

      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /**
   * Synthesize a single meditative Guzheng plucked harmonic note.
   */
  private triggerGuzhengNote(freq: number, volume = 0.14, duration = 3.6) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.delayNode) return;
    const now = ctx.currentTime;

    // Fundamental sine + warm 2nd harmonic triangle + subtle 3rd overtone
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc3.type = 'sine';

    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);
    osc3.frequency.setValueAtTime(freq * 3, now);

    // Subtle pitch-bend shimmer at pluck onset (authentic silk string feel)
    osc1.frequency.setValueAtTime(freq * 1.004, now);
    osc1.frequency.exponentialRampToValueAtTime(freq, now + 0.08);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4200, freq * 6.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 1.6), now + duration * 0.7);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();
    g1.gain.value = 0.72;
    g2.gain.value = 0.22;
    g3.gain.value = 0.06;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(volume, now + 0.014);
    env.gain.exponentialRampToValueAtTime(volume * 0.35, now + 0.48);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(filter);
    g2.connect(filter);
    g3.connect(filter);
    filter.connect(env);

    env.connect(this.masterGain);
    env.connect(this.delayNode);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
    osc3.stop(now + duration + 0.05);
  }

  /**
   * Synthesize a delicate cold wind-chime / jade bell resonance.
   */
  private triggerWindChime(baseFreq: number, volume = 0.065) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || !this.delayNode) return;
    const now = ctx.currentTime;
    const duration = 2.8;

    // Slightly inharmonic metallic/jade chime partials
    const ratios = [1, 2.756, 5.404];
    const weights = [0.65, 0.25, 0.1];

    ratios.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * ratio, now);

      const env = ctx.createGain();
      const peak = volume * weights[idx];
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(peak, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, now + duration / (idx + 1));

      osc.connect(env);
      env.connect(this.masterGain!);
      env.connect(this.delayNode!);

      osc.start(now);
      osc.stop(now + duration + 0.05);
    });
  }

  private scheduleNextStep = () => {
    if (!this.isPlaying) return;
    const phrase = MELODY_PHRASES[this.phraseIndex % MELODY_PHRASES.length];
    const scaleIdx = phrase[this.noteIndex];

    if (scaleIdx >= 0) {
      const freq = PENTATONIC_SCALE[scaleIdx];
      this.triggerGuzhengNote(freq, 0.11 + Math.random() * 0.03, 3.8);
      // Occasional distant jade wind chime on high resting notes
      if (Math.random() < 0.28) {
        window.setTimeout(() => {
          if (this.isPlaying) {
            this.triggerWindChime(PENTATONIC_SCALE[7 + Math.floor(Math.random() * 3)] * 2, 0.042);
          }
        }, 420);
      }
    }

    this.noteIndex += 1;
    if (this.noteIndex >= phrase.length) {
      this.noteIndex = 0;
      this.phraseIndex = (this.phraseIndex + 1) % MELODY_PHRASES.length;
    }

    // Slow, unhurried winter night pacing (1.15s - 1.55s)
    const nextDelay = scaleIdx === -1 ? 1050 : 1220 + Math.random() * 340;
    this.timerId = window.setTimeout(this.scheduleNextStep, nextDelay);
  };

  public start() {
    if (this.isPlaying) return;
    this.ensureContext();
    this.isPlaying = true;
    this.scheduleNextStep();
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public playMorphCue(toNebula: boolean) {
    if (!this.isPlaying) return;
    // Gentle ascending guzheng arpeggio when blooming into nebula; settling jade chime when converging
    if (toNebula) {
      const notes = [PENTATONIC_SCALE[2], PENTATONIC_SCALE[4], PENTATONIC_SCALE[5], PENTATONIC_SCALE[7]];
      notes.forEach((f, i) => {
        window.setTimeout(() => this.triggerGuzhengNote(f, 0.09, 2.6), i * 85);
      });
    } else {
      const notes = [PENTATONIC_SCALE[5], PENTATONIC_SCALE[3], PENTATONIC_SCALE[0]];
      notes.forEach((f, i) => {
        window.setTimeout(() => this.triggerGuzhengNote(f, 0.09, 2.8), i * 95);
      });
    }
  }

  public playHangWishCue() {
    if (!this.isPlaying) return;
    this.triggerWindChime(1174.66, 0.065); // D6
    window.setTimeout(() => this.triggerWindChime(1760.0, 0.05), 140); // A6
  }

  public playFocusCue() {
    if (!this.isPlaying) return;
    this.triggerGuzhengNote(PENTATONIC_SCALE[7], 0.085, 2.4);
  }

  public dispose() {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
      this.delayNode = null;
    }
  }
}

export const soundscape = new OrientalSoundscape();
