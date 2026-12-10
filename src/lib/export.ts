import 'server-only';
// @ts-expect-error - no types published
import tokml from 'tokml';

export function toCSV(rows: Record<string, unknown>[]) {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => {
    if (v == null) return '';
    let s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // CSV formula-injection guard
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}
export function toKML(geojson: any, name: string) {
  return tokml(geojson, { name: 'name', description: 'description', documentName: name, documentDescription: 'Exported from Ahmedabad Atlas. Check provenance fields before relying on any value.' });
}
