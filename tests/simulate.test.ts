import { describe, expect, it } from 'vitest';
import { DEFAULT_SIM_BASE_SEED, renderBalanceReport, runBalanceSimulation } from '../src/core/simulate';

describe('balance simulation', { timeout: 30_000 }, () => {
  it('is deterministic for the same options', () => {
    const a = runBalanceSimulation({ seeds: 3, floors: 3 });
    const b = runBalanceSimulation({ seeds: 3, floors: 3 });
    expect(a).toEqual(b);
    expect(a.baseSeed).toBe(DEFAULT_SIM_BASE_SEED);
    expect(a.rows).toHaveLength(3);
    expect(a.totalSamples).toBe(9);
  });

  it('reports fully solvable floors with no fallbacks for early sectors', () => {
    const report = runBalanceSimulation({ seeds: 3, floors: 6, baseSeed: 12345 });
    expect(report.totalSamples).toBe(18);
    expect(report.totalFallbacks).toBe(0);
    expect(report.totalSolved).toBe(18);
    expect(report.solvedRate).toBe(1);
    expect(report.hpLossRate).toBeGreaterThanOrEqual(0);
    expect(report.hpLossRate).toBeLessThanOrEqual(1);

    const floor1 = report.rows[0]!;
    const floor6 = report.rows[5]!;
    expect(floor1.floor).toBe(1);
    expect(floor1.avgGates).toBe(2);
    expect(floor1.avgGlitches).toBe(0);
    expect(floor1.avgSentinels).toBe(0);
    expect(floor1.avgSplitters).toBe(0);
    expect(floor1.avgShards).toBe(1);
    expect(floor1.avgPortals).toBe(0);
    expect(floor1.avgPlates).toBe(0);
    expect(floor6.avgGates).toBe(5);
    expect(floor6.avgGlitches).toBe(3);
    expect(floor6.avgSentinels).toBe(1);
    expect(floor6.avgSplitters).toBe(0);
    expect(floor6.avgPortals).toBe(2);
    expect(floor6.avgPlates).toBe(2);
    expect(floor6.avgShards).toBe(3);
    expect(floor6.avgSteps).toBeGreaterThan(0);
    expect(floor6.avgWaits).toBeGreaterThanOrEqual(0);
  });

  it('clamps option ranges safely', () => {
    const report = runBalanceSimulation({ seeds: 0, floors: 0, baseSeed: Number.NaN });
    expect(report.seeds).toBe(1);
    expect(report.floors).toBe(1);
    expect(report.baseSeed).toBe(DEFAULT_SIM_BASE_SEED);
    expect(report.totalSamples).toBe(1);

    const clampedSeeds = runBalanceSimulation({ seeds: 9999, floors: 1, baseSeed: -5 });
    expect(clampedSeeds.seeds).toBe(200);
    expect(clampedSeeds.rows).toHaveLength(1);

    const clampedFloors = runBalanceSimulation({ seeds: 1, floors: 99 });
    expect(clampedFloors.seeds).toBe(1);
    expect(clampedFloors.floors).toBe(12);
    expect(clampedFloors.rows).toHaveLength(12);
    expect(clampedFloors.rows[6]!.avgSplitters).toBe(1);
    expect(clampedFloors.rows[9]!.avgSplitters).toBe(2);
    expect(clampedFloors.rows[0]!.avgPortals).toBe(0);
    expect(clampedFloors.rows[1]!.avgPortals).toBe(1);
    expect(clampedFloors.rows[5]!.avgPortals).toBe(2);
    expect(clampedFloors.rows[1]!.avgPlates).toBe(0);
    expect(clampedFloors.rows[2]!.avgPlates).toBe(1);
    expect(clampedFloors.rows[5]!.avgPlates).toBe(2);
  });

  it('renders a markdown report with header, summary, and per-floor rows', () => {
    const report = runBalanceSimulation({ seeds: 2, floors: 4 });
    const markdown = renderBalanceReport(report);
    expect(markdown).toContain('# PARITY//01 平衡模拟报告');
    expect(markdown).toContain('种子数：2');
    expect(markdown).toContain('可解率：100.0%');
    expect(markdown).toContain('兜底/缺配楼层：0');
    expect(markdown).toContain('| 层 | 尺寸 | 内墙 | 闸门 |');
    expect(markdown).toContain('| 电容 | 传送门 | 压力板 | 故障体 |');
    const rowLines = markdown.split('\n').filter((line) => /^\| \d+ \|/.test(line));
    expect(rowLines).toHaveLength(4);
    expect(rowLines[0]).toMatch(/^\| 1 \| 9 \|/);
    expect(rowLines[3]).toMatch(/^\| 4 \| 11 \|/);
  });
});
