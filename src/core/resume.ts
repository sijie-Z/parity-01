import { BALANCE } from './balance';
import { seedForDay } from './daily';
import { countModule, MODULE_IDS } from './modules';
import { isTrialId, trialById } from './trials';
import type { Action, ModuleId, RunState } from './types';

const TILE_TYPES = new Set([
  'void',
  'wall',
  'floor',
  'gate',
  'static',
  'capacitor',
  'portal',
  'plate',
  'shutter',
  'inverter',
  'exit',
]);
const MODULE_SET = new Set<string>(MODULE_IDS);
const ACTION_SET = new Set<string>(['up', 'down', 'left', 'right', 'wait']);
const DAY_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

function isNonNegativeInt(value: unknown): value is number {
  return isInt(value) && value >= 0;
}

function isPositiveInt(value: unknown): value is number {
  return isInt(value) && value >= 1;
}

function isParity(value: unknown): value is 0 | 1 {
  return value === 0 || value === 1;
}

function isPosInBounds(value: unknown, width: number, height: number): value is { x: number; y: number } {
  return (
    isRecord(value) &&
    isInt(value.x) &&
    isInt(value.y) &&
    value.x >= 0 &&
    value.y >= 0 &&
    value.x < width &&
    value.y < height
  );
}

const COUNTER_KEYS = [
  'score',
  'steps',
  'shardsCollected',
  'shardsAvailable',
  'motesCollected',
  'motesAvailable',
  'capacitorsCharged',
  'kills',
  'integrityLost',
] as const;

/**
 * Validates a JSON-parsed run snapshot before it is offered as "continue run".
 * Returns the original object typed as RunState, or null when anything is off.
 */
