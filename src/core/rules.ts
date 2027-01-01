import { BALANCE, targetFloorsFor } from './balance';
import { localDayKey, seedForDay } from './daily';
import { CARDINALS, DIR_VECTORS, idx, inBounds, portalExitCell } from './grid';
import { generateFloor } from './generator';
import {
  countModule,
  floorClearBonusFor,
  killValueFor,
  maxIntegrityFor,
  moteValueFor,
  overclockFlipsFor,
  resonatorFlipsFor,
  rollModuleChoices,
  sentinelKillValueFor,
  splitterKillValueFor,
  startFlipsFor,
} from './modules';
import { randomSeed } from './rng';
import { buildTrialFloor, isTrialId, trialById, TRIALS, type TrialId } from './trials';
import { resolveFloor } from './tutorial';
import type {
  Action,
  BlockReason,
  DamageSource,
  Direction,
  Enemy,
  FloorState,
  GameEvent,
  Mode,
  ModuleId,
  Parity,
  Pos,
  RunState,
  SpawnedEnemy,
  Tile,
  Transition,
} from './types';

export function flip(parity: Parity): Parity {
  return parity === 0 ? 1 : 0;
}

export function tileAt(floor: FloorState, x: number, y: number): Tile | undefined {
  if (!inBounds(x, y, floor.width, floor.height)) return undefined;
  return floor.tiles[idx(floor.width, x, y)];
}

export function remainingShards(floor: FloorState): number {
  let count = 0;
  for (const item of floor.items) {
    if (item.kind === 'shard' && !item.collected) count += 1;
  }
  return count;
}

/**
 * True when `from` and `to` share a row or column and no wall, void, gate or closed shutter sits between them.
 * The target tile itself never blocks sight, so a player standing on a gate can still be seen.
 */
export function hasLineOfSight(floor: FloorState, from: Pos, to: Pos): boolean {
  if (from.x === to.x && from.y === to.y) return false;
  if (from.x !== to.x && from.y !== to.y) return false;
  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);
  let x = from.x + dx;
  let y = from.y + dy;
  while (x !== to.x || y !== to.y) {
    const tile = tileAt(floor, x, y);
    if (!tile || tile.type === 'wall' || tile.type === 'void' || tile.type === 'gate') return false;
    if (tile.type === 'shutter' && tile.open !== true) return false;
    x += dx;
    y += dy;
  }
  return true;
}

const SPLITTER_CHILD_PARITIES: readonly Parity[] = [0, 1];

function canHostSplitChild(floor: FloorState, pos: Pos): boolean {
  if (!inBounds(pos.x, pos.y, floor.width, floor.height)) return false;
  const tile = tileAt(floor, pos.x, pos.y);
  if (!tile) return false;
  if (
    tile.type === 'wall' ||
    tile.type === 'void' ||
    tile.type === 'gate' ||
    tile.type === 'portal' ||
    tile.type === 'shutter' ||
    tile.type === 'exit'
  ) {
    return false;
  }
  if (floor.player.pos.x === pos.x && floor.player.pos.y === pos.y) return false;
  return !floor.enemies.some((enemy) => enemy.pos.x === pos.x && enemy.pos.y === pos.y);
}

/**
 * Splitter death: scan adjacent cells in fixed CARDINALS order (up, right, down, left) and
 * spawn up to two glitches of opposite parity (0 first, then 1). With no room, nothing spawns.
 */
function spawnSplitterChildren(floor: FloorState, origin: Pos): SpawnedEnemy[] {
  const cells: Pos[] = [];
  for (const dir of CARDINALS) {
    const candidate: Pos = { x: origin.x + dir.dx, y: origin.y + dir.dy };
    if (canHostSplitChild(floor, candidate)) cells.push(candidate);
    if (cells.length === SPLITTER_CHILD_PARITIES.length) break;
  }
  if (cells.length === 0) return [];

  let highestId = 3000;
  for (const enemy of floor.enemies) highestId = Math.max(highestId, enemy.id);
  const spawned: SpawnedEnemy[] = [];
  cells.forEach((pos, index) => {
    const child: SpawnedEnemy = {
      id: highestId + index + 1,
      pos,
      parity: SPLITTER_CHILD_PARITIES[index]!,
    };
    floor.enemies.push({ id: child.id, kind: 'glitch', pos: { ...pos }, parity: child.parity });
    spawned.push(child);
  });
  return spawned;
}

