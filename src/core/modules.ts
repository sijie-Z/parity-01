import { BALANCE } from './balance';
import { deriveSeed, Rng } from './rng';
import type { ModuleId } from './types';

export interface ModuleDef {
  id: ModuleId;
  name: string;
  glyph: string;
  description: string;
}

export const MODULE_IDS: readonly ModuleId[] = ['stabilizer', 'pulse', 'greedy', 'hunter', 'buffer'];

export const MODULES: Record<ModuleId, ModuleDef> = {
  stabilizer: {
    id: 'stabilizer',
    name: '稳压器',
    glyph: '▣',
    description: '完整度上限 +1',
  },
  pulse: {
    id: 'pulse',
    name: '脉冲电容',
    glyph: '◈',
    description: '每扇区翻转次数 +1',
  },
  greedy: {
    id: 'greedy',
    name: '数据贪婪',
    glyph: '✦',
    description: '每颗数据核额外 +10 分',
  },
  hunter: {
    id: 'hunter',
    name: '猎手协议',
    glyph: '◎',
    description: '击破敌人额外 +20 分',
  },
  buffer: {
    id: 'buffer',
    name: '缓冲核心',
    glyph: '⬡',
    description: '每扇区首次受到的伤害 −1（最低 0）',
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

export function formatModuleList(modules: readonly ModuleId[]): string {
  if (modules.length === 0) return '未装配';
  const counts = new Map<ModuleId, number>();
  for (const id of modules) counts.set(id, (counts.get(id) ?? 0) + 1);
  return Array.from(counts, ([id, count]) =>
    count > 1 ? `${MODULES[id].name} ×${count}` : MODULES[id].name,
  ).join(' · ');
}
