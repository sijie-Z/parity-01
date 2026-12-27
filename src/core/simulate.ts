import { BALANCE, floorSizeFor } from './balance';
import { floorParams } from './generator';
import { deriveSeed } from './rng';
import { solveFloor } from './solver';
import { resolveFloor, TUTORIAL_FLOOR_COUNT } from './tutorial';
import type { FloorState } from './types';

export const DEFAULT_SIM_BASE_SEED = 20261219;

export interface SimulationOptions {
  seeds: number;
  floors: number;
  baseSeed?: number;
}

export interface FloorSimulationRow {
  floor: number;
  samples: number;
  fallbacks: number;
  solved: number;
  unsolved: number;
  hpLossCount: number;
  avgInteriorWalls: number;
  avgGates: number;
  avgStatics: number;
  avgCapacitors: number;
  avgPortals: number;
  avgPlates: number;
  avgInverters: number;
  avgGlitches: number;
  avgSentinels: number;
  avgSplitters: number;
  avgShards: number;
  avgMotes: number;
  avgSteps: number;
  avgWaits: number;
  avgHpLoss: number;
}

export interface SimulationReport {
  seeds: number;
  floors: number;
  baseSeed: number;
  rows: FloorSimulationRow[];
  totalSamples: number;
  totalFallbacks: number;
  totalSolved: number;
  solvedRate: number;
  hpLossRate: number;
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function interiorWallCount(floor: FloorState): number {
  let count = 0;
  for (let y = 1; y < floor.height - 1; y += 1) {
    for (let x = 1; x < floor.width - 1; x += 1) {
      if (floor.tiles[y * floor.width + x]!.type === 'wall') count += 1;
    }
  }
  return count;
}

function looksLikeFallback(floor: FloorState, floorNumber: number): boolean {
  const params = floorParams(floorNumber);
  const gates = floor.tiles.filter((tile) => tile.type === 'gate').length;
  const emptyRoom =
    gates === 0 && floor.capacitorsTotal === 0 && floor.enemies.length === 0 && floor.items.length <= 2;
  const expectsStructures =
    params.gates > 0 ||
    params.capacitors > 0 ||
    params.enemies > 0 ||
    params.sentinels > 0 ||
    params.splitters > 0 ||
    params.plates > 0 ||
    params.inverters > 0 ||
    params.motes > 1;
  return emptyRoom && expectsStructures;
}

/**
 * Solver-based balance simulation: deterministic seeds x floors.
 * All metrics come from the static 0-1 BFS solver (enemies treated as obstacles), so runs are fast and reproducible.
 */
export function runBalanceSimulation(options: SimulationOptions): SimulationReport {
  const seeds = clampInt(options.seeds, 1, 200);
  const floors = clampInt(options.floors, 1, 12);
  const baseSeed = Number.isFinite(options.baseSeed)
    ? Math.floor(options.baseSeed!) >>> 0
    : DEFAULT_SIM_BASE_SEED;
  const rows: FloorSimulationRow[] = [];

  for (let floorNumber = 1; floorNumber <= floors; floorNumber += 1) {
    const totals = {
      fallbacks: 0,
      solved: 0,
      unsolved: 0,
      hpLossCount: 0,
      interiorWalls: 0,
      gates: 0,
      statics: 0,
      capacitors: 0,
      portals: 0,
      plates: 0,
      inverters: 0,
      glitches: 0,
      sentinels: 0,
      splitters: 0,
      shards: 0,
      motes: 0,
      steps: 0,
      waits: 0,
      hpLoss: 0,
    };

    for (let index = 0; index < seeds; index += 1) {
      const seed = deriveSeed(baseSeed, `sim:${index}`);
      const floor = resolveFloor(seed, floorNumber);
      if (looksLikeFallback(floor, floorNumber)) totals.fallbacks += 1;

      totals.interiorWalls += interiorWallCount(floor);
      totals.gates += floor.tiles.filter((tile) => tile.type === 'gate').length;
      totals.statics += floor.tiles.filter((tile) => tile.type === 'static').length;
      totals.capacitors += floor.tiles.filter((tile) => tile.type === 'capacitor').length;
      totals.portals += floor.tiles.filter((tile) => tile.type === 'portal' && tile.role === 'entry').length;
      totals.plates += floor.tiles.filter((tile) => tile.type === 'plate').length;
      totals.inverters += floor.tiles.filter((tile) => tile.type === 'inverter').length;
      totals.glitches += floor.enemies.filter((enemy) => enemy.kind === 'glitch').length;
      totals.sentinels += floor.enemies.filter((enemy) => enemy.kind === 'sentinel').length;
      totals.splitters += floor.enemies.filter((enemy) => enemy.kind === 'splitter').length;
      totals.shards += floor.items.filter((item) => item.kind === 'shard').length;
      totals.motes += floor.items.filter((item) => item.kind === 'mote').length;

      const solved = solveFloor(floor, BALANCE.generator.maxSolveHpLoss);
      if (solved.solved) {
        totals.solved += 1;
        const hpLoss = solved.minHpLoss ?? 0;
        totals.hpLoss += hpLoss;
        if (hpLoss > 0) totals.hpLossCount += 1;
        totals.steps += solved.path.length;
        totals.waits += solved.path.filter((action) => action === 'wait').length;
      } else {
        totals.unsolved += 1;
      }
    }

    const solvedCount = Math.max(1, totals.solved);
    rows.push({
      floor: floorNumber,
      samples: seeds,
      fallbacks: totals.fallbacks,
      solved: totals.solved,
      unsolved: totals.unsolved,
      hpLossCount: totals.hpLossCount,
      avgInteriorWalls: totals.interiorWalls / seeds,
      avgGates: totals.gates / seeds,
      avgStatics: totals.statics / seeds,
      avgCapacitors: totals.capacitors / seeds,
      avgPortals: totals.portals / seeds,
      avgPlates: totals.plates / seeds,
      avgInverters: totals.inverters / seeds,
      avgGlitches: totals.glitches / seeds,
      avgSentinels: totals.sentinels / seeds,
      avgSplitters: totals.splitters / seeds,
      avgShards: totals.shards / seeds,
      avgMotes: totals.motes / seeds,
      avgSteps: totals.steps / solvedCount,
      avgWaits: totals.waits / solvedCount,
      avgHpLoss: totals.hpLoss / solvedCount,
    });
  }

  const totalSamples = rows.reduce((sum, row) => sum + row.samples, 0);
  const totalFallbacks = rows.reduce((sum, row) => sum + row.fallbacks, 0);
  const totalSolved = rows.reduce((sum, row) => sum + row.solved, 0);
  const totalHpLossCount = rows.reduce((sum, row) => sum + row.hpLossCount, 0);
  return {
    seeds,
    floors,
    baseSeed,
    rows,
    totalSamples,
    totalFallbacks,
    totalSolved,
    solvedRate: totalSamples > 0 ? totalSolved / totalSamples : 0,
    hpLossRate: totalSamples > 0 ? totalHpLossCount / totalSamples : 0,
  };
}

function f1(value: number): string {
  return value.toFixed(1);
}

function f2(value: number): string {
  return value.toFixed(2);
}

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function renderBalanceReport(report: SimulationReport): string {
  const lines: string[] = [];
  lines.push('# PARITY//01 平衡模拟报告');
  lines.push('');
  lines.push(
    `- 种子数：${report.seeds}（baseSeed ${report.baseSeed}） · 层数：1–${report.floors} · 样本：${report.totalSamples}`,
  );
  lines.push(
    `- 求解预算：静态失血 ≤ ${BALANCE.generator.maxSolveHpLoss}，翻转次数取初始值 ${BALANCE.startFlips}（模块与敌人动态行为不计入）`,
  );
  lines.push(
    `- 可解率：${pct(report.solvedRate)} · 至少需损失 1 点完整度的样本：${pct(report.hpLossRate)} · 兜底/缺配楼层：${report.totalFallbacks}`,
  );
  const tutorialFloors = Math.min(report.floors, TUTORIAL_FLOOR_COUNT);
  if (tutorialFloors > 0) {
    const range = tutorialFloors === 1 ? '第 1 层' : `第 1–${tutorialFloors} 层`;
    const tail = report.floors > tutorialFloors ? `；第 ${tutorialFloors + 1} 层起按种子生成` : '';
    lines.push(`- ${range}为游戏实际使用的固定教学图（每日 / 自由模式相同，与种子无关）${tail}。`);
  }
  lines.push('');
  lines.push('## 每层平均指标');
  lines.push('');
  lines.push(
    '| 层 | 尺寸 | 内墙 | 闸门 | 干扰格 | 电容 | 传送门 | 压力板 | 相位镜 | 故障体 | 哨兵 | 分裂体 | 校验位 | 数据核 | 失血样本占比 | 平均失血 | 平均步数 | 平均翻转 |',
  );
  lines.push('|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const row of report.rows) {
    lines.push(
      `| ${row.floor} | ${floorSizeFor(row.floor)} | ${f1(row.avgInteriorWalls)} | ${f1(row.avgGates)} | ${f1(row.avgStatics)} | ${f1(row.avgCapacitors)} | ${f1(row.avgPortals)} | ${f1(row.avgPlates)} | ${f1(row.avgInverters)} | ${f1(row.avgGlitches)} | ${f1(row.avgSentinels)} | ${f1(row.avgSplitters)} | ${f1(row.avgShards)} | ${f1(row.avgMotes)} | ${pct(row.hpLossCount / row.samples)} | ${f2(row.avgHpLoss)} | ${f1(row.avgSteps)} | ${f1(row.avgWaits)} |`,
    );
  }
  lines.push('');
  lines.push(
    '> 由 `npm run report` 基于 `core/tutorial`（第 1–2 层）、`core/generator` 与 `core/solver` 生成；结果完全由种子决定。',
  );
  return lines.join('\n');
}