export interface CreateRunOptions {
  mode: Mode;
  seed?: number;
  dayKey?: string | null;
  trialId?: TrialId;
}

function buildFloorFor(mode: Mode, seed: number, floorNumber: number): FloorState {
  return mode === 'trial' ? generateFloor(seed, floorNumber) : resolveFloor(seed, floorNumber);
}

export function createRun(options: CreateRunOptions): RunState {
  const mode = options.mode;
  const trial =
    mode === 'trial' ? trialById(isTrialId(options.trialId) ? options.trialId : TRIALS[0]!.id) : null;
  const dayKey = mode === 'daily' ? (options.dayKey ?? localDayKey()) : null;
  const seed =
    mode === 'daily' ? seedForDay(dayKey!) : trial ? trial.seed : (options.seed ?? randomSeed()) >>> 0;
  const floor = trial ? buildTrialFloor(trial) : buildFloorFor(mode, seed, 1);
  return {
    version: 1,
    mode,
    seed,
    dayKey,
    trialId: trial ? trial.id : null,
    floorNumber: 1,
    targetFloors: targetFloorsFor(mode),
    floor,
    phase: 'playing',
    modules: [],
    bufferUsed: 0,
    floorLog: [],
    actions: [],
    modulePicks: [],
    score: 0,
    steps: 0,
    shardsCollected: 0,
    shardsAvailable: floor.shardsTotal,
    motesCollected: 0,
    motesAvailable: floor.motesTotal,
    capacitorsCharged: 0,
    kills: 0,
    integrityLost: 0,
  };
}

export interface MovePreview {
  dir: Direction;
  valid: boolean;
  reason?: BlockReason;
  to: Pos;
  parity: Parity;
  kills: boolean;
  enemyId?: number;
  enemyParity?: Parity;
  willCharge: boolean;
  willHurt: boolean;
  clearsFloor: boolean;
  teleports: boolean;
  teleportTo?: Pos;
  pressesPlate: boolean;
  opensLinkId?: number;
  willInvert: boolean;
}

/** Paired exit cell for a portal pair, unless an enemy occupies it (teleport is then cancelled). */
function teleportDestination(floor: FloorState, pairId: number): Pos | null {
  const cell = portalExitCell(floor, pairId);
  if (cell < 0) return null;
  const x = cell % floor.width;
  const y = Math.floor(cell / floor.width);
  if (floor.enemies.some((enemy) => enemy.pos.x === x && enemy.pos.y === y)) return null;
  return { x, y };
}

export function previewMove(floor: FloorState, dir: Direction): MovePreview {
  const player = floor.player;
  const nextParity = flip(player.parity);
  const vector = DIR_VECTORS[dir];
  const to: Pos = { x: player.pos.x + vector.dx, y: player.pos.y + vector.dy };
  const tile = tileAt(floor, to.x, to.y);
  const base: MovePreview = {
    dir,
    valid: false,
    to,
    parity: nextParity,
    kills: false,
    willCharge: false,
    willHurt: false,
    clearsFloor: false,
    teleports: false,
    pressesPlate: false,
    willInvert: false,
  };

  if (!tile || tile.type === 'wall' || tile.type === 'void') {
    return { ...base, reason: 'wall' };
  }
  if (tile.type === 'gate' && tile.parity !== nextParity) {
    return { ...base, reason: 'gate' };
  }
  if (tile.type === 'shutter' && tile.open !== true) {
    return { ...base, reason: 'shutter' };
  }
  const enemy = floor.enemies.find((e) => e.pos.x === to.x && e.pos.y === to.y);
  if (enemy && enemy.parity !== nextParity) {
    return { ...base, reason: 'enemy', enemyId: enemy.id, enemyParity: enemy.parity };
  }

  const kills = Boolean(enemy);
  const willHurt = tile.type === 'static' && tile.parity === nextParity;
  const willCharge = tile.type === 'capacitor' && tile.parity === nextParity && !tile.spent;
  const pressesPlate = tile.type === 'plate' && tile.pressed !== true;
  const collectsLastShard =
    floor.items.some(
      (item) => item.kind === 'shard' && !item.collected && item.pos.x === to.x && item.pos.y === to.y,
    ) && remainingShards(floor) === 1;
  const exitOpenAfterMove = floor.exitOpen || collectsLastShard;
  const clearsFloor = to.x === floor.exit.x && to.y === floor.exit.y && exitOpenAfterMove;
  const teleportTo =
    tile.type === 'portal' && tile.role === 'entry' && tile.parity === nextParity
      ? teleportDestination(floor, tile.pairId ?? 0)
      : null;

  return {
    ...base,
    valid: true,
    kills,
    enemyId: enemy?.id,
    enemyParity: enemy?.parity,
    willCharge,
    willHurt,
    clearsFloor,
    teleports: teleportTo !== null,
    teleportTo: teleportTo ?? undefined,
    pressesPlate,
    opensLinkId: pressesPlate ? (tile.linkId ?? 0) : undefined,
    willInvert: tile.type === 'inverter',
  };
}

