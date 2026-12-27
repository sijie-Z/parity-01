import { BALANCE, floorSizeFor } from './balance';
import { CARDINALS, idx, inBounds, manhattan } from './grid';
import { deriveSeed, Rng } from './rng';
import { solveFloor } from './solver';
import type { Enemy, FloorState, Item, Parity, Pos, Tile } from './types';

export interface FloorParams {
  size: number;
  wallDensity: number;
  gates: number;
  hazardPatches: number;
  hazardSize: readonly [number, number];
  capacitors: number;
  portals: number;
  plates: number;
  inverters: number;
  motes: number;
  shards: number;
  enemies: number;
  sentinels: number;
  splitters: number;
}

export function floorParams(floorNumber: number): FloorParams {
  return {
    size: floorSizeFor(floorNumber),
    wallDensity: Math.min(0.16, 0.1 + floorNumber * 0.012),
    gates: floorNumber <= 1 ? 2 : floorNumber <= 2 ? 3 : Math.min(6, 4 + (floorNumber >= 6 ? 1 : 0)),
    hazardPatches: floorNumber <= 1 ? 1 : Math.min(4, 1 + Math.floor(floorNumber / 2)),
    hazardSize: [2, 3],
    capacitors: Math.min(5, 1 + Math.ceil(floorNumber / 2)),
    portals: floorNumber <= 1 ? 0 : floorNumber <= 5 ? 1 : 2,
    plates: floorNumber <= 2 ? 0 : floorNumber <= 5 ? 1 : 2,
    inverters: floorNumber <= 2 ? 0 : floorNumber <= 6 ? 1 : 2,
    motes: Math.min(8, 2 + floorNumber),
    shards: floorNumber <= 1 ? 1 : floorNumber <= 3 ? 2 : 3,
    enemies: floorNumber <= 1 ? 0 : Math.min(7, Math.ceil(floorNumber / 2)),
    sentinels: floorNumber >= 7 ? 2 : floorNumber >= 4 ? 1 : 0,
    splitters: floorNumber >= 10 ? 2 : floorNumber >= 7 ? 1 : 0,
  };
}

function randomParity(rng: Rng): Parity {
  return rng.chance(0.5) ? 1 : 0;
}

function clonePos(pos: Pos): Pos {
  return { x: pos.x, y: pos.y };
}

