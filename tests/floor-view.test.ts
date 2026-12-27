import { describe, expect, it } from 'vitest';
import { BALANCE } from '../src/core/balance';
import { formatPath, renderFloorAscii, renderFloorView } from '../src/core/floor-view';
import { floorParams, generateFloor } from '../src/core/generator';
import { seedToCode } from '../src/core/rng';
import { solveFloor } from '../src/core/solver';
import { tutorialFloorFor } from '../src/core/tutorial';
import { makeFloor } from './helpers';

describe('floor view', () => {
  it('renders every floor glyph', () => {
    const rows = ['##########', '#S01xycdi#', '#a.mghst.#', '#pq23.45.#', '#LKkMNnE.#', '##########'];
    expect(renderFloorAscii(makeFloor(rows))).toBe(rows.join('\n'));
  });

  it('renders void as blank and hides collected items', () => {
    const floor = makeFloor(['#Sma#', '#..E#']);
    for (const item of floor.items) item.collected = true;
    floor.tiles[floor.width + 1] = { type: 'void' };
    expect(renderFloorAscii(floor)).toBe(['#S..#', '# .E#'].join('\n'));
  });

  it('formats solve paths with arrows', () => {
    expect(formatPath([])).toBe('（无需移动）');
    expect(formatPath(['up', 'right', 'down', 'left', 'wait'])).toBe('↑ → ↓ ← ·');
  });

  it('renders a deterministic preview with map, stats, and solve summary', () => {
    const seed = 123;
    const floorNumber = 4;
    const output = renderFloorView({ seed, floorNumber });
    expect(output).toBe(renderFloorView({ seed, floorNumber }));

    const floor = generateFloor(seed, floorNumber);
    const solve = solveFloor(floor, BALANCE.generator.maxSolveHpLoss);
    const waits = solve.path.filter((action) => action === 'wait').length;
    const moves = solve.path.length - waits;
    const shards = floor.items.filter((item) => item.kind === 'shard').length;
    const sentinels = floor.enemies.filter((enemy) => enemy.kind === 'sentinel').length;
    const splitters = floor.enemies.filter((enemy) => enemy.kind === 'splitter').length;
    const portalPairs = floor.tiles.filter((tile) => tile.type === 'portal' && tile.role === 'entry').length;
    const plates = floor.tiles.filter((tile) => tile.type === 'plate').length;
    const shutters = floor.tiles.filter((tile) => tile.type === 'shutter').length;
    const mirrors = floor.tiles.filter((tile) => tile.type === 'inverter').length;

    expect(solve.solved).toBe(true);
    expect(output).toContain('PARITY//01 · 楼层预览 · 扇区 04');
    expect(output).toContain(
      `来源 生成器 · 种子 123（${seedToCode(seed)}） · 尺寸 ${floor.width}×${floor.height}`,
    );
    expect(output).toContain(`失血预算 ≤ ${BALANCE.generator.maxSolveHpLoss}`);
    expect(output).toContain(renderFloorAscii(floor));
    expect(output).toContain(
      `可解性：可解（最小失血 ${solve.minHpLoss} / ${BALANCE.generator.maxSolveHpLoss} · 路径 ${solve.path.length} 步：移动 ${moves} · 原地翻转 ${waits}）`,
    );
    expect(output).toContain(`路径：${formatPath(solve.path)}`);
    expect(output).toContain('图例：S 起点 · E 出口');
    expect(output).toContain('2→3、4→5 传送门');
    expect(output).toContain('i 相位镜（落入后形态再翻转一次）');
    expect(output).toContain('L/M 压力板 · K/N 关闭联动闸门 · k/n 开启联动闸门');
    expect(output).toMatch(
      new RegExp(
        `统计：闸门 \\d+ · 干扰区 \\d+ · 电容格 \\d+ · 传送门 ${portalPairs} 对 · 压力板 ${plates} · 联动闸门 ${shutters} · 相位镜 ${mirrors} · 校验位 ${shards} · 数据核 \\d+ · 故障体 \\d+ · 哨兵 ${sentinels} · 分裂体 ${splitters}`,
      ),
    );
  });

  it('renders deeper floors with their full size and splitter count', () => {
    const floorNumber = 10;
    const output = renderFloorView({ seed: 1, floorNumber });
    const floor = generateFloor(1, floorNumber);
    const rows = renderFloorAscii(floor).split('\n');
    expect(rows).toHaveLength(floor.height);
    expect(rows.every((row) => row.length === floor.width)).toBe(true);
    expect(floor.width).toBe(BALANCE.generator.sizes.large);
    expect(output).toContain(`扇区 ${floorNumber}`);
    expect(output).toContain(`分裂体 ${floorParams(floorNumber).splitters}`);
    expect(output).toContain(`传送门 ${floorParams(floorNumber).portals} 对`);
    expect(output).toContain(
      `压力板 ${floorParams(floorNumber).plates} · 联动闸门 ${floorParams(floorNumber).plates * 2}`,
    );
    expect(output).toContain(`相位镜 ${floorParams(floorNumber).inverters}`);
    expect(output).toContain('可解性：可解');
  });

  it('previews the handcrafted tutorial floors on sectors 1–2 unless raw is requested', () => {
    const tutorial1 = tutorialFloorFor(1)!;
    const output1 = renderFloorView({ seed: 123, floorNumber: 1 });
    expect(output1).toContain('来源 教学层 01 · 闸门与干扰区（每日 / 自由模式固定图，所有种子相同）');
    expect(output1).toContain(renderFloorAscii(tutorial1));
    expect(output1).toContain(`尺寸 ${tutorial1.width}×${tutorial1.height}`);
    expect(output1).not.toContain(renderFloorAscii(generateFloor(123, 1)));

    const tutorial2 = tutorialFloorFor(2)!;
    const solve2 = solveFloor(tutorial2, BALANCE.generator.maxSolveHpLoss);
    const output2 = renderFloorView({ seed: 123, floorNumber: 2 });
    expect(output2).toContain('来源 教学层 02 · 翻转与故障体');
    expect(output2).toContain(renderFloorAscii(tutorial2));
    expect(output2).toContain(`路径：${formatPath(solve2.path)}`);
    expect(output2).toContain('原地翻转 1');

    const raw = renderFloorView({ seed: 123, floorNumber: 1, raw: true });
    expect(raw).toContain('来源 生成器（跳过教学层）');
    expect(raw).toContain(renderFloorAscii(generateFloor(123, 1)));
    expect(raw).not.toContain('来源 教学层');
  });

  it('reports unsolvable floors when the budget is too small', () => {
    const output = renderFloorView({ seed: 123, floorNumber: 4, budget: -1 });
    expect(output).toContain('失血预算 ≤ -1');
    expect(output).toContain('可解性：不可解（失血预算 ≤ -1 内无解）');
    expect(output).not.toContain('路径：');
  });
});