export function getValidDirections(state: RunState): Direction[] {
  if (state.phase !== 'playing') return [];
  const dirs: Direction[] = [];
  for (const c of CARDINALS) {
    if (previewMove(state.floor, c.dir).valid) dirs.push(c.dir);
  }
  return dirs;
}

function absorbDamage(next: RunState): number {
  const buffer = countModule(next.modules, 'buffer');
  if (buffer === 0 || next.bufferUsed >= buffer) return 1;
  next.bufferUsed += 1;
  return Math.max(0, 1 - buffer * BALANCE.modules.bufferDamageReduction);
}

/** Applies one point of incoming damage (after buffer core). Returns true when it ends the run. */
function applyDamage(next: RunState, source: DamageSource, events: GameEvent[]): boolean {
  const player = next.floor.player;
  const damage = absorbDamage(next);
  if (damage <= 0) {
    events.push({ type: 'absorbed', pos: { ...player.pos }, source });
    return false;
  }
  player.integrity -= damage;
  next.integrityLost += damage;
  next.floor.integrityLost += damage;
  events.push({
    type: 'hurt',
    pos: { ...player.pos },
    amount: damage,
    source,
    remaining: player.integrity,
  });
  if (player.integrity <= 0) {
    next.phase = 'gameOver';
    events.push({ type: 'gameOver', floor: next.floorNumber });
    return true;
  }
  return false;
}

function resolveEnemyPhase(next: RunState, events: GameEvent[], actingIds: ReadonlySet<number>): void {
  const floor = next.floor;
  const player = floor.player;
  const { width } = floor;
  const occupied = new Set<number>(floor.enemies.map((e) => idx(width, e.pos.x, e.pos.y)));

  for (const enemy of floor.enemies) {
    if (!actingIds.has(enemy.id)) continue;
    if (enemy.kind === 'splitter') continue;
    if (enemy.kind === 'sentinel') {
      // Sentinels never move; they shoot along an unobstructed row or column.
      if (enemy.parity === player.parity && hasLineOfSight(floor, enemy.pos, player.pos)) {
        if (applyDamage(next, 'sentinel', events)) return;
      }
      continue;
    }

    const path = enemyPath(floor, enemy, occupied);
    if (!path || path.length === 0) continue;

    if (path.length === 1) {
      if (enemy.parity === player.parity) {
        if (applyDamage(next, 'glitch', events)) return;
      } else {
        events.push({ type: 'enemyFizzle', enemyId: enemy.id, pos: { ...enemy.pos } });
      }
      continue;
    }

    const step = path[0]!;
    const from = { ...enemy.pos };
    occupied.delete(idx(width, enemy.pos.x, enemy.pos.y));
    enemy.pos = { x: step.x, y: step.y };
    occupied.add(idx(width, enemy.pos.x, enemy.pos.y));
    events.push({ type: 'enemyMove', enemyId: enemy.id, from, to: { ...enemy.pos } });
  }
}

function enemyPath(floor: FloorState, enemy: Enemy, occupied: Set<number>): Pos[] | null {
  const { width, height } = floor;
  const startCell = idx(width, enemy.pos.x, enemy.pos.y);
  const goalCell = idx(width, floor.player.pos.x, floor.player.pos.y);
  if (startCell === goalCell) return [];

  const prev = new Int32Array(width * height).fill(-2);
  prev[startCell] = -1;
  const queue: number[] = [startCell];
  let found = false;

  for (let head = 0; head < queue.length && !found; head += 1) {
    const cur = queue[head]!;
    const cx = cur % width;
    const cy = Math.floor(cur / width);
    for (const dir of CARDINALS) {
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (!inBounds(nx, ny, width, height)) continue;
      const ni = idx(width, nx, ny);
      if (prev[ni] !== -2) continue;
      const tile = floor.tiles[ni]!;
      const isGoal = ni === goalCell;
      if (
        (tile.type === 'wall' ||
          tile.type === 'void' ||
          tile.type === 'gate' ||
          (tile.type === 'shutter' && tile.open !== true)) &&
        !isGoal
      ) {
        continue;
      }
      if (!isGoal && occupied.has(ni)) continue;
      prev[ni] = cur;
      queue.push(ni);
      if (isGoal) {
        found = true;
        break;
      }
    }
  }

  if (prev[goalCell] === -2) return null;
  const path: Pos[] = [];
  let cur = goalCell;
  while (cur !== startCell) {
    path.push({ x: cur % width, y: Math.floor(cur / width) });
    const parent = prev[cur]!;
    if (parent < 0) return null;
    cur = parent;
  }
  path.reverse();
  return path;
}

