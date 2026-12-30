import { BALANCE } from './balance';
import { generateFloor } from './generator';
import { seedToCode } from './rng';
import { solveFloor } from './solver';
import { tutorialFloorFor, tutorialForFloor } from './tutorial';
import type { Action, EnemyKind, FloorState, ItemKind, Parity, Tile, TileType } from './types';

const ACTION_ARROWS: Record<Action, string> = {
  up: '↑',
  right: '→',
  down: '↓',
  left: '←',
  wait: '·',
};

const ENEMY_GLYPHS: Record<EnemyKind, readonly [string, string]> = {
  glitch: ['g', 'h'],
  sentinel: ['s', 't'],
  splitter: ['p', 'q'],
};

const ITEM_GLYPHS: Record<ItemKind, string> = { shard: 'a', mote: 'm' };

const TILE_GLYPHS: Record<'gate' | 'static' | 'capacitor', readonly [string, string]> = {
  gate: ['0', '1'],
  static: ['x', 'y'],
  capacitor: ['c', 'd'],
};

const PORTAL_GLYPHS: Record<number, readonly [string, string]> = {
  1: ['2', '3'],
  2: ['4', '5'],
};

const PLATE_GLYPHS: Record<number, string> = { 1: 'L', 2: 'M' };
const SHUTTER_CLOSED_GLYPHS: Record<number, string> = { 1: 'K', 2: 'N' };
const SHUTTER_OPEN_GLYPHS: Record<number, string> = { 1: 'k', 2: 'n' };

export interface FloorViewOptions {
  seed: number;
  floorNumber: number;
  budget?: number;
  /** Preview the raw generated floor even on tutorial sectors (floors 1–2). */
  raw?: boolean;
}

function glyphForParity(pair: readonly [string, string], parity: Parity | undefined): string {
  return parity === 1 ? pair[1] : pair[0];
}

function tileGlyph(tile: Tile): string {
  if (tile.type === 'wall') return '#';
  if (tile.type === 'void') return ' ';
  if (tile.type === 'exit') return 'E';
  if (tile.type === 'floor') return '.';
  if (tile.type === 'inverter') return 'i';
  if (tile.type === 'portal') {
    const pair: readonly [string, string] = PORTAL_GLYPHS[tile.pairId ?? 1] ?? ['?', '?'];
    return tile.role === 'exit' ? pair[1] : pair[0];
  }
  if (tile.type === 'plate') return PLATE_GLYPHS[tile.linkId ?? 1] ?? 'L';
  if (tile.type === 'shutter') {
    if (tile.open === true) return SHUTTER_OPEN_GLYPHS[tile.linkId ?? 1] ?? 'k';
    return SHUTTER_CLOSED_GLYPHS[tile.linkId ?? 1] ?? 'K';
  }
  return glyphForParity(TILE_GLYPHS[tile.type], tile.parity);
}

function glyphAt(floor: FloorState, x: number, y: number): string {
  const tile = floor.tiles[y * floor.width + x]!;
  if (tile.type === 'wall' || tile.type === 'void') return tileGlyph(tile);
  if (floor.player.pos.x === x && floor.player.pos.y === y) return 'S';
  if (tile.type === 'exit') return 'E';
  const enemy = floor.enemies.find((e) => e.pos.x === x && e.pos.y === y);
  if (enemy) return glyphForParity(ENEMY_GLYPHS[enemy.kind], enemy.parity);
  const item = floor.items.find((it) => !it.collected && it.pos.x === x && it.pos.y === y);
  if (item) return ITEM_GLYPHS[item.kind];
  return tileGlyph(tile);
}

function countTiles(floor: FloorState, type: TileType): number {
  return floor.tiles.filter((tile) => tile.type === type).length;
}

function countEnemies(floor: FloorState, kind: EnemyKind): number {
  return floor.enemies.filter((enemy) => enemy.kind === kind).length;
}

