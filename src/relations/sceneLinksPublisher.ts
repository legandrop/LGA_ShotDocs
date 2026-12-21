import type { PageRow } from '../sync/types';
import {
  SCENE_LINKS_MAX_LINKS,
  SCENE_LINKS_MAX_SCENES,
  SCENE_LINKS_SCHEMA_VERSION,
  type SceneLink,
  type SceneLinkKind,
  type SceneLinksRemote,
} from '../sync/remote';
import { linksByScene, sceneLinksDigest, sentMark, sortSceneLinks } from '../sync/sceneLinks';
import { setIndex, type LiveSource } from './liveView';
import type { PageRole } from './register';

// El publicador de relaciones (D857, Docs/Doc_Compartir_Escenas.md, sección 14). La relación entre una escena y las
// páginas que tienen que ver con ella (el día que la filmó, el plan, el scouting, la prueba, su locación, su decorado)
// existe solo en el dispositivo: la arma el índice de relaciones con lo que dicen las páginas. Para que un vendor vea lo
// relacionado con sus escenas, la base tiene que saberla. La app de quien edita el proyecto entero la publica sola:
//
// - **Solo con el índice del proyecto completo** (todas las páginas leídas, nada por bajar): un índice a medias diría
//   que faltan relaciones que existen, y publicarlo se las sacaría a los vendors.
// - Compara una huella (`scene_links_digest`) como mucho cada 10 minutos por proyecto, y enseguida después de guardar en
//   *Share scenes*. Si coincide, no manda nada.
// - Si difiere, pide la lista y manda solo las escenas que cambiaron, en tandas dentro de los topes de la base.
// - La base filtra lo que se puede dar (`skipped`): el dispositivo propone, no decide qué se comparte.
// - Sin ruido: los errores van al log de debug.

/** Cada cuánto, como mucho, se compara la huella de un proyecto. */
export const SCENE_LINKS_EVERY_MS = 10 * 60_000;
/** Cuánto se deja de mandar una escena que otro dispositivo volvió a cambiar después de que este la mandó igual. */
export const SCENE_LINKS_PAUSE_MS = 60 * 60_000;

/** Lo que el publicador necesita del árbol: la fila de una página (su marca, su carpeta). */
export interface LinksTree {
  get(id: string): PageRow | undefined;
}

const settingsOf = (row: PageRow | undefined): Record<string, unknown> =>
  row?.settings && typeof row.settings === 'object' ? (row.settings as Record<string, unknown>) : {};

/** La marca propia de la página (`settings.entity.kind`), o `null`. */
function ownKind(row: PageRow | undefined): string | null {
  const entity = settingsOf(row).entity;
  const kind = entity && typeof entity === 'object' && !Array.isArray(entity) ? (entity as { kind?: unknown }).kind : undefined;
  return typeof kind === 'string' ? kind : null;
}

/** Una carpeta de entidades (`holds` o `dayReports`): la base nunca la da como relacionada. */
function isFolder(row: PageRow | undefined): boolean {
  const s = settingsOf(row);
  return (typeof s.holds === 'string' && s.holds !== '') || (!!s.dayReports && typeof s.dayReports === 'object' && !Array.isArray(s.dayReports));
}

/** El tipo con que se publica una página: el que le da la app (`registerProject`), nunca uno deducido acá. */
function kindOfRole(role: PageRole | undefined): SceneLinkKind | null {
  if (!role || role.excluded) return null;
  if (role.entity) return role.entity.kind === 'day' || role.entity.kind === 'location' || role.entity.kind === 'set' ? role.entity.kind : null;
  return role.doc;
}

