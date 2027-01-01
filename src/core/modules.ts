import { localized, type Language } from '../content/strings';
import { BALANCE } from './balance';
import { deriveSeed, Rng } from './rng';
import type { ModuleId } from './types';

export interface ModuleDef {
  id: ModuleId;
  name: string;
  nameEn: string;
  glyph: string;
  description: string;
  descriptionEn: string;
}

export const MODULE_IDS: readonly ModuleId[] = [
  'stabilizer',
  'pulse',
  'greedy',
  'hunter',
  'buffer',
  'overclock',
  'salvage',
  'resonator',
];

export const MODULES: Record<ModuleId, ModuleDef> = {
  stabilizer: {
    id: 'stabilizer',
    name: '稳压器',
    nameEn: 'Stabilizer',
    glyph: '▣',
    description: '完整度上限 +1',
    descriptionEn: 'Max integrity +1',
  },
  pulse: {
    id: 'pulse',
    name: '脉冲电容',
    nameEn: 'Pulse Capacitor',
    glyph: '◈',
    description: '每扇区翻转次数 +1',
    descriptionEn: '+1 flip per sector',
  },
  greedy: {
    id: 'greedy',
    name: '数据贪婪',
    nameEn: 'Data Greed',
    glyph: '✦',
    description: '每颗数据核额外 +10 分',
    descriptionEn: '+10 points per data mote',
  },
  hunter: {
    id: 'hunter',
    name: '猎手协议',
    nameEn: 'Hunter Protocol',
    glyph: '◎',
    description: '击破敌人额外 +20 分',
    descriptionEn: '+20 points per enemy destroyed',
  },
  buffer: {
    id: 'buffer',
    name: '缓冲核心',
    nameEn: 'Buffer Core',
    glyph: '⬡',
    description: '每扇区首次受到的伤害 −1；叠加每次多吸收 1 次',
    descriptionEn: 'First damage each sector −1; each stack absorbs once more',
  },
  overclock: {
    id: 'overclock',
    name: '超频线圈',
    nameEn: 'Overclock Coil',
    glyph: '◉',
    description: '每充能一个电容格，本扇区翻转次数 +1',
    descriptionEn: 'Each capacitor charged grants +1 flip this sector',
  },
  salvage: {
    id: 'salvage',
    name: '余能回收',
    nameEn: 'Salvage Cell',
    glyph: '◇',
    description: '清层时每点未使用的翻转 +30 分',
    descriptionEn: '+30 points per unused flip when a sector is cleared',
  },
  resonator: {
    id: 'resonator',
    name: '共振器',
    nameEn: 'Resonator',
    glyph: '△',
    description: '每击破一个敌人，本扇区翻转次数 +1',
    descriptionEn: '+1 flip each time an enemy is destroyed this sector',
  },
};

/** Deterministic three-way offer for the reward shown after clearing `floorNumber`. */
export function rollModuleChoices(seed: number, floorNumber: number): ModuleId[] {
  const rng = new Rng(deriveSeed(seed, `modules:${floorNumber}`));
  return rng.shuffle(MODULE_IDS).slice(0, BALANCE.modules.choicesPerFloor);
}

export function countModule(modules: readonly ModuleId[], id: ModuleId): number {
  let count = 0;
  for (const moduleId of modules) {
    if (moduleId === id) count += 1;
  }
  return count;
}

export function maxIntegrityFor(modules: readonly ModuleId[]): number {
  return BALANCE.maxIntegrity + countModule(modules, 'stabilizer') * BALANCE.modules.stabilizerMaxIntegrity;
}

export function startFlipsFor(modules: readonly ModuleId[]): number {
  return BALANCE.startFlips + countModule(modules, 'pulse') * BALANCE.modules.pulseFlips;
}

export function moteValueFor(modules: readonly ModuleId[]): number {
  return BALANCE.score.mote + countModule(modules, 'greedy') * BALANCE.modules.greedyMoteBonus;
}

export function killValueFor(modules: readonly ModuleId[]): number {
  return BALANCE.score.kill + countModule(modules, 'hunter') * BALANCE.modules.hunterKillBonus;
}

export function sentinelKillValueFor(modules: readonly ModuleId[]): number {
  return BALANCE.score.sentinelKill + countModule(modules, 'hunter') * BALANCE.modules.hunterKillBonus;
}

export function splitterKillValueFor(modules: readonly ModuleId[]): number {
  return BALANCE.score.splitterKill + countModule(modules, 'hunter') * BALANCE.modules.hunterKillBonus;
}

export function overclockFlipsFor(modules: readonly ModuleId[]): number {
  return countModule(modules, 'overclock') * BALANCE.modules.overclockFlipBonus;
}

export function resonatorFlipsFor(modules: readonly ModuleId[]): number {
  return countModule(modules, 'resonator') * BALANCE.modules.resonatorFlipBonus;
}

/** Unused in-place flips carried into the floor-clear bonus by each Salvage Cell. */
export function salvageBonusFor(modules: readonly ModuleId[], unusedFlips: number): number {
  return Math.max(0, unusedFlips) * countModule(modules, 'salvage') * BALANCE.modules.salvageFlipBonus;
}

/** Total points awarded when a floor is cleared: floor bonus plus any Salvage Cell payout. */
export function floorClearBonusFor(
  modules: readonly ModuleId[],
  floorNumber: number,
  unusedFlips: number,
): number {
  return BALANCE.score.floorClearPerFloor * floorNumber + salvageBonusFor(modules, unusedFlips);
}

export function formatModuleList(modules: readonly ModuleId[], lang: Language = 'zh'): string {
  if (modules.length === 0) return localized(lang, '未装配', 'None');
  const counts = new Map<ModuleId, number>();
  for (const id of modules) counts.set(id, (counts.get(id) ?? 0) + 1);
  return Array.from(counts, ([id, count]) => {
    const name = localized(lang, MODULES[id].name, MODULES[id].nameEn);
    return count > 1 ? `${name} ×${count}` : name;
  }).join(' · ');
}