function countItems(floor: FloorState, kind: ItemKind): number {
  return floor.items.filter((item) => item.kind === kind && !item.collected).length;
}

export function renderFloorAscii(floor: FloorState): string {
  const rows: string[] = [];
  for (let y = 0; y < floor.height; y += 1) {
    let row = '';
    for (let x = 0; x < floor.width; x += 1) row += glyphAt(floor, x, y);
    rows.push(row);
  }
  return rows.join('\n');
}

export function formatPath(path: readonly Action[]): string {
  if (path.length === 0) return '（无需移动）';
  return path.map((action) => ACTION_ARROWS[action]).join(' ');
}

/** Terminal-friendly preview of a floor as actually played: tutorial map on opening sectors, generator afterward. */
export function renderFloorView(options: FloorViewOptions): string {
  const { seed, floorNumber } = options;
  const budget = options.budget ?? BALANCE.generator.maxSolveHpLoss;
  const tutorial = options.raw ? null : tutorialForFloor(floorNumber);
  const floor = tutorial ? tutorialFloorFor(floorNumber)! : generateFloor(seed, floorNumber);
  const source = tutorial
    ? `教学层 ${String(tutorial.floor).padStart(2, '0')} · ${tutorial.title}（每日 / 自由模式固定图，所有种子相同）`
    : options.raw
      ? '生成器（跳过教学层）'
      : '生成器';
  const solve = solveFloor(floor, budget);
  const waits = solve.path.filter((action) => action === 'wait').length;
  const moves = solve.path.length - waits;
  const shards = countItems(floor, 'shard');
  const portalPairs = floor.tiles.filter((tile) => tile.type === 'portal' && tile.role === 'entry').length;

  const lines = [
    `PARITY//01 · 楼层预览 · 扇区 ${String(floorNumber).padStart(2, '0')}`,
    `来源 ${source} · 种子 ${seed}（${seedToCode(seed)}） · 尺寸 ${floor.width}×${floor.height} · 失血预算 ≤ ${budget}`,
    `起点 形态 ${floor.player.parity} · 完整度 ${floor.player.integrity}/${floor.player.maxIntegrity} · 翻转 ${floor.player.flips} · 出口锁定（需校验位 ×${shards}）`,
    '',
    renderFloorAscii(floor),
    '',
    '图例：S 起点 · E 出口 · . 地面 · # 墙 · 0/1 闸门 · a 校验位 · m 数据核',
    '      x/y 干扰区 · c/d 电容格 · i 相位镜（落入后形态再翻转一次） · g/h 故障体 · s/t 哨兵 · p/q 分裂体（前者形态 0，后者形态 1）',
    '      2→3、4→5 传送门（入口 → 配对出口；入口按自身形态号开启）',
    '      L/M 压力板 · K/N 关闭联动闸门 · k/n 开启联动闸门（L→K/k 为第 1 组，M→N/n 为第 2 组）',
    `统计：闸门 ${countTiles(floor, 'gate')} · 干扰区 ${countTiles(floor, 'static')} · 电容格 ${countTiles(floor, 'capacitor')} · 传送门 ${portalPairs} 对 · 压力板 ${countTiles(floor, 'plate')} · 联动闸门 ${countTiles(floor, 'shutter')} · 相位镜 ${countTiles(floor, 'inverter')} · 校验位 ${shards} · 数据核 ${countItems(floor, 'mote')} · 故障体 ${countEnemies(floor, 'glitch')} · 哨兵 ${countEnemies(floor, 'sentinel')} · 分裂体 ${countEnemies(floor, 'splitter')}`,
    '',
    solve.solved
      ? `可解性：可解（最小失血 ${solve.minHpLoss} / ${budget} · 路径 ${solve.path.length} 步：移动 ${moves} · 原地翻转 ${waits}）`
      : `可解性：不可解（失血预算 ≤ ${budget} 内无解）`,
  ];
  if (solve.solved) lines.push(`路径：${formatPath(solve.path)}`);
  return `${lines.join('\n')}\n`;
}