/**
 * Lo que el índice dice hoy: de cada escena con la marca de escena, las páginas relacionadas.
 *
 * - Una página que **nombra la escena** (en el texto, en un link o en el título de una sección) se publica por lo que
 *   es: un día o lo de adentro de un día (va el día entero), un plan, un scouting, una prueba (el documento de más
 *   arriba, si está adentro de otro), una locación o un decorado, o lo de adentro de ellos (va la locación o el
 *   decorado). Lo que nombra la escena desde otra escena, o desde una página sin tipo, no se publica.
 * - **Sus locaciones**: las que nombra su desglose (la escena y sus fichas). **Sus decorados**: los de `setIndex`.
 *
 * **Seguridad:** la base decide el tipo por carpeta de forma más simple que la app, así que acá solo sale una página
 * cuyo tipo en la app es día, plan, scouting, prueba, locación o decorado. Nunca una escena, una carpeta (`holds`,
 * `dayReports`), un grupo sin tipo (una «Semana» o un «Bloque» adentro de una carpeta de días), una locación o un decorado sin
 * marca propia que tiene subpáginas sin marca (para la base, de su mismo tipo: un grupo de locaciones) ni una página que tenga una escena adentro.
 *
 * `scenes`: todas las escenas marcadas (también las que no tienen nada relacionado: así se borran las relaciones viejas).
 */
export function collectSceneLinks(src: LiveSource, tree: LinksTree): { scenes: string[]; links: SceneLink[] } {
  const { snap } = src;
  const roles = snap.registration.roles;
  // Cada código de escena → sus páginas marcadas (una escena repetida en dos páginas publica en las dos).
  const pagesOfCode = new Map<string, string[]>();
  const marked = (id: string | null | undefined): id is string => !!id && ownKind(tree.get(id)) === 'scene';
  for (const s of snap.registration.scenes) if (marked(s.pageId)) pagesOfCode.set(s.code, [s.pageId]);
  for (const d of snap.registration.duplicates) {
    const ids = d.pageIds.filter(marked);
    if (ids.length) pagesOfCode.set(d.code, [...new Set([...(pagesOfCode.get(d.code) ?? []), ...ids])]);
  }
  // Todo lo que tiene una escena adentro (a cualquier profundidad): nunca se publica.
  const holdsScene = new Set<string>();
  for (const [id, role] of roles) {
    if (role.entity?.kind !== 'scene' && ownKind(tree.get(id)) !== 'scene') continue;
    const seen = new Set<string>([id]);
    for (let up = tree.get(id)?.parent_id ?? null; up && !seen.has(up); up = tree.get(up)?.parent_id ?? null) {
      seen.add(up);
      holdsScene.add(up);
    }
  }
  // Un grupo sin marca: una locación o un decorado que toma su tipo de la carpeta (no tiene marca propia) y tiene
  // subpáginas sin marca, que para la base son de ese mismo tipo (una «Zona» con locaciones adentro). La app no puede
  // distinguirlo de una locación con sus fichas, así que no lo publica: para compartirla, se le pone su marca.
  const plainInside = new Set<string>();
  for (const [id, role] of roles) {
    const row = tree.get(id);
    if (role.parent && row && !row.deleted_at && ownKind(row) === null && !isFolder(row)) plainInside.add(role.parent);
  }
  const out = new Map<string, SceneLink>();
  const add = (code: string, pageId: string | null) => {
    const scenes = pagesOfCode.get(code);
    if (!scenes || !pageId) return;
    const row = tree.get(pageId);
    // Lo que la base descartaría seguro, ni se manda: una escena, una carpeta, algo que el árbol ya no tiene.
    if (!row || row.skeleton || row.deleted_at || ownKind(row) === 'scene' || isFolder(row) || holdsScene.has(pageId)) return;
    const kind = kindOfRole(roles.get(pageId));
    if (!kind) return;
    if ((kind === 'location' || kind === 'set') && ownKind(row) === null && plainInside.has(pageId)) return;
    for (const scene of scenes) {
      if (scene === pageId) continue;
      out.set(`${scene}|${pageId}`, { scene: scene.toLowerCase(), page: pageId.toLowerCase(), kind });
    }
  };
  /** La página que se comparte por `pageId`: ella, el documento de más arriba o la entidad que la contiene. */
  const target = (pageId: string): string | null => {
    const role = roles.get(pageId);
    if (!role || role.excluded) return null;
    if (role.entity) return role.entity.kind === 'scene' ? null : pageId;
    if (role.partOf) return role.partOf.kind === 'scene' ? null : role.partOf.pageId;
    if (!role.doc) return null;
    let top = pageId;
    const seen = new Set<string>([pageId]);
    for (let up = roles.get(top)?.parent ?? null; up && !seen.has(up) && roles.get(up)?.doc; up = roles.get(up)?.parent ?? null) {
      seen.add(up);
      top = up;
    }
    return top;
  };
  for (const [pageId, rel] of snap.pages) {
    const role = roles.get(pageId);
    const codes = new Set<string>();
    for (const m of rel.mentions) if (m.kind === 'scene') codes.add(m.ref);
    for (const s of rel.sections) for (const x of s.scenes) if (x.kind === 'scene') codes.add(x.ref);
    const to = codes.size ? target(pageId) : null;
    if (to) for (const code of codes) add(code, to);
    // El desglose de una escena (ella y sus fichas) nombra sus locaciones.
    const own = role?.entity?.kind === 'scene' ? role.entity.ref : role?.partOf?.kind === 'scene' ? role.partOf.ref : null;
    if (own && !role?.excluded) {
      for (const m of rel.mentions) if (m.kind === 'loc') add(own, snap.registry.locations.get(m.ref)?.pageId ?? null);
    }
  }
  for (const [code, sets] of setIndex(src).ofScene) for (const pageId of sets) add(code, pageId);
  const scenes = [...new Set([...pagesOfCode.values()].flat().map((id) => id.toLowerCase()))].sort();
  return { scenes, links: sortSceneLinks([...out.values()]) };
}

