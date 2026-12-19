import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { DEFAULT_SIM_BASE_SEED, renderBalanceReport, runBalanceSimulation } from '../src/core/simulate';

function readNumberOption(name: string, fallback: number): number {
  const index = process.argv.indexOf(name);
  if (index < 0) return fallback;
  const raw = process.argv[index + 1];
  const value = raw === undefined ? Number.NaN : Number(raw);
  if (!Number.isFinite(value)) {
    console.error(
      `Invalid value for ${name}: ${raw ?? '(missing)'}。用法：--seeds 30 --floors 6 --base-seed 20261219 [--out <file>]`,
    );
    process.exit(1);
  }
  return value;
}

function readStringOption(name: string): string | null {
  const index = process.argv.indexOf(name);
  if (index < 0) return null;
  const raw = process.argv[index + 1];
  if (raw === undefined || raw.startsWith('--')) {
    console.error(`Missing value for ${name}`);
    process.exit(1);
  }
  return raw;
}

const seeds = readNumberOption('--seeds', 30);
const floors = readNumberOption('--floors', 6);
const baseSeed = readNumberOption('--base-seed', DEFAULT_SIM_BASE_SEED);
const out = readStringOption('--out');

const report = runBalanceSimulation({ seeds, floors, baseSeed });
const markdown = renderBalanceReport(report);

if (out) {
  writeFileSync(out, `${markdown}\n`, 'utf8');
  console.warn(`Balance report written to ${out} (${report.totalSamples} samples)`);
} else {
  process.stdout.write(`${markdown}\n`);
}
