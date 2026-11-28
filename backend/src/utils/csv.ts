import type { Response } from 'express';

/**
 * CSV lisible tel quel par Excel en français : séparateur « ; », BOM UTF-8
 * (accents), fins de ligne CRLF. Les cellules qui commencent par = + - @ sont
 * préfixées d'une apostrophe pour qu'Excel ne les exécute pas comme formules
 * (injection CSV).
 */
export type CsvValue = string | number | boolean | Date | null | undefined;

const SEPARATOR = ';';
const BOM = String.fromCharCode(0xfeff);
/** Dates en AAAA-MM-JJ à l'heure du Niger. */
const NIGER_DAY = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Africa/Niamey' });

function cell(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  let text: string;
  if (value instanceof Date) text = NIGER_DAY.format(value);
  else if (typeof value === 'boolean') text = value ? 'oui' : 'non';
  else if (typeof value === 'number') text = String(value).replace('.', ',');
  // Seul le texte saisi peut porter une formule (un nombre négatif reste un nombre).
  else text = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: string[], rows: CsvValue[][]): string {
  return `${BOM}${[header, ...rows].map((row) => row.map(cell).join(SEPARATOR)).join('\r\n')}\r\n`;
}

/** Envoie un CSV en pièce jointe, jamais mis en cache (données nominatives possibles). */
export function sendCsv(res: Response, filename: string, csv: string): void {
  res
    .status(200)
    .set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    })
    .send(csv);
}
