import { COLORS, FONT_MONO } from './theme';

interface DriftBit {
  x: number;
  y: number;
  speed: number;
  size: number;
  parity: 0 | 1;
  alpha: number;
  phase: number;
  sway: number;
}

/** Decorative full-viewport backdrop: soft glows, a faint grid, and drifting bits. */
export class AmbientBackground {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private systemReducedMotion = false;
  private forcedReducedMotion = false;
  private reducedMotion = false;
  private bits: DriftBit[] = [];
  private width = 0;
  private height = 0;
  private dpr = 1;
  private running = false;
  private raf = 0;
  private lastTime = 0;
  private clock = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('AmbientBackground: 2D context unavailable');
    this.ctx = ctx;
    if (typeof window.matchMedia === 'function') {
      const query = window.matchMedia('(prefers-reduced-motion: reduce)');
      this.systemReducedMotion = query.matches;
      query.addEventListener?.('change', (event) => {
        this.systemReducedMotion = event.matches;
        this.syncMotion();
      });
    }
    this.reducedMotion = this.systemReducedMotion;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    if (this.reducedMotion) {
      this.draw();
    } else {
      this.start();
    }
  }

  setForcedReducedMotion(forced: boolean): void {
    if (this.forcedReducedMotion === forced) return;
    this.forcedReducedMotion = forced;
    this.syncMotion();
  }

  private syncMotion(): void {
    const reduced = this.systemReducedMotion || this.forcedReducedMotion;
    if (reduced === this.reducedMotion) return;
    this.reducedMotion = reduced;
    if (reduced) {
      this.stop();
      this.draw();
    } else {
      this.start();
    }
  }

  private start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private resize(): void {
    this.width = Math.max(1, window.innerWidth);
    this.height = Math.max(1, window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.seedBits();
    if (this.reducedMotion) this.draw();
  }

  private seedBits(): void {
    const count = Math.max(14, Math.min(44, Math.floor((this.width * this.height) / 48000)));
    this.bits = Array.from({ length: count }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      speed: 5 + Math.random() * 12,
      size: 10 + Math.random() * 14,
      parity: Math.random() < 0.5 ? 0 : 1,
      alpha: 0.05 + Math.random() * 0.1,
      phase: Math.random() * Math.PI * 2,
      sway: 8 + Math.random() * 16,
    }));
  }

  private readonly frame = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.clock += dt;
    for (const bit of this.bits) {
      bit.y -= bit.speed * dt;
      if (bit.y < -24) {
        bit.y = this.height + 24;
        bit.x = Math.random() * this.width;
      }
    }
    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  private draw(): void {
    const { ctx, width, height, dpr, clock } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const radius = Math.max(width, height) * 0.62;
    const zeroX = width * 0.16 + Math.sin(clock * 0.08) * width * 0.03;
    const zeroY = height * 0.2 + Math.cos(clock * 0.06) * height * 0.03;
    const zeroGlow = ctx.createRadialGradient(zeroX, zeroY, 0, zeroX, zeroY, radius);
    zeroGlow.addColorStop(0, 'rgba(63, 242, 210, 0.11)');
    zeroGlow.addColorStop(0.45, 'rgba(63, 242, 210, 0.035)');
    zeroGlow.addColorStop(1, 'rgba(63, 242, 210, 0)');
    ctx.fillStyle = zeroGlow;
    ctx.fillRect(0, 0, width, height);

    const oneX = width * 0.86 + Math.cos(clock * 0.07) * width * 0.03;
    const oneY = height * 0.8 + Math.sin(clock * 0.05) * height * 0.03;
    const oneGlow = ctx.createRadialGradient(oneX, oneY, 0, oneX, oneY, radius);
    oneGlow.addColorStop(0, 'rgba(255, 180, 84, 0.1)');
    oneGlow.addColorStop(0.45, 'rgba(255, 180, 84, 0.03)');
    oneGlow.addColorStop(1, 'rgba(255, 180, 84, 0)');
    ctx.fillStyle = oneGlow;
    ctx.fillRect(0, 0, width, height);

    const step = 76;
    const offset = (clock * 2) % step;
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(126, 160, 220, 0.035)';
    ctx.beginPath();
    for (let x = -step + offset; x < width + step; x += step) {
      const px = Math.round(x) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
    }
    for (let y = -step + offset; y < height + step; y += step) {
      const py = Math.round(y) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
    }
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const bit of this.bits) {
      const x = bit.x + Math.sin(clock * 0.35 + bit.phase) * bit.sway;
      ctx.font = `600 ${bit.size}px ${FONT_MONO}`;
      ctx.fillStyle =
        bit.parity === 0 ? `rgba(${COLORS.zeroRgb}, ${bit.alpha})` : `rgba(${COLORS.oneRgb}, ${bit.alpha})`;
      ctx.fillText(bit.parity === 0 ? '0' : '1', x, bit.y);
    }
  }
}
