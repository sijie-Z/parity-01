import process from 'node:process';
import { renderFloorView } from '../src/core/floor-view';
import { parseSeedCode } from '../src/core/rng';

const USAGE = `用法：npm run floor -- [--seed <数字或种子码>] [--floor <扇区>] [--raw]

在终端打印指定种子的 ASCII 楼层地图与静态可解性结果。
第 1–2 扇区默认显示每日 / 自由模式实际使用的固定教学图；加 --raw 可预览种子生成器原图。

选项：
  --seed <值>   数字种子或 1–7 位 36 进制种子码（默认 1）
  --floor <n>   扇区编号，从 1 开始（默认 1）
  --raw         跳过教学层，强制预览种子生成器（第 1–2 扇区）
  -h, --help    显示本帮助

示例：
  npm run floor -- --seed 123 --floor 4
  npm run floor -- --seed 000003F --floor 7
  npm run floor -- --seed 123 --floor 1 --raw
`;

function fail(message: string): never {
  console.error(`${message}\n\n${USAGE}`);
  process.exit(1);
}

function parseSeed(raw: string): number {
  const value = raw.trim();
  if (/^\d+$/.test(value)) {
    const seed = Number(value);
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) fail(`无效的种子：${raw}`);
    return seed;
  }
  const code = parseSeedCode(value);
  if (code === null) fail(`无效的种子：${raw}`);
  return code;
}

function parseFloor(raw: string): number {
  const value = raw.trim();
  const floorNumber = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(floorNumber) || floorNumber < 1 || floorNumber > 999) {
    fail(`扇区必须是 1–999 的整数：${raw}`);
  }
  return floorNumber;
}

let seed = 1;
let floorNumber = 1;
let raw = false;
const args = process.argv.slice(2);

for (let i = 0; i < args.length; i += 1) {
  const arg = args[i]!;
  if (arg === '--help' || arg === '-h') {
    process.stdout.write(USAGE);
    process.exit(0);
  }
  if (arg === '--raw') {
    raw = true;
    continue;
  }
  if (arg === '--seed' || arg === '--floor') {
    const raw = args[i + 1];
    if (raw === undefined || raw.startsWith('--')) fail(`缺少 ${arg} 的取值`);
    i += 1;
    if (arg === '--seed') seed = parseSeed(raw);
    else floorNumber = parseFloor(raw);
    continue;
  }
  fail(`未知参数：${arg}`);
}

process.stdout.write(renderFloorView({ seed, floorNumber, raw }));
