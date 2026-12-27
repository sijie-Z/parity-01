import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/core/balance';
import { DEFAULT_SIM_BASE_SEED, renderBalanceReport, runBalanceSimulation } from '../src/core/simulate';
import { solveFloor } from '../src/core/solver';
import { tutorialFloorFor } from '../src/core/tutorial';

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
    const floor2 = report.rows[1]!;
    const floor6 = report.rows[5]!;
    const tutorial1 = tutorialFloorFor(1)!;
    const tutorial2 = tutorialFloorFor(2)!;
    const solve1 = solveFloor(tutorial1, BALANCE.generator.maxSolveHpLoss);
    const solve2 = solveFloor(tutorial2, BALANCE.generator.maxSolveHpLoss);
    expect(floor1.floor).toBe(1);
    expect(floor1.fallbacks).toBe(0);
    expect(floor1.hpLossCount).toBe(0);
    expect(floor1.avgInteriorWalls).toBe(11);
    expect(floor1.avgGates).toBe(2);
    expect(floor1.avgStatics).toBe(2);
    expect(floor1.avgCapacitors).toBe(2);
    expect(floor1.avgGlitches).toBe(0);
    expect(floor1.avgSentinels).toBe(0);
    expect(floor1.avgSplitters).toBe(0);
    expect(floor1.avgShards).toBe(2);
    expect(floor1.avgMotes).toBe(2);
    expect(floor1.avgPortals).toBe(0);
    expect(floor1.avgPlates).toBe(0);
    expect(floor1.avgInverters).toBe(0);
    expect(floor1.avgSteps).toBe(solve1.path.length);
    expect(floor1.avgWaits).toBe(0);

    expect(floor2.floor).toBe(2);
    expect(floor2.fallbacks).toBe(0);
    expect(floor2.hpLossCount).toBe(0);
    expect(floor2.avgInteriorWalls).toBe(13);
    expect(floor2.avgGates).toBe(1);
    expect(floor2.avgStatics).toBe(2);
    expect(floor2.avgCapacitors).toBe(2);
    expect(floor2.avgGlitches).toBe(1);
    expect(floor2.avgShards).toBe(2);
    expect(floor2.avgMotes).toBe(1);
    expect(floor2.avgPortals).toBe(0);
    expect(floor2.avgPlates).toBe(0);
    expect(floor2.avgInverters).toBe(0);
    expect(floor2.avgSteps).toBe(solve2.path.length);
    expect(floor2.avgWaits).toBe(1);

    expect(floor6.avgGates).toBe(5);
    expect(floor6.avgGlitches).toBe(3);
    expect(floor6.avgSentinels).toBe(1);
    expect(floor6.avgSplitters).toBe(0);
    expect(floor6.avgPortals).toBe(2);
    expect(floor6.avgPlates).toBe(2);
    expect(floor6.avgInverters).toBe(1);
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
    expect(clampedFloors.rows[1]!.avgPortals).toBe(0);
    expect(clampedFloors.rows[2]!.avgPortals).toBe(1);
    expect(clampedFloors.rows[5]!.avgPortals).toBe(2);
    expect(clampedFloors.rows[1]!.avgPlates).toBe(0);
    expect(clampedFloors.rows[2]!.avgPlates).toBe(1);
    expect(clampedFloors.rows[5]!.avgPlates).toBe(2);
    expect(clampedFloors.rows[1]!.avgInverters).toBe(0);
    expect(clampedFloors.rows[2]!.avgInverters).toBe(1);
    expect(clampedFloors.rows[5]!.avgInverters).toBe(1);
    expect(clampedFloors.rows[6]!.avgInverters).toBe(2);
    expect(clampedFloors.rows[9]!.avgInverters).toBe(2);
    expect(clampedFloors.rows[1]!.avgGates).toBe(1);
    expect(clampedFloors.rows[1]!.avgGlitches).toBe(1);
  });

  it('renders a markdown report with header, summary, and per-floor rows', () => {
    const report = runBalanceSimulation({ seeds: 2, floors: 4 });
    const markdown = renderBalanceReport(report);
    expect(markdown).toContain('# PARITY//01 平衡模拟报告');
    expect(markdown).toContain('种子数：2');
    expect(markdown).toContain('可解率：100.0%');
    expect(markdown).toContain('兜底/缺配楼层：0');
    expect(markdown).toContain('| 层 | 尺寸 | 内墙 | 闸门 |');
    expect(markdown).toContain('| 电容 | 传送门 | 压力板 | 相位镜 | 故障体 |');
    expect(markdown).toContain(
      '第 1–2 层为游戏实际使用的固定教学图（每日 / 自由模式相同，与种子无关）；第 3 层起按种子生成。',
    );
    const rowLines = markdown.split('\n').filter((line) => /^\| \d+ \|/.test(line));
    expect(rowLines).toHaveLength(4);
    expect(rowLines[0]).toMatch(/^\| 1 \| 9 \| 11\.0 \| 2\.0 \| 2\.0 \| 2\.0 \| 0\.0 \| 0\.0 \| 0\.0 \|/);
    expect(rowLines[1]).toMatch(
      /^\| 2 \| 9 \| 13\.0 \| 1\.0 \| 2\.0 \| 2\.0 \| 0\.0 \| 0\.0 \| 0\.0 \| 1\.0 \|/,
    );
    expect(rowLines[3]).toMatch(/^\| 4 \| 11 \|/);

    const shortMarkdown = renderBalanceReport(runBalanceSimulation({ seeds: 1, floors: 1 }));
    expect(shortMarkdown).toContain('第 1 层为游戏实际使用的固定教学图');
    expect(shortMarkdown).not.toContain('层起按种子生成');
  });
});
