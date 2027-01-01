import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/core/balance';
import {
  countModule,
  floorClearBonusFor,
  formatModuleList,
  killValueFor,
  maxIntegrityFor,
  sentinelKillValueFor,
  salvageBonusFor,
  splitterKillValueFor,
  MODULE_IDS,
  MODULES,
  moteValueFor,
  overclockFlipsFor,
  resonatorFlipsFor,
  rollModuleChoices,
  startFlipsFor,
} from '../src/core/modules';
import type { ModuleId } from '../src/core/types';

describe('module offers', () => {
  it('offers three distinct modules deterministically from seed and floor', () => {
    const choices = rollModuleChoices(42, 1);
    expect(choices).toHaveLength(BALANCE.modules.choicesPerFloor);
    expect(new Set(choices).size).toBe(choices.length);
    expect(rollModuleChoices(42, 1)).toEqual(choices);

    for (let seed = 1; seed <= 40; seed += 1) {
      for (let floorNumber = 1; floorNumber <= 6; floorNumber += 1) {
        const offer = rollModuleChoices(seed * 7919, floorNumber);
        expect(offer).toHaveLength(3);
        expect(new Set(offer).size).toBe(3);
        for (const id of offer) expect(MODULE_IDS).toContain(id);
      }
    }
  });

  it('varies offers across seeds and floors', () => {
    const byFloor = new Set<string>();
    for (let floorNumber = 1; floorNumber <= 12; floorNumber += 1) {
      byFloor.add(rollModuleChoices(123456, floorNumber).join(','));
    }
    expect(byFloor.size).toBeGreaterThan(1);

    const bySeed = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      bySeed.add(rollModuleChoices(seed, 1).join(','));
    }
    expect(bySeed.size).toBeGreaterThan(1);
  });
});

describe('module metadata and effects', () => {
  it('names every module from the pool', () => {
    expect(MODULE_IDS.map((id) => MODULES[id].name)).toEqual([
      '稳压器',
      '脉冲电容',
      '数据贪婪',
      '猎手协议',
      '缓冲核心',
      '超频线圈',
      '余能回收',
      '共振器',
    ]);
    for (const id of MODULE_IDS) {
      expect(MODULES[id].id).toBe(id);
      expect(MODULES[id].description.length).toBeGreaterThan(0);
      expect(MODULES[id].nameEn.length).toBeGreaterThan(0);
      expect(MODULES[id].descriptionEn.length).toBeGreaterThan(0);
      expect(MODULES[id].glyph.length).toBeGreaterThan(0);
    }
  });

  it('starts from base balance values with no modules', () => {
    expect(maxIntegrityFor([])).toBe(BALANCE.maxIntegrity);
    expect(startFlipsFor([])).toBe(BALANCE.startFlips);
    expect(moteValueFor([])).toBe(BALANCE.score.mote);
    expect(killValueFor([])).toBe(BALANCE.score.kill);
    expect(sentinelKillValueFor([])).toBe(BALANCE.score.sentinelKill);
    expect(splitterKillValueFor([])).toBe(BALANCE.score.splitterKill);
    expect(overclockFlipsFor([])).toBe(0);
    expect(resonatorFlipsFor([])).toBe(0);
    expect(salvageBonusFor([], 3)).toBe(0);
    expect(salvageBonusFor(['salvage'], 0)).toBe(0);
    expect(salvageBonusFor(['salvage'], -2)).toBe(0);
    expect(floorClearBonusFor([], 2, 3)).toBe(BALANCE.score.floorClearPerFloor * 2);
    expect(floorClearBonusFor(['salvage'], 2, 3)).toBe(
      BALANCE.score.floorClearPerFloor * 2 + 3 * BALANCE.modules.salvageFlipBonus,
    );
  });

  it('stacks module effects', () => {
    expect(countModule(['pulse', 'pulse', 'hunter'], 'pulse')).toBe(2);
    expect(countModule(['pulse', 'pulse', 'hunter'], 'buffer')).toBe(0);

    const modules: ModuleId[] = [
      'stabilizer',
      'stabilizer',
      'pulse',
      'greedy',
      'greedy',
      'hunter',
      'hunter',
      'overclock',
      'overclock',
      'salvage',
      'salvage',
      'resonator',
      'resonator',
    ];
    expect(maxIntegrityFor(modules)).toBe(BALANCE.maxIntegrity + 2);
    expect(startFlipsFor(modules)).toBe(BALANCE.startFlips + 1);
    expect(moteValueFor(modules)).toBe(BALANCE.score.mote + 20);
    expect(killValueFor(modules)).toBe(BALANCE.score.kill + 40);
    expect(sentinelKillValueFor(modules)).toBe(BALANCE.score.sentinelKill + 40);
    expect(splitterKillValueFor(modules)).toBe(BALANCE.score.splitterKill + 40);
    expect(overclockFlipsFor(modules)).toBe(2);
    expect(resonatorFlipsFor(modules)).toBe(2);
    expect(salvageBonusFor(modules, 2)).toBe(2 * 2 * BALANCE.modules.salvageFlipBonus);
  });

  it('formats owned modules for the UI and share text', () => {
    expect(formatModuleList([])).toBe('未装配');
    expect(formatModuleList(['stabilizer'])).toBe('稳压器');
    expect(formatModuleList(['pulse', 'pulse', 'hunter'])).toBe('脉冲电容 ×2 · 猎手协议');
    expect(formatModuleList(['greedy', 'buffer', 'greedy'])).toBe('数据贪婪 ×2 · 缓冲核心');
    expect(formatModuleList([], 'en')).toBe('None');
    expect(formatModuleList(['stabilizer'])).toBe('稳压器');
    expect(formatModuleList(['pulse', 'pulse', 'hunter'], 'en')).toBe('Pulse Capacitor ×2 · Hunter Protocol');
    expect(formatModuleList(['greedy', 'buffer', 'greedy'], 'en')).toBe('Data Greed ×2 · Buffer Core');
    expect(formatModuleList(['overclock', 'overclock'])).toBe('超频线圈 ×2');
    expect(formatModuleList(['overclock'], 'en')).toBe('Overclock Coil');
    expect(formatModuleList(['salvage', 'salvage'])).toBe('余能回收 ×2');
    expect(formatModuleList(['salvage'], 'en')).toBe('Salvage Cell');
    expect(formatModuleList(['resonator', 'resonator'])).toBe('共振器 ×2');
    expect(formatModuleList(['resonator'], 'en')).toBe('Resonator');
  });
});