export function applyAction(state: RunState, action: Action): Transition {
  if (state.phase !== 'playing') return { state, events: [] };

  const events: GameEvent[] = [];
  const next: RunState = structuredClone(state);
  const floor = next.floor;
  const player = floor.player;
  const nextParity = flip(player.parity);
  // Enemies present before this action act in the enemy phase; splitter children wait until next turn.
  const actingIds = new Set<number>(floor.enemies.map((enemy) => enemy.id));

  if (action === 'wait') {
    if (player.flips <= 0) {
      events.push({ type: 'blocked', reason: 'flips' });
      return { state, events };
    }
    player.parity = nextParity;
    player.flips -= 1;
    floor.turn += 1;
    next.steps += 1;
    events.push({ type: 'wait', parity: nextParity });
  } else {
    const preview = previewMove(floor, action);
    if (!preview.valid) {
      events.push({ type: 'blocked', reason: preview.reason ?? 'wall', dir: action });
      return { state, events };
    }
    const from: Pos = { ...player.pos };
    const to: Pos = { ...preview.to };
    let splitterOrigin: Pos | null = null;

    if (preview.kills) {
      const victim = floor.enemies.find((e) => e.pos.x === to.x && e.pos.y === to.y);
      if (victim) {
        floor.enemies = floor.enemies.filter((e) => e.id !== victim.id);
        next.kills += 1;
        next.score +=
          victim.kind === 'sentinel'
            ? sentinelKillValueFor(next.modules)
            : victim.kind === 'splitter'
              ? splitterKillValueFor(next.modules)
              : killValueFor(next.modules);
        player.flips += resonatorFlipsFor(next.modules);
        events.push({
          type: 'enemyKilled',
          enemyId: victim.id,
          kind: victim.kind,
          pos: { ...to },
          parity: victim.parity,
        });
        if (victim.kind === 'splitter') splitterOrigin = { ...to };
      }
    }

    player.pos = { x: to.x, y: to.y };
    player.parity = nextParity;
    floor.turn += 1;
    next.steps += 1;
    events.push({ type: 'move', from, to, parity: nextParity });

    if (splitterOrigin) {
      const spawned = spawnSplitterChildren(floor, splitterOrigin);
      events.push({ type: 'enemiesSpawned', from: { ...splitterOrigin }, spawned });
    }
  }
  next.actions.push(action);

  // Tile effect at the landing cell, resolved against the new parity.
  const landed = tileAt(floor, player.pos.x, player.pos.y)!;
  if (landed.type === 'static' && landed.parity === player.parity) {
    if (applyDamage(next, 'static', events)) return { state: next, events };
  } else if (landed.type === 'capacitor' && landed.parity === player.parity && !landed.spent) {
    landed.spent = true;
    next.capacitorsCharged += 1;
    next.score += BALANCE.score.capacitor;
    player.flips += overclockFlipsFor(next.modules);
    events.push({ type: 'charge', pos: { ...player.pos }, value: BALANCE.score.capacitor });
  } else if (landed.type === 'portal' && landed.role === 'entry' && landed.parity === player.parity) {
    // Phase portal: an entry opened by the landing parity sends the player to its paired exit.
    const destination = teleportDestination(floor, landed.pairId ?? 0);
    if (destination) {
      const portalFrom = { ...player.pos };
      player.pos = destination;
      events.push({
        type: 'teleport',
        from: portalFrom,
        to: { ...destination },
        parity: player.parity,
        pairId: landed.pairId ?? 0,
      });
    }
  } else if (landed.type === 'plate' && landed.pressed !== true) {
    // Pressure plate: one-shot trigger that permanently opens every linked shutter.
    landed.pressed = true;
    const linkId = landed.linkId ?? 0;
    const opened: Pos[] = [];
    for (let cell = 0; cell < floor.tiles.length; cell += 1) {
      const tile = floor.tiles[cell]!;
      if (tile.type !== 'shutter' || tile.open === true || (tile.linkId ?? 0) !== linkId) continue;
      tile.open = true;
      opened.push({ x: cell % floor.width, y: Math.floor(cell / floor.width) });
    }
    events.push({ type: 'platePressed', pos: { ...player.pos }, linkId, opened });
  }

  // Phase mirror: after landing resolution, flip the form once more (the step's flip is cancelled).
  const resting = tileAt(floor, player.pos.x, player.pos.y)!;
  if (resting.type === 'inverter') {
    player.parity = flip(player.parity);
    events.push({ type: 'inverted', pos: { ...player.pos }, parity: player.parity });
  }

  // Item pickup.
  for (const item of floor.items) {
    if (item.collected || item.pos.x !== player.pos.x || item.pos.y !== player.pos.y) continue;
    if (item.kind === 'shard') {
      item.collected = true;
      next.shardsCollected += 1;
      next.score += BALANCE.score.shard;
      const remaining = remainingShards(floor);
      events.push({ type: 'shard', pos: { ...item.pos }, value: BALANCE.score.shard, remaining });
      if (remaining === 0 && !floor.exitOpen) {
        floor.exitOpen = true;
        events.push({ type: 'exitOpen' });
      }
    } else {
      item.collected = true;
      next.motesCollected += 1;
      const value = moteValueFor(next.modules);
      next.score += value;
      events.push({ type: 'mote', pos: { ...item.pos }, value });
    }
  }

  // Exit.
  if (player.pos.x === floor.exit.x && player.pos.y === floor.exit.y) {
    if (floor.exitOpen) {
      const bonus = floorClearBonusFor(next.modules, next.floorNumber, player.flips);
      next.score += bonus;
      next.phase = 'floorClear';
      let motesCollected = 0;
      let shardsCollected = 0;
      for (const item of floor.items) {
        if (!item.collected) continue;
        if (item.kind === 'mote') motesCollected += 1;
        else shardsCollected += 1;
      }
      next.floorLog.push({
        floor: next.floorNumber,
        steps: floor.turn,
        integrityLost: floor.integrityLost,
        motesCollected,
        motesTotal: floor.motesTotal,
        shardsCollected,
        shardsTotal: floor.shardsTotal,
      });
      events.push({ type: 'floorClear', floor: next.floorNumber, bonus });
      return { state: next, events };
    }
    if (action !== 'wait') {
      events.push({ type: 'exitLocked', pos: { ...player.pos } });
    }
  }

  resolveEnemyPhase(next, events, actingIds);
  return { state: next, events };
}