/** Las escenas que hay que mandar: las que cambiaron respecto de la base, con lo que ya se mandó a la vista. */
export function changedScenes(
  local: readonly SceneLink[],
  localScenes: ReadonlySet<string>,
  server: readonly SceneLink[],
  sent: ReadonlyMap<string, string>,
): string[] {
  const mine = linksByScene(local);
  const theirs = linksByScene(server);
  const out: string[] = [];
  for (const scene of new Set([...mine.keys(), ...theirs.keys()])) {
    const a = mine.get(scene) ?? [];
    const b = theirs.get(scene) ?? [];
    if (a.length === b.length && a.every((x, i) => x === b[i])) continue;
    // Una escena que la base tiene y acá ya no es escena (o no existe): se manda vacía, para borrar lo suyo.
    if (!localScenes.has(scene)) {
      if (sent.get(scene) !== '') out.push(scene);
      continue;
    }
    // La base tiene un subconjunto de lo que ya se le mandó tal cual: lo demás lo descartó ella. No se reenvía.
    const has = new Set(a);
    if (sent.get(scene) === a.join('\n') && b.every((x) => has.has(x))) continue;
    out.push(scene);
  }
  return out.sort();
}

/** Parte las escenas a mandar en tandas dentro de los topes de `set_scene_links`. */
export function linkBatches(scenes: readonly string[], local: readonly SceneLink[]): { scenes: string[]; links: SceneLink[] }[] {
  const by = new Map<string, SceneLink[]>();
  for (const l of local) by.set(l.scene, [...(by.get(l.scene) ?? []), l]);
  const batches: { scenes: string[]; links: SceneLink[] }[] = [];
  let current: { scenes: string[]; links: SceneLink[] } = { scenes: [], links: [] };
  for (const scene of scenes) {
    // Una escena sola nunca pasa el tope de relaciones (si lo pasara, va lo que entra: el resto no se puede mandar).
    const links = (by.get(scene) ?? []).slice(0, SCENE_LINKS_MAX_LINKS);
    if (current.scenes.length >= SCENE_LINKS_MAX_SCENES || current.links.length + links.length > SCENE_LINKS_MAX_LINKS) {
      batches.push(current);
      current = { scenes: [], links: [] };
    }
    current.scenes.push(scene);
    current.links.push(...links);
  }
  if (current.scenes.length) batches.push(current);
  return batches;
}