function tryGenerate(rng: Rng, floorNumber: number): FloorState | null {
  const params = floorParams(floorNumber);
  const size = params.size;
  const tiles: Tile[] = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const border = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      tiles.push(border ? { type: 'wall' } : { type: 'floor' });
    }
  }

  const k = (x: number, y: number): number => idx(size, x, y);
  const at = (x: number, y: number): Tile => tiles[k(x, y)]!;
  const isInterior = (x: number, y: number): boolean => x >= 1 && y >= 1 && x <= size - 2 && y <= size - 2;
  const start: Pos = { x: Math.floor(size / 2), y: size - 2 };

  // 1. Wall clusters.
  const interiorArea = (size - 2) * (size - 2);
  const targetWalls = Math.round(interiorArea * params.wallDensity);
  let wallsPlaced = 0;
  const maxWallAttempts = targetWalls * 4;
  for (let attempt = 0; attempt < maxWallAttempts && wallsPlaced < targetWalls; attempt += 1) {
    const x = rng.int(1, size - 2);
    const y = rng.int(1, size - 2);
    if (manhattan({ x, y }, start) < 2) continue;
    const horizontal = rng.chance(0.5);
    const length = rng.int(2, 4);
    const cells: Pos[] = [];
    let valid = true;
    for (let i = 0; i < length; i += 1) {
      const cx = x + (horizontal ? i : 0);
      const cy = y + (horizontal ? 0 : i);
      if (!isInterior(cx, cy) || at(cx, cy).type !== 'floor' || manhattan({ x: cx, y: cy }, start) < 2) {
        valid = false;
        break;
      }
      cells.push({ x: cx, y: cy });
    }
    if (!valid) continue;
    for (const cell of cells) at(cell.x, cell.y).type = 'wall';
    wallsPlaced += cells.length;
  }

  // 2. Connectivity cleanup: islands become walls, keep the main region.
  const startCell = k(start.x, start.y);
  const dist = new Int16Array(size * size).fill(-1);
  dist[startCell] = 0;
  const bfs: number[] = [startCell];
  for (let head = 0; head < bfs.length; head += 1) {
    const cur = bfs[head]!;
    const cx = cur % size;
    const cy = Math.floor(cur / size);
    for (const d of CARDINALS) {
      const nx = cx + d.dx;
      const ny = cy + d.dy;
      if (!inBounds(nx, ny, size, size)) continue;
      const ni = k(nx, ny);
      if (dist[ni] !== -1 || tiles[ni]!.type === 'wall') continue;
      dist[ni] = (dist[cur]! + 1) as number;
      bfs.push(ni);
    }
  }

  const reachable: Pos[] = [];
  for (let y = 1; y <= size - 2; y += 1) {
    for (let x = 1; x <= size - 2; x += 1) {
      if (at(x, y).type === 'wall') continue;
      if (dist[k(x, y)] === -1) {
        at(x, y).type = 'wall';
      } else {
        reachable.push({ x, y });
      }
    }
  }
  if (reachable.length < Math.max(14, Math.floor(interiorArea * 0.62))) return null;

  // 3. Exit on the far side of the room.
  let maxDist = 0;
  for (const cell of reachable) maxDist = Math.max(maxDist, dist[k(cell.x, cell.y)]!);
  const farThreshold = Math.max(3, Math.ceil(maxDist * 0.65));
  let exitCandidates = reachable.filter(
    (c) => dist[k(c.x, c.y)]! >= farThreshold && manhattan(c, start) >= 3,
  );
  if (exitCandidates.length === 0) {
    exitCandidates = reachable.filter((c) => dist[k(c.x, c.y)]! >= 3);
  }
  if (exitCandidates.length === 0) return null;
  const exit = clonePos(rng.pick(exitCandidates));
  at(exit.x, exit.y).type = 'exit';

  const used = new Set<number>([k(start.x, start.y), k(exit.x, exit.y)]);
  const wallNeighbors = (x: number, y: number): number => {
    let count = 0;
    for (const d of CARDINALS) {
      const nx = x + d.dx;
      const ny = y + d.dy;
      if (!isInterior(nx, ny) || at(nx, ny).type === 'wall') count += 1;
    }
    return count;
  };

  // 4. Parity gates, preferably tucked against walls.
  const placedGates: Pos[] = [];
  for (let i = 0; i < params.gates; i += 1) {
    const all = reachable.filter((c) => {
      const cell = k(c.x, c.y);
      return at(c.x, c.y).type === 'floor' && !used.has(cell) && dist[cell]! >= 2;
    });
    if (all.length === 0) break;
    const preferred = all.filter(
      (c) => wallNeighbors(c.x, c.y) >= 1 && placedGates.every((g) => manhattan(g, c) >= 2),
    );
    const wallSide = all.filter((c) => wallNeighbors(c.x, c.y) >= 1);
    const pool = preferred.length > 0 ? preferred : wallSide.length > 0 ? wallSide : all;
    const chosen = rng.pick(pool);
    at(chosen.x, chosen.y).type = 'gate';
    at(chosen.x, chosen.y).parity = randomParity(rng);
    used.add(k(chosen.x, chosen.y));
    placedGates.push(chosen);
  }

  // 5. Static hazard patches.
  for (let i = 0; i < params.hazardPatches; i += 1) {
    const baseCandidates = reachable.filter((c) => {
      const cell = k(c.x, c.y);
      return at(c.x, c.y).type === 'floor' && !used.has(cell) && dist[cell]! >= 2 && manhattan(c, exit) >= 2;
    });
    if (baseCandidates.length === 0) break;
    const parity = randomParity(rng);
    const targetSize = rng.int(params.hazardSize[0], params.hazardSize[1]);
    const patch: Pos[] = [rng.pick(baseCandidates)];
    let guard = 0;
    while (patch.length < targetSize && guard < 24) {
      guard += 1;
      const last = rng.pick(patch);
      for (const d of rng.shuffle(CARDINALS)) {
        const nx = last.x + d.dx;
        const ny = last.y + d.dy;
        if (!isInterior(nx, ny)) continue;
        if (at(nx, ny).type !== 'floor' || used.has(k(nx, ny))) continue;
        if (dist[k(nx, ny)]! < 2 || manhattan({ x: nx, y: ny }, exit) < 2) continue;
        if (patch.some((p) => p.x === nx && p.y === ny)) continue;
        patch.push({ x: nx, y: ny });
        break;
      }
    }
    for (const cell of patch) {
      at(cell.x, cell.y).type = 'static';
      at(cell.x, cell.y).parity = parity;
      used.add(k(cell.x, cell.y));
    }
  }

  // 6. Capacitors (one-shot score tiles).
  const placedCaps: Pos[] = [];
  for (let i = 0; i < params.capacitors; i += 1) {
    const candidates = reachable.filter((c) => {
      const cell = k(c.x, c.y);
      return at(c.x, c.y).type === 'floor' && !used.has(cell) && dist[cell]! >= 2;
    });
    if (candidates.length === 0) break;
    const spread = candidates.filter((c) => placedCaps.every((p) => manhattan(p, c) >= 2));
    const chosen = rng.pick(spread.length > 0 ? spread : candidates);
    at(chosen.x, chosen.y).type = 'capacitor';
    at(chosen.x, chosen.y).parity = randomParity(rng);
    at(chosen.x, chosen.y).spent = false;
    used.add(k(chosen.x, chosen.y));
    placedCaps.push(chosen);
  }

  // 7. Phase portals: a parity-gated entry paired with an exit across the room (floor 2+).
  const placedPortals: { entry: Pos; exit: Pos }[] = [];
  for (let i = 0; i < params.portals; i += 1) {
    const candidates = reachable.filter((c) => {
      const cell = k(c.x, c.y);
      return (
        at(c.x, c.y).type === 'floor' &&
        !used.has(cell) &&
        dist[cell]! >= 2 &&
        manhattan(c, exit) >= 2 &&
        placedPortals.every((pair) => manhattan(pair.entry, c) >= 2 && manhattan(pair.exit, c) >= 2)
      );
    });
    if (candidates.length === 0) return null;
    const entry = clonePos(rng.pick(candidates));
    let exitPool: Pos[] = [];
    for (const minGap of [4, 3, 2]) {
      exitPool = candidates.filter((c) => manhattan(c, entry) >= minGap);
      if (exitPool.length > 0) break;
    }
    if (exitPool.length === 0) return null;
    const portalExit = clonePos(rng.pick(exitPool));
    const pairId = i + 1;
    at(entry.x, entry.y).type = 'portal';
    at(entry.x, entry.y).role = 'entry';
    at(entry.x, entry.y).pairId = pairId;
    at(entry.x, entry.y).parity = randomParity(rng);
    at(portalExit.x, portalExit.y).type = 'portal';
    at(portalExit.x, portalExit.y).role = 'exit';
    at(portalExit.x, portalExit.y).pairId = pairId;
    used.add(k(entry.x, entry.y));
    used.add(k(portalExit.x, portalExit.y));
    placedPortals.push({ entry, exit: portalExit });
  }

  // 8. Pressure plates with linked shutters (floor 3+): pressing a plate permanently opens its shutters.
  const placedPlates: Pos[] = [];
  const placedShutters: Pos[] = [];
  for (let i = 0; i < params.plates; i += 1) {
    const linkId = i + 1;
    const plateCandidates = reachable.filter((c) => {
      const cell = k(c.x, c.y);
      return (
        at(c.x, c.y).type === 'floor' &&
        !used.has(cell) &&
        dist[cell]! >= 2 &&
        manhattan(c, exit) >= 2 &&
        placedPlates.every((p) => manhattan(p, c) >= 3) &&
        placedShutters.every((p) => manhattan(p, c) >= 2)
      );
    });
    if (plateCandidates.length === 0) return null;
    const plate = clonePos(rng.pick(plateCandidates));
    at(plate.x, plate.y).type = 'plate';
    at(plate.x, plate.y).linkId = linkId;
    at(plate.x, plate.y).pressed = false;
    used.add(k(plate.x, plate.y));
    placedPlates.push(plate);

    const shutterCandidates = (minWallNeighbors: number): Pos[] =>
      reachable.filter((c) => {
        const cell = k(c.x, c.y);
        if (at(c.x, c.y).type !== 'floor' || used.has(cell)) return false;
        if (dist[cell]! < 2) return false;
        if (wallNeighbors(c.x, c.y) < minWallNeighbors) return false;
        if (placedPlates.some((p) => manhattan(p, c) < 2)) return false;
        return placedShutters.every((p) => manhattan(p, c) >= 2);
      });
    for (let s = 0; s < 2; s += 1) {
      let pool: Pos[] = [];
      for (const minWalls of [2, 1, 0]) {
        pool = shutterCandidates(minWalls);
        if (pool.length > 0) break;
      }
      if (pool.length === 0) return null;
      const shutter = clonePos(rng.pick(pool));
      at(shutter.x, shutter.y).type = 'shutter';
      at(shutter.x, shutter.y).linkId = linkId;
      at(shutter.x, shutter.y).open = false;
      used.add(k(shutter.x, shutter.y));
      placedShutters.push(shutter);
    }
  }

  // 9. Phase mirrors (floor 3+): landing on one reverses this step's parity flip.
  const placedMirrors: Pos[] = [];
  for (let i = 0; i < params.inverters; i += 1) {
    const candidates = reachable.filter((c) => {
      const cell = k(c.x, c.y);
      return (
        at(c.x, c.y).type === 'floor' &&
        !used.has(cell) &&
        dist[cell]! >= 2 &&
        manhattan(c, start) >= 2 &&
        manhattan(c, exit) >= 2 &&
        placedMirrors.every((p) => manhattan(p, c) >= 3)
      );
    });
    if (candidates.length === 0) return null;
    const openCandidates = candidates.filter((c) => wallNeighbors(c.x, c.y) <= 1);
    const chosen = clonePos(rng.pick(openCandidates.length > 0 ? openCandidates : candidates));
    at(chosen.x, chosen.y).type = 'inverter';
    used.add(k(chosen.x, chosen.y));
    placedMirrors.push(chosen);
  }

  // 10. Shards: spread across anchors (start, exit, other shards).
  const items: Item[] = [];
  let nextItemId = 1;
  const shardPositions: Pos[] = [];
  for (let i = 0; i < params.shards; i += 1) {
    const anchors: Pos[] = [start, exit, ...shardPositions];
    const candidates: { cell: Pos; score: number }[] = [];
    for (const c of reachable) {
      const cellIndex = k(c.x, c.y);
      if (at(c.x, c.y).type !== 'floor' || used.has(cellIndex)) continue;
      if (manhattan(c, start) < 2) continue;
      let minAnchor = Infinity;
      for (const anchor of anchors) minAnchor = Math.min(minAnchor, manhattan(c, anchor));
      candidates.push({ cell: c, score: minAnchor * 2 + dist[cellIndex]! });
    }
    if (candidates.length === 0) return null;
    candidates.sort((a, b) => b.score - a.score);
    const topCount = Math.max(1, Math.min(4, Math.ceil(candidates.length * 0.25)));
    const chosen = clonePos(rng.pick(candidates.slice(0, topCount)).cell);
    shardPositions.push(chosen);
    used.add(k(chosen.x, chosen.y));
    items.push({ id: nextItemId, kind: 'shard', pos: chosen, collected: false });
    nextItemId += 1;
  }

  // 11. Motes (optional score pickups).
  for (let i = 0; i < params.motes; i += 1) {
    const candidates = reachable.filter((c) => {
      const cellIndex = k(c.x, c.y);
      return at(c.x, c.y).type === 'floor' && !used.has(cellIndex);
    });
    if (candidates.length === 0) break;
    const chosen = clonePos(rng.pick(candidates));
    used.add(k(chosen.x, chosen.y));
    items.push({ id: nextItemId, kind: 'mote', pos: chosen, collected: false });
    nextItemId += 1;
  }

  // 12. Glitches, far enough from the start and from each other.
  const enemies: Enemy[] = [];
  const startParity = randomParity(rng);
  for (let i = 0; i < params.enemies; i += 1) {
    const pickCandidates = (minDist: number): Pos[] =>
      reachable.filter((c) => {
        const cellIndex = k(c.x, c.y);
        return (
          at(c.x, c.y).type === 'floor' &&
          !used.has(cellIndex) &&
          dist[cellIndex]! >= minDist &&
          enemies.every((e) => manhattan(e.pos, c) >= 2)
        );
      });
    let candidates = pickCandidates(4);
    if (candidates.length === 0) candidates = pickCandidates(3);
    if (candidates.length === 0) break;
    const chosen = clonePos(rng.pick(candidates));
    const parity = ((startParity + i) % 2) as Parity;
    enemies.push({ id: 1000 + i, kind: 'glitch', pos: chosen, parity });
    used.add(k(chosen.x, chosen.y));
  }

  // 13. Sentinels: stationary line-of-sight turrets from floor 4 onward.
  const sentinelParity = randomParity(rng);
  for (let i = 0; i < params.sentinels; i += 1) {
    const pickCandidates = (minDist: number): Pos[] =>
      reachable.filter((c) => {
        const cellIndex = k(c.x, c.y);
        return (
          at(c.x, c.y).type === 'floor' &&
          !used.has(cellIndex) &&
          dist[cellIndex]! >= minDist &&
          enemies.every((e) => manhattan(e.pos, c) >= 2)
        );
      });
    let candidates = pickCandidates(4);
    if (candidates.length === 0) candidates = pickCandidates(3);
    if (candidates.length === 0) return null;
    const chosen = clonePos(rng.pick(candidates));
    const parity = ((sentinelParity + i) % 2) as Parity;
    enemies.push({ id: 2000 + i, kind: 'sentinel', pos: chosen, parity });
    used.add(k(chosen.x, chosen.y));
  }

  // 14. Splitters: stationary enemies that split into two opposite-parity glitches when defeated (floor 7+).
  const splitterParity = randomParity(rng);
  for (let i = 0; i < params.splitters; i += 1) {
    const pickCandidates = (minDist: number): Pos[] =>
      reachable.filter((c) => {
        const cellIndex = k(c.x, c.y);
        return (
          at(c.x, c.y).type === 'floor' &&
          !used.has(cellIndex) &&
          dist[cellIndex]! >= minDist &&
          enemies.every((e) => manhattan(e.pos, c) >= 2)
        );
      });
    let candidates = pickCandidates(4);
    if (candidates.length === 0) candidates = pickCandidates(3);
    if (candidates.length === 0) return null;
    const chosen = clonePos(rng.pick(candidates));
    const parity = ((splitterParity + i) % 2) as Parity;
    enemies.push({ id: 3000 + i, kind: 'splitter', pos: chosen, parity });
    used.add(k(chosen.x, chosen.y));
  }

  const shardsTotal = items.filter((item) => item.kind === 'shard').length;
  const motesTotal = items.filter((item) => item.kind === 'mote').length;
  const capacitorsTotal = tiles.filter((tile) => tile.type === 'capacitor').length;

  return {
    index: floorNumber,
    width: size,
    height: size,
    tiles,
    player: {
      pos: start,
      parity: 0,
      integrity: BALANCE.startIntegrity,
      maxIntegrity: BALANCE.maxIntegrity,
      flips: BALANCE.startFlips,
    },
    enemies,
    items,
    exit,
    exitOpen: false,
    turn: 0,
    integrityLost: 0,
    shardsTotal,
    motesTotal,
    capacitorsTotal,
  };
}

