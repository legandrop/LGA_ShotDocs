import type { PageRow } from '../sync/types';
import { kindReader, type DocKind, type EntityKind, type PageKind } from './kind';
import { withBareNames } from './aliases';
import { episodeOfCode, fold, normalizeSceneCode, type LocationInput, type SceneInput } from './reader';

// Qué escenas, locaciones y días existen en el proyecto y qué es cada página para las relaciones (Docs/Doc_Relaciones.md,
// sección 4). El tipo de cada página es de `src/relations/kind.ts` (`kindReader(tree).kindOf`: la marca de la página, la
// carpeta con tipo, los grupos de episodio y de días, «parte de»; D368, D369). Esto le suma, por página, a qué escena o
// locación se refiere, su episodio, su etapa y si está fuera de las relaciones: `settings.graph === false` en la página o
// en una carpeta de arriba (D387), o una plantilla.

export type { EntityKind };

/** Lo que `registerProject` necesita del tipo de las páginas: lo que da `kindReader(tree)`. */
export interface KindSource {
  kindOf(id: string): PageKind;
  /** Una plantilla o lo de adentro de *Templates*: nunca es una entidad. */
  excluded(id: string): boolean;
}

export type Stage = 'breakdown' | 'scouting' | 'shoot' | 'location' | 'other';

/** Un decorado del proyecto (D804): su nombre (el título entero) y su página. */
export interface SetInput {
  name: string;
  pageId: string;
}

export interface PageRole {
  /** La página es una entidad: la escena (su código), la locación o el decorado (su nombre) o el día (su id). */
  entity: { kind: EntityKind; ref: string | null } | null;
  /** La página está adentro de una entidad (la más cercana). */
  partOf: { kind: EntityKind; ref: string | null; pageId: string } | null;
  /** La página es un documento de una etapa (un scouting, una prueba o un plan), por su marca o la de su carpeta. */
  doc: DocKind | null;
  /** La página de arriba en el árbol (para las listas de documentos: un documento adentro de otro es parte de él). */
  parent?: string | null;
  /** El día de un plan, si su página lo dice (`settings.entity.day`, lo escribe el reacomodo; `planDay.ts`). */
  planDay?: string | null;
  /** El episodio de su escena (para «Esc 27»). */
  ep: string | null;
  /** Fuera de las relaciones (`graph: false` en ella o en una carpeta de arriba, o una plantilla). */
  excluded: boolean;
  /** De qué etapa son sus menciones: desglose (escenas y lo de adentro), scouting (lo de adentro de una locación), rodaje (días). */
  stage: Stage;
}

export interface Registration {
  scenes: SceneInput[];
  /** Las locaciones con lo de su título (el nombre, sus partes y el nombre sin paréntesis, D416/D417). */
  locations: LocationInput[];
  /**
   * Las mismas, solo con el nombre y las partes del título: el índice les suma lo escrito en su página
   * (`resolveLocationNames`, D526) antes de armar el registro.
   */
  titleLocations: LocationInput[];
  /** Los decorados (D804), en el orden de la barra lateral. Se relacionan solo por campo o link (`setIndex` en `liveView.ts`). */
  sets: SetInput[];
  roles: Map<string, PageRole>;
  /** Escenas con el mismo código en dos páginas (gana la primera en el orden de la barra lateral). */
  duplicates: { code: string; pageIds: string[] }[];
}

export interface RegisterTree {
  get(id: string): PageRow | undefined;
  roots(projectId: string): PageRow[];
  children(parentId: string | null): PageRow[];
  isTrashed(id: string): boolean;
}

/**
 * El nombre y los alias de una locación por su título: el título entero y, si lo parten ` / ` o ` | `, cada parte
 * («Acua / Planta Cardal» → Acua, Planta Cardal). Lo de adentro de un paréntesis nunca es alias (D416): en FARO,
 * `Europa (plates)` volvía locación a la palabra «plates» de cualquier reporte y cinco «… (Europa)» compartían «Europa».
 * El nombre sin el paréntesis lo suma `registerProject`, que ve todas las locaciones (`bareLocationName`, `aliases.ts`).
 */
export function locationFromTitle(title: string): { name: string; aliases: string[] } {
  const name = title.trim();
  const aliases = new Set<string>([name]);
  for (const part of name.split(/\s+[|/]\s+/)) if (part.trim() && !/^\d+$/.test(part.trim())) aliases.add(part.trim());
  return { name, aliases: [...aliases].filter((a) => fold(a).trim().length > 0) };
}

// El nombre sin el paréntesis (D416, D417) y lo que escribe la gente en «Otros nombres» (D526): `aliases.ts`.
export { bareLocationName } from './aliases';

// Un decorado y lo de adentro no son de ninguna etapa: lo que nombran va a *Also named in* (o a su renglón *Set*, D804).
const stageOf = (kind: EntityKind | undefined, own: boolean): Stage =>
  kind === 'scene' ? 'breakdown' : kind === 'day' ? 'shoot' : kind === 'location' ? (own ? 'location' : 'scouting') : 'other';

