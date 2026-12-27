import { t, type Language } from '../content/strings';
import { CARDINALS, DIR_VECTORS, idx, manhattan } from '../core/grid';
import { flip, hasLineOfSight, previewMove } from '../core/rules';
import type { SectorTheme } from '../core/sector-theme';
import { runTheme } from '../core/trials';
import type { Enemy, FloorState, GameEvent, Item, Parity, Pos, RunState, Tile } from '../core/types';
import { ParticleSystem } from './particles';
import { COLORS, FONT_DISPLAY, FONT_MONO, parityAlpha, parityColor } from './theme';

interface Geometry {
  cell: number;
  ox: number;
  oy: number;
}

interface Vec {
  x: number;
  y: number;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function chamferRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  cut: number,
): void {
  const c = Math.max(0, Math.min(cut, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'center',
  baseline: CanvasTextBaseline = 'middle',
): void {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  ctx.fillText(text, x, y);
}

function floorKey(state: RunState): string {
  return `${state.mode}:${state.seed}:${state.floor.index}`;
}

/** Canvas 2D board renderer with smooth movement, particles, and screen shake. */
export class Renderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly wrap: HTMLElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly particles = new ParticleSystem();
  private readonly resizeObserver: ResizeObserver;
  private systemReducedMotion = false;
  private forcedReducedMotion = false;
  private reducedMotion = false;
  private language: Language = 'zh';

  private state: RunState | null = null;
  private key = '';
  private dpr = 1;
  private width = 0;
  private height = 0;
  private geom: Geometry = { cell: 40, ox: 0, oy: 0 };
  private raf = 0;
  private running = false;
  private lastTime = 0;
  private clock = 0;
  private playerV: Vec = { x: 0, y: 0 };
  private readonly enemyV = new Map<number, Vec>();
  private shake = 0;
  private intro = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const wrap = canvas.parentElement;
    if (!wrap) throw new Error('Renderer: canvas needs a parent element');
    this.wrap = wrap;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Renderer: 2D context unavailable');
    this.ctx = ctx;
    const motionQuery =
      typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.systemReducedMotion = motionQuery?.matches ?? false;
    this.reducedMotion = this.systemReducedMotion;
    motionQuery?.addEventListener?.('change', (event) => {
      this.systemReducedMotion = event.matches;
      this.reducedMotion = this.systemReducedMotion || this.forcedReducedMotion;
    });

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.wrap);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  setForcedReducedMotion(forced: boolean): void {
    this.forcedReducedMotion = forced;
    this.reducedMotion = this.systemReducedMotion || this.forcedReducedMotion;
  }

  setLanguage(lang: Language): void {
    this.language = lang;
  }

  attach(state: RunState): void {
    this.state = state;
    this.resetForFloor(state, true);
    this.resize();
    this.start();
  }

  update(state: RunState): void {
    const key = floorKey(state);
    if (key !== this.key || !this.state) {
      this.state = state;
      this.resetForFloor(state, false);
    } else {
      this.state = state;
      this.syncEnemies(state.floor);
    }
    this.start();
  }

  stop(): void {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private resetForFloor(state: RunState, initial: boolean): void {
    this.key = floorKey(state);
    this.playerV = { ...state.floor.player.pos };
    this.enemyV.clear();
    for (const enemy of state.floor.enemies) this.enemyV.set(enemy.id, { ...enemy.pos });
    this.intro = initial ? 1 : 0;
    this.shake = initial ? 0 : this.shake;
    this.particles.clear();
    this.computeGeometry(state.floor);
  }

  private syncEnemies(floor: FloorState): void {
    const alive = new Set(floor.enemies.map((enemy) => enemy.id));
    for (const id of [...this.enemyV.keys()]) {
      if (!alive.has(id)) this.enemyV.delete(id);
    }
    for (const enemy of floor.enemies) {
      if (!this.enemyV.has(enemy.id)) this.enemyV.set(enemy.id, { ...enemy.pos });
    }
  }

  private resize(): void {
    const rect = this.wrap.getBoundingClientRect();
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    if (this.state) this.computeGeometry(this.state.floor);
  }

  private computeGeometry(floor: FloorState): void {
    const pad = Math.max(8, Math.min(this.width, this.height) * 0.042);
    const inner = Math.max(40, Math.min(this.width, this.height) - pad * 2);
    const cell = inner / Math.max(floor.width, floor.height);
    this.geom = {
      cell,
      ox: (this.width - cell * floor.width) / 2,
      oy: (this.height - cell * floor.height) / 2,
    };
  }

  private readonly frame = (now: number): void => {
    if (!this.running) return;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.clock += dt;

    if (this.state) {
      const floor = this.state.floor;
      const k = 1 - Math.exp(-dt * 24);
      this.lerpVec(this.playerV, floor.player.pos, k);
      for (const enemy of floor.enemies) {
        const v = this.enemyV.get(enemy.id);
        if (v) this.lerpVec(v, enemy.pos, k);
      }
      this.intro = Math.min(1, this.intro + dt / 0.36);
    }

    this.particles.update(dt);
    this.shake *= Math.exp(-dt * 11);
    if (this.shake < 0.05) this.shake = 0;

    this.draw();
    this.raf = requestAnimationFrame(this.frame);
  };

  private lerpVec(current: Vec, target: Pos, k: number): void {
    current.x += (target.x - current.x) * k;
    current.y += (target.y - current.y) * k;
    if (Math.abs(target.x - current.x) < 0.002) current.x = target.x;
    if (Math.abs(target.y - current.y) < 0.002) current.y = target.y;
  }

  handleEvents(events: readonly GameEvent[], state: RunState): void {
    const floor = state.floor;
    for (const event of events) {
      switch (event.type) {
        case 'move': {
          this.particles.burst(event.from.x, event.from.y, parityColor(event.parity), 3, {
            speed: 1.2,
            size: 0.05,
            life: 0.26,
            drag: 3,
          });
          break;
        }
        case 'wait': {
          const pos = floor.player.pos;
          const color = parityColor(event.parity);
          this.particles.ring(pos.x, pos.y, color, { size: 0.85, life: 0.36 });
          this.particles.burst(pos.x, pos.y, color, 7, { speed: 2.3, size: 0.055, life: 0.4 });
          break;
        }
        case 'teleport': {
          const color = COLORS.portal;
          const parity = parityColor(event.parity);
          this.playerV = { ...event.to };
          this.particles.ring(event.from.x, event.from.y, color, { size: 1.05, life: 0.42 });
          this.particles.burst(event.from.x, event.from.y, color, 9, {
            speed: 2.2,
            size: 0.06,
            life: 0.4,
            colors: [color, parity],
          });
          this.particles.ring(event.to.x, event.to.y, color, { size: 1.3, life: 0.52 });
          this.particles.burst(event.to.x, event.to.y, color, 12, {
            speed: 2.8,
            size: 0.065,
            life: 0.5,
            colors: [color, parity, COLORS.white],
          });
          this.particles.text(event.to.x, event.to.y - 0.12, t(this.language, 'fx.teleport'), color, {
            size: 0.24,
            life: 0.8,
            rise: 0.45,
          });
          break;
        }
        case 'blocked': {
          if (event.dir) {
            const p = floor.player.pos;
            const v = DIR_VECTORS[event.dir];
            this.particles.text(p.x + v.dx * 0.58, p.y + v.dy * 0.58, '×', COLORS.danger, {
              size: 0.34,
              life: 0.45,
              rise: 0.12,
            });
          }
          this.shake = Math.max(this.shake, 2.6);
          break;
        }
        case 'platePressed': {
          const color = COLORS.linked;
          this.particles.ring(event.pos.x, event.pos.y, color, { size: 1.05, life: 0.46 });
          this.particles.burst(event.pos.x, event.pos.y, color, 10, {
            speed: 2.4,
            size: 0.06,
            life: 0.45,
            colors: [color, COLORS.white],
          });
          for (const opened of event.opened) {
            this.particles.ring(opened.x, opened.y, color, { size: 1.28, life: 0.56 });
            this.particles.burst(opened.x, opened.y, color, 12, {
              speed: 2.8,
              size: 0.065,
              life: 0.5,
              colors: [color, COLORS.white],
            });
          }
          const labelAt = event.opened[0] ?? event.pos;
          this.particles.text(labelAt.x, labelAt.y - 0.18, t(this.language, 'fx.linked'), color, {
            size: 0.24,
            life: 0.85,
            rise: 0.45,
          });
          this.shake = Math.max(this.shake, 2.2);
          break;
        }
        case 'inverted': {
          const color = COLORS.mirror;
          this.particles.ring(event.pos.x, event.pos.y, color, { size: 0.95, life: 0.42 });
          this.particles.burst(event.pos.x, event.pos.y, color, 9, {
            speed: 2.6,
            size: 0.06,
            life: 0.45,
            colors: [color, parityColor(event.parity)],
          });
          this.particles.text(event.pos.x, event.pos.y - 0.1, t(this.language, 'fx.mirror'), color, {
            size: 0.24,
            life: 0.75,
            rise: 0.4,
          });
          break;
        }
        case 'shard': {
          this.particles.burst(event.pos.x, event.pos.y, COLORS.shard, 16, {
            speed: 3.6,
            size: 0.075,
            life: 0.6,
            colors: [COLORS.shard, COLORS.zero],
          });
          this.particles.ring(event.pos.x, event.pos.y, COLORS.shard, { size: 1.15, life: 0.5 });
          this.particles.text(event.pos.x, event.pos.y - 0.12, `+${event.value}`, COLORS.shard, {
            size: 0.26,
          });
          break;
        }
        case 'mote': {
          this.particles.burst(event.pos.x, event.pos.y, COLORS.mote, 7, {
            speed: 2.4,
            size: 0.055,
            life: 0.45,
            colors: [COLORS.mote, '#d9e5ff'],
          });
          this.particles.text(event.pos.x, event.pos.y - 0.08, `+${event.value}`, COLORS.mote, {
            size: 0.24,
            life: 0.75,
          });
          break;
        }
        case 'charge': {
          const tile = floor.tiles[idx(floor.width, event.pos.x, event.pos.y)];
          const parity = tile?.parity ?? 0;
          const color = parityColor(parity);
          this.particles.burst(event.pos.x, event.pos.y, color, 10, { speed: 2.8, size: 0.065, life: 0.5 });
          this.particles.ring(event.pos.x, event.pos.y, color, { size: 1, life: 0.45 });
          this.particles.text(event.pos.x, event.pos.y - 0.1, `+${event.value}`, color, { size: 0.25 });
          break;
        }
        case 'exitOpen': {
          this.particles.ring(floor.exit.x, floor.exit.y, COLORS.exit, { size: 1.7, life: 0.65 });
          this.particles.burst(floor.exit.x, floor.exit.y, COLORS.exit, 18, {
            speed: 3.8,
            size: 0.07,
            life: 0.65,
          });
          this.particles.text(
            floor.exit.x,
            floor.exit.y - 0.7,
            t(this.language, 'fx.exitOpen'),
            COLORS.exit,
            {
              size: 0.24,
              life: 1.2,
              rise: 0.32,
            },
          );
          break;
        }
        case 'hurt': {
          this.particles.burst(event.pos.x, event.pos.y, COLORS.danger, 14, {
            speed: 4,
            size: 0.085,
            life: 0.55,
            colors: [COLORS.danger, '#ffb3c4'],
          });
          this.particles.text(event.pos.x, event.pos.y - 0.1, `-${event.amount}`, COLORS.danger, {
            size: 0.34,
            life: 0.72,
            rise: 0.55,
          });
          this.shake = Math.max(this.shake, event.source === 'static' ? 9 : 8);
          break;
        }
        case 'absorbed': {
          this.particles.ring(event.pos.x, event.pos.y, COLORS.zero, { size: 0.95, life: 0.45 });
          this.particles.burst(event.pos.x, event.pos.y, COLORS.zero, 8, {
            speed: 2.2,
            size: 0.055,
            life: 0.45,
            colors: [COLORS.zero, COLORS.white],
          });
          this.particles.text(event.pos.x, event.pos.y - 0.1, t(this.language, 'fx.buffer'), COLORS.zero, {
            size: 0.24,
            life: 0.75,
            rise: 0.42,
          });
          break;
        }
        case 'enemyKilled': {
          const color = parityColor(event.parity);
          this.particles.burst(event.pos.x, event.pos.y, color, 20, {
            speed: 4.2,
            size: 0.08,
            life: 0.6,
            colors: [color, COLORS.danger, COLORS.white],
          });
          this.particles.ring(event.pos.x, event.pos.y, color, { size: 1.2, life: 0.5 });
          this.particles.text(event.pos.x, event.pos.y - 0.25, t(this.language, 'fx.kill'), color, {
            size: 0.26,
          });
          this.shake = Math.max(this.shake, 5);
          break;
        }
        case 'enemiesSpawned': {
          this.particles.ring(event.from.x, event.from.y, COLORS.danger, { size: 1.35, life: 0.5 });
          this.particles.burst(event.from.x, event.from.y, COLORS.danger, 12, {
            speed: 3.4,
            size: 0.07,
            life: 0.55,
            colors: [COLORS.danger, COLORS.one, COLORS.zero],
          });
          for (const child of event.spawned) {
            const color = parityColor(child.parity);
            this.particles.ring(child.pos.x, child.pos.y, color, { size: 0.8, life: 0.45 });
            this.particles.burst(child.pos.x, child.pos.y, color, 8, {
              speed: 2.6,
              size: 0.06,
              life: 0.45,
            });
          }
          this.particles.text(
            event.from.x,
            event.from.y + 0.18,
            event.spawned.length > 0 ? t(this.language, 'fx.split') : t(this.language, 'fx.fizzle'),
            event.spawned.length > 0 ? '#ffd3dd' : COLORS.muted,
            { size: 0.25, life: 0.9, rise: 0.55 },
          );
          this.shake = Math.max(this.shake, event.spawned.length > 0 ? 6 : 3);
          break;
        }
        case 'enemyFizzle': {
          const enemy = floor.enemies.find((e) => e.id === event.enemyId);
          const color = enemy ? parityColor(enemy.parity) : COLORS.muted;
          this.particles.ring(event.pos.x, event.pos.y, color, { size: 0.55, life: 0.3 });
          this.particles.text(event.pos.x, event.pos.y - 0.02, t(this.language, 'fx.block'), COLORS.muted, {
            size: 0.19,
            life: 0.62,
            rise: 0.35,
          });
          break;
        }
        case 'floorClear': {
          this.particles.burst(floor.exit.x, floor.exit.y, COLORS.exit, 26, {
            speed: 4.4,
            size: 0.08,
            life: 0.7,
            colors: [COLORS.exit, COLORS.white, COLORS.zero],
          });
          this.particles.ring(floor.exit.x, floor.exit.y, COLORS.exit, { size: 1.9, life: 0.7 });
          this.shake = Math.max(this.shake, 3);
          break;
        }
        case 'win': {
          const pos = floor.player.pos;
          this.particles.burst(pos.x, pos.y, COLORS.exit, 30, {
            speed: 4.8,
            size: 0.085,
            life: 0.8,
            colors: [COLORS.exit, COLORS.white, COLORS.zero, COLORS.one],
          });
          this.particles.ring(pos.x, pos.y, COLORS.exit, { size: 2.1, life: 0.8 });
          this.shake = Math.max(this.shake, 3);
          break;
        }
        case 'gameOver': {
          const pos = floor.player.pos;
          this.particles.burst(pos.x, pos.y, COLORS.danger, 26, {
            speed: 4.4,
            size: 0.09,
            life: 0.75,
            colors: [COLORS.danger, '#ffb3c4', COLORS.white],
          });
          this.particles.ring(pos.x, pos.y, COLORS.danger, { size: 1.8, life: 0.7 });
          this.shake = Math.max(this.shake, 14);
          break;
        }
        default:
          break;
      }
    }
  }

  private draw(): void {
    const { ctx, width, height, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const state = this.state;
    if (!state) return;
    const floor = state.floor;
    const g = this.geom;
    const t = this.clock;

    const shakeAmt = this.reducedMotion ? 0 : this.shake;
    ctx.save();
    if (shakeAmt > 0.05) {
      ctx.translate((Math.random() * 2 - 1) * shakeAmt, (Math.random() * 2 - 1) * shakeAmt);
    }

    const boardX = g.ox;
    const boardY = g.oy;
    const boardW = floor.width * g.cell;
    const boardH = floor.height * g.cell;
    const nextParity = flip(floor.player.parity);
    const framePad = Math.max(6, g.cell * 0.22);
    const theme = runTheme(state);

    // Frame plate tinted by the sector palette, with accent corner braces.
    const plateX = boardX - framePad;
    const plateY = boardY - framePad;
    const plateW = boardW + framePad * 2;
    const plateH = boardH + framePad * 2;
    const plateRadius = Math.max(14, g.cell * 0.42);
    roundRectPath(ctx, plateX, plateY, plateW, plateH, plateRadius);
    const plate = ctx.createLinearGradient(boardX, plateY, boardX, boardY + boardH + framePad);
    plate.addColorStop(0, theme.frameTop);
    plate.addColorStop(1, theme.frameBottom);
    ctx.fillStyle = plate;
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = `rgba(${theme.accentRgb}, 0.42)`;
    ctx.stroke();
    this.drawFrameBraces(ctx, theme, plateX, plateY, plateW, plateH, plateRadius);

    // Board content, clipped to a rounded square.
    ctx.save();
    const boardRadius = Math.max(10, g.cell * 0.3);
    roundRectPath(ctx, boardX, boardY, boardW, boardH, boardRadius);
    ctx.clip();
    ctx.fillStyle = theme.backdrop;
    ctx.fillRect(boardX, boardY, boardW, boardH);
    this.drawBackdropTexture(ctx, theme, boardX, boardY, boardW, boardH);

    for (let y = 0; y < floor.height; y += 1) {
      for (let x = 0; x < floor.width; x += 1) {
        const tile = floor.tiles[y * floor.width + x]!;
        if (tile.type === 'void') continue;
        this.drawTile(ctx, theme, floor, tile, x, y, nextParity, t);
      }
    }

    if (state.phase === 'playing') this.drawHints(ctx, floor, nextParity, t);

    for (const item of floor.items) {
      if (!item.collected) this.drawItem(ctx, item, t);
    }

    for (const enemy of floor.enemies) {
      this.drawEnemy(ctx, floor, enemy, nextParity, t);
    }

    this.drawPlayer(ctx, floor.player.parity, t);

    if (this.intro < 1) {
      const fade = (1 - this.intro) * (1 - this.intro);
      ctx.save();
      ctx.globalAlpha = fade * 0.88;
      ctx.fillStyle = theme.backdrop;
      ctx.fillRect(boardX, boardY, boardW, boardH);
      ctx.restore();
    }
    ctx.restore();

    this.drawParticles(ctx);
    ctx.restore();
  }

  private drawFrameBraces(
    ctx: CanvasRenderingContext2D,
    theme: SectorTheme,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
  ): void {
    const { cell } = this.geom;
    const r = Math.min(radius, w / 2, h / 2);
    const arm = Math.max(7, cell * 0.38);
    ctx.save();
    ctx.strokeStyle = `rgba(${theme.accentRgb}, 0.9)`;
    ctx.lineWidth = Math.max(1.8, cell * 0.052);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + r + arm, y);
    ctx.lineTo(x + r, y);
    ctx.arc(x + r, y + r, r, -Math.PI / 2, -Math.PI, true);
    ctx.lineTo(x, y + r + arm);
    ctx.moveTo(x + w - r - arm, y);
    ctx.lineTo(x + w - r, y);
    ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
    ctx.lineTo(x + w, y + r + arm);
    ctx.moveTo(x + w, y + h - r - arm);
    ctx.lineTo(x + w, y + h - r);
    ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
    ctx.lineTo(x + w - r - arm, y + h);
    ctx.moveTo(x + r + arm, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
    ctx.lineTo(x, y + h - r - arm);
    ctx.stroke();
    ctx.restore();
  }

  /** Sector palette wash plus a procedural backdrop texture drawn behind the tiles. */
  private drawBackdropTexture(
    ctx: CanvasRenderingContext2D,
    theme: SectorTheme,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const { cell } = this.geom;
    const accent = (alpha: number): string => `rgba(${theme.accentRgb}, ${alpha})`;

    const glow = ctx.createRadialGradient(
      x + w * 0.16,
      y + h * 0.06,
      0,
      x + w * 0.16,
      y + h * 0.06,
      w * 1.02,
    );
    glow.addColorStop(0, accent(0.17));
    glow.addColorStop(0.5, accent(0.05));
    glow.addColorStop(1, accent(0));
    ctx.fillStyle = glow;
    ctx.fillRect(x, y, w, h);

    const depth = ctx.createRadialGradient(x + w / 2, y + h / 2, w * 0.32, x + w / 2, y + h / 2, w * 0.8);
    depth.addColorStop(0, 'rgba(0, 0, 0, 0)');
    depth.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
    ctx.fillStyle = depth;
    ctx.fillRect(x, y, w, h);

    ctx.save();
    ctx.fillStyle = accent(0.17);
    ctx.lineWidth = 1;
    if (theme.texture === 'dots') {
      const step = cell * 0.5;
      const dot = Math.max(0.7, cell * 0.022);
      for (let py = y + step / 2; py < y + h; py += step) {
        for (let px = x + step / 2; px < x + w; px += step) {
          ctx.beginPath();
          ctx.arc(px, py, dot, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (theme.texture === 'diagonal') {
      const step = cell * 0.55;
      ctx.strokeStyle = accent(0.13);
      ctx.beginPath();
      for (let d = -h; d < w + h; d += step) {
        ctx.moveTo(x + d, y);
        ctx.lineTo(x + d + h, y + h);
      }
      ctx.stroke();
    } else if (theme.texture === 'lattice') {
      const step = cell * 0.8;
      ctx.strokeStyle = accent(0.095);
      ctx.beginPath();
      for (let d = -h; d < w + h; d += step) {
        ctx.moveTo(x + d, y);
        ctx.lineTo(x + d + h, y + h);
        ctx.moveTo(x + d, y + h);
        ctx.lineTo(x + d + h, y);
      }
      ctx.stroke();
    } else {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const step = cell * 0.95;
      ctx.strokeStyle = accent(0.15);
      for (let radius = step; radius < Math.max(w, h) * 0.78; radius += step) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  private drawTile(
    ctx: CanvasRenderingContext2D,
    theme: SectorTheme,
    floor: FloorState,
    tile: Tile,
    x: number,
    y: number,
    nextParity: Parity,
    t: number,
  ): void {
    const { cell, ox, oy } = this.geom;
    const px = ox + x * cell;
    const py = oy + y * cell;
    const inset = cell * 0.07;

    switch (tile.type) {
      case 'wall': {
        roundRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.14);
        ctx.fillStyle = theme.wallFill;
        ctx.fill();
        ctx.lineWidth = Math.max(1, cell * 0.024);
        ctx.strokeStyle = theme.wallEdge;
        ctx.stroke();
        ctx.strokeStyle = theme.wallHighlight;
        ctx.lineWidth = Math.max(1, cell * 0.02);
        ctx.beginPath();
        ctx.moveTo(px + inset + cell * 0.16, py + inset + Math.max(1.5, cell * 0.055));
        ctx.lineTo(px + cell - inset - cell * 0.16, py + inset + Math.max(1.5, cell * 0.055));
        ctx.stroke();
        break;
      }
      case 'floor': {
        const base = (x + y) % 2 === 0 ? 0.028 : 0.074;
        roundRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.12);
        ctx.fillStyle = `rgba(${theme.floorRgb}, ${base})`;
        ctx.fill();
        break;
      }
      case 'gate': {
        this.drawGate(ctx, tile, px, py, nextParity, t);
        break;
      }
      case 'static': {
        this.drawStatic(ctx, tile, px, py, nextParity, t);
        break;
      }
      case 'capacitor': {
        this.drawCapacitor(ctx, tile, px, py, nextParity, t);
        break;
      }
      case 'portal': {
        this.drawPortal(ctx, tile, px, py, nextParity, t);
        break;
      }
      case 'plate': {
        this.drawPlate(ctx, tile, px, py, t);
        break;
      }
      case 'inverter': {
        this.drawMirror(ctx, px, py, t);
        break;
      }
      case 'shutter': {
        this.drawShutter(ctx, tile, px, py, t);
        break;
      }
      case 'exit': {
        this.drawExit(ctx, floor.exitOpen, px, py, t);
        break;
      }
      default:
        break;
    }
  }

  private drawGate(
    ctx: CanvasRenderingContext2D,
    tile: Tile,
    px: number,
    py: number,
    nextParity: Parity,
    t: number,
  ): void {
    const { cell } = this.geom;
    const parity = tile.parity ?? 0;
    const armed = parity === nextParity;
    const inset = cell * 0.105;
    const cx = px + cell / 2;
    const cy = py + cell / 2;

    // Shape code: parity 0 is a round hatch, parity 1 is a chamfered door.
    ctx.save();
    if (armed) {
      ctx.shadowColor = parityAlpha(parity, 0.65);
      ctx.shadowBlur = cell * 0.28 * (this.reducedMotion ? 0.6 : 0.85 + 0.15 * Math.sin(t * 3));
    }
    ctx.fillStyle = parityAlpha(parity, armed ? 0.13 : 0.045);
    ctx.lineWidth = Math.max(1.6, cell * 0.045);
    ctx.strokeStyle = parityAlpha(parity, armed ? 0.95 : 0.5);
    if (parity === 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.42, 0, Math.PI * 2);
    } else {
      chamferRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.24);
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Seam marks: horizontal hatch bars for parity 0, vertical door ticks for parity 1.
    ctx.strokeStyle = parityAlpha(parity, armed ? 0.7 : 0.32);
    ctx.lineWidth = Math.max(1, cell * 0.028);
    ctx.beginPath();
    if (parity === 0) {
      ctx.moveTo(px + inset * 1.35, cy);
      ctx.lineTo(px + inset * 2.05, cy);
      ctx.moveTo(px + cell - inset * 1.35, cy);
      ctx.lineTo(px + cell - inset * 2.05, cy);
    } else {
      ctx.moveTo(cx, py + inset * 1.35);
      ctx.lineTo(cx, py + inset * 2.05);
      ctx.moveTo(cx, py + cell - inset * 1.35);
      ctx.lineTo(cx, py + cell - inset * 2.05);
    }
    ctx.stroke();

    drawText(
      ctx,
      String(parity),
      cx,
      cy + cell * 0.02,
      `700 ${Math.round(cell * 0.4)}px ${FONT_DISPLAY}`,
      parityAlpha(parity, armed ? 1 : 0.62),
    );
  }

  private drawStatic(
    ctx: CanvasRenderingContext2D,
    tile: Tile,
    px: number,
    py: number,
    nextParity: Parity,
    t: number,
  ): void {
    const { cell } = this.geom;
    const parity = tile.parity ?? 0;
    const armed = parity === nextParity;
    const inset = cell * 0.105;

    // Shape code: parity 0 keeps rounded corners with "/" stripes; parity 1 is chamfered with "\" stripes.
    const traceFrame = (): void => {
      if (parity === 0) {
        roundRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.16);
      } else {
        chamferRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.24);
      }
    };

    traceFrame();
    ctx.fillStyle = '#0b1222';
    ctx.fill();

    ctx.save();
    traceFrame();
    ctx.clip();
    ctx.strokeStyle = parityAlpha(parity, armed ? 0.4 : 0.22);
    ctx.lineWidth = Math.max(2.4, cell * 0.075);
    ctx.beginPath();
    for (let k = -2; k <= 5; k += 1) {
      const offset = k * cell * 0.26;
      if (parity === 0) {
        ctx.moveTo(px + offset, py + cell);
        ctx.lineTo(px + offset + cell, py);
      } else {
        ctx.moveTo(px + offset, py);
        ctx.lineTo(px + offset + cell, py + cell);
      }
    }
    ctx.stroke();
    ctx.restore();

    ctx.save();
    if (armed) {
      ctx.shadowColor = `rgba(${COLORS.dangerRgb}, 0.7)`;
      ctx.shadowBlur = cell * 0.3 * (this.reducedMotion ? 0.6 : 0.85 + 0.15 * Math.sin(t * 5));
    }
    traceFrame();
    ctx.lineWidth = Math.max(1.6, cell * 0.045);
    ctx.strokeStyle = armed ? `rgba(${COLORS.dangerRgb}, 0.95)` : parityAlpha(parity, 0.42);
    ctx.stroke();
    ctx.restore();

    drawText(
      ctx,
      String(parity),
      px + cell / 2,
      py + cell / 2 + cell * 0.02,
      `700 ${Math.round(cell * 0.4)}px ${FONT_DISPLAY}`,
      armed ? '#ffdfe6' : parityAlpha(parity, 0.62),
    );

    if (armed) {
      drawText(
        ctx,
        '-1',
        px + cell - inset * 1.1,
        py + inset * 1.12,
        `700 ${Math.round(cell * 0.2)}px ${FONT_MONO}`,
        COLORS.danger,
        'right',
        'top',
      );
    }
  }

  private drawCapacitor(
    ctx: CanvasRenderingContext2D,
    tile: Tile,
    px: number,
    py: number,
    nextParity: Parity,
    t: number,
  ): void {
    const { cell } = this.geom;
    const parity = tile.parity ?? 0;
    const cx = px + cell / 2;
    const cy = py + cell / 2;
    const r = parity === 0 ? cell * 0.24 : cell * 0.2;

    if (tile.spent) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(133, 149, 180, 0.28)';
      ctx.lineWidth = Math.max(1.2, cell * 0.028);
      const s = r * 0.55;
      if (parity === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, s, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-s, -s, s * 2, s * 2);
        ctx.rotate(-Math.PI / 4);
      }
      ctx.beginPath();
      ctx.moveTo(-s * 0.9, s * 0.9);
      ctx.lineTo(s * 0.9, -s * 0.9);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Shape code: parity 0 is a round cell, parity 1 is a diamond.
    const armed = parity === nextParity;
    ctx.save();
    ctx.translate(cx, cy);
    if (armed) {
      ctx.shadowColor = parityAlpha(parity, 0.75);
      ctx.shadowBlur = cell * 0.3 * (this.reducedMotion ? 0.6 : 0.85 + 0.15 * Math.sin(t * 4));
    }
    ctx.fillStyle = parityAlpha(parity, armed ? 0.26 : 0.09);
    ctx.lineWidth = Math.max(1.4, cell * 0.04);
    ctx.strokeStyle = parityAlpha(parity, armed ? 1 : 0.62);
    if (parity === 0) {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.strokeRect(-r, -r, r * 2, r * 2);
    }
    ctx.restore();

    drawText(
      ctx,
      String(parity),
      cx,
      cy + cell * 0.01,
      `700 ${Math.round(cell * 0.25)}px ${FONT_DISPLAY}`,
      parityAlpha(parity, armed ? 1 : 0.72),
    );
    if (armed) {
      drawText(
        ctx,
        '+',
        px + cell * 0.82,
        py + cell * 0.2,
        `700 ${Math.round(cell * 0.22)}px ${FONT_MONO}`,
        parityColor(parity),
      );
    }
  }

  private drawPortal(
    ctx: CanvasRenderingContext2D,
    tile: Tile,
    px: number,
    py: number,
    nextParity: Parity,
    t: number,
  ): void {
    const { cell } = this.geom;
    const cx = px + cell / 2;
    const cy = py + cell / 2;
    const inset = cell * 0.105;
    const isEntry = tile.role === 'entry';
    const parity = tile.parity ?? 0;
    const armed = isEntry && parity === nextParity;
    const spin = this.reducedMotion ? 0 : t * 1.5;

    ctx.save();
    if (armed) {
      ctx.shadowColor = `rgba(${COLORS.portalRgb}, 0.78)`;
      ctx.shadowBlur = cell * 0.3 * (this.reducedMotion ? 0.6 : 0.85 + 0.15 * Math.sin(t * 4));
    }
    ctx.fillStyle = `rgba(${COLORS.portalRgb}, ${armed ? 0.2 : 0.07})`;
    ctx.lineWidth = Math.max(1.5, cell * 0.042);
    ctx.strokeStyle = `rgba(${COLORS.portalRgb}, ${armed ? 0.98 : 0.72})`;
    if (isEntry) {
      // Shape code: entry silhouettes follow parity (round 0 / chamfered 1), like gates.
      if (parity === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.42, 0, Math.PI * 2);
      } else {
        chamferRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.24);
      }
      ctx.fill();
      ctx.stroke();
    } else {
      // Exit: dashed ring with outward chevrons and no parity digit.
      ctx.setLineDash([Math.max(2.5, cell * 0.09), Math.max(2, cell * 0.07)]);
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    if (isEntry) {
      // Swirling arcs hint at the inward pull.
      ctx.save();
      ctx.strokeStyle = `rgba(${COLORS.portalRgb}, ${armed ? 0.9 : 0.52})`;
      ctx.lineWidth = Math.max(1.2, cell * 0.034);
      ctx.lineCap = 'round';
      for (let i = 0; i < 2; i += 1) {
        const start = spin + i * Math.PI;
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.29, start, start + Math.PI * 0.62);
        ctx.stroke();
      }
      ctx.restore();

      drawText(
        ctx,
        String(parity),
        cx,
        cy + cell * 0.02,
        `700 ${Math.round(cell * 0.36)}px ${FONT_DISPLAY}`,
        parityAlpha(parity, armed ? 1 : 0.75),
      );
    } else {
      // Outward chevrons: the exit door pushes travellers away from the ring.
      ctx.save();
      ctx.strokeStyle = `rgba(${COLORS.portalRgb}, 0.86)`;
      ctx.lineWidth = Math.max(1.2, cell * 0.034);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const inner = cell * 0.16;
      const outer = cell * 0.3;
      const tip = cell * 0.075;
      const baseAngle = this.reducedMotion ? Math.PI / 4 : spin * 0.3;
      for (let i = 0; i < 4; i += 1) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(baseAngle + (Math.PI / 2) * i);
        ctx.beginPath();
        ctx.moveTo(inner, 0);
        ctx.lineTo(outer, 0);
        ctx.moveTo(outer - tip * 0.9, -tip);
        ctx.lineTo(outer, 0);
        ctx.lineTo(outer - tip * 0.9, tip);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      ctx.fillStyle = COLORS.portal;
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.065, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pair pips on the lower rim: one dot for pair 1, two for pair 2.
    const pairId = Math.max(1, Math.min(3, tile.pairId ?? 1));
    ctx.fillStyle = `rgba(${COLORS.portalRgb}, 0.92)`;
    for (let i = 0; i < pairId; i += 1) {
      const dotX = cx + (i - (pairId - 1) / 2) * cell * 0.12;
      const dotY = py + cell * 0.9;
      ctx.beginPath();
      ctx.arc(dotX, dotY, cell * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawPlate(ctx: CanvasRenderingContext2D, tile: Tile, px: number, py: number, t: number): void {
    const { cell } = this.geom;
    const cx = px + cell / 2;
    const cy = py + cell / 2;
    const inset = cell * 0.1;
    const pressed = tile.pressed === true;
    const linkId = tile.linkId ?? 1;

    ctx.save();
    if (pressed) {
      ctx.shadowColor = `rgba(${COLORS.linkedRgb}, 0.72)`;
      ctx.shadowBlur = cell * 0.26 * (this.reducedMotion ? 0.6 : 0.9 + 0.1 * Math.sin(t * 3));
    }
    roundRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.16);
    ctx.fillStyle = `rgba(${COLORS.linkedRgb}, ${pressed ? 0.16 : 0.05})`;
    ctx.fill();
    ctx.lineWidth = Math.max(1.4, cell * 0.04);
    ctx.strokeStyle = `rgba(${COLORS.linkedRgb}, ${pressed ? 0.95 : 0.5})`;
    ctx.stroke();
    ctx.restore();

    const padInset = cell * 0.25;
    roundRectPath(ctx, px + padInset, py + padInset, cell - padInset * 2, cell - padInset * 2, cell * 0.1);
    ctx.fillStyle = pressed ? `rgba(${COLORS.linkedRgb}, 0.28)` : 'rgba(6, 11, 22, 0.55)';
    ctx.fill();
    ctx.lineWidth = Math.max(1.1, cell * 0.028);
    ctx.strokeStyle = `rgba(${COLORS.linkedRgb}, ${pressed ? 0.92 : 0.38})`;
    ctx.stroke();

    // Downward chevron marks the pad as pressable; it brightens once pressed.
    const chevronY = py + cell * 0.135;
    ctx.strokeStyle = `rgba(${COLORS.linkedRgb}, ${pressed ? 1 : 0.62})`;
    ctx.lineWidth = Math.max(1.2, cell * 0.034);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - cell * 0.08, chevronY);
    ctx.lineTo(cx, chevronY + cell * 0.06);
    ctx.lineTo(cx + cell * 0.08, chevronY);
    ctx.stroke();

    drawText(
      ctx,
      String(linkId),
      cx,
      cy + cell * 0.1,
      `700 ${Math.round(cell * 0.27)}px ${FONT_DISPLAY}`,
      `rgba(${COLORS.linkedRgb}, ${pressed ? 1 : 0.8})`,
    );
  }

  private drawShutter(ctx: CanvasRenderingContext2D, tile: Tile, px: number, py: number, t: number): void {
    const { cell } = this.geom;
    const cx = px + cell / 2;
    const cy = py + cell / 2;
    const inset = cell * 0.1;
    const open = tile.open === true;
    const linkId = tile.linkId ?? 1;

    ctx.save();
    if (!open) {
      ctx.shadowColor = `rgba(${COLORS.linkedRgb}, 0.45)`;
      ctx.shadowBlur = cell * 0.22 * (this.reducedMotion ? 0.6 : 0.85 + 0.15 * Math.sin(t * 3.4));
    }
    roundRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.14);
    ctx.fillStyle = open ? 'rgba(6, 11, 22, 0.35)' : 'rgba(8, 14, 26, 0.94)';
    ctx.fill();
    ctx.lineWidth = Math.max(1.5, cell * 0.042);
    ctx.strokeStyle = `rgba(${COLORS.linkedRgb}, ${open ? 0.5 : 0.8})`;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.lineCap = 'round';
    if (open) {
      // Retracted slats: two short stubs at the top and bottom edges leave the middle clear.
      ctx.strokeStyle = `rgba(${COLORS.linkedRgb}, 0.7)`;
      ctx.lineWidth = Math.max(1.6, cell * 0.05);
      for (const edgeY of [py + inset + cell * 0.12, py + cell - inset - cell * 0.12]) {
        ctx.beginPath();
        ctx.moveTo(px + inset + cell * 0.22, edgeY);
        ctx.lineTo(px + cell - inset - cell * 0.22, edgeY);
        ctx.stroke();
      }
      ctx.setLineDash([Math.max(2, cell * 0.07), Math.max(2, cell * 0.06)]);
      ctx.strokeStyle = `rgba(${COLORS.linkedRgb}, 0.32)`;
      ctx.lineWidth = Math.max(1, cell * 0.026);
      for (const railX of [px + inset + cell * 0.17, px + cell - inset - cell * 0.17]) {
        ctx.beginPath();
        ctx.moveTo(railX, py + inset + cell * 0.22);
        ctx.lineTo(railX, py + cell - inset - cell * 0.22);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    } else {
      // Closed roller shutter: three horizontal slats fill the frame.
      const slatX = px + inset + cell * 0.1;
      const slatW = cell - (inset + cell * 0.1) * 2;
      const slatH = cell * 0.105;
      const gapY = cell * 0.075;
      const startY = cy - (slatH * 3 + gapY * 2) / 2;
      ctx.fillStyle = `rgba(${COLORS.linkedRgb}, 0.26)`;
      ctx.strokeStyle = `rgba(${COLORS.linkedRgb}, 0.72)`;
      ctx.lineWidth = Math.max(1.1, cell * 0.028);
      for (let i = 0; i < 3; i += 1) {
        const sy = startY + i * (slatH + gapY);
        roundRectPath(ctx, slatX, sy, slatW, slatH, cell * 0.045);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();

    // Link badge: digit 1 or 2 matching its plate; dimmer once open.
    const badgeR = cell * 0.16;
    ctx.beginPath();
    ctx.arc(cx, cy, badgeR, 0, Math.PI * 2);
    ctx.fillStyle = open ? 'rgba(6, 11, 22, 0.55)' : '#0a0f1e';
    ctx.fill();
    ctx.lineWidth = Math.max(1, cell * 0.028);
    ctx.strokeStyle = `rgba(${COLORS.linkedRgb}, ${open ? 0.42 : 0.9})`;
    ctx.stroke();
    drawText(
      ctx,
      String(linkId),
      cx,
      cy + cell * 0.015,
      `700 ${Math.round(cell * 0.25)}px ${FONT_DISPLAY}`,
      `rgba(${COLORS.linkedRgb}, ${open ? 0.55 : 0.98})`,
    );
  }

  private drawMirror(ctx: CanvasRenderingContext2D, px: number, py: number, t: number): void {
    const { cell } = this.geom;
    const cx = px + cell / 2;
    const cy = py + cell / 2;
    const inset = cell * 0.105;
    const glow = this.reducedMotion ? 0.78 : 0.72 + 0.1 * Math.sin(t * 3);

    ctx.save();
    ctx.fillStyle = `rgba(${COLORS.mirrorRgb}, 0.09)`;
    ctx.lineWidth = Math.max(1.5, cell * 0.042);
    ctx.strokeStyle = `rgba(${COLORS.mirrorRgb}, ${glow.toFixed(3)})`;
    chamferRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.16);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Mirror axis with opposing swap arrows: landing here mirrors this step's flip.
    ctx.save();
    ctx.setLineDash([Math.max(2, cell * 0.07), Math.max(2, cell * 0.06)]);
    ctx.strokeStyle = `rgba(${COLORS.mirrorRgb}, 0.5)`;
    ctx.lineWidth = Math.max(1.1, cell * 0.028);
    ctx.beginPath();
    ctx.moveTo(cx, py + cell * 0.26);
    ctx.lineTo(cx, py + cell * 0.74);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = `rgba(${COLORS.mirrorRgb}, 0.95)`;
    ctx.lineWidth = Math.max(1.3, cell * 0.038);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const wing = cell * 0.16;
    const tip = cell * 0.075;
    const drawSwapArrow = (y: number, dir: 1 | -1): void => {
      const from = cx - dir * wing;
      const to = cx + dir * wing;
      ctx.beginPath();
      ctx.moveTo(from, y);
      ctx.lineTo(to, y);
      ctx.moveTo(to - dir * tip, y - tip);
      ctx.lineTo(to, y);
      ctx.lineTo(to - dir * tip, y + tip);
      ctx.stroke();
    };
    drawSwapArrow(cy - cell * 0.165, 1);
    drawSwapArrow(cy + cell * 0.165, -1);
    ctx.restore();
  }

  private drawExit(ctx: CanvasRenderingContext2D, open: boolean, px: number, py: number, time: number): void {
    const { cell } = this.geom;
    const cx = px + cell / 2;
    const cy = py + cell / 2;
    const inset = cell * 0.11;

    if (open) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 4);
      ctx.save();
      ctx.shadowColor = `rgba(${COLORS.exitRgb}, ${(0.5 + 0.25 * pulse).toFixed(3)})`;
      ctx.shadowBlur = cell * (0.32 + 0.1 * pulse);
      roundRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.18);
      ctx.fillStyle = `rgba(${COLORS.exitRgb}, 0.1)`;
      ctx.fill();
      ctx.lineWidth = Math.max(1.8, cell * 0.05);
      ctx.strokeStyle = COLORS.exit;
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.7);
      const r = cell * 0.16;
      ctx.strokeStyle = `rgba(${COLORS.exitRgb}, 0.75)`;
      ctx.lineWidth = Math.max(1.2, cell * 0.03);
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.restore();

      ctx.fillStyle = COLORS.exit;
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.052, 0, Math.PI * 2);
      ctx.fill();

      if (cell >= 34) {
        drawText(
          ctx,
          t(this.language, 'fx.exit'),
          cx,
          py + cell - inset * 1.25,
          `700 ${Math.round(cell * 0.15)}px ${FONT_MONO}`,
          `rgba(${COLORS.exitRgb}, 0.95)`,
        );
      }
    } else {
      roundRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.18);
      ctx.fillStyle = 'rgba(133, 149, 180, 0.05)';
      ctx.fill();
      ctx.save();
      ctx.setLineDash([Math.max(3, cell * 0.1), Math.max(2, cell * 0.07)]);
      ctx.lineWidth = Math.max(1.3, cell * 0.035);
      ctx.strokeStyle = 'rgba(133, 149, 180, 0.4)';
      ctx.stroke();
      ctx.restore();

      const lockW = cell * 0.24;
      const lockH = cell * 0.18;
      const ly = cy - lockH * 0.12;
      ctx.fillStyle = 'rgba(133, 149, 180, 0.58)';
      roundRectPath(ctx, cx - lockW / 2, ly, lockW, lockH, cell * 0.04);
      ctx.fill();
      ctx.strokeStyle = 'rgba(133, 149, 180, 0.58)';
      ctx.lineWidth = Math.max(1.5, cell * 0.04);
      ctx.beginPath();
      ctx.arc(cx, ly, lockW * 0.3, Math.PI, 0);
      ctx.stroke();

      if (cell >= 34) {
        drawText(
          ctx,
          t(this.language, 'fx.lock'),
          cx,
          py + cell - inset * 1.25,
          `700 ${Math.round(cell * 0.15)}px ${FONT_MONO}`,
          'rgba(133, 149, 180, 0.72)',
        );
      }
    }
  }

  private drawHints(ctx: CanvasRenderingContext2D, floor: FloorState, nextParity: Parity, t: number): void {
    const { cell, ox, oy } = this.geom;
    for (const cardinal of CARDINALS) {
      const preview = previewMove(floor, cardinal.dir);
      if (!preview.valid) continue;
      const px = ox + preview.to.x * cell;
      const py = oy + preview.to.y * cell;
      const inset = cell * 0.1;
      let color = parityAlpha(nextParity, 0.32 + 0.08 * Math.sin(t * 3));
      let width = Math.max(1.2, cell * 0.03);
      if (preview.kills) {
        color = parityAlpha(nextParity, 0.86);
        width = Math.max(1.8, cell * 0.045);
      }
      if (preview.willHurt) {
        color = `rgba(${COLORS.dangerRgb}, 0.58)`;
      }
      if (preview.clearsFloor) {
        color = `rgba(${COLORS.exitRgb}, 0.86)`;
        width = Math.max(1.8, cell * 0.045);
      }
      if (preview.teleports) {
        color = `rgba(${COLORS.portalRgb}, 0.86)`;
        width = Math.max(1.8, cell * 0.045);
      }
      if (preview.pressesPlate) {
        color = `rgba(${COLORS.linkedRgb}, 0.9)`;
        width = Math.max(1.8, cell * 0.045);
      }
      if (preview.willInvert) {
        color = `rgba(${COLORS.mirrorRgb}, 0.9)`;
        width = Math.max(1.8, cell * 0.045);
      }
      roundRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.16);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();

      if (preview.teleports && preview.teleportTo) {
        const tx = ox + preview.teleportTo.x * cell;
        const ty = oy + preview.teleportTo.y * cell;
        ctx.save();
        roundRectPath(ctx, tx + inset, ty + inset, cell - inset * 2, cell - inset * 2, cell * 0.16);
        ctx.strokeStyle = `rgba(${COLORS.portalRgb}, 0.86)`;
        ctx.lineWidth = Math.max(1.8, cell * 0.045);
        ctx.stroke();
        ctx.setLineDash([Math.max(3, cell * 0.1), Math.max(2, cell * 0.08)]);
        ctx.strokeStyle = `rgba(${COLORS.portalRgb}, 0.62)`;
        ctx.lineWidth = Math.max(1.2, cell * 0.032);
        ctx.beginPath();
        ctx.moveTo(px + cell / 2, py + cell / 2);
        ctx.lineTo(tx + cell / 2, ty + cell / 2);
        ctx.stroke();
        ctx.restore();
      }

      if (preview.pressesPlate && preview.opensLinkId !== undefined) {
        const linkId = preview.opensLinkId;
        ctx.save();
        ctx.setLineDash([Math.max(3, cell * 0.1), Math.max(2, cell * 0.08)]);
        ctx.strokeStyle = `rgba(${COLORS.linkedRgb}, 0.62)`;
        ctx.lineWidth = Math.max(1.2, cell * 0.032);
        for (let index = 0; index < floor.tiles.length; index += 1) {
          const tile = floor.tiles[index]!;
          if (tile.type !== 'shutter' || tile.open === true || (tile.linkId ?? 0) !== linkId) continue;
          const sx = ox + (index % floor.width) * cell;
          const sy = oy + Math.floor(index / floor.width) * cell;
          ctx.strokeStyle = `rgba(${COLORS.linkedRgb}, 0.86)`;
          ctx.lineWidth = Math.max(1.8, cell * 0.045);
          roundRectPath(ctx, sx + inset, sy + inset, cell - inset * 2, cell - inset * 2, cell * 0.16);
          ctx.stroke();
          ctx.strokeStyle = `rgba(${COLORS.linkedRgb}, 0.62)`;
          ctx.lineWidth = Math.max(1.2, cell * 0.032);
          ctx.beginPath();
          ctx.moveTo(px + cell / 2, py + cell / 2);
          ctx.lineTo(sx + cell / 2, sy + cell / 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  private drawItem(ctx: CanvasRenderingContext2D, item: Item, t: number): void {
    const { cell, ox, oy } = this.geom;
    const cx = ox + (item.pos.x + 0.5) * cell;
    const cy = oy + (item.pos.y + 0.5) * cell + Math.sin(t * 2.6 + item.id * 1.7) * cell * 0.045;

    if (item.kind === 'shard') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.sin(t * 1.4 + item.id) * 0.16);
      ctx.shadowColor = `rgba(${COLORS.zeroRgb}, 0.85)`;
      ctx.shadowBlur = cell * 0.36;
      const r = cell * 0.25;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.72, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.72, 0);
      ctx.closePath();
      ctx.fillStyle = COLORS.shard;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1.2, cell * 0.03);
      ctx.strokeStyle = '#8ff7ef';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.45);
      ctx.lineTo(r * 0.3, 0);
      ctx.lineTo(0, r * 0.5);
      ctx.lineTo(-r * 0.3, 0);
      ctx.closePath();
      ctx.fillStyle = 'rgba(10, 24, 40, 0.55)';
      ctx.fill();
      ctx.restore();

      const twinkle = 0.5 + 0.5 * Math.sin(t * 5 + item.id);
      ctx.strokeStyle = `rgba(${COLORS.zeroRgb}, ${(0.22 + twinkle * 0.45).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, cell * 0.025);
      const s = cell * 0.33;
      const ray = cell * 0.05;
      ctx.beginPath();
      ctx.moveTo(cx - s - ray, cy);
      ctx.lineTo(cx - s + ray, cy);
      ctx.moveTo(cx + s - ray, cy);
      ctx.lineTo(cx + s + ray, cy);
      ctx.moveTo(cx, cy - s - ray);
      ctx.lineTo(cx, cy - s + ray);
      ctx.moveTo(cx, cy + s - ray);
      ctx.lineTo(cx, cy + s + ray);
      ctx.stroke();
    } else {
      ctx.save();
      ctx.shadowColor = 'rgba(156, 188, 255, 0.8)';
      ctx.shadowBlur = cell * 0.22;
      const r = cell * 0.115;
      ctx.fillStyle = COLORS.mote;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.quadraticCurveTo(cx + r * 0.2, cy - r * 0.2, cx + r, cy);
      ctx.quadraticCurveTo(cx + r * 0.2, cy + r * 0.2, cx, cy + r);
      ctx.quadraticCurveTo(cx - r * 0.2, cy + r * 0.2, cx - r, cy);
      ctx.quadraticCurveTo(cx - r * 0.2, cy - r * 0.2, cx, cy - r);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawEnemy(
    ctx: CanvasRenderingContext2D,
    floor: FloorState,
    enemy: Enemy,
    nextParity: Parity,
    t: number,
  ): void {
    const { cell, ox, oy } = this.geom;
    const v = this.enemyV.get(enemy.id) ?? enemy.pos;
    const cx = ox + (v.x + 0.5) * cell;
    const cy = oy + (v.y + 0.5) * cell;
    const parity = enemy.parity;
    const armed = parity === nextParity;

    if (enemy.kind === 'sentinel') {
      this.drawSentinelBody(ctx, floor, enemy, parity, armed, cx, cy, t);
    } else if (enemy.kind === 'splitter') {
      this.drawSplitterBody(ctx, enemy, parity, armed, cx, cy, t);
    } else {
      // Shape code: parity 0 is a smooth round ring, parity 1 is a rotating spiky star.
      const radius = cell * 0.32;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#0a0f1e';
      if (armed) {
        ctx.shadowColor = parityAlpha(parity, 0.8);
        ctx.shadowBlur = cell * 0.3 * (this.reducedMotion ? 0.6 : 0.85 + 0.15 * Math.sin(t * 4 + enemy.id));
      }
      ctx.beginPath();
      if (parity === 0) {
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
      } else {
        const rot = t * 0.5 + enemy.id * 0.7;
        for (let i = 0; i < 8; i += 1) {
          const angle = rot + (i / 8) * Math.PI * 2;
          const rr = radius * (i % 2 === 0 ? 1 : 0.8);
          const x = Math.cos(angle) * rr;
          const y = Math.sin(angle) * rr;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(1.8, cell * 0.045);
      ctx.strokeStyle = parityAlpha(parity, armed ? 1 : 0.65);
      ctx.stroke();
      if (parity === 0) {
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = parityAlpha(parity, armed ? 0.45 : 0.26);
        ctx.lineWidth = Math.max(1, cell * 0.026);
        ctx.stroke();
      }

      const flicker = Math.abs(Math.sin(t * 9 + enemy.id * 3.1));
      const barW = cell * 0.16;
      const barH = Math.max(1.5, cell * 0.035);
      ctx.fillStyle = parityAlpha(parity, 0.75);
      ctx.fillRect(-radius * 0.9 + flicker * cell * 0.12, radius * 0.55, barW, barH);
      ctx.fillRect(radius * 0.25 - flicker * cell * 0.1, -radius * 0.62, barW * 0.7, barH);
      ctx.restore();

      drawText(
        ctx,
        String(parity),
        cx,
        cy + cell * 0.01,
        `800 ${Math.round(cell * 0.36)}px ${FONT_DISPLAY}`,
        parityAlpha(parity, armed ? 1 : 0.8),
      );
    }

    if (armed && manhattan(enemy.pos, floor.player.pos) === 1) {
      const px = ox + enemy.pos.x * cell;
      const py = oy + enemy.pos.y * cell;
      const inset = cell * 0.08;
      roundRectPath(ctx, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.18);
      ctx.strokeStyle = parityAlpha(parity, 0.85);
      ctx.lineWidth = Math.max(1.6, cell * 0.04);
      ctx.stroke();
    }
  }

  private drawSentinelBody(
    ctx: CanvasRenderingContext2D,
    floor: FloorState,
    enemy: Enemy,
    parity: Parity,
    armed: boolean,
    cx: number,
    cy: number,
    t: number,
  ): void {
    const { cell, ox, oy } = this.geom;
    const threat = armed && hasLineOfSight(floor, enemy.pos, floor.player.pos);

    // Pre-fire sight line: shows exactly where the sentinel would shoot after the next action.
    if (threat) {
      const px = ox + (this.playerV.x + 0.5) * cell;
      const py = oy + (this.playerV.y + 0.5) * cell;
      ctx.save();
      ctx.globalAlpha = this.reducedMotion ? 0.45 : 0.42 + 0.16 * Math.sin(t * 8);
      ctx.strokeStyle = `rgba(${COLORS.dangerRgb}, 0.92)`;
      ctx.lineWidth = Math.max(1.6, cell * 0.04);
      ctx.setLineDash([Math.max(4, cell * 0.14), Math.max(3, cell * 0.09)]);
      ctx.lineDashOffset = -t * cell * 1.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.restore();

      roundRectPath(ctx, cx - cell * 0.44, cy - cell * 0.44, cell * 0.88, cell * 0.88, cell * 0.22);
      ctx.strokeStyle = `rgba(${COLORS.dangerRgb}, ${(0.55 + 0.25 * Math.sin(t * 6)).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.6, cell * 0.045);
      ctx.stroke();
    }

    const radius = cell * 0.33;
    ctx.save();
    ctx.strokeStyle = parityAlpha(parity, armed ? 0.9 : 0.55);
    ctx.lineWidth = Math.max(1.4, cell * 0.035);
    ctx.beginPath();
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      ctx.moveTo(cx + dx * radius, cy + dy * radius);
      ctx.lineTo(cx + dx * (radius + cell * 0.09), cy + dy * (radius + cell * 0.09));
    }
    ctx.stroke();

    const size = cell * 0.62;
    const half = size / 2;
    if (armed) {
      ctx.shadowColor = parityAlpha(parity, 0.8);
      ctx.shadowBlur = cell * 0.3 * (this.reducedMotion ? 0.6 : 0.85 + 0.15 * Math.sin(t * 4 + enemy.id));
    }
    roundRectPath(ctx, cx - half, cy - half, size, size, cell * 0.18);
    ctx.fillStyle = '#0a0f1e';
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1.8, cell * 0.045);
    ctx.strokeStyle = parityAlpha(parity, armed ? 1 : 0.65);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.2, 0, Math.PI * 2);
    ctx.strokeStyle = parityAlpha(parity, armed ? 0.55 : 0.3);
    ctx.lineWidth = Math.max(1.2, cell * 0.03);
    ctx.stroke();
    ctx.restore();

    drawText(
      ctx,
      String(parity),
      cx,
      cy + cell * 0.01,
      `800 ${Math.round(cell * 0.34)}px ${FONT_DISPLAY}`,
      parityAlpha(parity, armed ? 1 : 0.8),
    );
  }

  private drawSplitterBody(
    ctx: CanvasRenderingContext2D,
    enemy: Enemy,
    parity: Parity,
    armed: boolean,
    cx: number,
    cy: number,
    t: number,
  ): void {
    const { cell } = this.geom;
    const radius = cell * 0.34;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0f1e';
    if (armed) {
      ctx.shadowColor = parityAlpha(parity, 0.8);
      ctx.shadowBlur = cell * 0.3 * (this.reducedMotion ? 0.6 : 0.85 + 0.15 * Math.sin(t * 4 + enemy.id));
    }
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = Math.max(1.8, cell * 0.045);
    ctx.strokeStyle = parityAlpha(parity, armed ? 1 : 0.65);
    ctx.stroke();

    // Two lobes drifting apart: a visual hint that this enemy divides when defeated.
    const swell = cell * (0.105 + 0.03 * Math.sin(t * 3 + enemy.id));
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + side * swell, cy, cell * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = parityAlpha(parity, 0.26);
      ctx.fill();
      ctx.lineWidth = Math.max(1, cell * 0.028);
      ctx.strokeStyle = parityAlpha(parity, 0.72);
      ctx.stroke();
    }
    ctx.restore();

    drawText(
      ctx,
      String(parity),
      cx,
      cy + cell * 0.01,
      `800 ${Math.round(cell * 0.34)}px ${FONT_DISPLAY}`,
      parityAlpha(parity, armed ? 1 : 0.85),
    );
  }

  private drawPlayer(ctx: CanvasRenderingContext2D, parity: Parity, t: number): void {
    const { cell, ox, oy } = this.geom;
    const cx = ox + (this.playerV.x + 0.5) * cell;
    const cy = oy + (this.playerV.y + 0.5) * cell;
    const color = parityColor(parity);
    const pulse = 0.5 + 0.5 * Math.sin(t * 3);

    roundRectPath(ctx, cx - cell * 0.41, cy - cell * 0.41, cell * 0.82, cell * 0.82, cell * 0.24);
    ctx.strokeStyle = parityAlpha(parity, 0.18 + pulse * 0.14);
    ctx.lineWidth = Math.max(1.2, cell * 0.028);
    ctx.stroke();

    const size = cell * 0.66;
    const half = size / 2;
    ctx.save();
    ctx.shadowColor = parityAlpha(parity, 0.75);
    ctx.shadowBlur = cell * 0.42 * (this.reducedMotion ? 0.6 : 1);
    roundRectPath(ctx, cx - half, cy - half, size, size, cell * 0.2);
    const gradient = ctx.createLinearGradient(cx - half, cy - half, cx + half, cy + half);
    gradient.addColorStop(0, parity === 0 ? '#8ff9e8' : '#ffd596');
    gradient.addColorStop(1, color);
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.restore();

    roundRectPath(ctx, cx - half + 2, cy - half + 2, size - 4, size * 0.3, cell * 0.14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.17)';
    ctx.fill();

    drawText(
      ctx,
      String(parity),
      cx,
      cy + cell * 0.015,
      `800 ${Math.round(cell * 0.43)}px ${FONT_DISPLAY}`,
      '#041018',
    );
  }

  private drawParticles(ctx: CanvasRenderingContext2D): void {
    const { cell, ox, oy } = this.geom;
    for (const particle of this.particles.items) {
      const alpha = Math.max(0, Math.min(1, particle.life / particle.maxLife));
      const cx = ox + (particle.x + 0.5) * cell;
      const cy = oy + (particle.y + 0.5) * cell;
      if (particle.kind === 'dot') {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = particle.color;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(0.8, particle.size * cell * (0.5 + 0.5 * alpha)), 0, Math.PI * 2);
        ctx.fill();
      } else if (particle.kind === 'ring') {
        const progress = 1 - alpha;
        const radius = cell * (0.2 + progress * 0.78 * particle.size);
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = Math.max(1.4, cell * 0.045 * alpha);
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (particle.kind === 'text' && particle.text) {
        ctx.globalAlpha = Math.min(1, alpha * 1.8);
        ctx.font = `800 ${Math.round(cell * particle.size)}px ${FONT_DISPLAY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = Math.max(3, cell * 0.07);
        ctx.strokeStyle = 'rgba(5, 8, 15, 0.82)';
        ctx.strokeText(particle.text, cx, cy);
        ctx.fillStyle = particle.color;
        ctx.fillText(particle.text, cx, cy);
      }
    }
    ctx.globalAlpha = 1;
  }
}
