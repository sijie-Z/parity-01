import { CARDINALS, idx, inBounds, portalExitCell } from './grid';
import type { Action, FloorState, Tile } from './types';

export interface SolveResult {
  solved: boolean;
  minHpLoss: number | null;
  path: Action[];
}

const ACTION_CODES: readonly Action[] = ['up', 'right', 'down', 'left', 'wait'];

/**
 * Static reachability check used by the generator and tests.
 * Enemies are treated as solid obstacles, so a solved floor has a route that
 * needs no kills, spends at most the starting flip tokens, and loses at most
 * `budget` integrity to static tiles.
 */
export function solveFloor(floor: FloorState, budget: number, blockEnemies = true): SolveResult {
  const { width, height } = floor;
  const cells = width * height;
  const shards = floor.items.filter((item) => item.kind === 'shard' && !item.collected);
  const shardBitAt = new Map<number, number>();
  shards.forEach((item, bit) => shardBitAt.set(idx(width, item.pos.x, item.pos.y), bit));
  const fullMask = (1 << shards.length) - 1;
  const masks = 1 << shards.length;
  const startFlips = Math.max(0, floor.player.flips);
  const flipStates = startFlips + 1;
  const totalStates = cells * 2 * masks * flipStates;

  const exitCell = idx(width, floor.exit.x, floor.exit.y);
  const startCell = idx(width, floor.player.pos.x, floor.player.pos.y);
  const blockedByEnemy = new Set<number>();
  if (blockEnemies) {
    for (const enemy of floor.enemies) {
      blockedByEnemy.add(idx(width, enemy.pos.x, enemy.pos.y));
    }
  }

  /** Active entry portals land on their paired exit unless an enemy blocks it (teleport cancelled). */
  const resolveLanding = (cell: number, tile: Tile, parity: 0 | 1): { cell: number; tile: Tile } => {
    if (tile.type !== 'portal' || tile.role !== 'entry' || tile.parity !== parity) return { cell, tile };
    const partner = portalExitCell(floor, tile.pairId ?? 0);
    if (partner < 0 || blockedByEnemy.has(partner)) return { cell, tile };
    return { cell: partner, tile: floor.tiles[partner]! };
  };

  const encode = (cell: number, parity: 0 | 1, mask: number, flips: number): number =>
    ((flips * masks + mask) * 2 + parity) * cells + cell;
  const dist = new Int32Array(totalStates).fill(-1);
  const parent = new Int32Array(totalStates).fill(-1);
  const parentAction = new Int8Array(totalStates).fill(-1);

  const startMask = shardBitAt.has(startCell) ? 1 << shardBitAt.get(startCell)! : 0;
  const startState = encode(startCell, floor.player.parity, startMask, startFlips);
  dist[startState] = 0;

  let frontier: number[] = [startState];

  const relax = (
    state: number,
    nextCell: number,
    nextParity: 0 | 1,
    nextMask: number,
    nextFlips: number,
    stepCost: number,
    currentCost: number,
    actionCode: number,
    queue: number[],
    nextFrontier: number[],
  ): void => {
    const nextState = encode(nextCell, nextParity, nextMask, nextFlips);
    const newCost = currentCost + stepCost;
    if (newCost > budget) return;
    const known = dist[nextState]!;
    if (known === -1 || newCost < known) {
      dist[nextState] = newCost;
      parent[nextState] = state;
      parentAction[nextState] = actionCode;
      if (stepCost === 0) queue.push(nextState);
      else nextFrontier.push(nextState);
    }
  };

  const reconstruct = (goalState: number): Action[] => {
    const actions: Action[] = [];
    let cur = goalState;
    while (cur !== startState) {
      const code = parentAction[cur]!;
      actions.push(ACTION_CODES[code] ?? 'wait');
      cur = parent[cur]!;
      if (cur < 0) break;
    }
    actions.reverse();
    return actions;
  };

  for (let cost = 0; cost <= budget; cost += 1) {
    const queue: number[] = [];
    for (const state of frontier) {
      if (dist[state] === cost) queue.push(state);
    }
    const nextFrontier: number[] = [];
    let head = 0;

    while (head < queue.length) {
      const state = queue[head++]!;
      if (dist[state] !== cost) continue;

      const cell = state % cells;
      let t = (state - cell) / cells;
      const parity = (t % 2) as 0 | 1;
      t = (t - parity) / 2;
      const mask = t % masks;
      const flipsLeft = (t - mask) / masks;

      if (cell === exitCell && mask === fullMask) {
        return { solved: true, minHpLoss: cost, path: reconstruct(state) };
      }

      const cx = cell % width;
      const cy = Math.floor(cell / width);
      const nextParity = (1 - parity) as 0 | 1;

      for (let d = 0; d < CARDINALS.length; d += 1) {
        const dir = CARDINALS[d]!;
        const nx = cx + dir.dx;
        const ny = cy + dir.dy;
        if (!inBounds(nx, ny, width, height)) continue;
        const nextCell = idx(width, nx, ny);
        const tile = floor.tiles[nextCell]!;
        if (tile.type === 'wall' || tile.type === 'void') continue;
        if (tile.type === 'gate' && tile.parity !== nextParity) continue;
        if (blockedByEnemy.has(nextCell)) continue;

        const landing = resolveLanding(nextCell, tile, nextParity);
        let nextMask = mask;
        const bit = shardBitAt.get(landing.cell);
        if (bit !== undefined) nextMask |= 1 << bit;

        const stepCost = landing.tile.type === 'static' && landing.tile.parity === nextParity ? 1 : 0;
        relax(state, landing.cell, nextParity, nextMask, flipsLeft, stepCost, cost, d, queue, nextFrontier);
      }

      // Wait in place: flips parity, spends one flip token, and a matching static tile still hurts.
      // Waiting on an entry portal can open it too, so apply the same landing resolution.
      if (flipsLeft > 0) {
        const here = floor.tiles[cell]!;
        const landing = resolveLanding(cell, here, nextParity);
        let waitMask = mask;
        const waitBit = shardBitAt.get(landing.cell);
        if (waitBit !== undefined) waitMask |= 1 << waitBit;
        const waitCost = landing.tile.type === 'static' && landing.tile.parity === nextParity ? 1 : 0;
        relax(
          state,
          landing.cell,
          nextParity,
          waitMask,
          flipsLeft - 1,
          waitCost,
          cost,
          4,
          queue,
          nextFrontier,
        );
      }
    }

    frontier = nextFrontier;
  }

  return { solved: false, minHpLoss: null, path: [] };
}