export type PublishOutcome =
  /** No corresponde: sin red, base anterior, app vieja para el workspace o la persona no edita el proyecto entero. */
  | 'off'
  /** El índice del proyecto no está completo: no se publica nada. */
  | 'incomplete'
  /** Todavía no pasaron los 10 minutos. */
  | 'wait'
  /** La base ya tiene lo mismo (o lo único distinto es lo que ella descartó). */
  | 'same'
  /** Se mandaron las escenas que cambiaron. */
  | 'sent'
  /** La base dijo que esta sesión no publica. */
  | 'denied'
  | 'error';

export interface PublisherDeps {
  api: Pick<SceneLinksRemote, 'sceneLinksDigest' | 'sceneLinksList' | 'setSceneLinks'>;
  status(): { online: boolean; schemaVersion: number | null; outdated?: boolean };
  /** Miembro no invitado con Editar o más sobre el proyecto entero. */
  canPublish(projectId: string): boolean;
  /** La foto del índice de relaciones del proyecto (o `null` si no hay, o es de otro proyecto). */
  source(projectId: string): LiveSource | null;
  tree: LinksTree;
  /**
   * Lo ya mandado, guardado en el dispositivo (una marca corta por escena): así, al recargar la app, lo que la base
   * descarta no se manda de nuevo. Opcional: sin esto, la memoria es de la sesión. Perderla solo cuesta un envío más.
   */
  memory?: { load(projectId: string): Record<string, string> | null; save(projectId: string, marks: Record<string, string>): void };
  now?: () => number;
  log?: (message: string, detail?: unknown) => void;
}

export class SceneLinksPublisher {
  private readonly checkedAt = new Map<string, number>();
  private readonly running = new Map<string, Promise<PublishOutcome>>();
  /** La marca (`sentMark`) de lo último que se le mandó de cada escena: para no reenviar lo que la base descartó. */
  private readonly sent = new Map<string, Map<string, string>>();
  /** Las dos huellas de la última vuelta que no tuvo nada que mandar: si se repiten, ni se pide la lista. */
  private readonly settled = new Map<string, string>();
  /** Escenas en pausa (`proyecto|escena` → hasta cuándo): otro dispositivo las publica distinto que este. */
  private readonly paused = new Map<string, number>();

  constructor(private readonly deps: PublisherDeps) {}

  private now(): number {
    return (this.deps.now ?? Date.now)();
  }

  private log(message: string, detail?: unknown): void {
    (this.deps.log ?? ((m, d) => console.debug(`[relaciones publicadas] ${m}`, d ?? '')))(message, detail);
  }

  /**
   * Publica lo que cambió del proyecto, si corresponde. `force`: sin esperar los 10 minutos (después de guardar en
   * *Share scenes*). Nunca tira: devuelve qué pasó.
   */
  run(projectId: string, { force = false }: { force?: boolean } = {}): Promise<PublishOutcome> {
    const st = this.deps.status();
    if (!st.online || st.outdated || (st.schemaVersion ?? 0) < SCENE_LINKS_SCHEMA_VERSION || !this.deps.canPublish(projectId)) return Promise.resolve('off');
    const src = this.deps.source(projectId);
    // Un índice a medias no publica (ni cuenta como una vuelta: se prueba de nuevo apenas termina de leer).
    if (!src || !src.snap.complete) return Promise.resolve('incomplete');
    const busy = this.running.get(projectId);
    if (busy) return busy;
    const at = this.checkedAt.get(projectId);
    if (!force && at !== undefined && this.now() - at < SCENE_LINKS_EVERY_MS) return Promise.resolve('wait');
    this.checkedAt.set(projectId, this.now());
    const job = this.publish(projectId, src)
      .catch((err: unknown): PublishOutcome => {
        this.log('no se pudo publicar', err);
        return 'error';
      })
      .finally(() => this.running.delete(projectId));
    this.running.set(projectId, job);
    return job;
  }

