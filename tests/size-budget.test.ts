import { describe, expect, it } from 'vitest';
import {
  evaluateSizeBudget,
  formatBytes,
  formatSizeReport,
  type SizeBudgetConfig,
  type SizeMeasurement,
} from '../src/core/size-budget';

const KB = 1024;

describe('size budget', () => {
  it('formats byte counts as B or KiB with one decimal', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1023)).toBe('1023 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(174709)).toBe('170.6 KB');
  });

  it('reports passing measurements with totals and percentages', () => {
    const measurements: SizeMeasurement[] = [
      { id: 'js', rawBytes: 90 * KB, gzipBytes: 28 * KB },
      { id: 'css', rawBytes: 42 * KB, gzipBytes: 9 * KB },
      { id: 'standalone', rawBytes: 160 * KB, gzipBytes: 44 * KB },
    ];
    const budgets: SizeBudgetConfig = {
      js: { label: 'JS 资源', maxRawBytes: 110 * KB, maxGzipBytes: 34 * KB },
      css: { label: 'CSS 资源', maxRawBytes: 50 * KB, maxGzipBytes: 12 * KB },
      standalone: { label: '单文件 play.html', maxRawBytes: 200 * KB, maxGzipBytes: 56 * KB },
    };
    const report = evaluateSizeBudget(measurements, budgets);

    expect(report.passed).toBe(true);
    expect(report.totalRawBytes).toBe(292 * KB);
    expect(report.totalGzipBytes).toBe(81 * KB);
    expect(report.rows.map((row) => row.id)).toEqual(['js', 'css', 'standalone']);
    expect(report.rows[0]).toMatchObject({
      label: 'JS 资源',
      rawOk: true,
      gzipOk: true,
      ok: true,
    });

    const text = formatSizeReport(report);
    expect(text).toContain('PARITY//01 · 构建体积预算');
    expect(text).toContain('JS 资源');
    expect(text).toContain('90.0 KB (82%)');
    expect(text).toContain('28.0 KB (82%)');
    expect(text).toContain('通过');
    expect(text).not.toContain('超出预算：');
    expect(text).toContain('体积预算：3/3 项通过 · 累计 gzip 81.0 KB（全部在预算内）');
  });

  it('flags raw and gzip overruns and prints both deltas', () => {
    const measurements: SizeMeasurement[] = [
      { id: 'js', rawBytes: 1200, gzipBytes: 900 },
      { id: 'css', rawBytes: 500, gzipBytes: 200 },
      { id: 'standalone', rawBytes: 2 * KB, gzipBytes: 1 * KB },
    ];
    const budgets: SizeBudgetConfig = {
      js: { label: 'JS 资源', maxRawBytes: 1000, maxGzipBytes: 500 },
      css: { label: 'CSS 资源', maxRawBytes: 1024, maxGzipBytes: 512 },
      standalone: { label: '单文件 play.html', maxRawBytes: 4096, maxGzipBytes: 2048 },
    };
    const report = evaluateSizeBudget(measurements, budgets);

    expect(report.passed).toBe(false);
    expect(report.rows[0]).toMatchObject({ rawOk: false, gzipOk: false, ok: false });
    expect(report.rows[1]).toMatchObject({ rawOk: true, gzipOk: true, ok: true });

    const text = formatSizeReport(report);
    expect(text).toContain('超出预算：');
    expect(text).toContain('- JS 资源：原始 1.2 KB > 1000 B（+200 B）');
    expect(text).toContain('- JS 资源：gzip 900 B > 500 B（+400 B）');
    expect(text).toContain('体积预算：2/3 项通过 · 累计 gzip 2.1 KB（存在超出项）');
  });

  it('flags a gzip-only overrun', () => {
    const report = evaluateSizeBudget([{ id: 'css', rawBytes: 900, gzipBytes: 700 }], {
      css: { label: 'CSS 资源', maxRawBytes: 1024, maxGzipBytes: 600 },
    });
    expect(report.passed).toBe(false);
    expect(report.rows[0]).toMatchObject({ rawOk: true, gzipOk: false, ok: false });
    const text = formatSizeReport(report);
    expect(text).toContain('- CSS 资源：gzip 700 B > 600 B（+100 B）');
    expect(text).not.toContain('- CSS 资源：原始');
  });

  it('rejects missing, duplicate, or invalid budget data', () => {
    expect(() =>
      evaluateSizeBudget([{ id: 'js', rawBytes: 1, gzipBytes: 1 }], {
        css: { label: 'CSS 资源', maxRawBytes: 10, maxGzipBytes: 10 },
      }),
    ).toThrow('missing measurement for budget "css"');

    expect(() =>
      evaluateSizeBudget(
        [
          { id: 'js', rawBytes: 1, gzipBytes: 1 },
          { id: 'js', rawBytes: 2, gzipBytes: 1 },
        ],
        { js: { label: 'JS 资源', maxRawBytes: 10, maxGzipBytes: 10 } },
      ),
    ).toThrow('duplicate measurement id "js"');

    expect(() =>
      evaluateSizeBudget([{ id: 'js', rawBytes: 1, gzipBytes: 1 }], {
        js: { label: 'JS 资源', maxRawBytes: 0, maxGzipBytes: 10 },
      }),
    ).toThrow('invalid budget for "js"');

    expect(() =>
      evaluateSizeBudget([{ id: 'js', rawBytes: 1, gzipBytes: 1 }], {
        js: { label: 'JS 资源', maxRawBytes: 10, maxGzipBytes: Number.NaN },
      }),
    ).toThrow('invalid budget for "js"');
  });
});
