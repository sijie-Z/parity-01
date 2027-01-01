import type { TrialId } from './trials';

export type Parity = 0 | 1;
export type Mode = 'daily' | 'free' | 'trial';
export type Direction = 'up' | 'down' | 'left' | 'right';
export type Action = Direction | 'wait';
export type TileType =
  | 'void'
  | 'wall'
  | 'floor'
  | 'gate'
  | 'static'
  | 'capacitor'
  | 'portal'
  | 'plate'
  | 'shutter'
  | 'inverter'
  | 'exit';

export type PortalRole = 'entry' | 'exit';

export interface Pos {
  x: number;
  y: number;
}

export interface Tile {
  type: TileType;
  parity?: Parity;
  spent?: boolean;
  /** Portal tiles only: entry teleports when parity matches, exit is the paired landing. */
  role?: PortalRole;
  /** Portal tiles only: 1-based pair id shared by an entry and its exit. */
  pairId?: number;
  /** Pressure plates and linked shutters only: 1-based link id shared by a plate and its shutters. */
  linkId?: number;
  /** Pressure plate tiles only: true once stepped on; stays pressed for the rest of the floor. */
  pressed?: boolean;
  /** Linked shutter tiles only: true once its plate was pressed; stays open for the rest of the floor. */
  open?: boolean;
}

export type ItemKind = 'shard' | 'mote';

export interface Item {
  id: number;
  kind: ItemKind;
  pos: Pos;
  collected: boolean;
}

export type EnemyKind = 'glitch' | 'sentinel' | 'splitter';

export type ModuleId =
  'stabilizer' | 'pulse' | 'greedy' | 'hunter' | 'buffer' | 'overclock' | 'salvage' | 'resonator';

export type DamageSource = 'static' | 'glitch' | 'sentinel';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  pos: Pos;
  parity: Parity;
}

export interface SpawnedEnemy {
  id: number;
  pos: Pos;
  parity: Parity;
}

export interface PlayerState {
  pos: Pos;
  parity: Parity;
  integrity: number;
  maxIntegrity: number;
  flips: number;
}

export interface FloorState {
  index: number;
  width: number;
  height: number;
  tiles: Tile[];
  player: PlayerState;
  enemies: Enemy[];
  items: Item[];
  exit: Pos;
  exitOpen: boolean;
  turn: number;
  integrityLost: number;
  shardsTotal: number;
  motesTotal: number;
  capacitorsTotal: number;
}

export type RunPhase = 'playing' | 'floorClear' | 'gameOver' | 'won';

export type Grade = 'S' | 'A' | 'B' | 'C';

export interface FloorRecord {
  floor: number;
  steps: number;
  integrityLost: number;
  motesCollected: number;
  motesTotal: number;
  shardsCollected: number;
  shardsTotal: number;
}

export interface RunState {
  version: 1;
  mode: Mode;
  seed: number;
  dayKey: string | null;
  /** Handcrafted trial id for trial runs; null for daily and free runs. */
  trialId: TrialId | null;
  floorNumber: number;
  targetFloors: number | null;
  floor: FloorState;
  phase: RunPhase;
  modules: ModuleId[];
  /** Buffer-core absorbs already spent on the current floor (0 while unused). */
  bufferUsed: number;
  floorLog: FloorRecord[];
  /** Accepted actions in order across the whole run; blocked attempts are not recorded. */
  actions: Action[];
  /** Module chosen after clearing each floor: index 0 is floor 1, null when no pick was made. */
  modulePicks: (ModuleId | null)[];
  score: number;
  steps: number;
  shardsCollected: number;
  shardsAvailable: number;
  motesCollected: number;
  motesAvailable: number;
  capacitorsCharged: number;
  kills: number;
  integrityLost: number;
}

export type BlockReason = 'wall' | 'gate' | 'enemy' | 'flips' | 'shutter';

export type GameEvent =
  | { type: 'move'; from: Pos; to: Pos; parity: Parity }
  | { type: 'teleport'; from: Pos; to: Pos; parity: Parity; pairId: number }
  | { type: 'platePressed'; pos: Pos; linkId: number; opened: Pos[] }
  | { type: 'inverted'; pos: Pos; parity: Parity }
  | { type: 'wait'; parity: Parity }
  | { type: 'blocked'; reason: BlockReason; dir?: Direction }
  | { type: 'shard'; pos: Pos; value: number; remaining: number }
  | { type: 'mote'; pos: Pos; value: number }
  | { type: 'charge'; pos: Pos; value: number }
  | { type: 'exitOpen' }
  | { type: 'hurt'; pos: Pos; amount: number; source: DamageSource; remaining: number }
  | { type: 'absorbed'; pos: Pos; source: DamageSource }
  | { type: 'enemyKilled'; enemyId: number; kind: EnemyKind; pos: Pos; parity: Parity }
  | { type: 'enemiesSpawned'; from: Pos; spawned: SpawnedEnemy[] }
  | { type: 'enemyFizzle'; enemyId: number; pos: Pos }
  | { type: 'enemyMove'; enemyId: number; from: Pos; to: Pos }
  | { type: 'exitLocked'; pos: Pos }
  | { type: 'floorClear'; floor: number; bonus: number }
  | { type: 'win'; floor: number; bonus: number }
  | { type: 'gameOver'; floor: number };

export interface Transition {
  state: RunState;
  events: GameEvent[];
}