  /** Las marcas de lo ya mandado del proyecto: las de la sesión o, la primera vez, las guardadas en el dispositivo. */
  private marksOf(projectId: string): Map<string, string> {
    let marks = this.sent.get(projectId);
    if (!marks) {
      let saved: Record<string, string> | null = null;
      try {
        saved = this.deps.memory?.load(projectId) ?? null;
      } catch {
        saved = null;
      }
      marks = new Map(Object.entries(saved ?? {}).filter(([, v]) => typeof v === 'string'));
      this.sent.set(projectId, marks);
    }
    return marks;
  }

  private remember(projectId: string, marks: ReadonlyMap<string, string>): void {
    try {
      this.deps.memory?.save(projectId, Object.fromEntries(marks));
    } catch {
      // No poder guardarla solo cuesta un envío más después de recargar.
    }
  }

  private async publish(projectId: string, src: LiveSource): Promise<PublishOutcome> {
    const { scenes, links } = collectSceneLinks(src, this.deps.tree);
    const mine = sceneLinksDigest(links);
    const theirs = await this.deps.api.sceneLinksDigest(projectId);
    if (theirs === null) return 'denied';
    if (theirs === mine) return 'same';
    if (this.settled.get(projectId) === `${mine}/${theirs}`) return 'same';
    const server = await this.deps.api.sceneLinksList(projectId);
    // Sin ninguna escena acá y con relaciones en la base: no se borra todo de una. Es más probable un proyecto que
    // todavía no terminó de armarse en este dispositivo que uno al que le sacaron todas las escenas.
    if (scenes.length === 0 && server.length > 0) return 'incomplete';
    const mineByScene = linksByScene(links);
    const marks = this.marksOf(projectId);
    // De las marcas guardadas valen las que coinciden con lo de ahora: esas escenas ya se mandaron tal cual.
    const sent = new Map<string, string>();
    for (const [scene, mark] of marks) {
      const lines = mineByScene.get(scene) ?? [];
      if (mark === sentMark(lines)) sent.set(scene, lines.join('\n'));
    }
    const now = this.now();
    const changed = changedScenes(links, new Set(scenes), server, sent).filter((scene) => {
      const key = `${projectId}|${scene}`;
      const until = this.paused.get(key);
      if (until !== undefined && now < until) return false;
      this.paused.delete(key);
      // Esta escena ya se mandó tal cual está y la base volvió a tener otra cosa (no un recorte de lo mandado): la
      // publica distinto otro dispositivo. En vez de pisarse cada 10 minutos, este deja de mandarla por una hora.
      if (sent.has(scene) && until === undefined) {
        this.paused.set(key, now + SCENE_LINKS_PAUSE_MS);
        this.log('otra app publica distinto esta escena: en pausa una hora', scene);
        return false;
      }
      return true;
    });
    if (changed.length === 0) {
      if (![...this.paused.keys()].some((key) => key.startsWith(`${projectId}|`))) this.settled.set(projectId, `${mine}/${theirs}`);
      return 'same';
    }
    for (const batch of linkBatches(changed, links)) {
      const result = await this.deps.api.setSceneLinks(projectId, batch.scenes, batch.links);
      for (const scene of batch.scenes) marks.set(scene, sentMark(mineByScene.get(scene) ?? []));
      this.remember(projectId, marks);
      this.log(`publicadas ${batch.scenes.length} escenas`, result);
    }
    this.settled.delete(projectId);
    return 'sent';
  }
}
