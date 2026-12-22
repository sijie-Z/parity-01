import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import process from 'node:process';
import { gzipSync } from 'node:zlib';
import {
  evaluateSizeBudget,
  formatSizeReport,
  type SizeBudgetConfig,
  type SizeCheckReport,
  type SizeMeasurement,
} from '../src/core/size-budget';

const USAGE = `用法：npm run size -- [--budget <预算文件>]

检查 dist/ 中构建产物的原始大小与 gzip 大小是否符合预算（先运行 npm run build）。

选项：
  --budget <路径>  使用自定义预算 JSON（默认 scripts/size-budget.json）
  -h, --help       显示本帮助
`;

function fail(message: string): never {
  console.error(`size-check: ${message}`);
  process.exit(1);
}

const root = process.cwd();
const dist = resolve(root, 'dist');
const assets = resolve(dist, 'assets');

let budgetPath = resolve(root, 'scripts/size-budget.json');
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i]!;
  if (arg === '--help' || arg === '-h') {
    process.stdout.write(USAGE);
    process.exit(0);
  }
  if (arg === '--budget') {
    const value = args[i + 1];
    if (value === undefined || value.startsWith('--')) fail('缺少 --budget 的取值');
    budgetPath = resolve(root, value);
    i += 1;
    continue;
  }
  fail(`未知参数：${arg}`);
}

if (!existsSync(dist) || !existsSync(assets)) {
  fail('找不到 dist/ 构建产物，请先运行 npm run build');
}

function loadBudgets(): SizeBudgetConfig {
  try {
    return JSON.parse(readFileSync(budgetPath, 'utf8')) as SizeBudgetConfig;
  } catch (error) {
    fail(`无法读取预算配置 ${budgetPath}：${error instanceof Error ? error.message : String(error)}`);
  }
}

function measureFiles(files: readonly string[]): { rawBytes: number; gzipBytes: number } {
  let rawBytes = 0;
  let gzipBytes = 0;
  for (const file of files) {
    const data = readFileSync(file);
    rawBytes += data.length;
    gzipBytes += gzipSync(data).length;
  }
  return { rawBytes, gzipBytes };
}

const assetFiles = readdirSync(assets);
const jsFiles = assetFiles
  .filter((name) => name.endsWith('.js'))
  .map((name) => resolve(assets, name))
  .sort();
const cssFiles = assetFiles
  .filter((name) => name.endsWith('.css'))
  .map((name) => resolve(assets, name))
  .sort();
const standaloneFile = resolve(dist, 'play.html');

if (jsFiles.length === 0) fail('dist/assets 中没有找到 JS 产物，请先运行 npm run build');
if (cssFiles.length === 0) fail('dist/assets 中没有找到 CSS 产物，请先运行 npm run build');
if (!existsSync(standaloneFile)) fail('找不到 dist/play.html，请先运行 npm run build');

const measurements: SizeMeasurement[] = [
  { id: 'js', ...measureFiles(jsFiles) },
  { id: 'css', ...measureFiles(cssFiles) },
  { id: 'standalone', ...measureFiles([standaloneFile]) },
];

function buildReport(): SizeCheckReport {
  try {
    return evaluateSizeBudget(measurements, loadBudgets());
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
}

const report = buildReport();
process.stdout.write(formatSizeReport(report));
if (!report.passed) process.exit(1);
