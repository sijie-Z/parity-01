import type { Direction, FloorState } from './types';

export interface Cardinal {
  dir: Direction;
  dx: number;
  dy: number;
}

export const CARDINALS: readonly Cardinal[] = [
  { dir: 'up', dx: 0, dy: -1 },
  { dir: 'right', dx: 1, dy: 0 },
  { dir: 'down', dx: 0, dy: 1 },
  { dir: 'left', dx: -1, dy: 0 },
];

export const DIR_VECTORS: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  right: { dx: 1, dy: 0 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
};

export function idx(width: number, x: number, y: number): number {
  return y * width + x;
}

export function inBounds(x: number, y: number, width: number, height: number): boolean {
  return x >= 0 && y >= 0 && x < width && y < height;
}

export function samePos(a: { x: number; y: number }, b: { x: number; y: number }): boolean {
  return a.x === b.x && a.y === b.y;
}

export function manhattan(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** Flat cell index of the exit portal paired with `pairId`, or -1 when the pair has no exit. */
export function portalExitCell(floor: FloorState, pairId: number): number {
  for (let cell = 0; cell < floor.tiles.length; cell += 1) {
    const tile = floor.tiles[cell]!;
    if (tile.type === 'portal' && tile.role === 'exit' && tile.pairId === pairId) return cell;
  }
  return -1;
}
