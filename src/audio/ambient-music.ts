import type { SectorThemeId } from '../core/sector-theme';

export const AMBIENT_MASTER_GAIN = 0.05;
export const AMBIENT_VOICE_GAINS = [0.55, 0.36, 0.28, 0.14] as const;

const AMBIENT_CHORDS: Record<SectorThemeId, readonly number[]> = {
  space: [55, 82.41, 110, 164.81],
  violet: [58.27, 87.31, 116.54, 174.61],
  emerald: [49, 73.42, 98, 146.83],
  copper: [65.41, 98, 130.81, 196],
};

export function ambientChord(theme: SectorThemeId): readonly number[] {
  return AMBIENT_CHORDS[theme] ?? AMBIENT_CHORDS.space;
}

interface PadVoice {
  osc: OscillatorNode;
  twin: OscillatorNode;
}

/** Low-volume WebAudio pad with its own context, independent from Sfx. */
export class AmbientMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private voices: PadVoice[] = [];
  private enabled = false;
  private theme: SectorThemeId = 'space';
  private started = false;
  private suspendTimer = 0;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!this.ctx || !this.master) return;
    window.clearTimeout(this.suspendTimer);
    if (enabled) {
      this.ensureGraph();
      this.resumeContext();
      this.rampTo(AMBIENT_MASTER_GAIN, 0.5);
    } else if (this.started) {
      this.rampTo(0, 0.12);
      const ctx = this.ctx;
      this.suspendTimer = window.setTimeout(() => {
        if (!this.enabled) this.suspendContext(ctx);
      }, 600);
    }
  }

  setTheme(theme: SectorThemeId): void {
    if (this.theme === theme) return;
    this.theme = theme;
    if (!this.ctx || !this.started) return;
    try {
      const chord = ambientChord(theme);
      const now = this.ctx.currentTime;
      this.voices.forEach((voice, i) => {
        const freq = chord[i] ?? chord[chord.length - 1]!;
        voice.osc.frequency.setTargetAtTime(freq, now, 0.8);
        voice.twin.frequency.setTargetAtTime(freq, now, 0.8);
      });
    } catch {
      // Audio is decorative; never let it break the game.
    }
  }

  /** Called on the first user gesture; browsers only allow audio after one. */
  unlock(): void {
    if (!this.enabled) return;
    if (this.ctx) {
      this.ensureGraph();
      this.resumeContext();
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
      this.master = null;
      return;
    }
    this.ensureGraph();
    this.resumeContext();
    this.rampTo(AMBIENT_MASTER_GAIN, 0.5);
  }

  private ensureGraph(): void {
    if (!this.ctx || !this.master || this.started) return;
    try {
      const ctx = this.ctx;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.7;
      filter.connect(this.master);

      const lfo = ctx.createOscillator();
      const lfoDepth = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.value = 0.045;
      lfoDepth.gain.value = 110;
      lfo.connect(lfoDepth);
      lfoDepth.connect(filter.frequency);
      lfo.start();

      const chord = ambientChord(this.theme);
      const voices: PadVoice[] = [];
      chord.forEach((freq, i) => {
        const voiceGain = ctx.createGain();
        voiceGain.gain.value = AMBIENT_VOICE_GAINS[i] ?? 0.2;
        voiceGain.connect(filter);
        const osc = ctx.createOscillator();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        const twin = ctx.createOscillator();
        twin.type = 'sine';
        twin.frequency.value = freq;
        twin.detune.value = i % 2 === 0 ? 5 : -5;
        osc.connect(voiceGain);
        twin.connect(voiceGain);
        osc.start();
        twin.start();
        voices.push({ osc, twin });
      });
      this.voices = voices;
      this.started = true;
    } catch {
      this.started = false;
    }
  }

  private rampTo(target: number, timeConstant: number): void {
    if (!this.ctx || !this.master) return;
    try {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(target, now, timeConstant);
    } catch {
      // Audio is decorative; never let it break the game.
    }
  }

  private resumeContext(): void {
    if (!this.ctx) return;
    try {
      void this.ctx.resume().catch(() => undefined);
    } catch {
      // Ignore audio failures.
    }
  }

  private suspendContext(ctx: AudioContext | null): void {
    if (!ctx || ctx.state !== 'running') return;
    try {
      void ctx.suspend().catch(() => undefined);
    } catch {
      // Ignore audio failures.
    }
  }
}
