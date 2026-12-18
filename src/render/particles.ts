export interface Particle {
  kind: 'dot' | 'ring' | 'text';
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  text?: string;
}

export interface BurstOptions {
  speed?: number;
  size?: number;
  life?: number;
  colors?: string[];
  drag?: number;
  gravity?: number;
}

export interface RingOptions {
  size?: number;
  life?: number;
}

export interface TextOptions {
  size?: number;
  life?: number;
  rise?: number;
}

/** Lightweight particle field. Coordinates are in tile units so drawing scales with the board. */
export class ParticleSystem {
  readonly items: Particle[] = [];

  clear(): void {
    this.items.length = 0;
  }

  burst(x: number, y: number, color: string, count = 10, options: BurstOptions = {}): void {
    const speed = options.speed ?? 3.2;
    const size = options.size ?? 0.07;
    const life = options.life ?? 0.55;
    const drag = options.drag ?? 2.4;
    const gravity = options.gravity ?? 0;
    const colors = options.colors ?? [color];
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * (0.35 + Math.random() * 0.85);
      const particleLife = life * (0.65 + Math.random() * 0.6);
      this.items.push({
        kind: 'dot',
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        drag,
        gravity,
        life: particleLife,
        maxLife: particleLife,
        size: size * (0.6 + Math.random() * 0.8),
        color: colors[Math.floor(Math.random() * colors.length)]!,
      });
    }
  }

  ring(x: number, y: number, color: string, options: RingOptions = {}): void {
    const life = options.life ?? 0.45;
    this.items.push({
      kind: 'ring',
      x,
      y,
      vx: 0,
      vy: 0,
      drag: 0,
      gravity: 0,
      life,
      maxLife: life,
      size: options.size ?? 1,
      color,
    });
  }

  text(x: number, y: number, text: string, color: string, options: TextOptions = {}): void {
    const life = options.life ?? 0.95;
    const rise = options.rise ?? 0.9;
    this.items.push({
      kind: 'text',
      x,
      y,
      vx: 0,
      vy: -rise / life,
      drag: 0,
      gravity: 0,
      life,
      maxLife: life,
      size: options.size ?? 0.27,
      color,
      text,
    });
  }

  update(dt: number): void {
    for (const particle of this.items) {
      if (particle.life <= 0) continue;
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += particle.gravity * dt;
      if (particle.drag > 0) {
        const factor = Math.exp(-particle.drag * dt);
        particle.vx *= factor;
        particle.vy *= factor;
      }
    }
    for (let i = this.items.length - 1; i >= 0; i -= 1) {
      if (this.items[i]!.life <= 0) this.items.splice(i, 1);
    }
  }
}
