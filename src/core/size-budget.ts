export interface SizeBudgetEntry {
  label: string;
  maxRawBytes: number;
  maxGzipBytes: number;
}

export type SizeBudgetConfig = Record<string, SizeBudgetEntry>;

export interface SizeMeasurement {
  id: string;
  rawBytes: number;
  gzipBytes: number;
}

export interface SizeCheckRow {
  id: string;
  label: string;
  rawBytes: number;
  gzipBytes: number;
  maxRawBytes: number;
  maxGzipBytes: number;
  rawOk: boolean;
  gzipOk: boolean;
  ok: boolean;
}

export interface SizeCheckReport {
  rows: SizeCheckRow[];
  passed: boolean;
  totalRawBytes: number;
  totalGzipBytes: number;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function percentOf(bytes: number, budget: number): number {
  return Math.round((bytes / budget) * 100);
}

function validLimit(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export function evaluateSizeBudget(
  measurements: readonly SizeMeasurement[],
  budgets: SizeBudgetConfig,
): SizeCheckReport {
  const byId = new Map<string, SizeMeasurement>();
  for (const measurement of measurements) {
    if (byId.has(measurement.id)) throw new Error(`duplicate measurement id "${measurement.id}"`);
    byId.set(measurement.id, measurement);
  }

  const rows: SizeCheckRow[] = [];
  for (const [id, entry] of Object.entries(budgets)) {
    const measurement = byId.get(id);
    if (!measurement) throw new Error(`missing measurement for budget "${id}"`);
    if (!validLimit(entry.maxRawBytes) || !validLimit(entry.maxGzipBytes)) {
      throw new Error(`invalid budget for "${id}"`);
    }
    const rawOk = measurement.rawBytes <= entry.maxRawBytes;
    const gzipOk = measurement.gzipBytes <= entry.maxGzipBytes;
    rows.push({
      id,
      label: entry.label,
      rawBytes: measurement.rawBytes,
      gzipBytes: measurement.gzipBytes,
      maxRawBytes: entry.maxRawBytes,
      maxGzipBytes: entry.maxGzipBytes,
      rawOk,
      gzipOk,
      ok: rawOk && gzipOk,
    });
  }

  return {
    rows,
    passed: rows.every((row) => row.ok),
    totalRawBytes: rows.reduce((sum, row) => sum + row.rawBytes, 0),
    totalGzipBytes: rows.reduce((sum, row) => sum + row.gzipBytes, 0),
  };
}

function displayWidth(text: string): number {
  let width = 0;
  for (const char of text) width += (char.codePointAt(0) ?? 0) > 0x2e7f ? 2 : 1;
  return width;
}

function padDisplay(text: string, width: number): string {
  return text + ' '.repeat(Math.max(0, width - displayWidth(text)));
}

export function formatSizeReport(report: SizeCheckReport): string {
  const headers = ['条目', '原始', 'gzip', '结果'] as const;
  const cells = report.rows.map((row) => [
    row.label,
    `${formatBytes(row.rawBytes)} (${percentOf(row.rawBytes, row.maxRawBytes)}%)`,
    `${formatBytes(row.gzipBytes)} (${percentOf(row.gzipBytes, row.maxGzipBytes)}%)`,
    row.ok ? '通过' : '超出',
  ]);
  const widths = headers.map((header, col) =>
    Math.max(displayWidth(header), ...cells.map((line) => displayWidth(line[col]!))),
  );
  const renderRow = (line: readonly string[]): string =>
    line.map((cell, col) => (col === line.length - 1 ? cell : padDisplay(cell, widths[col]!))).join('  ');

  const output = [
    'PARITY//01 · 构建体积预算',
    '',
    renderRow(headers),
    ...cells.map((line) => renderRow(line)),
    '',
  ];
  const over = report.rows.filter((row) => !row.ok);
  if (over.length > 0) {
    output.push('超出预算：');
    for (const row of over) {
      if (!row.rawOk) {
        output.push(
          `  - ${row.label}：原始 ${formatBytes(row.rawBytes)} > ${formatBytes(row.maxRawBytes)}（+${formatBytes(row.rawBytes - row.maxRawBytes)}）`,
        );
      }
      if (!row.gzipOk) {
        output.push(
          `  - ${row.label}：gzip ${formatBytes(row.gzipBytes)} > ${formatBytes(row.maxGzipBytes)}（+${formatBytes(row.gzipBytes - row.maxGzipBytes)}）`,
        );
      }
    }
    output.push('');
  }
  const passedCount = report.rows.length - over.length;
  output.push(
    `体积预算：${passedCount}/${report.rows.length} 项通过 · 累计 gzip ${formatBytes(report.totalGzipBytes)}${over.length === 0 ? '（全部在预算内）' : '（存在超出项）'}`,
  );
  return `${output.join('\n')}\n`;
}
