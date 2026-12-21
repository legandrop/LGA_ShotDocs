import type { SkeletonRow } from './types';

// Las secciones de un proyecto que la persona ve en parte (D857, Docs/Doc_Compartir_Escenas.md, sección 14): las
// carpetas de arriba de lo que ve, que ella no ve. La base (`visible_skeleton`) manda de cada una solo el título, el
// lugar y tres ajustes; acá se comprueba la forma antes de guardarla.

/** Una fila de `visible_skeleton` con la forma esperada, y de sus ajustes solo lo que la base dice que manda. */
export function parseSkeletonRow(raw: unknown): SkeletonRow | null {
  const row = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  if (!row || typeof row.id !== 'string' || !row.id || typeof row.sort_key !== 'string') return null;
  const from = row.settings && typeof row.settings === 'object' && !Array.isArray(row.settings) ? (row.settings as Record<string, unknown>) : {};
  const settings: Record<string, unknown> = {};
  for (const key of ['holds', 'dayReports', 'graph']) if (from[key] !== undefined && from[key] !== null) settings[key] = from[key];
  return {
    id: row.id,
    parent_id: typeof row.parent_id === 'string' && row.parent_id ? row.parent_id : null,
    title: typeof row.title === 'string' ? row.title : '',
    icon: typeof row.icon === 'string' ? row.icon : null,
    sort_key: row.sort_key,
    settings: settings as SkeletonRow['settings'],
  };
}