/** Qué es cada página del proyecto que se ve (las de la papelera y lo de adentro no cuentan). */
export function registerProject(tree: RegisterTree, projectId: string, kinds: KindSource = kindReader(tree)): Registration {
  const scenes: SceneInput[] = [];
  const locations: LocationInput[] = [];
  const sets: SetInput[] = [];
  const roles = new Map<string, PageRole>();
  const byCode = new Map<string, string[]>();
  const refOf = (id: string, kind: EntityKind, code: string | null): string | null => {
    if (kind === 'scene') return code ? (normalizeSceneCode(code) ?? code) : null;
    if (kind === 'location' || kind === 'set') return locationFromTitle(tree.get(id)?.title ?? '').name || null;
    return id;
  };
  const seen = new Set<string>();
  const visit = (page: PageRow, graphOff: boolean) => {
    if (seen.has(page.id) || tree.isTrashed(page.id)) return;
    seen.add(page.id);
    const off = graphOff || page.settings?.graph === false;
    // Una sección (D857: una carpeta de arriba que la persona no ve) no es nada para las relaciones: no tiene papel, pero
    // se la recorre. Así lo de adentro toma de ella su tipo por carpeta (`holds`, `dayReports`, que lee `kindOf`) y su
    // `graph: false`, y el Panorama de quien ve el proyecto en parte arma Days, Locations y Sets con lo suyo.
    if (page.skeleton) {
      for (const child of tree.children(page.id)) visit(child, off);
      return;
    }
    const excluded = off || kinds.excluded(page.id);
    const k = kinds.kindOf(page.id);
    let role: PageRole;
    if (k.kind === 'none') {
      role = { entity: null, partOf: null, doc: null, ep: null, excluded, stage: 'other' };
    } else if (k.kind === 'doc') {
      // Una prueba se nombra como un scouting (Plan_Estructura_Etapas.md, sección 4).
      // Adentro de una entidad sigue siendo parte de ella (`within`): un scouting adentro de su locación, como antes.
      const w = k.within;
      const ref = w ? refOf(w.of, w.ofKind, w.code) : null;
      const partOf = w ? { kind: w.ofKind, ref, pageId: w.of } : null;
      // Un plan es de la etapa de rodaje (lo planeado para un día); su día sale de `planDay.ts`.
      // Adentro de una escena o una locación toma la etapa de esa entidad, como antes.
      role = { entity: null, partOf, doc: k.doc, ep: episodeOfCode(w?.ofKind === 'scene' ? ref : null), excluded, stage: k.doc !== 'plan' ? 'scouting' : w && w.ofKind !== 'day' ? stageOf(w.ofKind, false) : 'shoot' };
      const pointer = (page.settings?.entity as { day?: unknown } | false | undefined) || null;
      if (k.doc === 'plan' && pointer && typeof pointer.day === 'string') role.planDay = pointer.day;
    } else if (k.kind === 'part') {
      const ref = refOf(k.of, k.ofKind, k.code);
      role = { entity: null, partOf: { kind: k.ofKind, ref, pageId: k.of }, doc: null, ep: episodeOfCode(k.ofKind === 'scene' ? ref : null), excluded, stage: stageOf(k.ofKind, false) };
    } else {
      const ref = refOf(page.id, k.kind, k.code);
      role = { entity: { kind: k.kind, ref }, partOf: null, doc: null, ep: episodeOfCode(k.kind === 'scene' ? ref : null), excluded, stage: stageOf(k.kind, true) };
      if (!excluded && ref && k.kind === 'scene') {
        const list = byCode.get(ref) ?? [];
        list.push(page.id);
        byCode.set(ref, list);
        if (list.length === 1) scenes.push({ code: ref, pageId: page.id });
      }
      if (!excluded && ref && k.kind === 'location' && !locations.some((x) => x.name === ref)) {
        locations.push({ ...locationFromTitle(page.title ?? ''), pageId: page.id });
      }
      if (!excluded && ref && k.kind === 'set') sets.push({ name: ref, pageId: page.id });
    }
    role.parent = page.parent_id ?? null;
    roles.set(page.id, role);
    for (const child of tree.children(page.id)) visit(child, off);
  };
  for (const root of tree.roots(projectId)) visit(root, false);
  const duplicates = [...byCode].filter(([, ids]) => ids.length > 1).map(([code, pageIds]) => ({ code, pageIds }));
  return { scenes, locations: withBareNames(locations), titleLocations: locations, sets, roles, duplicates };
}

/**
 * Si una página está fuera de las relaciones por `graph: false` (D387, D540): en una carpeta de arriba (la más alta que
 * lo tiene: es donde se deshace, «by “90 | Archivo”») o en ella misma; `null` si no. Las plantillas no cuentan acá.
 */
export function leftOutBy(tree: Pick<RegisterTree, 'get'>, pageId: string): { pageId: string; own: boolean } | null {
  let top: string | null = null;
  let own = false;
  const seen = new Set<string>();
  for (let p = tree.get(pageId); p && !seen.has(p.id); p = p.parent_id ? tree.get(p.parent_id) : undefined) {
    seen.add(p.id);
    if (p.settings?.graph !== false) continue;
    if (p.id === pageId) own = true;
    else top = p.id;
  }
  return top ? { pageId: top, own: false } : own ? { pageId, own: true } : null;
}