export function normalizeRunState(raw: unknown): RunState | null {
  if (!isRecord(raw)) return null;
  if (raw.version !== 1) return null;
  if (raw.mode !== 'daily' && raw.mode !== 'free' && raw.mode !== 'trial') return null;

  const mode = raw.mode;
  if (!isNonNegativeInt(raw.seed) || raw.seed > 0xffffffff) return null;

  // Snapshots written before trial mode existed omit trialId; treat them as null.
  const trialId = raw.trialId === undefined ? null : raw.trialId;
  if (mode === 'daily') {
    if (trialId !== null) return null;
    if (typeof raw.dayKey !== 'string' || !DAY_KEY_PATTERN.test(raw.dayKey)) return null;
    if (raw.seed !== seedForDay(raw.dayKey)) return null;
    if (raw.targetFloors !== BALANCE.dailyFloors) return null;
  } else if (mode === 'trial') {
    if (!isTrialId(trialId)) return null;
    if (raw.seed !== trialById(trialId).seed) return null;
    if (raw.dayKey !== null || raw.targetFloors !== 1) return null;
  } else {
    if (trialId !== null || raw.dayKey !== null || raw.targetFloors !== null) return null;
  }

  if (!isInt(raw.floorNumber) || raw.floorNumber < 1 || raw.floorNumber > 100000) return null;
  if (mode === 'trial' && raw.floorNumber !== 1) return null;
  if (raw.phase !== 'playing' && raw.phase !== 'floorClear') return null;

  for (const key of COUNTER_KEYS) {
    if (!isNonNegativeInt(raw[key])) return null;
  }

  if (
    !Array.isArray(raw.modules) ||
    !raw.modules.every((id) => typeof id === 'string' && MODULE_SET.has(id))
  ) {
    return null;
  }
  // Current snapshots store how many buffer absorbs were spent this floor; legacy snapshots stored a boolean.
  let bufferUsed: number;
  if (typeof raw.bufferUsed === 'boolean') bufferUsed = raw.bufferUsed ? 1 : 0;
  else if (isNonNegativeInt(raw.bufferUsed)) bufferUsed = raw.bufferUsed;
  else return null;
  if (bufferUsed > countModule(raw.modules as ModuleId[], 'buffer')) return null;

  if (!Array.isArray(raw.floorLog)) return null;
  const expectedLogLength = raw.phase === 'floorClear' ? raw.floorNumber : raw.floorNumber - 1;
  if (raw.floorLog.length !== expectedLogLength) return null;
  for (let index = 0; index < raw.floorLog.length; index += 1) {
    const entry = raw.floorLog[index];
    if (!isRecord(entry)) return null;
    if (entry.floor !== index + 1) return null;
    for (const key of [
      'floor',
      'steps',
      'integrityLost',
      'motesCollected',
      'motesTotal',
      'shardsCollected',
      'shardsTotal',
    ] as const) {
      if (!isNonNegativeInt(entry[key])) return null;
    }
  }

  // Snapshots written before the replay log existed omit both fields; treat them as empty.
  const actions = raw.actions === undefined ? [] : raw.actions;
  if (
    !Array.isArray(actions) ||
    !actions.every((action) => typeof action === 'string' && ACTION_SET.has(action))
  ) {
    return null;
  }
  const modulePicks = raw.modulePicks === undefined ? [] : raw.modulePicks;
  if (
    !Array.isArray(modulePicks) ||
    !modulePicks.every((id) => id === null || (typeof id === 'string' && MODULE_SET.has(id)))
  ) {
    return null;
  }

  const floor = raw.floor;
  if (!isRecord(floor)) return null;
  if (!isInt(floor.width) || floor.width < 5 || floor.width > 25) return null;
  if (!isInt(floor.height) || floor.height < 5 || floor.height > 25) return null;
  const { width, height } = floor;
  if (floor.index !== raw.floorNumber) return null;
  if (!Array.isArray(floor.tiles) || floor.tiles.length !== width * height) return null;
  let capacitorCount = 0;
  const pressedLinks = new Set<number>();
  const closedShutterLinks = new Set<number>();
  const plateLinks = new Set<number>();
  for (const tile of floor.tiles) {
    if (!isRecord(tile) || typeof tile.type !== 'string' || !TILE_TYPES.has(tile.type)) return null;
    if (tile.type === 'capacitor') capacitorCount += 1;
    if (tile.parity !== undefined && !isParity(tile.parity)) return null;
    if (tile.spent !== undefined && typeof tile.spent !== 'boolean') return null;
    if (tile.type === 'portal') {
      if (tile.role !== 'entry' && tile.role !== 'exit') return null;
      if (!isInt(tile.pairId) || tile.pairId < 1 || tile.pairId > 99) return null;
      if (tile.role === 'entry' && tile.parity === undefined) return null;
    } else if (tile.role !== undefined || tile.pairId !== undefined) {
      return null;
    }
    if (tile.type === 'gate' || tile.type === 'static' || tile.type === 'capacitor') {
      if (tile.parity === undefined) return null;
    }
    if (tile.type === 'plate') {
      if (!isInt(tile.linkId) || tile.linkId < 1 || tile.linkId > 99) return null;
      if (tile.pressed !== undefined && typeof tile.pressed !== 'boolean') return null;
      if (tile.open !== undefined) return null;
      plateLinks.add(tile.linkId);
      if (tile.pressed === true) pressedLinks.add(tile.linkId);
    } else if (tile.type === 'shutter') {
      if (!isInt(tile.linkId) || tile.linkId < 1 || tile.linkId > 99) return null;
      if (tile.open !== undefined && typeof tile.open !== 'boolean') return null;
      if (tile.pressed !== undefined) return null;
      if (tile.open !== true) closedShutterLinks.add(tile.linkId);
    } else if (tile.linkId !== undefined || tile.pressed !== undefined || tile.open !== undefined) {
      return null;
    }
  }
  if (plateLinks.size > BALANCE.solver.maxPlateLinks) return null;
  for (const linkId of closedShutterLinks) {
    if (pressedLinks.has(linkId)) return null;
  }
  const tileAt = (x: number, y: number): Record<string, unknown> =>
    (floor.tiles as Record<string, unknown>[])[y * width + x]!;
  const tileTypeAt = (x: number, y: number): string => tileAt(x, y).type as string;

  const player = floor.player;
  if (!isRecord(player)) return null;
  if (!isPosInBounds(player.pos, width, height)) return null;
  if (!isParity(player.parity)) return null;
  if (!isInt(player.maxIntegrity) || player.maxIntegrity < 1) return null;
  if (!isInt(player.integrity) || player.integrity < 1 || player.integrity > player.maxIntegrity) return null;
  if (!isNonNegativeInt(player.flips)) return null;
  const playerTile = tileAt(player.pos.x, player.pos.y);
  if (playerTile.type === 'wall' || playerTile.type === 'void') return null;
  if (playerTile.type === 'shutter' && playerTile.open !== true) return null;

  if (!Array.isArray(floor.enemies)) return null;
  const enemyIds = new Set<number>();
  const enemyCells = new Set<number>();
  for (const enemy of floor.enemies) {
    if (!isRecord(enemy)) return null;
    if (!isPositiveInt(enemy.id) || enemyIds.has(enemy.id)) return null;
    enemyIds.add(enemy.id);
    if (enemy.kind !== 'glitch' && enemy.kind !== 'sentinel' && enemy.kind !== 'splitter') return null;
    if (!isPosInBounds(enemy.pos, width, height) || !isParity(enemy.parity)) return null;
    if (enemy.pos.x === player.pos.x && enemy.pos.y === player.pos.y) return null;
    const enemyCell = enemy.pos.y * width + enemy.pos.x;
    if (enemyCells.has(enemyCell)) return null;
    enemyCells.add(enemyCell);
    const enemyTile = tileAt(enemy.pos.x, enemy.pos.y);
    if (
      enemyTile.type === 'wall' ||
      enemyTile.type === 'void' ||
      enemyTile.type === 'gate' ||
      (enemyTile.type === 'shutter' && enemyTile.open !== true)
    ) {
      return null;
    }
  }

  if (!Array.isArray(floor.items)) return null;
  const itemIds = new Set<number>();
  const itemCells = new Set<number>();
  let shardCount = 0;
  let moteCount = 0;
  let uncollectedShards = 0;
  for (const item of floor.items) {
    if (!isRecord(item)) return null;
    if (!isPositiveInt(item.id) || itemIds.has(item.id)) return null;
    itemIds.add(item.id);
    if (item.kind !== 'shard' && item.kind !== 'mote') return null;
    if (!isPosInBounds(item.pos, width, height) || typeof item.collected !== 'boolean') return null;
    const itemCell = item.pos.y * width + item.pos.x;
    if (itemCells.has(itemCell)) return null;
    itemCells.add(itemCell);
    if (tileTypeAt(item.pos.x, item.pos.y) !== 'floor') return null;
    if (!item.collected && item.pos.x === player.pos.x && item.pos.y === player.pos.y) return null;
    if (item.kind === 'shard') {
      shardCount += 1;
      if (!item.collected) uncollectedShards += 1;
    } else {
      moteCount += 1;
    }
  }

  if (!isPosInBounds(floor.exit, width, height)) return null;
  if (tileTypeAt(floor.exit.x, floor.exit.y) !== 'exit') return null;
  if (typeof floor.exitOpen !== 'boolean') return null;
  if (floor.exitOpen && uncollectedShards > 0) return null;
  if (!floor.exitOpen && shardCount > 0 && uncollectedShards === 0) return null;
  if (shardCount > BALANCE.solver.maxShards) return null;
  for (const key of ['turn', 'integrityLost', 'shardsTotal', 'motesTotal', 'capacitorsTotal'] as const) {
    if (!isNonNegativeInt(floor[key])) return null;
  }
  if (
    floor.shardsTotal !== shardCount ||
    floor.motesTotal !== moteCount ||
    floor.capacitorsTotal !== capacitorCount
  ) {
    return null;
  }

  return {
    ...raw,
    trialId,
    bufferUsed,
    actions: actions as Action[],
    modulePicks: modulePicks as (ModuleId | null)[],
  } as unknown as RunState;
}

/** Only live runs continue: any free run, or today's unfinished daily run. */
export function isResumable(state: RunState, today: string): boolean {
  if (state.phase !== 'playing' && state.phase !== 'floorClear') return false;
  if (state.mode === 'daily') return state.dayKey === today;
  return true;
}
