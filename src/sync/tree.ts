import { ImportPending, validUuid, matchesProjectIdentity, projectReceiptKey, projectOwnerKey } from './importIdentity';
import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';
import { t } from '../i18n';
import { cutText } from '../lib/graphemes';
import { normalizeHex } from '../lib/hexColor';
import { DB_LIMITS, splitTitle } from '../lib/dbLimits';
import { contentGap, serverSeqFor } from './clean';
import { GENERATION_KEY, type LocalDb } from './localDb';
import { parseMergedLinks } from './mergedLinks';
import { parseSkeletonRow } from './skeleton';
import type { FailedOp, MergedLink, MergedLinks, PagePatch, PageRow, PageSettings, ProjectRow, QueuedOp, SkeletonRow, TreeOp } from './types';

export function compareSiblings(a: PageRow, b: PageRow): number {
  if (a.sort_key !== b.sort_key) return a.sort_key < b.sort_key ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

const PROJECTS_KEY = 'projects';
/** Los colores de proyecto elegidos en el dispositivo que todavía no subieron (`{ id: color }`). */
const PROJECT_COLORS_KEY = 'projectColorsPending';
/** Los favoritos marcados o desmarcados en el dispositivo que todavía no subieron (`{ id: favorito }`). */
const PROJECT_FAVORITES_KEY = 'projectFavoritesPending';
/** El primer proyecto del dispositivo (`services.ts`): se reemplaza si el servidor deja de mandarlo (P.14). */
const PRIMARY_KEY = 'workspaceId';
/**
 * Las páginas vacías creadas en este dispositivo (Docs/Doc_Plantillas.md, 4.1): solo en ellas aparece la tira
 * *Start from a template*. En otro dispositivo la página llega vacía, pero su creador puede estar llenándola sin red.
 */
const FRESH_KEY = 'templateOffer';
/** Cuántas se recuerdan (las más viejas se olvidan: una página vacía de hace cien páginas ya no ofrece nada). */
const FRESH_MAX = 50;
/** Lo que sobró de títulos largos y todavía no se escribió en su página (`TitleRest`). */
const TITLE_REST_KEY = 'titleRests';
/**
 * Las secciones de cada proyecto que la persona ve en parte (`{ proyecto: filas }`, D857): lo último que contestó
 * `visible_skeleton`. En `meta` y no en `pages`: no son páginas del dispositivo, y una versión anterior de la app, que
 * no conoce la clave, sigue viendo su lista plana.
 */
const SKELETON_KEY = 'skeleton';

/**
 * A dónde llevan los links a páginas integradas que la persona no recibe (`{ proyecto: { sig, links } }`, D858): lo último
 * que contestó `merged_links`. En `meta` por lo mismo que las secciones; así el link anda también sin red.
 */
const MERGED_LINKS_KEY = 'mergedLinks';

/** El error de un cambio que toca una sección: nunca entra a la cola (`PageTree.enqueue`). */
export const SECTION_READ_ONLY = 'A section cannot be changed.';

/**
 * Lo que sobró de un título más largo que el tope de la base (500 caracteres, `DB_LIMITS.pageTitle`): espera en el
 * dispositivo hasta que `titleRest.ts` lo escribe al principio de su página. Se anota en la misma transacción que el
 * cambio de título: el título cortado nunca sale sin que lo que sobra quede guardado.
 */
export interface TitleRest {
  id: string;
  pageId: string;
  /** Lo que sobró, tal cual (con sus renglones si los tenía). */
  text: string;
  /** El título que quedó (para el aviso). */
  title: string;
  at: number;
}

/** Título aceptado que todavía no quedó guardado; pertenece sólo a esta instancia del árbol. */
export interface PendingTitleDraft {
  fullText: string;
  head: string;
  rest: string;
  busy: boolean;
}

type TitleDraft = Omit<PendingTitleDraft, 'busy'> & {
  restId: string;
  attempt: Promise<void> | null;
  durable: boolean;
};
type RestStore = { get(key: string): Promise<unknown>; put(value: unknown, key: string): Promise<unknown> };

async function readTitleRests(store: Pick<RestStore, 'get'>): Promise<TitleRest[]> {
  const value = await store.get(TITLE_REST_KEY);
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error('Lista de sobrantes de título ilegible');
  return value as TitleRest[];
}

function mergeTitleRests(current: TitleRest[], additions: TitleRest[]): TitleRest[] {
  const next = [...current];
  for (const rest of additions) {
    const previous = next.find((r) => r.id === rest.id);
    if (previous && (previous.pageId !== rest.pageId || previous.text !== rest.text || previous.title !== rest.title)) {
      throw new Error('Identidad de sobrante de título con otro contenido');
    }
    if (!previous) next.push(rest);
  }
  return next;
}

/**
 * El cambio con sus textos dentro de los topes de la base: el título de una página en 500 caracteres (lo que sobra
 * vuelve en `rest`) y el nombre de un proyecto en 200 (la app ya no deja escribir más). Sin nada que cortar, `null`.
 */
export function fitOp(op: TreeOp): { op: TreeOp; rest: string } | null {
  if (op.kind === 'create') {
    const { head, rest } = splitTitle(op.page.title);
    return rest ? { op: { ...op, page: { ...op.page, title: head } }, rest } : null;
  }
  if (op.kind === 'update') {
    if (typeof op.patch.title !== 'string') return null;
    const { head, rest } = splitTitle(op.patch.title);
    return rest ? { op: { ...op, patch: { ...op.patch, title: head } }, rest } : null;
  }
  const name = op.kind === 'createProject' ? op.project.name : op.name;
  const cut = cutText(name, DB_LIMITS.projectName);
  if (cut === name) return null;
  return op.kind === 'createProject'
    ? { op: { ...op, project: { ...op.project, name: cut } }, rest: '' }
    : { op: { ...op, name: cut }, rest: '' };
}

/**
 * El servidor rechazó el cambio por un tope de largo de la base (`pages_title_check`, `workspaces_name_length`) y el
 * cambio pasa el tope: lo arregla `PageTree.repairRejected`. Un rechazo por otra causa (permisos, ciclo) no se toca.
 */
export function isLengthRejection(f: FailedOp): boolean {
  return /\b(pages_title_check|workspaces_name_length)\b/.test(f.error) && fitOp(f.op) !== null;
}

/**
 * Dos `updated_at` del servidor son el mismo momento. Sin el primero (`null` o sin guardar) no hay con qué comparar:
 * no lo son. Igualdad, no "antes o después": los dos salen del mismo reloj, y cualquier diferencia es un cambio.
 */
export function sameInstant(was: string | null | undefined, now: string): boolean {
  if (typeof was !== 'string') return false;
  if (was === now) return true;
  const a = Date.parse(was);
  return Number.isFinite(a) && a === Date.parse(now);
}

/** La página a la que va lo que sobró del título de un cambio. */
function restPage(op: TreeOp): string | null {
  return op.kind === 'create' ? op.page.id : op.kind === 'update' ? op.id : null;
}

/** Clave entre dos vecinos. Si dos dispositivos generaron la misma clave, igual devuelve una válida. */
export function keyBetween(before: string | null, after: string | null): string {
  try {
    return generateKeyBetween(before, after);
  } catch {
    return generateKeyBetween(before, null);
  }
}

/**
 * Claves nuevas para el hueco `at` y las hermanas de alrededor, cuando la clave del hueco ya no entra en la base. La
 * ventana crece desde el hueco hacia el lado de la vecina con la clave más larga (de ahí viene el problema: muchas
 * páginas puestas en el mismo hueco) hasta que las claves nuevas, entre las dos vecinas que quedan afuera y no se
 * tocan, ocupan como mucho la mitad del tope. Así se rehacen solo las que se amontonaron, no toda la lista. Devuelve
 * desde qué hermana empieza la ventana y sus claves, una más que hermanas: la de `at - from` es la del hueco.
 */
export function rekeyWindow(siblings: Pick<PageRow, 'sort_key'>[], at: number): { from: number; keys: string[] } {
  const roomy = DB_LIMITS.pageSortKey / 2;
  let from = at;
  let to = at;
  for (;;) {
    const lower = siblings[from - 1]?.sort_key ?? null;
    const upper = siblings[to]?.sort_key ?? null;
    const whole = lower === null && upper === null;
    try {
      const keys = generateNKeysBetween(lower, upper, to - from + 1);
      if (whole || keys.every((k) => k.length <= roomy)) return { from, keys };
    } catch {
      // Dos vecinas con la misma clave (las generaron dos dispositivos a la vez): se agranda la ventana.
    }
    const step = Math.max(1, Math.ceil((to - from) / 4));
    if (lower !== null && (upper === null || lower.length >= upper.length)) from = Math.max(0, from - step);
    else to = Math.min(siblings.length, to + step);
  }
}

/** Páginas que son su propio ancestro. El servidor no lo permite, pero la vista no puede colgarse si pasa. */
function pagesInCycles(pages: Map<string, PageRow>): Set<string> {
  const result = new Set<string>();
  const done = new Set<string>();
  for (const start of pages.keys()) {
    const path: string[] = [];
    const onPath = new Set<string>();
    let cur: string | null | undefined = start;
    while (cur && pages.has(cur) && !done.has(cur)) {
      if (onPath.has(cur)) {
        for (const id of path.slice(path.indexOf(cur))) result.add(id);
        break;
      }
      onPath.add(cur);
      path.push(cur);
      cur = pages.get(cur)!.parent_id;
    }
    for (const id of path) done.add(id);
  }
  return result;
}

function applyOp(pages: Map<string, PageRow>, projects: Map<string, ProjectRow>, op: TreeOp, now: string): void {
  if (op.kind === 'createProject') {
    if (!projects.has(op.project.id)) projects.set(op.project.id, { ...op.project, created_at: now });
  } else if (op.kind === 'renameProject') {
    // Un dispositivo que todavía no bajó la lista de proyectos igual muestra el nombre nuevo.
    const current = projects.get(op.id) ?? { id: op.id, name: op.name, created_at: '' };
    projects.set(op.id, { ...current, name: op.name });
  } else if (op.kind === 'create') {
    if (pages.has(op.page.id)) return;
    pages.set(op.page.id, {
      ...op.page,
      icon: null,
      settings: {},
      update_seq: 0,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    });
  } else {
    const current = pages.get(op.id);
    if (!current) return;
    const next = { ...current, ...op.patch, updated_at: now };
    // Un cambio de ajustes por clave se aplica sobre los que tenga la fila: los de otra clave que llegaron mientras
    // esperaba en la cola siguen a la vista, como van a quedar en el servidor.
    if (op.settingsKeys && op.patch.settings) next.settings = mergeSettings(current.settings, op.patch.settings, op.settingsKeys);
    pages.set(op.id, next);
  }
}

/** `current` con las claves `keys` como están en `changed`: la que no está ahí se saca. Lo mismo que hace la base. */
export function mergeSettings(current: PageSettings | undefined, changed: PageSettings, keys: string[]): PageSettings {
  const merged: Record<string, unknown> = { ...current };
  const source = changed as Record<string, unknown>;
  for (const key of keys) {
    if (source[key] === undefined) delete merged[key];
    else merged[key] = source[key];
  }
  return merged as PageSettings;
}

/**
 * El nombre de un proyecto como se guarda. Normalizar lo ya normalizado da lo mismo (se corta y recién después se
 * sacan los espacios de las puntas): la importación reserva el proyecto con este nombre y lo compara tal cual.
 */
export function normalizeProjectName(name: string): string {
  return cutText(name.trim(), DB_LIMITS.projectName).trim() || t('project.untitled');
}

/**
 * El árbol que se ve es la última copia que mandó el servidor más los cambios locales que todavía están
 * en la cola de salida. Cuando el servidor confirma un cambio, sale de la cola y pasa a la copia.
 */
export class PageTree {
  private snapshot = new Map<string, PageRow>();
  private projectSnapshot = new Map<string, ProjectRow>();
  private projectView = new Map<string, ProjectRow>();
  private pendingColors = new Map<string, string | null>();
  private pendingFavorites = new Map<string, boolean>();
  private writing = 0;
  private statsCache: Map<string, { pages: number; updatedAt: string | null }> | null = null;
  private ops: QueuedOp[] = [];
  private failed: FailedOp[] = [];
  private view = new Map<string, PageRow>();
  private childrenIndex = new Map<string | null, PageRow[]>();
  private listeners = new Set<() => void>();
  private revision = 0;
  /** El dispositivo ya bajó alguna vez la lista de proyectos (guardada en `meta`). */
  private projectsKnown = false;
  private primary: string;
  private fresh: string[] = [];
  private rests: TitleRest[] = [];
  /** Las secciones por proyecto (`setSkeletons`): entran a la vista en `recompute`, nunca a la copia ni a la cola. */
  private skeletons = new Map<string, SkeletonRow[]>();
  /** Los links a páginas integradas por proyecto (`setMergedLinks`), con la firma de la respuesta. */
  private merged = new Map<string, { sig: string; links: Map<string, MergedLink> }>();
  private titleDrafts = new Map<string, TitleDraft>();

  /** Se llama cuando entra un cambio local a la cola. */
  onQueued?: () => void;

  /** Se llama cuando queda anotado algo que sobró de un título (`titleRest.ts` lo escribe en la página). */
  onTitleRest?: () => void;

  /**
   * Se llama después de crear con título (salvo con un id reservado: una importación), renombrar, confirmar el título
   * escrito en la página (`titleConfirmed`) o mover una página en este dispositivo, con el cambio ya en la cola: la marca
   * de tipo de la página (`src/relations/entitySync.ts`). Si falla, el cambio igual quedó.
   */
  onPlaced?: (id: string, how: 'create' | 'title' | 'move') => Promise<void>;

  /**
   * Se llama antes de mover una página a otro lugar en este dispositivo, con el lugar de origen todavía a la vista: mover
   * no le cambia el tipo (`keepKindBeforeMove` en `src/relations/entitySync.ts`). Si falla, se mueve igual.
   */
  onBeforeMove?: (id: string, parentId: string | null) => Promise<void>;

  /**
   * Si a este dispositivo la página le llega como base limpia y no como filas (Docs/Doc_Privacidad_Borrado.md): lo
   * pone la sincronización según el interruptor del workspace y los permisos. Sin él, todas llegan como filas.
   */
  baseReader: ((pageId: string) => boolean) | null = null;

  constructor(
    private readonly db: LocalDb,
    /** El primer proyecto del usuario: ahí va una página nueva sin padre si no se indica otro. */
    workspaceId: string,
  ) {
    this.primary = workspaceId;
  }

  /**
   * El primer proyecto del dispositivo: ahí va una página nueva sin padre si no se indica otro, y es al que
   * cae la app sin otro elegido. Si la lista del servidor deja de traerlo (lo borraron o dejaron de
   * compartirlo, P.14), pasa a ser el primero activo de la lista (`adoptPrimary`).
   */
  get workspaceId(): string {
    return this.primary;
  }

  async load(): Promise<void> {
    const [rows, ops, failed, projects, fresh, rests, colors, favorites, skeletons, merged] = await Promise.all([
      this.db.getAll('pages'),
      this.db.getAll('ops'),
      this.db.getAll('failedOps'),
      this.db.get('meta', PROJECTS_KEY) as Promise<ProjectRow[] | undefined>,
      this.db.get('meta', FRESH_KEY).catch(() => undefined),
      this.db.get('meta', TITLE_REST_KEY) as Promise<TitleRest[] | undefined>,
      this.db.get('meta', PROJECT_COLORS_KEY).catch(() => undefined),
      this.db.get('meta', PROJECT_FAVORITES_KEY).catch(() => undefined),
      this.db.get('meta', SKELETON_KEY).catch(() => undefined),
      this.db.get('meta', MERGED_LINKS_KEY).catch(() => undefined),
    ]);
    this.merged = new Map(
      merged && typeof merged === 'object' && !Array.isArray(merged)
        ? Object.entries(merged as Record<string, unknown>).flatMap(([id, raw]): [string, { sig: string; links: Map<string, MergedLink> }][] => {
            const got = parseMergedLinks(raw);
            return got?.links ? [[id, { sig: got.sig, links: new Map(got.links.map((l) => [l.id, l])) }]] : [];
          })
        : [],
    );
    this.skeletons = new Map(
      skeletons && typeof skeletons === 'object' && !Array.isArray(skeletons)
        ? Object.entries(skeletons as Record<string, unknown>).flatMap(([id, list]): [string, SkeletonRow[]][] => {
            const parsed = Array.isArray(list) ? list.map(parseSkeletonRow).filter((r): r is SkeletonRow => r !== null) : [];
            return parsed.length ? [[id, parsed]] : [];
          })
        : [],
    );
    this.pendingFavorites = new Map(
      favorites && typeof favorites === 'object' && !Array.isArray(favorites)
        ? Object.entries(favorites as Record<string, unknown>).flatMap(([id, f]): [string, boolean][] => (typeof f === 'boolean' ? [[id, f]] : []))
        : [],
    );
    this.pendingColors = new Map(
      colors && typeof colors === 'object' && !Array.isArray(colors)
        ? Object.entries(colors as Record<string, unknown>).flatMap(([id, c]): [string, string | null][] =>
            c === null ? [[id, null]] : typeof c === 'string' && normalizeHex(c) ? [[id, normalizeHex(c)]] : [],
          )
        : [],
    );
    this.fresh = Array.isArray(fresh) ? fresh.filter((id): id is string => typeof id === 'string') : [];
    this.snapshot = new Map(rows.map((r) => [r.id, r]));
    this.projectSnapshot = new Map((projects ?? []).map((p) => [p.id, p]));
    this.projectsKnown = projects !== undefined;
    this.ops = ops;
    this.failed = failed;
    this.rests = Array.isArray(rests) ? rests : [];
    await this.repairQueued();
    this.recompute();
    await this.adoptPrimary();
  }

  // --- lectura -------------------------------------------------------------------------------------

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  getRevision = (): number => this.revision;

  /**
   * Cuántas páginas tiene la copia de la base en el dispositivo (lo que trajo la última bajada del árbol, más lo que la
   * base confirmó después; sin lo que espera en la cola): el tamaño de la lista que se va a pedir.
   */
  get serverPages(): number {
    return this.snapshot.size;
  }

  get(id: string): PageRow | undefined {
    return this.view.get(id);
  }

  /**
   * La página vino en la última bajada del árbol: la sesión la ve en el servidor. Una creada acá que todavía no subió,
   * o una que el servidor dejó de mandar (sin permiso, en la papelera para quien no edita, de un proyecto borrado), no.
   */
  onServer(id: string): boolean {
    return this.snapshot.has(id);
  }

  /** Hasta qué `seq` del contenido de la página puede llegar este dispositivo (`serverSeqFor`, clean.ts). */
  serverSeq(row: PageRow): number {
    return serverSeqFor(row, this.baseReader?.(row.id) ?? false);
  }

  /** Lo que le falta a la página con este cursor: `missing`, `preparing` o `null` (`contentGap`, clean.ts). */
  contentGap(row: PageRow, cursor: number): 'missing' | 'preparing' | null {
    return contentGap(row, this.baseReader?.(row.id) ?? false, cursor);
  }

  /** Los proyectos, del más viejo al más nuevo. */
  projects(): ProjectRow[] {
    return [...this.projectView.values()].sort((a, b) =>
      a.created_at === b.created_at ? (a.id < b.id ? -1 : 1) : a.created_at < b.created_at ? -1 : 1,
    );
  }

  project(id: string): ProjectRow | undefined {
    return this.projectView.get(id);
  }

  /** Los proyectos de todos los días: sin los archivados (P.14). */
  activeProjects(): ProjectRow[] {
    return this.projects().filter((p) => !p.archived_at);
  }

  /** Los archivados, el último archivado primero. */
  archivedProjects(): ProjectRow[] {
    return this.projects()
      .filter((p) => !!p.archived_at)
      .sort((a, b) => (a.archived_at! < b.archived_at! ? 1 : a.archived_at! > b.archived_at! ? -1 : 0));
  }

  /**
   * El servidor ya mandó la lista y no hay ningún proyecto (ni uno creado en el dispositivo sin subir): la
   * app muestra la pantalla "sin proyectos" (P.14: a alguien le pueden borrar todos).
   */
  hasNoProjects(): boolean {
    return this.projectsKnown && this.projectView.size === 0;
  }

  /** Las páginas de primer nivel de un proyecto, ordenadas. Sin las que están en la papelera. */
  roots(projectId: string): PageRow[] {
    return this.children(null).filter((p) => p.workspace_id === projectId);
  }

  /** Cuántas páginas tiene un proyecto (sin la papelera) y cuándo se tocó por última vez. */
  projectStats(projectId: string): { pages: number; updatedAt: string | null } {
    if (!this.statsCache) {
      // Una sola pasada por árbol: se recalcula solo cuando el árbol cambia.
      const stats = new Map<string, { pages: number; updatedAt: string | null }>();
      for (const p of this.view.values()) {
        // Una sección no es una página del proyecto para la persona: no se cuenta.
        if (p.skeleton || this.isTrashed(p.id)) continue;
        const s = stats.get(p.workspace_id) ?? { pages: 0, updatedAt: null };
        s.pages++;
        if (!s.updatedAt || p.updated_at > s.updatedAt) s.updatedAt = p.updated_at;
        stats.set(p.workspace_id, s);
      }
      this.statsCache = stats;
    }
    return this.statsCache.get(projectId) ?? { pages: 0, updatedAt: null };
  }

  /** Hijas de una página (o raíces con `null`), ordenadas. Sin las que están en la papelera. */
  children(parentId: string | null): PageRow[] {
    return (this.childrenIndex.get(parentId) ?? []).filter((p) => !p.deleted_at);
  }

  /** Está en la papelera ella o alguno de sus ancestros. */
  isTrashed(id: string): boolean {
    return this.trashedAncestor(id) !== undefined;
  }

  /** La página más cercana (ella misma o un ancestro) que está en la papelera. */
  trashedAncestor(id: string): PageRow | undefined {
    const seen = new Set<string>();
    for (let p = this.view.get(id); p && !seen.has(p.id); p = p.parent_id ? this.view.get(p.parent_id) : undefined) {
      if (p.deleted_at) return p;
      seen.add(p.id);
    }
    return undefined;
  }

  /** Páginas enviadas a la papelera directamente (no las que están adentro de otra borrada). */
  trashed(projectId?: string): PageRow[] {
    return [...this.view.values()]
      .filter((p) => !projectId || p.workspace_id === projectId)
      .filter((p) => p.deleted_at && !(p.parent_id && this.isTrashed(p.parent_id)))
      .sort((a, b) => (a.deleted_at! < b.deleted_at! ? 1 : -1));
  }

  /**
   * Todas las filas de un proyecto que tiene el dispositivo, también las de la papelera y lo de adentro de ellas, sin
   * orden. Para mirar si algo existe en algún lado del proyecto (crear una escena desde el texto, E7).
   */
  allRowsOf(projectId: string): PageRow[] {
    return [...this.view.values()].filter((p) => p.workspace_id === projectId && !p.skeleton);
  }

  /** La fila es una sección (D857): solo su título y su lugar; no se abre ni se cambia. */
  isSection(id: string | null | undefined): boolean {
    return !!id && this.view.get(id)?.skeleton === true;
  }

  /** Las secciones de un proyecto que están a la vista (las que tienen algo abajo), sin orden. */
  sections(projectId: string): PageRow[] {
    if (this.skeletons.size === 0) return [];
    return [...this.view.values()].filter((p) => p.skeleton === true && p.workspace_id === projectId);
  }

  /** Las secciones que tiene guardadas el dispositivo para un proyecto (lo último que contestó la base). */
  skeletonOf(projectId: string): SkeletonRow[] {
    return [...(this.skeletons.get(projectId) ?? [])];
  }

  /** De la raíz hasta la página, sin incluirla. */
  ancestors(id: string): PageRow[] {
    const out: PageRow[] = [];
    const seen = new Set<string>();
    for (let p = this.view.get(id); p?.parent_id && !seen.has(p.parent_id); ) {
      seen.add(p.parent_id);
      p = this.view.get(p.parent_id);
      if (p) out.unshift(p);
    }
    return out;
  }

  /**
   * El ajuste que vale para `id`: el suyo o el del ancestro más cercano que lo defina. `from` es la
   * página que lo define. Un valor que `valid` rechaza (de otra versión de la app, por ejemplo) cuenta
   * como no puesto y se sigue buscando más arriba. Sin ninguno, `undefined`.
   */
  resolveSetting<K extends keyof PageSettings>(
    id: string,
    key: K,
    valid: (value: unknown) => value is NonNullable<PageSettings[K]>,
  ): { value: NonNullable<PageSettings[K]>; from: PageRow } | undefined {
    const chain = [this.view.get(id), ...this.ancestors(id).reverse()];
    for (const page of chain) {
      const value: unknown = page?.settings?.[key];
      if (page && valid(value)) return { value, from: page };
    }
    return undefined;
  }

  isDescendant(id: string, ofId: string): boolean {
    return this.ancestors(id).some((p) => p.id === ofId);
  }

  pendingOps(): QueuedOp[] {
    return [...this.ops];
  }

  failedOps(): FailedOp[] {
    return [...this.failed];
  }

  /** El proyecto se creó en este dispositivo y todavía no volvió del servidor (en la cola o rechazado). */
  isLocalProject(projectId: string): boolean {
    const isCreate = (op: TreeOp) => op.kind === 'createProject' && op.project.id === projectId;
    return this.ops.some((o) => isCreate(o.op)) || this.failed.some((f) => isCreate(f.op));
  }

  /** La página todavía no existe en el servidor: su creación está en la cola o fue rechazada. */
  hasUnsentCreate(pageId: string): boolean {
    const isCreate = (op: TreeOp) => op.kind === 'create' && op.page.id === pageId;
    return this.ops.some((o) => isCreate(o.op)) || this.failed.some((f) => isCreate(f.op));
  }

  // --- cambios locales -----------------------------------------------------------------------------

  /**
   * Crea una página adentro de `parentId`, o en la raíz de `projectId` (o del primer proyecto). Una página sin título
   * ni plantilla (la del "+") queda anotada como recién creada acá (`isFresh`): ofrece las plantillas. Va al final, o
   * justo antes de la hermana `before` (el reporte del día con una fecha anterior, Doc_Plantillas.md 6.5).
   *
   * Con `id` (el que una importación reservó antes de crearla), crear dos veces es crear una: si la página ya está
   * (en el árbol o con su alta en la cola), no se encola nada y vuelve el mismo id.
   */
  async create(
    parentId: string | null,
    title = '',
    projectId?: string,
    options: { templateId?: string; before?: string; id?: string } = {},
  ): Promise<string> {
    const parent = parentId ? this.view.get(parentId) : undefined;
    // Una sección no recibe páginas: la persona no la ve, la base rechazaría la página y quedaría en los rechazados.
    if (parent?.skeleton) throw new Error(SECTION_READ_ONLY);
    const workspaceId = parent?.workspace_id ?? projectId ?? this.workspaceId;
    if (options.id !== undefined) {
      if (!validUuid(options.id)) throw new ImportPending('invalid');
      const existing = this.view.get(options.id);
      // Un id reservado nunca toma una página de otro proyecto.
      if (existing && existing.workspace_id !== workspaceId) throw new ImportPending('changed');
      if (existing || this.hasUnsentCreate(options.id)) return options.id;
    }
    const siblings = this.siblingsIn(parentId, workspaceId);
    const at = options.before ? siblings.findIndex((p) => p.id === options.before) : -1;
    const sortKey = await this.keyAt(siblings, at >= 0 ? at : siblings.length);
    const id = options.id ?? crypto.randomUUID();
    const page = { id, workspace_id: workspaceId, parent_id: parentId, title, sort_key: sortKey };
    // Antes de encolar: la página se dibuja apenas entra a la cola y ya tiene que saberse nueva.
    if (!title && !options.templateId) this.fresh = [...this.fresh.filter((f) => f !== id), id].slice(-FRESH_MAX);
    await this.enqueue({ kind: 'create', page: options.templateId ? { ...page, template_id: options.templateId } : page });
    if (!title && !options.templateId) await this.saveFresh();
    if (options.id === undefined && title) await this.placed(id, 'create');
    return id;
  }

  /** La página se creó vacía en este dispositivo y todavía no se llenó (Docs/Doc_Plantillas.md, 4.1). */
  isFresh(id: string): boolean {
    return this.fresh.includes(id);
  }

  /** La página ya no es "recién creada" (se escribió en ella o se le aplicó una plantilla). */
  async dropFresh(id: string): Promise<void> {
    if (!this.fresh.includes(id)) return;
    this.fresh = this.fresh.filter((f) => f !== id);
    this.notify();
    await this.saveFresh();
  }

  /** Solo una comodidad: si no se puede guardar, la tira se ofrece hasta cerrar la app y nada más. */
  private async saveFresh(): Promise<void> {
    try {
      await this.db.put('meta', this.fresh, FRESH_KEY);
    } catch {
      // Sin espacio o la base cerrada: no es un dato de la persona.
    }
  }

  /** Crea un proyecto. Funciona sin red: sube antes que las páginas que se le creen. */
  async createProject(name: string, reserved?: { projectId: string; operationId: string }): Promise<string> {
    const id = reserved?.projectId ?? crypto.randomUUID();
    const projectName = normalizeProjectName(name);
    if (!reserved) {
      await this.enqueue({ kind: 'createProject', project: { id, name: projectName } });
      return id;
    }
    if (!validUuid(id) || !validUuid(reserved.operationId)) throw new ImportPending('invalid');
    const opId = reserved.operationId;
    const op: TreeOp = { kind: 'createProject', project: { id, name: projectName } };
    const tx = this.db.transaction(['ops', 'meta'], 'readwrite');
    let replay = false;
    void tx.done.catch(() => undefined);
    this.writing++;
    try {
      const meta = tx.objectStore('meta'), ops = tx.objectStore('ops');
      const [receipt, owner] = await Promise.all([meta.get(projectReceiptKey(opId)), meta.get(projectOwnerKey(id))]);
      if (receipt !== undefined || owner !== undefined) {
        if (!matchesProjectIdentity(receipt, owner, { projectId: id, operationId: opId, projectName })) throw new ImportPending('changed');
        replay = true;
      } else {
        const queued = await ops.getAll();
        const projects = await meta.get(PROJECTS_KEY) as ProjectRow[] | undefined;
        if (queued.some(q => q.opId === opId || q.op.kind === 'createProject' && q.op.project.id === id)
          || projects?.some(p => p.id === id)) throw new ImportPending('changed');
        const seq = await ops.add({ opId, op, createdAt: Date.now() });
        await meta.put({ receiptVersion: 1, opId, op, seq }, projectReceiptKey(opId));
        await meta.put({ ownerVersion: 1, projectId: id, operationId: opId }, projectOwnerKey(id));
      }
      await tx.done;
    } catch (error) {
      try {
      tx.abort();
    } catch { /* La TX puede haber terminado. */
    }
      await tx.done.catch(() => undefined);
      throw error;
    } finally {
    this.writing--;
  }
    await this.load();
    if (!replay && !this.project(id)) throw new ImportPending('changed');
    this.onQueued?.();
    return id;
  }

  async renameProject(id: string, name: string): Promise<void> {
    const next = cutText(name.trim(), DB_LIMITS.projectName);
    if (!next || this.projectView.get(id)?.name === next) return;
    await this.enqueue({ kind: 'renameProject', id, name: next });
  }

  /**
   * El color del proyecto: `#rrggbb` (se guarda en minúsculas) o `null` para volver al de fábrica. Anda sin red: queda
   * pendiente y sube en la próxima vuelta (`SyncEngine.pushProjectColors`). **No va en la cola del árbol** (`ops`): una
   * versión anterior de la app que encuentra en su cola un cambio que no conoce no arranca; esta clave aparte de `meta`
   * la ignora, y el color sube cuando vuelve una versión que la conoce (Docs/Doc_Navegacion.md, «Color del proyecto»).
   */
  async colorProject(id: string, color: string | null): Promise<void> {
    const next = color === null ? null : normalizeHex(color);
    if (color !== null && !next) return;
    if ((this.projectView.get(id)?.color ?? null) === next && !this.pendingColors.has(id)) return;
    this.pendingColors.set(id, next);
    await this.db.put('meta', Object.fromEntries(this.pendingColors), PROJECT_COLORS_KEY);
    this.recompute();
    this.onQueued?.();
  }

  /** Los colores de proyecto que esperan subir, en el orden en que se eligieron. */
  pendingProjectColors(): { id: string; color: string | null }[] {
    return [...this.pendingColors].map(([id, color]) => ({ id, color }));
  }

  /**
   * El servidor confirmó el color (`ok`) o lo rechazó para siempre (`ok` falso: se descarta, como un cambio que no
   * vale). Si mientras subía se eligió otro, ese sigue pendiente.
   */
  async settleProjectColor(id: string, color: string | null, ok: boolean): Promise<void> {
    if (!this.pendingColors.has(id) || this.pendingColors.get(id) !== color) return;
    this.pendingColors.delete(id);
    const tx = this.db.transaction(['meta'], 'readwrite');
    await tx.objectStore('meta').put(Object.fromEntries(this.pendingColors), PROJECT_COLORS_KEY);
    const current = this.projectSnapshot.get(id);
    if (ok && current) {
      this.projectSnapshot.set(id, { ...current, color });
      await tx.objectStore('meta').put([...this.projectSnapshot.values()], PROJECTS_KEY);
    }
    await tx.done;
    this.recompute();
  }

  /**
   * Marca o desmarca un proyecto como favorito de la persona (la estrella del selector; Docs/Doc_Navegacion.md,
   * «Proyectos favoritos»). Como el color: anda sin red, queda pendiente en una clave aparte de `meta` (no en la cola
   * del árbol) y sube en la próxima vuelta (`SyncEngine.pushProjectFavorites`).
   */
  async favoriteProject(id: string, favorite: boolean): Promise<void> {
    if (!!this.projectView.get(id)?.favorite === favorite && !this.pendingFavorites.has(id)) return;
    // Siempre queda pendiente, aunque vuelva a lo que dice el servidor: puede haber otro valor viajando (marcar y
    // desmarcar rápido), y solo `settleProjectFavorite` lo saca. Mandar lo que ya está en la base no hace nada.
    this.pendingFavorites.set(id, favorite);
    await this.db.put('meta', Object.fromEntries(this.pendingFavorites), PROJECT_FAVORITES_KEY);
    this.recompute();
    this.onQueued?.();
  }

  /** Los favoritos que esperan subir, en el orden en que se marcaron. */
  pendingProjectFavorites(): { id: string; favorite: boolean }[] {
    return [...this.pendingFavorites].map(([id, favorite]) => ({ id, favorite }));
  }

  /**
   * El servidor confirmó el favorito (`ok`) o lo rechazó para siempre (`ok` falso: se descarta, es una preferencia, no
   * contenido). Si mientras subía se cambió de nuevo, el cambio nuevo sigue pendiente.
   */
  async settleProjectFavorite(id: string, favorite: boolean, ok: boolean): Promise<void> {
    if (this.pendingFavorites.get(id) !== favorite) return;
    this.pendingFavorites.delete(id);
    const tx = this.db.transaction(['meta'], 'readwrite');
    await tx.objectStore('meta').put(Object.fromEntries(this.pendingFavorites), PROJECT_FAVORITES_KEY);
    const current = this.projectSnapshot.get(id);
    if (ok && current) {
      this.projectSnapshot.set(id, { ...current, favorite });
      await tx.objectStore('meta').put([...this.projectSnapshot.values()], PROJECTS_KEY);
    }
    await tx.done;
    this.recompute();
  }

  /**
   * La clave para quedar en la posición `at` entre `siblings`. La clave entre dos vecinas se alarga cada vez que se pone
   * algo en el mismo hueco: después de unas 600 veces pasaría los 128 caracteres que acepta la base y el cambio quedaría
   * rechazado para siempre. Antes de eso, las hermanas de alrededor del hueco reciben claves nuevas y parejas, en el
   * mismo orden (`rekeyWindow`): solo las que hace falta, para no pisar el lugar de otras que movió otro dispositivo.
   */
  private async keyAt(siblings: PageRow[], at: number): Promise<string> {
    const key = keyBetween(siblings[at - 1]?.sort_key ?? null, siblings[at]?.sort_key ?? null);
    if (key.length <= DB_LIMITS.pageSortKey) return key;
    const { from, keys } = rekeyWindow(siblings, at);
    const others = keys.filter((_, i) => i !== at - from);
    for (const [i, key] of others.entries()) {
      const sibling = siblings[from + i];
      // El lugar de una sección es el que dice la base: no se le cambia la clave.
      if (sibling.skeleton) continue;
      if (sibling.sort_key !== key) await this.enqueue({ kind: 'update', id: sibling.id, patch: { sort_key: key } });
    }
    return keys[at - from];
  }

  /** Hermanas en un lugar del árbol; en la raíz, solo las del mismo proyecto. */
  private siblingsIn(parentId: string | null, workspaceId: string): PageRow[] {
    const list = this.childrenIndex.get(parentId) ?? [];
    return parentId ? list : list.filter((p) => p.workspace_id === workspaceId);
  }

  /**
   * Cambia el título. Lo que pasa de 500 caracteres no se pierde: va al principio de la página (`TitleRest`). `rest` es
   * lo que ya cortó quien llama (el título de la página al pegar, con sus renglones) y va después de lo que sobre acá.
   */
  async rename(id: string, title: string, { rest = '' }: { rest?: string } = {}): Promise<void> {
    const fitted = splitTitle(title);
    if (this.view.get(id)?.title === fitted.head && !fitted.rest && !rest.trim()) return;
    await this.enqueue({ kind: 'update', id, patch: { title: fitted.head } }, fitted.rest + rest);
    await this.placed(id, 'title');
  }

  /**
   * El título que se escribe en la página quedó confirmado (Enter, salir del campo, cambiar de página o cerrar la app):
   * recién ahí cuenta para la marca de tipo. `saveTitleDraft` guarda también en cada pausa al tipear, con títulos a
   * medio escribir (`Episodio ` antes del `6`), y esos no avisan.
   */
  async titleConfirmed(id: string): Promise<void> {
    await this.placed(id, 'title');
  }

  /** Avisa `onPlaced` sin dejar que un error ahí parezca un error del cambio (que ya está en la cola). */
  private async placed(id: string, how: 'create' | 'title' | 'move'): Promise<void> {
    if (!this.onPlaced) return;
    try {
      await this.onPlaced(id, how);
    } catch (err) {
      console.warn('[árbol] no se pudo poner la marca de tipo', id, err);
    }
  }

  /** Avisa `onBeforeMove`; un error ahí no frena el movimiento. */
  private async beforeMove(id: string, parentId: string | null): Promise<void> {
    if (!this.onBeforeMove) return;
    try {
      await this.onBeforeMove(id, parentId);
    } catch (err) {
      console.warn('[árbol] no se pudo fijar la marca de tipo antes de mover', id, err);
    }
  }

  pendingTitleDraft(id: string): PendingTitleDraft | undefined {
    const draft = this.titleDrafts.get(id);
    return draft && (!draft.durable || draft.attempt) ? { fullText: draft.fullText, head: draft.head, rest: draft.rest, busy: !!draft.attempt } : undefined;
  }

  /** Todos los gestos del mismo intento esperan una sola TX; el resto conserva su id al reintentar. */
  saveTitleDraft(id: string, fullText: string): Promise<void> {
    let draft = this.titleDrafts.get(id);
    if (draft?.attempt) return draft.fullText === fullText ? draft.attempt : Promise.reject(new Error('El título todavía está guardando otro texto'));
    if (!draft || draft.fullText !== fullText) {
      const { head, rest } = splitTitle(fullText);
      draft = { fullText, head: head.replace(/\s+/g, ' ').trim(), rest, restId: crypto.randomUUID(), attempt: null, durable: false };
      this.titleDrafts.set(id, draft);
    }
    const saving = draft;
    const clear = () => { if (this.titleDrafts.get(id) === saving) this.titleDrafts.delete(id); };
    const write = saving.head === this.get(id)?.title && !saving.rest.trim()
      ? Promise.resolve().then(() => { saving.durable = true; })
      : this.enqueue({ kind: 'update', id, patch: { title: saving.head } }, saving.rest, saving.restId, () => { saving.durable = true; });
    saving.attempt = write.catch((err: unknown) => {
      if (!saving.durable) throw err;
      // Falló un aviso posterior: la TX ya confirmó; no se fabrica otro rest al reintentar.
      console.warn('[title] fallo posterior al guardado local', err);
    }).finally(() => {
      saving.attempt = null;
      if (saving.durable) clear();
    });
    return saving.attempt;
  }

  /** Mueve `id` adentro de `parentId`: antes o después de una hermana, o al final si no se indica. */
  async move(id: string, parentId: string | null, position: { before?: string; after?: string } = {}): Promise<void> {
    if (parentId === id || (parentId && this.isDescendant(parentId, id))) {
      throw new Error('A page cannot go inside itself.');
    }
    const page = this.view.get(id);
    if (!page) return;
    if (page.skeleton || (parentId && this.view.get(parentId)?.skeleton)) throw new Error(SECTION_READ_ONLY);
    if (parentId && this.view.get(parentId)?.workspace_id !== page.workspace_id) {
      throw new Error('A page cannot move to another project.');
    }
    const siblings = this.siblingsIn(parentId, page.workspace_id).filter((p) => p.id !== id);
    let at = siblings.length;
    const anchor = position.before ?? position.after;
    const found = anchor ? siblings.findIndex((p) => p.id === anchor) : -1;
    if (found >= 0) at = position.before ? found : found + 1;
    const sortKey = await this.keyAt(siblings, at);
    if (page.parent_id === parentId && page.sort_key === sortKey) return;
    if (page.parent_id !== parentId) await this.beforeMove(id, parentId);
    await this.enqueue({ kind: 'update', id, patch: { parent_id: parentId, sort_key: sortKey } });
    if (page.parent_id !== parentId) await this.placed(id, 'move');
  }

  async trash(id: string): Promise<void> {
    await this.enqueue({ kind: 'update', id, patch: { deleted_at: new Date().toISOString() } });
  }

  async restore(id: string): Promise<void> {
    await this.enqueue({ kind: 'update', id, patch: { deleted_at: null } });
  }

  /** Cambia un ajuste de la rama que empieza en `id`; `undefined` lo borra y vuelve a heredarse. */
  async setSetting<K extends keyof PageSettings>(id: string, key: K, value: PageSettings[K] | undefined): Promise<void> {
    const current = this.view.get(id);
    if (!current) return;
    const settings: PageSettings = { ...current.settings };
    if (value === undefined) delete settings[key];
    else settings[key] = value;
    if (JSON.stringify(settings) === JSON.stringify(current.settings ?? {})) return;
    await this.enqueue({ kind: 'update', id, patch: { settings }, settingsKeys: [key] });
  }

  async setPatch(id: string, patch: PagePatch): Promise<void> {
    if (patch.parent_id !== undefined && patch.parent_id !== this.view.get(id)?.parent_id) await this.beforeMove(id, patch.parent_id);
    await this.enqueue({ kind: 'update', id, patch });
    if (patch.parent_id !== undefined) await this.placed(id, 'move');
    else if (patch.title !== undefined) await this.placed(id, 'title');
  }

  /** Hay cambios del árbol que todavía se están guardando en el dispositivo. */
  hasUnsavedWrites(): boolean {
    return this.writing > 0 || [...this.titleDrafts.values()].some((draft) => !draft.durable);
  }

  /**
   * Pone el cambio en la cola, con sus textos dentro de los topes de la base (`fitOp`). Lo que sobra del título (y el
   * `extraRest` que cortó quien llama) se anota en la misma transacción, para ir al principio de la página.
   */
  private async enqueue(op: TreeOp, extraRest = '', restId?: string, onDurable?: () => void): Promise<void> {
    // La última barrera: ningún cambio sobre una sección (ni crear o mover adentro de una) entra a la cola de salida,
    // venga de donde venga (D857). Solo tiene su título y su lugar: no hay nada de la persona que se pierda.
    if (this.touchesSection(op)) throw new Error(SECTION_READ_ONLY);
    const fitted = fitOp(op);
    const final = fitted?.op ?? op;
    const queued: QueuedOp = { opId: crypto.randomUUID(), op: final, createdAt: Date.now() };
    const restText = (fitted?.rest ?? '') + extraRest;
    const pageId = restPage(final);
    const rest = pageId && restText.trim() ? { ...this.newRest(pageId, restText, final), ...(restId ? { id: restId } : {}) } : null;
    let confirmed: TitleRest[] | null = null;
    let alreadyWritten = false;
    this.writing++;
    try {
      if (rest) {
        const tx = this.db.transaction(['ops', 'meta'], 'readwrite');
        // Si rechaza una petición antes de llegar a `done`, se observa también el rechazo de la TX.
        void tx.done.catch(() => undefined);
        const current = await readTitleRests(tx.objectStore('meta'));
        confirmed = mergeTitleRests(current, [rest]);
        alreadyWritten = !!restId && current.some((r) => r.id === restId);
        if (!alreadyWritten) {
          queued.seq = await tx.objectStore('ops').add(queued);
          await tx.objectStore('meta').put(confirmed, TITLE_REST_KEY);
        }
        await tx.done;
      } else {
        queued.seq = await this.db.add('ops', queued);
      }
      onDurable?.();
    } finally {
      this.writing--;
    }
    if (!alreadyWritten) this.ops.push(queued);
    if (confirmed) await this.refreshTitleRests(confirmed);
    this.recompute();
    this.onQueued?.();
    if (rest) this.onTitleRest?.();
  }

  /** El cambio es sobre una sección, o crea o mueve una página adentro de una. */
  private touchesSection(op: TreeOp): boolean {
    if (op.kind === 'create') return this.isSection(op.page.id) || this.isSection(op.page.parent_id);
    if (op.kind === 'update') return this.isSection(op.id) || this.isSection(op.patch.parent_id);
    return false;
  }

  private newRest(pageId: string, text: string, op: TreeOp): TitleRest {
    const title = op.kind === 'create' ? op.page.title : op.kind === 'update' ? (op.patch.title ?? '') : '';
    return { id: crypto.randomUUID(), pageId, text, title, at: Date.now() };
  }

  private async refreshTitleRests(confirmed: TitleRest[]): Promise<void> {
    try {
      this.rests = await readTitleRests({ get: (key) => this.db.get('meta', key) });
    } catch (err) {
      // El recibo durable sigue siendo válido si no se pudo refrescar la vista local.
      this.rests = mergeTitleRests(this.rests, confirmed);
      console.warn('[titleRest] no se pudo refrescar la lista local', err);
    }
  }

  // --- lo que sobró de los títulos largos ------------------------------------------------------------

  /** Lo que sobró de títulos largos y todavía no se escribió en su página, del más viejo al más nuevo. */
  titleRests(): TitleRest[] {
    return [...this.rests];
  }

  /** Lo que sobró ya está escrito (y guardado) en su página: se olvida. */
  async doneTitleRest(id: string): Promise<void> {
    const tx = this.db.transaction('meta', 'readwrite');
    void tx.done.catch(() => undefined);
    const current = await readTitleRests(tx.store);
    const next = current.filter((r) => r.id !== id);
    if (next.length !== current.length) await tx.store.put(next, TITLE_REST_KEY);
    await tx.done;
    await this.refreshTitleRests(next);
  }

  /**
   * Al abrir: los cambios sin subir que guardó una versión anterior de la app con un título de más de 500 caracteres (o
   * un proyecto de más de 200) se cortan, y lo que sobra del título se anota para ir al principio de la página. Son lo
   * último que hizo la persona, así que se suben como cualquier otro cambio. Los ya rechazados los arregla
   * `repairRejected`, con el árbol del servidor a la vista (Docs/Doc_Sincronizacion.md, "Topes de largo").
   */
  private async repairQueued(): Promise<void> {
    const ops: QueuedOp[] = [];
    const rests: TitleRest[] = [];
    for (const o of this.ops) {
      const fitted = fitOp(o.op);
      if (!fitted) continue;
      ops.push({ ...o, op: fitted.op });
      const pageId = restPage(fitted.op);
      if (pageId && fitted.rest.trim()) rests.push(this.newRest(pageId, fitted.rest, fitted.op));
    }
    if (ops.length === 0) return;
    const tx = this.db.transaction(['ops', 'meta'], 'readwrite');
    void tx.done.catch(() => undefined);
    const merged = rests.length ? mergeTitleRests(await readTitleRests(tx.objectStore('meta')), rests) : null;
    for (const o of ops) await tx.objectStore('ops').put(o);
    if (merged) await tx.objectStore('meta').put(merged, TITLE_REST_KEY);
    await tx.done;
    const fixed = new Map(ops.map((o) => [o.seq, o]));
    this.ops = this.ops.map((o) => fixed.get(o.seq) ?? o);
    if (merged) await this.refreshTitleRests(merged);
  }

  /**
   * El título de la página pudo cambiar después de que el servidor rechazó `f`: lo cambió el servidor (otro
   * dispositivo, o esta persona al ver el rechazo) o hay un cambio de título posterior en este dispositivo. Del
   * servidor se mira si su `updated_at` sigue siendo el que tenía la fila al fallar (`rowUpdatedAt`): reloj del
   * servidor contra reloj del servidor, sin la hora del dispositivo, que puede ir adelantada horas y esconder un
   * renombre. `updated_at` cambia con el título, el lugar, la papelera o los ajustes, no con el contenido. En la duda
   * (otro valor, la fila no estaba, o un rechazo de una versión anterior que no guardó el dato) se toma como cambiado:
   * el texto largo va entero a la página y el título de ahora queda. Nada se pisa ni se pierde.
   */
  private titleChangedAfter(f: FailedOp): boolean {
    if (f.op.kind !== 'update') return false;
    const id = f.op.id;
    const row = this.snapshot.get(id);
    if (row && !sameInstant(f.rowUpdatedAt, row.updated_at)) return true;
    const later = (op: TreeOp, seq: number | undefined) =>
      op.kind === 'update' && op.id === id && op.patch.title !== undefined && (seq ?? Infinity) > (f.opSeq ?? -1);
    return this.ops.some((o) => later(o.op, o.seq)) || this.failed.some((g) => g !== f && later(g.op, g.opSeq));
  }

  /**
   * Con el árbol del servidor recién bajado (`setSnapshot`): los cambios rechazados por un tope de largo
   * (`isLengthRejection`; los dejó una versión anterior, o una pestaña vieja) se arreglan. Si el título no cambió
   * después del rechazo, el cambio vuelve a la cola en su lugar, cortado, y lo que sobra se anota para la página. Si
   * cambió (`titleChangedAfter`), el título más nuevo queda: el texto largo entero va al principio de la página y el
   * rechazo se descarta (lo demás que traía el cambio, si traía algo, vuelve a la cola). Nada se pierde y nada pisa un
   * título más nuevo. Todo en una transacción. Devuelve qué hubo, para avisar después de `recompute`.
   */
  private async repairRejected(): Promise<{ queued: boolean; rests: boolean }> {
    const targets = this.failed.filter(isLengthRejection);
    if (targets.length === 0) return { queued: false, rests: false };
    const requeued: { failed: FailedOp; op: QueuedOp }[] = [];
    const dropped: FailedOp[] = [];
    const rests: TitleRest[] = [];
    const queue = (f: FailedOp, op: TreeOp) => {
      const queued: QueuedOp = { opId: crypto.randomUUID(), op, createdAt: Date.now() };
      if (f.opSeq !== undefined) queued.seq = f.opSeq;
      requeued.push({ failed: f, op: queued });
    };
    for (const f of targets) {
      if (f.op.kind === 'update' && typeof f.op.patch.title === 'string' && this.titleChangedAfter(f)) {
        const { title: long, ...others } = f.op.patch;
        rests.push({ id: crypto.randomUUID(), pageId: f.op.id, text: long ?? '', title: this.snapshot.get(f.op.id)?.title ?? '', at: Date.now() });
        if (Object.keys(others).length > 0) queue(f, { ...f.op, patch: others });
        else dropped.push(f);
        continue;
      }
      const fitted = fitOp(f.op)!;
      queue(f, fitted.op);
      const pageId = restPage(fitted.op);
      if (pageId && fitted.rest.trim()) rests.push(this.newRest(pageId, fitted.rest, fitted.op));
    }
    const tx = this.db.transaction(['ops', 'failedOps', 'meta'], 'readwrite');
    void tx.done.catch(() => undefined);
    const merged = rests.length ? mergeTitleRests(await readTitleRests(tx.objectStore('meta')), rests) : null;
    for (const r of requeued) {
      r.op.seq = await tx.objectStore('ops').put(r.op);
      await tx.objectStore('failedOps').delete(r.failed.seq!);
    }
    for (const f of dropped) await tx.objectStore('failedOps').delete(f.seq!);
    if (merged) await tx.objectStore('meta').put(merged, TITLE_REST_KEY);
    await tx.done;
    const gone = new Set([...requeued.map((r) => r.failed), ...dropped]);
    this.ops = [...this.ops, ...requeued.map((r) => r.op)].sort((a, b) => a.seq! - b.seq!);
    this.failed = this.failed.filter((f) => !gone.has(f));
    if (merged) await this.refreshTitleRests(merged);
    return { queued: requeued.length > 0, rests: rests.length > 0 };
  }

  // --- sincronización ------------------------------------------------------------------------------

  /** El servidor confirmó el cambio: sale de la cola y queda en la copia local. */
  async ackOp(op: QueuedOp): Promise<void> {
    applyOp(this.snapshot, this.projectSnapshot, op.op, new Date().toISOString());
    const tx = this.db.transaction(['ops', 'pages', 'meta'], 'readwrite');
    await tx.objectStore('ops').delete(op.seq!);
    if (op.op.kind === 'createProject' || op.op.kind === 'renameProject') {
      await tx.objectStore('meta').put([...this.projectSnapshot.values()], PROJECTS_KEY);
    } else {
      const row = this.snapshot.get(op.op.kind === 'create' ? op.op.page.id : op.op.id);
      if (row) await tx.objectStore('pages').put(row);
    }
    await tx.done;
    this.ops = this.ops.filter((o) => o.seq !== op.seq);
    this.recompute();
  }

  /**
   * El servidor rechazó el cambio para siempre (por ejemplo, un movimiento que armaba un ciclo). Uno rechazado por un
   * tope de largo (lo dejó una pestaña con una versión anterior) lo arregla `repairRejected` con el próximo árbol que
   * baje, mirando si el título cambió después.
   */
  async failOp(op: QueuedOp, error: string): Promise<void> {
    const failed: FailedOp = { op: op.op, opSeq: op.seq, error, failedAt: Date.now() };
    // Cómo estaba la fila al fallar (reloj del servidor): `titleChangedAfter` compara contra esto y no contra la hora
    // del dispositivo, que puede ir adelantada (Docs/Doc_Sincronizacion.md, "Topes de largo").
    if (op.op.kind === 'update') failed.rowUpdatedAt = this.snapshot.get(op.op.id)?.updated_at ?? null;
    const tx = this.db.transaction(['ops', 'failedOps'], 'readwrite');
    await tx.objectStore('ops').delete(op.seq!);
    failed.seq = await tx.objectStore('failedOps').add(failed);
    await tx.done;
    this.ops = this.ops.filter((o) => o.seq !== op.seq);
    this.failed.push(failed);
    this.recompute();
  }

  /**
   * Vuelve a poner en la cola, en el orden original, todo lo que el servidor rechazó (o solo lo que cumple `only`). Sin
   * nada que reintentar no escribe nada ni avisa.
   */
  async retryFailed(only: (f: FailedOp) => boolean = () => true): Promise<void> {
    // Los rechazados por un tope de largo no: volverían a fallar, y cómo estaba la fila al rechazarse es lo que dice si
    // el título cambió después (`repairRejected` los arregla con el próximo árbol que baje, que *Retry* pide enseguida).
    const retry = this.failed.filter((f) => only(f) && !isLengthRejection(f));
    if (retry.length === 0) return;
    const tx = this.db.transaction(['ops', 'failedOps'], 'readwrite');
    const queued: QueuedOp[] = [];
    for (const f of retry) {
      const op: QueuedOp = { opId: crypto.randomUUID(), op: f.op, createdAt: Date.now() };
      if (f.opSeq !== undefined) op.seq = f.opSeq;
      op.seq = await tx.objectStore('ops').put(op);
      await tx.objectStore('failedOps').delete(f.seq!);
      queued.push(op);
    }
    await tx.done;
    this.failed = this.failed.filter((f) => !retry.includes(f));
    this.ops = [...this.ops, ...queued].sort((a, b) => a.seq! - b.seq!);
    this.recompute();
    this.onQueued?.();
  }

  /**
   * Olvida los cambios rechazados que se pueden descartar sin perder nada (renombrar, mover, papelera, o
   * un proyecto rechazado que no tiene páginas creadas adentro). Una página rechazada nunca se descarta:
   * su contenido solo está en el dispositivo.
   */
  async dismissFailed(): Promise<void> {
    const keep = this.failedKeepers();
    const tx = this.db.transaction('failedOps', 'readwrite');
    await Promise.all(this.failed.filter((f) => !keep.has(f)).map((f) => tx.store.delete(f.seq!)));
    await tx.done;
    this.failed = this.failed.filter((f) => keep.has(f));
    this.recompute();
  }

  /**
   * Lo rechazado que no se puede descartar sin perder algo: creaciones de páginas, proyectos rechazados
   * que tienen páginas creadas adentro (en la cola o rechazadas), los cambios posteriores sobre ellos, y los rechazados
   * por un tope de largo (su texto todavía no está en la página: lo pone `repairRejected`).
   */
  private failedKeepers(): Set<FailedOp> {
    const pageOps = [...this.ops.map((o) => o.op), ...this.failed.map((f) => f.op)];
    const usedProjects = new Set(pageOps.flatMap((op) => (op.kind === 'create' ? [op.page.workspace_id] : [])));
    const keptCreates = this.failed.filter(
      (f) => f.op.kind === 'create' || (f.op.kind === 'createProject' && usedProjects.has(f.op.project.id)),
    );
    const created = new Set(
      keptCreates.flatMap((f) =>
        f.op.kind === 'create' ? [f.op.page.id] : f.op.kind === 'createProject' ? [f.op.project.id] : [],
      ),
    );
    return new Set(
      this.failed.filter((f) =>
        keptCreates.includes(f) ||
        isLengthRejection(f) ||
        ((f.op.kind === 'update' || f.op.kind === 'renameProject') && created.has(f.op.id)),
      ),
    );
  }

  // --- restauración de una copia de seguridad -------------------------------------------------------

  async knownGeneration(): Promise<number | undefined> {
    return (await this.db.get('meta', GENERATION_KEY)) as number | undefined;
  }

  async setKnownGeneration(generation: number): Promise<void> {
    await this.db.put('meta', generation, GENERATION_KEY);
  }

  /**
   * La base se restauró desde una copia: lo que se hizo después de esa copia ya no está en el servidor,
   * pero sí en la última copia del árbol que este dispositivo bajó. Vuelve a poner en la cola los
   * proyectos y las páginas que el servidor ya no tiene (primero los padres) y los cambios a páginas que
   * este dispositivo vio más nuevos que lo restaurado. Los renombres de proyectos no vuelven: el
   * servidor no dice cuándo se hicieron. Devuelve cuántos cambios puso en la cola.
   *
   * Con `allow` (los permisos del paso 9), no vuelve a crear lo que la persona ya no puede crear: el
   * servidor lo rechazaría. Esas creaciones se cuentan en `report.skipped` para avisarlo; su contenido
   * sigue en el dispositivo (se puede bajar como archivo).
   */
  async recoverAfterRestore(
    serverRows: PageRow[],
    serverProjects: ProjectRow[],
    allow?: { createProject: boolean; createPage: (parentId: string | null, projectId: string) => boolean },
    report?: { skipped: number },
  ): Promise<number> {
    const onServer = new Map(serverRows.map((r) => [r.id, r]));
    const projectsOnServer = new Set(serverProjects.map((p) => p.id));
    const ops: TreeOp[] = [];
    let skipped = 0;

    for (const p of this.projectSnapshot.values()) {
      if (projectsOnServer.has(p.id)) continue;
      if (allow && !allow.createProject) {
        skipped++;
        continue;
      }
      ops.push({ kind: 'createProject', project: { id: p.id, name: p.name } });
    }

    const depth = (row: PageRow): number => {
      let d = 0;
      const seen = new Set<string>();
      for (let cur = row.parent_id; cur && this.snapshot.has(cur) && !seen.has(cur); cur = this.snapshot.get(cur)!.parent_id) {
        seen.add(cur);
        d++;
      }
      return d;
    };
    const missing = [...this.snapshot.values()].filter((r) => !onServer.has(r.id)).sort((a, b) => depth(a) - depth(b));
    for (const r of missing) {
      if (allow && !allow.createPage(r.parent_id, r.workspace_id)) {
        skipped++;
        continue;
      }
      ops.push({
        kind: 'create',
        page: { id: r.id, workspace_id: r.workspace_id, parent_id: r.parent_id, title: r.title, sort_key: r.sort_key },
      });
      const patch: PagePatch = {};
      if (r.icon) patch.icon = r.icon;
      if (r.deleted_at) patch.deleted_at = r.deleted_at;
      if (r.settings && Object.keys(r.settings).length > 0) patch.settings = r.settings;
      // La plantilla con que se hizo (Doc_Plantillas.md): solo si hay una, nunca para borrarla.
      if (r.template_id) patch.template_id = r.template_id;
      if (Object.keys(patch).length > 0) ops.push({ kind: 'update', id: r.id, patch });
    }

    for (const r of this.snapshot.values()) {
      const server = onServer.get(r.id);
      if (!server || !(Date.parse(r.updated_at) > Date.parse(server.updated_at))) continue;
      const patch: PagePatch = {};
      if (r.title !== server.title) patch.title = r.title;
      if (r.icon !== server.icon) patch.icon = r.icon;
      if (r.parent_id !== server.parent_id) patch.parent_id = r.parent_id;
      if (r.sort_key !== server.sort_key) patch.sort_key = r.sort_key;
      if (r.deleted_at !== server.deleted_at) patch.deleted_at = r.deleted_at;
      if (r.settings && JSON.stringify(r.settings) !== JSON.stringify(server.settings ?? {})) patch.settings = r.settings;
      if (r.template_id && r.template_id !== server.template_id) patch.template_id = r.template_id;
      if (Object.keys(patch).length > 0) ops.push({ kind: 'update', id: r.id, patch });
    }

    if (report) report.skipped = skipped;
    await this.enqueueFirst(ops);
    return ops.length;
  }

  /**
   * Pone cambios en la cola ANTES de los que ya estaban. Lo recuperado es más viejo que lo que quedó en la
   * cola sin subir: si fuera después, un renombre en la cola lo pisaría el título de la copia, y una
   * página nueva en la cola adentro de una recuperada llegaría antes que su padre.
   */
  private async enqueueFirst(ops: TreeOp[]): Promise<void> {
    if (ops.length === 0) return;
    const moved = [...this.ops];
    const now = Date.now();
    const first: QueuedOp[] = ops.map((op) => ({ opId: crypto.randomUUID(), op, createdAt: now }));
    const again: QueuedOp[] = moved.map(({ seq: _seq, ...rest }) => rest);
    this.writing++;
    try {
      const tx = this.db.transaction('ops', 'readwrite');
      for (const o of moved) await tx.store.delete(o.seq!);
      for (const o of [...first, ...again]) o.seq = await tx.store.add(o);
      await tx.done;
    } finally {
      this.writing--;
    }
    const movedSeqs = new Set(moved.map((o) => o.seq));
    this.ops = [...first, ...again, ...this.ops.filter((o) => !movedSeqs.has(o.seq))];
    this.recompute();
    this.onQueued?.();
  }

  /**
   * Las secciones que acaba de contestar la base (`visible_skeleton`, D857), por proyecto: **reemplazan enteras** las
   * que había de ese proyecto (una que deja de venir, se va; una lista vacía las saca todas). Las de un proyecto que no
   * está en `projectIds` (ya no se ve, o ahora se ve entero) también se van. Un proyecto de `projectIds` sin respuesta
   * (sin red, un error) queda como estaba. Se guardan en el dispositivo: sin red, el árbol se sigue viendo armado.
   *
   * No tocan la copia del árbol (`pages`) ni la cola: entran a la vista en `recompute`, y ahí una página real con el
   * mismo id gana siempre (la persona pasó a verla).
   */
  async setSkeletons(answers: ReadonlyMap<string, readonly SkeletonRow[]>, projectIds: readonly string[]): Promise<void> {
    const keep = new Set(projectIds);
    const next = new Map<string, SkeletonRow[]>();
    for (const [id, rows] of this.skeletons) if (keep.has(id) && !answers.has(id)) next.set(id, rows);
    for (const [id, rows] of answers) if (keep.has(id) && rows.length > 0) next.set(id, [...rows]);
    const plain = (m: Map<string, SkeletonRow[]>) => JSON.stringify([...m].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    if (plain(next) === plain(this.skeletons)) return;
    await this.db.put('meta', Object.fromEntries(next), SKELETON_KEY);
    this.skeletons = next;
    this.recompute();
  }

  /**
   * Lo que acaba de contestar la base sobre los links a páginas integradas (`merged_links`, D858), por proyecto: una lista
   * reemplaza entera la que había; una respuesta sin lista (la misma firma) la deja; `null` la saca (la persona recibe la
   * papelera). Un proyecto sin respuesta queda como estaba, y el que no está en `projectIds` se va. Se guarda en el
   * dispositivo: el link anda sin red.
   */
  async setMergedLinks(answers: ReadonlyMap<string, MergedLinks | null>, projectIds: readonly string[]): Promise<void> {
    const keep = new Set(projectIds);
    const next = new Map([...this.merged].filter(([id]) => keep.has(id) && answers.get(id) !== null));
    for (const [id, got] of answers) if (keep.has(id) && got?.links) next.set(id, { sig: got.sig, links: new Map(got.links.map((l) => [l.id, l])) });
    const sigs = (m: typeof next) => JSON.stringify([...m].map(([id, v]) => [id, v.sig]).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
    if (sigs(next) === sigs(this.merged)) return;
    await this.db.put('meta', Object.fromEntries([...next].map(([id, v]) => [id, { sig: v.sig, links: [...v.links.values()] }])), MERGED_LINKS_KEY);
    this.merged = next;
    this.notify();
  }

  /** La firma de lo que tiene el dispositivo de ese proyecto (`setMergedLinks`), para no volver a bajar lo mismo. */
  mergedSig(projectId: string): string | null {
    return this.merged.get(projectId)?.sig ?? null;
  }

  /**
   * A dónde lleva un link a una página integrada que la persona no recibe (D858), si ve el destino **ahora**: la lista
   * guardada puede ser vieja. Con la página a la vista (quien edita, o una que volvió de la papelera), `null`: manda ella.
   */
  mergedLink(id: string): MergedLink | null {
    if (this.view.has(id)) return null;
    for (const { links } of this.merged.values()) {
      const link = links.get(id);
      if (link) return this.view.has(link.into) && !this.isSection(link.into) && !this.isTrashed(link.into) ? link : null;
    }
    return null;
  }

  /** Los links a páginas integradas del proyecto que hoy llevan a algún lado (`mergedLink`). */
  mergedLinksOf(projectId: string): MergedLink[] {
    return [...(this.merged.get(projectId)?.links.keys() ?? [])].map((id) => this.mergedLink(id)).filter((l): l is MergedLink => l !== null);
  }

  /** Reemplaza la copia local por el árbol completo (y los proyectos) que mandó el servidor. */
  async setSnapshot(rows: PageRow[], projects?: ProjectRow[]): Promise<void> {
    const tx = this.db.transaction(['pages', 'meta'], 'readwrite');
    const store = tx.objectStore('pages');
    await store.clear();
    await Promise.all(rows.map((r) => store.put(r)));
    if (projects) await tx.objectStore('meta').put(projects, PROJECTS_KEY);
    await tx.done;
    this.snapshot = new Map(rows.map((r) => [r.id, r]));
    if (projects) {
      this.projectSnapshot = new Map(projects.map((p) => [p.id, p]));
      this.projectsKnown = true;
    }
    // Con el árbol del servidor a la vista: los rechazados por un tope de largo (si los hay).
    const repaired = await this.repairRejected();
    this.recompute();
    if (projects) await this.adoptPrimary();
    if (repaired.queued) this.onQueued?.();
    if (repaired.rests) this.onTitleRest?.();
  }

  /**
   * Lo que acaba de confirmar la base al archivar o desarchivar (P.14), sin esperar a la próxima
   * sincronización: la lista cambia enseguida. La sincronización lo confirma igual.
   */
  async markArchived(projectId: string, archivedAt: string | null): Promise<void> {
    const current = this.projectSnapshot.get(projectId);
    if (!current) return;
    this.projectSnapshot.set(projectId, { ...current, archived_at: archivedAt });
    await this.db.put('meta', [...this.projectSnapshot.values()], PROJECTS_KEY);
    this.recompute();
  }

  /**
   * El proyecto se mandó a la papelera de proyectos (P.14): sale de la lista enseguida. Sus páginas siguen en
   * la copia del dispositivo hasta la próxima sincronización (que ya no las trae) y su contenido, en la base
   * local: nada se borra del dispositivo.
   */
  async forgetProject(projectId: string): Promise<void> {
    if (!this.projectSnapshot.delete(projectId)) return;
    await this.db.put('meta', [...this.projectSnapshot.values()], PROJECTS_KEY);
    this.recompute();
    await this.adoptPrimary();
  }

  /**
   * Si la lista conocida no trae el primer proyecto (y no es uno creado en el dispositivo sin subir), lo
   * reemplaza por el primero activo (o, si todos están archivados, el primero) y lo guarda. Sin ninguno,
   * queda como estaba: la app muestra "sin proyectos" (`hasNoProjects`).
   */
  private async adoptPrimary(): Promise<void> {
    if (!this.projectsKnown || this.projectView.has(this.primary)) return;
    const next = this.activeProjects()[0] ?? this.projects()[0];
    if (!next) return;
    this.primary = next.id;
    await this.db.put('meta', next.id, PRIMARY_KEY);
    this.recompute();
  }

  private recompute(): void {
    const view = new Map(this.snapshot);
    const projects = new Map(this.projectSnapshot);
    const now = new Date().toISOString();
    // Una página cuya creación fue rechazada sigue a la vista, con sus cambios: su contenido solo está en
    // el dispositivo. Un proyecto rechazado también sigue a la vista hasta que se lo descarta. Todo se
    // aplica en el orden en que se hizo.
    const keep = this.failedKeepers();
    const failedProjects = new Set(this.failed.flatMap((f) => (f.op.kind === 'createProject' ? [f.op.project.id] : [])));
    const visible = (f: FailedOp) =>
      keep.has(f) ||
      f.op.kind === 'createProject' ||
      (f.op.kind === 'renameProject' && failedProjects.has(f.op.id));
    const changes = [
      ...this.ops.map((o) => ({ seq: o.seq ?? 0, op: o.op })),
      ...this.failed.filter(visible).map((f) => ({ seq: f.opSeq ?? 0, op: f.op })),
    ].sort((a, b) => a.seq - b.seq);
    for (const change of changes) applyOp(view, projects, change.op, now);
    // Los colores que esperan subir (`colorProject`), sobre los proyectos que están a la vista.
    for (const [id, color] of this.pendingColors) {
      const current = projects.get(id);
      if (current) projects.set(id, { ...current, color });
    }
    // Lo mismo con los favoritos que esperan subir (`favoriteProject`).
    for (const [id, favorite] of this.pendingFavorites) {
      const current = projects.get(id);
      if (current) projects.set(id, { ...current, favorite });
    }
    // El primer proyecto está aunque el dispositivo todavía no haya bajado nunca la lista (la primera vez sin
    // red). Con la lista conocida, no: si el servidor no lo trae (lo borraron, P.14), se reemplaza.
    if (!this.projectsKnown && !projects.has(this.workspaceId)) {
      projects.set(this.workspaceId, { id: this.workspaceId, name: t('project.defaultName'), created_at: '' });
    }
    this.projectView = projects;
    this.statsCache = null;
    this.addSections(view);

    const children = new Map<string | null, PageRow[]>();
    const inCycle = pagesInCycles(view);
    for (const page of view.values()) {
      // Una página cuyo padre no existe (todavía) o que quedó en un ciclo se muestra en la raíz, para no
      // perderla de vista.
      const parent = page.parent_id && view.has(page.parent_id) && !inCycle.has(page.id) ? page.parent_id : null;
      const list = children.get(parent);
      if (list) list.push(page);
      else children.set(parent, [page]);
    }
    for (const list of children.values()) list.sort(compareSiblings);

    this.view = view;
    this.childrenIndex = children;
    this.notify();
  }

  /**
   * Suma a la vista las secciones (D857) que hacen falta: las que tienen abajo alguna página de verdad, fuera de la
   * papelera. Así ninguna sección queda vacía, tampoco con una lista guardada que ya es vieja. Una página real con el
   * mismo id gana: la sección no la pisa.
   */
  private addSections(view: Map<string, PageRow>): void {
    if (this.skeletons.size === 0) return;
    const sections = new Map<string, PageRow>();
    for (const [projectId, rows] of this.skeletons) {
      for (const r of rows) {
        if (view.has(r.id) || sections.has(r.id)) continue;
        sections.set(r.id, {
          id: r.id,
          workspace_id: projectId,
          parent_id: r.parent_id,
          title: r.title,
          icon: r.icon,
          sort_key: r.sort_key,
          settings: r.settings,
          update_seq: 0,
          deleted_at: null,
          created_at: '',
          updated_at: '',
          skeleton: true,
        });
      }
    }
    if (sections.size === 0) return;
    const needed = new Set<string>();
    for (const page of view.values()) {
      if (page.deleted_at) continue;
      const seen = new Set<string>();
      // Hacia arriba mientras sean secciones del mismo proyecto: una real en el medio corta (lo de arriba no se ve).
      for (let up = page.parent_id; up && !seen.has(up) && !needed.has(up); ) {
        const section = sections.get(up);
        if (!section || section.workspace_id !== page.workspace_id) break;
        seen.add(up);
        up = section.parent_id;
      }
      for (const id of seen) needed.add(id);
    }
    for (const id of needed) view.set(id, sections.get(id)!);
  }

  private notify(): void {
    this.revision++;
    for (const fn of this.listeners) fn();
  }
}
