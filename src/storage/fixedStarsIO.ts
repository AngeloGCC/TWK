import ExcelJS from 'exceljs';
import { applyProportionalOrbsToStars, computeProportionalStarOrb } from '../engine/fixedStars';
import { formatFixedStarPosition, parseZodiacString } from '../engine/math';
import type { FixedStarEntry } from '../engine/types';

/**
 * Fixed Stars table columns:
 * Nome | Id | Constelação | Posição | Magnitude | Grau de Orbe
 */
export const FIXED_STAR_COLUMNS = [
  'Nome',
  'Id',
  'Constelação',
  'Posição',
  'Magnitude',
  'Grau de Orbe',
] as const;

function normalizeHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function escapeCsvCell(val: string | number): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes(';') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Exports the Fixed Stars table to a UTF-8 CSV string (with BOM so Excel displays accents & Greek letters cleanly).
 */
export function fixedStarsToCsv(stars: FixedStarEntry[], delimiter: ',' | ';' = ','): string {
  const header = FIXED_STAR_COLUMNS.map(escapeCsvCell).join(delimiter);
  const rows = stars.map((s) =>
    [
      escapeCsvCell(s.nome),
      escapeCsvCell(s.starId),
      escapeCsvCell(s.constelacao),
      escapeCsvCell(s.posicao),
      escapeCsvCell(typeof s.magnitude === 'number' ? s.magnitude : ''),
      escapeCsvCell(s.grauDeOrbe),
    ].join(delimiter)
  );
  return '\uFEFF' + [header, ...rows].join('\r\n');
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function mapRowsToFixedStars(rows: string[][]): FixedStarEntry[] {
  if (rows.length === 0) return [];
  const headerRow = rows[0].map(normalizeHeader);

  const findCol = (candidates: string[], fallback: number): number => {
    const idx = headerRow.findIndex((h) => candidates.includes(h));
    return idx >= 0 ? idx : fallback;
  };

  // Detect if first row is actually a header or already data
  const looksLikeHeader =
    headerRow.some((h) => ['nome', 'name', 'estrela', 'star', 'constelacao', 'posicao', 'magnitude', 'mag', 'graudeorbe', 'orbe'].includes(h));

  const hasMagHeader = headerRow.some((h) => ['magnitude', 'mag', 'mv', 'magnitudeaparente', 'magnitudevisual'].includes(h));
  const looksLike6Cols = !looksLikeHeader && rows[0].length >= 6;

  const colNome = looksLikeHeader ? findCol(['nome', 'name', 'estrela', 'star'], 0) : 0;
  const colId = looksLikeHeader ? findCol(['id', 'bayer', 'flamsteed', 'codigo', 'letra'], 1) : 1;
  const colConst = looksLikeHeader ? findCol(['constelacao', 'constellation', 'const'], 2) : 2;
  const colPos = looksLikeHeader ? findCol(['posicao', 'position', 'longitude', 'grau', 'pos'], 3) : 3;
  const colMag = looksLikeHeader
    ? (hasMagHeader ? findCol(['magnitude', 'mag', 'mv', 'magnitudeaparente', 'magnitudevisual'], -1) : -1)
    : (looksLike6Cols ? 4 : -1);
  const colOrb = looksLikeHeader
    ? findCol(['graudeorbe', 'orbe', 'orb', 'grauorbe', 'grauorb'], hasMagHeader ? 5 : 4)
    : (looksLike6Cols ? 5 : 4);

  const dataRows = looksLikeHeader ? rows.slice(1) : rows;
  const parsed: FixedStarEntry[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const r = dataRows[i];
    const nome = (r[colNome] ?? '').trim();
    const posRaw = (r[colPos] ?? '').trim();
    if (!nome || !posRaw) continue;

    const lon = parseZodiacString(posRaw);
    if (lon === null) continue;

    let magnitude: number | undefined;
    if (colMag >= 0) {
      const magRaw = String(r[colMag] ?? '').replace(',', '.').trim();
      const magVal = Number(magRaw);
      if (magRaw !== '' && Number.isFinite(magVal)) magnitude = magVal;
    }

    const orbRaw = String(r[colOrb] ?? '').replace('°', '').replace(',', '.').trim();
    const orbVal = Number(orbRaw);
    const hasExplicitOrb = orbRaw !== '' && Number.isFinite(orbVal) && orbVal > 0;
    const grauDeOrbe = hasExplicitOrb
      ? orbVal
      : magnitude !== undefined
        ? computeProportionalStarOrb(magnitude)
        : 1.5;

    parsed.push({
      id: `imp-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      nome,
      starId: (r[colId] ?? '').trim() || '★',
      constelacao: (r[colConst] ?? '').trim() || '—',
      posicao: formatFixedStarPosition(lon),
      magnitude,
      grauDeOrbe,
      orbAuto: !hasExplicitOrb && magnitude !== undefined,
    });
  }

  return applyProportionalOrbsToStars(parsed, false);
}

/**
 * Parses a CSV string (auto-detecting ',' or ';' delimiter) into FixedStarEntry[].
 */
export function parseFixedStarsCsv(csvText: string): FixedStarEntry[] {
  const clean = csvText.replace(/^\uFEFF/, '');
  const lines = clean
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return [];

  // Auto-detect delimiter based on first line
  const firstLine = lines[0];
  const semiCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  const rows = lines.map((line) => parseCsvLine(line, delimiter));
  return mapRowsToFixedStars(rows);
}

/**
 * Exports the Fixed Stars table to a styled Excel (.xlsx) ArrayBuffer using ExcelJS.
 */
export async function fixedStarsToXlsxBuffer(stars: FixedStarEntry[]): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'TWK — Three Wise Kings';
  wb.created = new Date();

  const ws = wb.addWorksheet('Estrelas Fixas');
  ws.columns = [
    { header: 'Nome', key: 'nome', width: 22 },
    { header: 'Id', key: 'starId', width: 10 },
    { header: 'Constelação', key: 'constelacao', width: 20 },
    { header: 'Posição', key: 'posicao', width: 16 },
    { header: 'Magnitude', key: 'magnitude', width: 13 },
    { header: 'Grau de Orbe', key: 'grauDeOrbe', width: 15 },
  ];

  // Style header row
  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFF3D48C' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF161B26' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };

  for (const s of stars) {
    ws.addRow({
      nome: s.nome,
      starId: s.starId,
      constelacao: s.constelacao,
      posicao: s.posicao,
      magnitude: typeof s.magnitude === 'number' ? s.magnitude : '',
      grauDeOrbe: s.grauDeOrbe,
    });
  }

  const buffer = await wb.xlsx.writeBuffer();
  return buffer as ArrayBuffer;
}

/**
 * Parses an Excel (.xlsx) ArrayBuffer into FixedStarEntry[].
 */
export async function parseFixedStarsXlsx(buffer: ArrayBuffer): Promise<FixedStarEntry[]> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const ws = wb.worksheets[0];
  if (!ws) return [];

  const rows: string[][] = [];
  ws.eachRow((row) => {
    const vals: string[] = [];
    for (let c = 1; c <= Math.max(5, row.cellCount); c++) {
      const cellVal = row.getCell(c).value;
      if (cellVal === null || cellVal === undefined) {
        vals.push('');
      } else if (typeof cellVal === 'object' && 'text' in cellVal) {
        vals.push(String((cellVal as { text: string }).text));
      } else {
        vals.push(String(cellVal));
      }
    }
    rows.push(vals);
  });

  return mapRowsToFixedStars(rows);
}

/** Browser file download helper */
export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