function fallbackFloor(floorNumber: number): FloorState {
  const size = floorSizeFor(floorNumber);
  const tiles: Tile[] = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const border = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      tiles.push(border ? { type: 'wall' } : { type: 'floor' });
    }
  }
  const start: Pos = { x: Math.floor(size / 2), y: size - 2 };
  const exit: Pos = { x: Math.floor(size / 2), y: 1 };
  tiles[idx(size, exit.x, exit.y)] = { type: 'exit' };
  const items: Item[] = [
    { id: 1, kind: 'shard', pos: { x: 1, y: 1 }, collected: false },
    { id: 2, kind: 'mote', pos: { x: size - 2, y: size - 2 }, collected: false },
  ];
  return {
    index: floorNumber,
    width: size,
    height: size,
    tiles,
    player: {
      pos: start,
      parity: 0,
      integrity: BALANCE.startIntegrity,
      maxIntegrity: BALANCE.maxIntegrity,
      flips: BALANCE.startFlips,
    },
    enemies: [],
    items,
    exit,
    exitOpen: false,
    turn: 0,
    integrityLost: 0,
    shardsTotal: 1,
    motesTotal: 1,
    capacitorsTotal: 0,
  };
}

export function generateFloor(seed: number, floorNumber: number): FloorState {
  for (let attempt = 0; attempt < BALANCE.generator.maxAttempts; attempt += 1) {
    const rng = new Rng(deriveSeed(seed, `floor:${floorNumber}:${attempt}`));
    const floor = tryGenerate(rng, floorNumber);
    if (floor && solveFloor(floor, BALANCE.generator.maxSolveHpLoss).solved) {
      return floor;
    }
  }
  return fallbackFloor(floorNumber);
}
