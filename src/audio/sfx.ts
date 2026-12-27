import type { GameEvent } from '../core/types';

export type SfxName =
  | 'click'
  | 'move0'
  | 'move1'
  | 'wait'
  | 'teleport'
  | 'plate'
  | 'invert'
  | 'blocked'
  | 'shard'
  | 'mote'
  | 'charge'
  | 'hurt'
  | 'buffer'
  | 'kill'
  | 'split'
  | 'fizzle'
  | 'exitLocked'
  | 'exitOpen'
  | 'floorClear'
  | 'win'
  | 'gameOver';

interface ToneOptions {
  freq: number;
  to?: number;
  duration?: number;
  delay?: number;
  type?: OscillatorType;
  gain?: number;
}

/** Tiny WebAudio synthesizer — every sound is generated at runtime. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private enabled = true;
  private readonly lastPlayed = new Map<SfxName, number>();

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(enabled ? 0.85 : 0, this.ctx.currentTime, 0.02);
    }
  }

  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => undefined);
      }
      return;
    }
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 0.85 : 0;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
      this.master = null;
    }
  }

  private tone(options: ToneOptions): void {
    if (!this.ctx || !this.master || !this.enabled) return;
    const { freq, to, duration = 0.08, delay = 0, type = 'sine', gain = 0.06 } = options;
    try {
      const start = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const envelope = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (to !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, to), start + duration);
      }
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), start + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(envelope);
      envelope.connect(this.master);
      osc.start(start);
      osc.stop(start + duration + 0.04);
    } catch {
      // Audio is decorative; never let it break the game.
    }
  }

  play(name: SfxName): void {
    if (!this.enabled) return;
    const now = performance.now();
    const previous = this.lastPlayed.get(name) ?? 0;
    if (now - previous < 24) return;
    this.lastPlayed.set(name, now);

    switch (name) {
      case 'click':
        this.tone({ freq: 620, to: 760, duration: 0.045, type: 'triangle', gain: 0.035 });
        break;
      case 'move0':
        this.tone({ freq: 320, to: 250, duration: 0.07, type: 'triangle', gain: 0.05 });
        this.tone({ freq: 640, to: 500, duration: 0.045, type: 'sine', gain: 0.018, delay: 0.01 });
        break;
      case 'move1':
        this.tone({ freq: 380, to: 480, duration: 0.07, type: 'triangle', gain: 0.05 });
        this.tone({ freq: 760, to: 960, duration: 0.045, type: 'sine', gain: 0.018, delay: 0.01 });
        break;
      case 'wait':
        this.tone({ freq: 280, to: 420, duration: 0.07, type: 'square', gain: 0.03 });
        break;
      case 'teleport':
        this.tone({ freq: 340, to: 780, duration: 0.16, type: 'sine', gain: 0.055 });
        this.tone({ freq: 540, to: 1180, duration: 0.14, type: 'triangle', gain: 0.03, delay: 0.04 });
        this.tone({ freq: 940, duration: 0.1, type: 'sine', gain: 0.03, delay: 0.1 });
        break;
      case 'plate':
        this.tone({ freq: 170, to: 104, duration: 0.11, type: 'square', gain: 0.05 });
        this.tone({ freq: 520, to: 820, duration: 0.15, type: 'triangle', gain: 0.04, delay: 0.05 });
        this.tone({ freq: 780, duration: 0.12, type: 'sine', gain: 0.03, delay: 0.13 });
        break;
      case 'invert':
        this.tone({ freq: 520, to: 780, duration: 0.08, type: 'triangle', gain: 0.045 });
        this.tone({ freq: 780, to: 520, duration: 0.1, type: 'sine', gain: 0.04, delay: 0.055 });
        break;
      case 'blocked':
        this.tone({ freq: 140, to: 92, duration: 0.14, type: 'sawtooth', gain: 0.05 });
        this.tone({ freq: 95, to: 70, duration: 0.12, type: 'square', gain: 0.025, delay: 0.035 });
        break;
      case 'shard':
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) =>
          this.tone({ freq, duration: 0.16, delay: i * 0.055, type: 'triangle', gain: 0.06 }),
        );
        break;
      case 'mote':
        this.tone({ freq: 880, duration: 0.07, type: 'sine', gain: 0.045 });
        this.tone({ freq: 1318.5, duration: 0.09, type: 'sine', gain: 0.035, delay: 0.055 });
        break;
      case 'charge':
        this.tone({ freq: 440, to: 880, duration: 0.16, type: 'sine', gain: 0.055 });
        this.tone({ freq: 660, to: 1320, duration: 0.14, type: 'triangle', gain: 0.03, delay: 0.03 });
        break;
      case 'hurt':
        this.tone({ freq: 190, to: 58, duration: 0.22, type: 'sawtooth', gain: 0.08 });
        this.tone({ freq: 110, to: 55, duration: 0.18, type: 'square', gain: 0.04, delay: 0.02 });
        break;
      case 'buffer':
        this.tone({ freq: 520, to: 780, duration: 0.12, type: 'sine', gain: 0.05 });
        this.tone({ freq: 780, duration: 0.1, type: 'triangle', gain: 0.028, delay: 0.05 });
        break;
      case 'kill':
        this.tone({ freq: 540, to: 110, duration: 0.16, type: 'square', gain: 0.055 });
        this.tone({ freq: 270, to: 80, duration: 0.18, type: 'triangle', gain: 0.05, delay: 0.02 });
        break;
      case 'split':
        this.tone({ freq: 220, to: 440, duration: 0.09, type: 'triangle', gain: 0.055 });
        this.tone({ freq: 300, to: 620, duration: 0.11, type: 'triangle', gain: 0.05, delay: 0.06 });
        break;
      case 'fizzle':
        this.tone({ freq: 210, to: 150, duration: 0.08, type: 'sine', gain: 0.035 });
        break;
      case 'exitLocked':
        this.tone({ freq: 230, to: 175, duration: 0.11, type: 'triangle', gain: 0.04 });
        break;
      case 'exitOpen':
        [392, 523.25, 659.25, 783.99].forEach((freq, i) =>
          this.tone({ freq, duration: 0.2, delay: i * 0.07, type: 'sine', gain: 0.055 }),
        );
        break;
      case 'floorClear':
        [440, 554.37, 659.25, 880, 1108.73].forEach((freq, i) =>
          this.tone({ freq, duration: 0.22, delay: i * 0.08, type: 'triangle', gain: 0.055 }),
        );
        break;
      case 'win':
        [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((freq, i) =>
          this.tone({ freq, duration: 0.26, delay: i * 0.1, type: 'triangle', gain: 0.06 }),
        );
        [523.25, 659.25, 783.99, 1046.5].forEach((freq) =>
          this.tone({ freq, duration: 0.7, delay: 0.64, type: 'sine', gain: 0.035 }),
        );
        break;
      case 'gameOver':
        [392, 329.63, 261.63, 196, 130.81].forEach((freq, i) =>
          this.tone({ freq, duration: 0.28, delay: i * 0.12, type: 'sawtooth', gain: 0.04 }),
        );
        break;
    }
  }

  playEvents(events: readonly GameEvent[]): void {
    const counts = new Map<SfxName, number>();
    const trigger = (name: SfxName): void => {
      const seen = counts.get(name) ?? 0;
      if (seen >= 2) return;
      counts.set(name, seen + 1);
      this.play(name);
    };

    for (const event of events) {
      switch (event.type) {
        case 'move':
          trigger(event.parity === 0 ? 'move0' : 'move1');
          break;
        case 'wait':
          trigger('wait');
          break;
        case 'teleport':
          trigger('teleport');
          break;
        case 'platePressed':
          trigger('plate');
          break;
        case 'inverted':
          trigger('invert');
          break;
        case 'blocked':
          trigger('blocked');
          break;
        case 'shard':
          trigger('shard');
          break;
        case 'mote':
          trigger('mote');
          break;
        case 'charge':
          trigger('charge');
          break;
        case 'exitOpen':
          trigger('exitOpen');
          break;
        case 'hurt':
          trigger('hurt');
          break;
        case 'absorbed':
          trigger('buffer');
          break;
        case 'enemyKilled':
          trigger('kill');
          break;
        case 'enemiesSpawned':
          trigger('split');
          break;
        case 'enemyFizzle':
          trigger('fizzle');
          break;
        case 'exitLocked':
          trigger('exitLocked');
          break;
        case 'floorClear':
          trigger('floorClear');
          break;
        case 'win':
          trigger('win');
          break;
        case 'gameOver':
          trigger('gameOver');
          break;
        case 'enemyMove':
          break;
      }
    }
  }
}