export function advanceFloor(state: RunState, moduleChoice?: ModuleId): Transition {
  if (state.phase !== 'floorClear') return { state, events: [] };

  const events: GameEvent[] = [];
  const next: RunState = structuredClone(state);

  if (next.targetFloors !== null && next.floorNumber >= next.targetFloors) {
    const bonus = Math.max(0, next.floor.player.integrity) * BALANCE.score.winIntegrityBonus;
    next.score += bonus;
    next.phase = 'won';
    events.push({ type: 'win', floor: next.floorNumber, bonus });
    return { state: next, events };
  }

  let picked: ModuleId | null = null;
  if (moduleChoice) {
    const choices = rollModuleChoices(next.seed, next.floorNumber);
    if (choices.includes(moduleChoice)) {
      next.modules.push(moduleChoice);
      picked = moduleChoice;
    }
  }

  const previousPlayer = next.floor.player;
  const nextFloorNumber = next.floorNumber + 1;
  const newFloor = buildFloorFor(next.mode, next.seed, nextFloorNumber);
  const maxIntegrity = maxIntegrityFor(next.modules);
  const healedIntegrity = Math.min(maxIntegrity, previousPlayer.integrity + BALANCE.healOnFloorClear);
  newFloor.player = {
    pos: { ...newFloor.player.pos },
    parity: 0,
    integrity: healedIntegrity,
    maxIntegrity,
    flips: startFlipsFor(next.modules),
  };

  next.floorNumber = nextFloorNumber;
  next.floor = newFloor;
  next.phase = 'playing';
  next.bufferUsed = 0;
  next.modulePicks.push(picked);
  next.shardsAvailable += newFloor.shardsTotal;
  next.motesAvailable += newFloor.motesTotal;
  return { state: next, events };
}
