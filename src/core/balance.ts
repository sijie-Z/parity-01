import type { Mode } from './types';

export const BALANCE = {
  startIntegrity: 4,
  maxIntegrity: 4,
  startFlips: 3,
  healOnFloorClear: 1,
  dailyFloors: 6,
  score: {
    shard: 50,
    mote: 25,
    capacitor: 20,
    kill: 40,
    sentinelKill: 50,
    splitterKill: 60,
    floorClearPerFloor: 100,
    winIntegrityBonus: 100,
  },
  modules: {
    choicesPerFloor: 3,
    stabilizerMaxIntegrity: 1,
    pulseFlips: 1,
    greedyMoteBonus: 10,
    hunterKillBonus: 20,
    bufferDamageReduction: 1,
    overclockFlipBonus: 1,
    salvageFlipBonus: 30,
    resonatorFlipBonus: 1,
  },
  rating: {
    baseStepsPerFloor: 20,
    stepsPerShard: 3,
    collectionPercent: 60,
    floorMotePercent: 50,
  },
  achievements: {
    hunterKills: 20,
    streakDays: 7,
    deepFreeFloor: 7,
    capacitorCharges: 6,
  },
  generator: {
    maxAttempts: 48,
    maxSolveHpLoss: 3,
    sizes: {
      small: 9,
      medium: 11,
      large: 13,
    },
  },
  solver: {
    maxShards: 16,
    maxPlateLinks: 8,
    maxCapacitors: 8,
    maxStates: 4_000_000,
  },
} as const;

export function floorSizeFor(floorNumber: number): number {
  if (floorNumber <= 2) return BALANCE.generator.sizes.small;
  if (floorNumber <= 6) return BALANCE.generator.sizes.medium;
  return BALANCE.generator.sizes.large;
}

export function targetFloorsFor(mode: Mode): number | null {
  if (mode === 'daily') return BALANCE.dailyFloors;
  if (mode === 'trial') return 1;
  return null;
}
