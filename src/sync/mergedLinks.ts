import type { MergedLink, MergedLinks } from './types';

// A dónde llevan los links a páginas integradas (D785, D641) que la persona no recibe porque están en la papelera (D858,
// Docs/Doc_Relaciones.md, sección 20.1). La base (`merged_links`) contesta solo las que llevan a una página que la persona
// ve; acá se comprueba la forma antes de guardarla.

function parseLink(raw: unknown): MergedLink | null {
  const row = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  if (!row || typeof row.id !== 'string' || !row.id || typeof row.into !== 'string' || !row.into || row.id === row.into) return null;
  return { id: row.id, into: row.into, ...(typeof row.block === 'string' && row.block ? { block: row.block } : {}) };
}

/** La respuesta de `merged_links`: con `links`, la lista entera; sin ella, sigue valiendo la de esa firma. `null`: otra forma. */
export function parseMergedLinks(raw: unknown): MergedLinks | null {
  const got = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  if (!got || typeof got.sig !== 'string' || !got.sig) return null;
  if (got.links === undefined) return { sig: got.sig };
  if (!Array.isArray(got.links)) return null;
  return { sig: got.sig, links: got.links.map(parseLink).filter((l): l is MergedLink => l !== null) };
}
