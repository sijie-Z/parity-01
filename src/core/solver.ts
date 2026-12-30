import { BALANCE } from './balance';
import { CARDINALS, idx, inBounds, portalExitCell } from './grid';
import type { Action, FloorState, Tile } from './types';

export interface SolveResult {
  solved: boolean;
  minHpLoss: number | null;
  path: Action[];
}

export interface SolveOptions {
  /** Flips granted each time a matching unspent capacitor is charged (Overclock Coil). */
  bonusFlipsPerCharge?: number;
}

const ACTION_CODES: readonly Action[] = ['up', 'right', 'down', 'left', 'wait'];

/**
 * Static reachability check used by the generator and tests.
 * Enemies are treated as solid obstacles, so a solved floor has a route that
 * needs no kills, spends at most the starting flip tokens, loses at most
 * `budget` integrity to static tiles, and opens linked shutters by stepping on
 * their pressure plates (tracked as a link bitmask in the state).
 * With `bonusFlipsPerCharge` > 0, unspent capacitors grant extra flips on first
 * matching charge (tracked with a capacitor bitmask, only when the option is used).
 */
export function solveFloor(
  floor: FloorState,
  budget: number,
  blockEnemies = true,
  options: SolveOptions = {},
): SolveResult {
  const { width, height } = floor;
  const cells = width * height;
  const bonusFlips = Math.max(0, Math.floor(options.bonusFlipsPerCharge ?? 0));
  const shards = floor.items.filter((item) => item.kind === 'shard' && !item.collected);
  const shardBitAt = new Map<number, number>();
  shards.forEach((item, bit) => shardBitAt.set(idx(width, item.pos.x, item.pos.y), bit));
  if (shards.length > BALANCE.solver.maxShards) {
    return { solved: false, minHpLoss: null, path: [] };
  }
  const fullMask = (1 << shards.length) - 1;
  const masks = 1 << shards.length;
  const startFlips = Math.max(0, floor.player.flips);

  // Overclock Coil: each unspent capacitor can be charged once for extra flips.
  const capacitorCells: number[] = [];
  if (bonusFlips > 0) {
    floor.tiles.forEach((tile, cell) => {
      if (tile.type === 'capacitor' && tile.spent !== true) capacitorCells.push(cell);
    });
  }
  if (capacitorCells.length > BALANCE.solver.maxCapacitors) {
    return { solved: false, minHpLoss: null, path: [] };
  }
  const capacitorBitAt = new Map<number, number>();
  capacitorCells.forEach((cell, bit) => capacitorBitAt.set(cell, bit));
  const capStates = bonusFlips > 0 ? 1 << capacitorCells.length : 1;
  const maxFlips = startFlips + bonusFlips * capacitorCells.length;
  const flipStates = maxFlips + 1;

  // Pressure plates: each distinct link id gets one bit; pressing a plate sets its bit.
  const plateLinkIds: number[] = [];
  for (const tile of floor.tiles) {
    if (tile.type !== 'plate') continue;
    const linkId = tile.linkId ?? 0;
    if (!plateLinkIds.includes(linkId)) plateLinkIds.push(linkId);
  }
  if (plateLinkIds.length > BALANCE.solver.maxPlateLinks) {
    return { solved: false, minHpLoss: null, path: [] };
  }
  plateLinkIds.sort((a, b) => a - b);
  const linkBitByLink = new Map<number, number>();
  plateLinkIds.forEach((linkId, bit) => linkBitByLink.set(linkId, bit));
  const linkStates = 1 << plateLinkIds.length;
  let startLinks = 0;
  for (const tile of floor.tiles) {
    if (tile.type !== 'plate' || tile.pressed !== true) continue;
    const bit = linkBitByLink.get(tile.linkId ?? 0);
    if (bit !== undefined) startLinks |= 1 << bit;
  }
  const totalStates = cells * 2 * masks * flipStates * linkStates * capStates;
  if (!Number.isSafeInteger(totalStates) || totalStates > BALANCE.solver.maxStates) {
    return { solved: false, minHpLoss: null, path: [] };
  }

  const exitCell = idx(width, floor.exit.x, floor.exit.y);
  const startCell = idx(width, floor.player.pos.x, floor.player.pos.y);
  const blockedByEnemy = new Set<number>();
  if (blockEnemies) {
    for (const enemy of floor.enemies) {
      blockedByEnemy.add(idx(width, enemy.pos.x, enemy.pos.y));
    }
  }

  const shutterPassable = (tile: Tile, linkMask: number): boolean => {
    if (tile.type !== 'shutter') return true;
    if (tile.open === true) return true;
    const bit = linkBitByLink.get(tile.linkId ?? 0);
    return bit !== undefined && (linkMask & (1 << bit)) !== 0;
  };

  const pressPlate = (tile: Tile, linkMask: number): number => {
    if (tile.type !== 'plate') return linkMask;
    const bit = linkBitByLink.get(tile.linkId ?? 0);
    return bit === undefined ? linkMask : linkMask | (1 << bit);
  };

  const chargeCapacitor = (
    landingCell: number,
    landingTile: Tile,
    landingParity: 0 | 1,
    capMask: number,
  ): { capMask: number; bonus: number } => {
    if (bonusFlips <= 0 || landingTile.type !== 'capacitor' || landingTile.spent === true) {
      return { capMask, bonus: 0 };
    }
    if (landingTile.parity !== landingParity) return { capMask, bonus: 0 };
    const bit = capacitorBitAt.get(landingCell);
    if (bit === undefined || (capMask & (1 << bit)) !== 0) return { capMask, bonus: 0 };
    return { capMask: capMask | (1 << bit), bonus: bonusFlips };
  };

  /** Active entry portals land on their paired exit unless an enemy blocks it (teleport cancelled). */
  const resolveLanding = (cell: number, tile: Tile, parity: 0 | 1): { cell: number; tile: Tile } => {
    if (tile.type !== 'portal' || tile.role !== 'entry' || tile.parity !== parity) return { cell, tile };
    const partner = portalExitCell(floor, tile.pairId ?? 0);
    if (partner < 0 || blockedByEnemy.has(partner)) return { cell, tile };
    return { cell: partner, tile: floor.tiles[partner]! };
  };

  const encode = (
    cell: number,
    parity: 0 | 1,
    shardMask: number,
    flips: number,
    linkMask: number,
    capMask: number,
  ): number =>
    ((((capMask * linkStates + linkMask) * flipStates + flips) * masks + shardMask) * 2 + parity) * cells +
    cell;
  const dist = new Int32Array(totalStates).fill(-1);
  const parent = new Int32Array(totalStates).fill(-1);
  const parentAction = new Int8Array(totalStates).fill(-1);

  const startMask = shardBitAt.has(startCell) ? 1 << shardBitAt.get(startCell)! : 0;
  const startState = encode(startCell, floor.player.parity, startMask, startFlips, startLinks, 0);
  dist[startState] = 0;

  let frontier: number[] = [startState];

  const relax = (
    state: number,
    nextCell: number,
    nextParity: 0 | 1,
    nextMask: number,
    nextFlips: number,
    nextLinks: number,
    nextCapMask: number,
    stepCost: number,
    currentCost: number,
    actionCode: number,
    queue: number[],
    nextFrontier: number[],
  ): void => {
    const nextState = encode(nextCell, nextParity, nextMask, nextFlips, nextLinks, nextCapMask);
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
      t = (t - mask) / masks;
      const flipsLeft = t % flipStates;
      t = (t - flipsLeft) / flipStates;
      const links = t % linkStates;
      const capMask = (t - links) / linkStates;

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
        if (tile.type === 'shutter' && !shutterPassable(tile, links)) continue;
        if (blockedByEnemy.has(nextCell)) continue;

        const landing = resolveLanding(nextCell, tile, nextParity);
        const landingParity = landing.tile.type === 'inverter' ? ((1 - nextParity) as 0 | 1) : nextParity;
        let nextMask = mask;
        const bit = shardBitAt.get(landing.cell);
        if (bit !== undefined) nextMask |= 1 << bit;
        const nextLinks = pressPlate(tile, links);
        const charged = chargeCapacitor(landing.cell, landing.tile, nextParity, capMask);

        const stepCost = landing.tile.type === 'static' && landing.tile.parity === nextParity ? 1 : 0;
        relax(
          state,
          landing.cell,
          landingParity,
          nextMask,
          flipsLeft + charged.bonus,
          nextLinks,
          charged.capMask,
          stepCost,
          cost,
          d,
          queue,
          nextFrontier,
        );
      }

      // Wait in place: flips parity, spends one flip token, and a matching static tile still hurts.
      // Waiting on an entry portal can open it, waiting on a plate presses it, waiting on a capacitor
      // charges it (with Overclock Coil bonus flips), and a phase mirror cancels the flip.
      if (flipsLeft > 0) {
        const here = floor.tiles[cell]!;
        const landing = resolveLanding(cell, here, nextParity);
        const waitParity = landing.tile.type === 'inverter' ? parity : nextParity;
        let waitMask = mask;
        const waitBit = shardBitAt.get(landing.cell);
        if (waitBit !== undefined) waitMask |= 1 << waitBit;
        const waitLinks = pressPlate(here, links);
        const charged = chargeCapacitor(landing.cell, landing.tile, nextParity, capMask);
        const waitCost = landing.tile.type === 'static' && landing.tile.parity === nextParity ? 1 : 0;
        relax(
          state,
          landing.cell,
          waitParity,
          waitMask,
          flipsLeft - 1 + charged.bonus,
          waitLinks,
          charged.capMask,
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
