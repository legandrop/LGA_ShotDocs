import 'fake-indexeddb/auto';
import { wrap } from 'idb';
import { mediaDbName, openMediaDb, type MediaDb } from '../media/mediaDb';
import type { CompactOptions, CompactOutcome } from './compact';
import { AccessStore, levelValue, parseAccess, Permissions, type AccessSnapshot, type GrantLevel, type Role } from './access';
import { Portero, type PartSender } from '../media/portero';
import { Md5 } from '../media/md5';
import type { Probe } from '../media/probe';
import { OfflineManager } from '../media/offline';
import { ProjectSizes } from '../media/projectSizes';
import { MediaQueue } from '../media/queue';
import { PageDocs, type PageDocsOptions } from './docs';
import { SyncEngine } from './engine';
import { PageFiles } from './files';
import { openLocalDb, type LocalDb } from './localDb';
import {
  PROJECT_COLOR_SCHEMA_VERSION,
  PROJECT_FAVORITES_SCHEMA_VERSION,
  PROJECT_DRIVE_SCHEMA_VERSION,
  PROJECT_PURGE_SCHEMA_VERSION,
  PROJECT_STATES_SCHEMA_VERSION,
  SCENE_SHARES_SCHEMA_VERSION,
  VENDORS_SCHEMA_VERSION,
  VENDOR_TEAM_SCHEMA_VERSION,
  MERGED_LINKS_SCHEMA_VERSION,
  type MergedLinksRemote,
  SCENE_LINKS_SCHEMA_VERSION,
  SCENE_LINKS_MAX_LINKS,
  SCENE_LINKS_MAX_SCENES,
  SCENE_LINK_KINDS,
  SNAPSHOT_SCHEMA_VERSION,
  type SceneLink,
  type SceneLinkKind,
  type SceneLinksRemote,
  type SceneLinksResult,
  type AccessRow,
  type PageShareRow,
  type PageSharesResult,
  type SceneSharesRemote,
  type SaveVendorsResult,
  type SceneVendor,
  type SceneVendorsList,
  type VendorOp,
  type VendorTeam,
  type VendorTeamOp,
  type CompactionClaim,
  type NewSnapshot,
  type SnapshotPushResult,
  type SnapshotsRemote,
  type CleanPushResult,
  type CleanWorkRow,
  type FilesBySizeRemote,
  type SizeCursor,
  type NewCleanBase,
  type InvitationGrant,
  type InvitationRow,
  type LinkResult,
  type MediaRemote,
  type MemberRow,
  type HistoryAuthor,
  type HistoryRemote,
  type NamedVersionsRemote,
  type ProjectStatesRemote,
  type Remote,
  type TeamRemote,
} from './remote';
import { linkAuthorKey, type HistoryRow, type PageVersionRow } from './history';
import { LINK_ASIDE_SCHEMA_VERSION, LINK_EDIT_SCHEMA_VERSION, LINK_FILES_SCHEMA_VERSION, type AdmitDecision, type AdmitPageRow, type AdmitResult, type AdmitWorkRow, type LinkAsideRow, type LinkUpdateRow } from './linkAdmitApi';
import {
  CommentQueue,
  commentsDbName,
  openCommentsDb,
  type CommentAuthor,
  type CommentRemote,
  type CommentRow,
  type CommentsDb,
  type EditConflict,
  type ImportedComment,
  type NewComment,
  cleanLabel,
  labelForEmail,
  MENTIONS_SCHEMA_VERSION,
  ARCHIVE_COMMENTS_SCHEMA_VERSION,
} from './comments';
import { MentionsInbox, type InboxResponse, type MentionCandidate, type MentionsRemote } from './mentions';
import { projectTextCode, projectTextKey, SCENE_REQUESTS_SCHEMA_VERSION, sceneTextKey, type AccessRequest, type AccessRequestsRemote, type SceneTarget } from './accessRequests';
import { CLEAN_SCHEMA_VERSION } from './clean';
import { sceneLinksDigest, sortSceneLinks } from './sceneLinks';
import { normalizeStructure, seedIfEmpty } from './structure';
import { mergeSettings, PageTree } from './tree';
import { checkPageLengths, checkProjectName } from './lengthChecks';
import {
  RemoteError,
  type DueFileRow,
  type MediaFileRow,
  type PageUseRow,
  type TrashedFileRow,
  type NewMediaFile,
  type ProjectSizeRow,
  type SizedFileRow,
  type NewPage,
  type NewProject,
  type PagePatch,
  type PageRow,
  type ProjectRow,
  type ProjectDeleteInfo,
  type MergedLink,
  type MergedLinks,
  type SkeletonRow,
  type RemoteUpdate,
  type TrashedProjectRow,
  type WorkspaceSettings,
} from './types';

/**
 * La primera versión de la app que manda su versión en el header (`x-shotdocs-version`): en la base, el número de
 * `private.write_version_allowed` (supabase/migrations/20261008120000_version_minima_arbol.sql). Acá es un número de
 * modelo, más alto que todas las versiones publicadas sin header (hasta la 0.098); las pruebas suben la mínima a este
 * número, o a uno más bajo, para ver cada caso.
 */
export const WRITE_VERSION_SINCE = 0.099;

/**
 * La primera versión de la app que le manda su versión al portero en `POST /trash`: en la base, el número de
 * `private.require_file_trash_version` (supabase/migrations/20261109120000_version_minima_papelera_archivos.sql;
 * src/media/trashVersion.test.ts comprueba que sean el mismo). Con una mínima menor, `purge_file` sin versión pasa.
 */
export const TRASH_VERSION_SINCE = 0.218;

/** Una fila de `page_snapshots` en el servidor en memoria (20261019120000_compactar_leer.sql). */
export interface StoredSnapshot {
  id: string;
  pageId: string;
  upToSeq: number;
  lastUpdateId: number;
  baseId: string | null;
  chainId: string;
  chainMinVersion: number;
  state: Uint8Array;
  sv: Uint8Array;
  sha256: string;
  appVersion: number;
  createdBy: string;
  createdAt: number;
  confirmedAt: number | null;
  invalidAt: number | null;
  invalidReason: string | null;
}

/** La huella SHA-256 en hexadecimal (como `encode(digest(...), 'hex')` en la base). */
export async function sha256Hex(data: Uint8Array): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data as Uint8Array<ArrayBuffer>));
  return [...digest].map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Una fila de `comments` en el servidor en memoria: con el texto aunque se haya borrado, como la tabla. */
type StoredComment = CommentRow & { body: string; updated_at?: string };

/** Servidor en memoria con las mismas reglas que el de Supabase (ver supabase/migrations). */
/** Un link público en el servidor en memoria (como `public_links`). */
export interface FakePublicLink {
  id: string;
  pageId: string;
  createdBy: string;
  level?: 'comment' | 'edit';
  revoked?: boolean;
  /** Venció (`expires_at` en el pasado): retenido, puede volver. */
  expired?: boolean;
  /** `push_bytes_total`. */
  pushBytes?: number;
  /** `files_total` y `upload_bytes_total` (entrega 2b). */
  filesTotal?: number;
  uploadBytes?: number;
}

/** Una fila de la sala de espera (`public_link_updates`). */
export interface FakeRoomRow {
  id: string;
  n: number;
  linkId: string;
  pageId: string;
  clientUpdateId: string;
  /** Nulo al admitir: los bytes se movieron a la página. */
  data: Uint8Array | null;
  bytes: number;
  author: string;
  device: string | null;
  appVersion: number;
  createdAt: number;
  decidedAt: number | null;
  decidedBy: string | null;
  decision: 'admitted' | 'aside' | null;
  reason: string | null;
  admittedSeq: number | null;
}

/**
 * Los chequeos de seguridad de *Share scenes* que las pruebas sacan de a uno (`FakeServer.sceneShareMutants`): con
 * cualquiera de ellos afuera, una prueba de `src/ui/shareScenes.test.tsx` tiene que fallar.
 */
export const SCENE_SHARE_MUTANTS = [
  /** Dueño o admin del workspace (en las tres funciones de compartir, no en la marca). */
  'role',
  /** `can_share` del proyecto. */
  'canShare',
  /** El interruptor de lo borrado (`clean_off`). */
  'clean',
  /** Nivel `view` o `comment`. */
  'level',
  /** Hasta 200 páginas por llamada. */
  'cap',
  /** El correo tiene que ser un correo (`email_invalid`). */
  'email',
  /** Algo que hacer, sin repetidas (`pages_invalid`). */
  'pagesList',
  /** Cada página es del proyecto. */
  'project',
  /** Cada página que se agrega está viva. */
  'alive',
  /** Quien llama puede compartir cada página. */
  'sharePage',
  /** Cada página que se agrega tiene la marca de escena. */
  'mark',
  /** Nada adentro marcado como otra escena, locación, día o decorado (`scene_contains_entities`). */
  'entities',
  /** Una escena que es ella misma carpeta de entidades no se comparte, aunque no tenga nada adentro. */
  'entitiesSelf',
  /** Todo o nada: valida todas antes de escribir. */
  'allOrNothing',
  /** Agregar no crea un permiso si ya lo ve con ese nivel o más (la comparación antes del upsert). */
  'lowers',
  /** El upsert no baja la fila (`where … revoked_at is not null or excluded > g.level`). */
  'upsert',
  /** A un miembro con una invitación viva para su correo, no (`invitation_exists`). */
  'memberInvitation',
  /** Sacar solo revoca Ver o Comentar. */
  'removesHigher',
  /** Sacar solo toca el permiso sobre esa página (no el del proyecto). */
  'removesProject',
  /** Sumar a una invitación viva solo si es propia. */
  'inviteOwner',
  /** Sumar a una invitación viva solo si es de invitado. */
  'inviteRole',
  /** Sacar de una invitación pendiente no se hace. */
  'inviteRemove',
  /** Hasta 200 permisos por invitación. */
  'inviteCap',
  /** `project_page_shares`: solo este proyecto. */
  'listProject',
  /** `project_page_shares`: de las invitaciones, solo páginas vivas. */
  'listAlive',
  /** `project_page_shares`: un permiso sobre una página en la papelera va con `in_trash`. */
  'listTrash',
  /** `pages_with_outside_readers`: solo quien puede compartir el proyecto. */
  'readersCanShare',
  /** `pages_with_outside_readers`: solo páginas de este proyecto. */
  'readersProject',
  /** `pages_with_outside_readers`: un invitado no (aunque haya creado el proyecto). */
  'readersGuest',
  /** `page_has_outside_readers`: solo quien edita la página y no es invitado. */
  'hasEdit',
  /** El trigger `pages_scene_share_guard` entero: nada marcado adentro de una escena compartida. */
  'guard',
  /** El trigger: la escena compartida no deja de ser escena, y una página que ven de afuera no pasa a escena con entidades. */
  'guardUnmark',
  /** El trigger: nada entra moviéndolo a una escena compartida desde afuera de ella (`moved_into_shared_scene`). */
  'guardMove',
] as const;
export type SceneShareMutant = (typeof SCENE_SHARE_MUTANTS)[number];

/**
 * Los chequeos de pedir una escena desde su link (B-2, 20261119120000_pedir_escena.sql) que las pruebas sacan de a uno
 * (`FakeServer.sceneRequestMutants`): con cualquiera afuera, una prueba de `src/ui/sceneRequests.test.tsx` tiene que fallar.
 */
export const SCENE_REQUEST_MUTANTS = [
  /** Pedir: solo un miembro vivo (`not_member`). */
  'member',
  /** Pedir: siempre `sent`, exista o no el proyecto (la mutante dice que no existe). */
  'sameAnswer',
  /** El tope cuenta todas las llamadas (la mutante cuenta solo las filas nuevas, como los pedidos de archivos). */
  'allCalls',
  /** Un pedido repetido (persona, proyecto o texto, escena) no deja otra fila. */
  'dedup',
  /** La lista: solo dueño o admin del workspace. */
  'listRole',
  /** La lista: solo los proyectos que quien mira puede compartir (`scene_request_projects`, desde la lista). */
  'listShare',
  /** La lista: por texto, el nombre entero gana a la primera palabra. */
  'listExact',
  /**
   * La lista y decidir resuelven el texto solo entre los proyectos que quien mira puede compartir, ANTES de comparar el
   * nombre entero (la mutante compara entre todos y filtra después: un admin se entera de que existe otro proyecto).
   */
  'shareFirst',
  /** La lista trae el texto del link y si el proyecto salió por la primera palabra (la mutante dice «por el id»). */
  'projectText',
  /** La lista: no los pedidos propios (segunda capa: `listSees` ya los saca). */
  'listOwn',
  /** La lista: no el pedido de quien ya ve el proyecto entero. */
  'listSees',
  /** La lista: los de 30 días. */
  'listRecent',
  /** La lista: solo de miembros vivos. */
  'listRemoved',
  /** Decidir: solo dueño o admin (también para rechazar). */
  'decideRole',
  /** Decidir: quien decide puede compartir el proyecto (`scene_request_projects`, desde decidir). */
  'decideShare',
  /** Decidir: el proyecto es uno de los que nombra el pedido. */
  'decideCandidate',
  /** Decidir: solo un pedido pendiente. */
  'decideState',
  /** Decidir: nunca uno propio. */
  'decideOwn',
  /** Decidir: solo los de 30 días. */
  'decideRecent',
  /** Decidir: quien pidió sigue siendo miembro (si no, `set_page_shares` lo invitaría). */
  'decideMember',
  /** Dar acceso pasa por `set_page_shares` (la mutante da el permiso directo, sin sus reglas). */
  'reuse',
  /** Dar acceso: solo Ver o Comentar (segunda capa de `set_page_shares`). */
  'level',
  /** La lista: de cada persona, solo sus 20 pendientes más nuevos (el tope vive acá, no al pedir). */
  'openCap',
  /** Pedir: se borran las filas propias creadas hace más de 30 días, en cualquier estado (no por lo que decidió otro). */
  'cleanup',
] as const;
export type SceneRequestMutant = (typeof SCENE_REQUEST_MUTANTS)[number];

/**
 * Los chequeos de los vendors y de *Can share scenes* (20261121120000_vendors.sql) que las pruebas sacan de a uno
 * (`FakeServer.vendorMutants`): con cualquiera de ellos afuera, una prueba de `src/sync/vendors.test.ts` tiene que fallar.
 */
export const VENDOR_MUTANTS = [
  /** Sin la casilla (ni dueño o admin que comparte), nadie maneja vendors. */
  'manage',
  /** Con la casilla, el tope es su propio nivel sobre el proyecto. */
  'capLevel',
  /** Crear o subir un vendor por encima del tope (`level_not_allowed`). */
  'levelSet',
  /** Sumar acceso (escenas, correos) a un vendor con un nivel por encima del tope. */
  'levelAdd',
  /** Cada escena que entra tiene la marca de escena. */
  'sceneMark',
  /** Cada escena que entra es de este proyecto. */
  'sceneProject',
  /** Cada escena que entra está viva. */
  'sceneAlive',
  /** Con la casilla, solo escenas que ve; dueño o admin, solo las que puede compartir. */
  'sceneSees',
  /** Nada adentro marcado como otra escena, locación, día o decorado. */
  'sceneEntities',
  /** Un correo, un solo vendor vivo del proyecto. */
  'emailOne',
  /** Todo o nada: valida todo antes de escribir. */
  'allOrNothing',
  /** Sacar una escena del vendor revoca los permisos de sus correos. */
  'syncRemove',
  /** Bajar el nivel del vendor baja los permisos de sus correos. */
  'syncLevel',
  /** Borrar un vendor revoca sus invitaciones (y su vendor deja de valer para la invitación). */
  'deleteRevokes',
  /** Las invitaciones de vendors cuentan como personas de afuera (marca, freno). */
  'outside',
  /** *Members* no muestra las invitaciones de vendors. */
  'membersHide',
  /** Aceptar trae las escenas que el vendor tiene ahora, con su nivel. */
  'acceptNow',
  /** Una escena asignada que hoy no se puede dar (sin marca, con otra entidad adentro) no se le da a nadie. */
  'sceneOk',
  /** El vendor no se toma un permiso propio (sin vendor) de la persona: sacarla del vendor no se lo lleva. */
  'ownGrant',
  /** Con la casilla, uno no se carga a sí mismo en un vendor. */
  'ownEmail',
  /** La invitación de un vendor de un proyecto borrado no vale. */
  'deletedProject',
  /** La casilla la pone solo un dueño o admin que comparte el proyecto. */
  'flagWho',
  /** Revocar un permiso apaga la casilla (volver a compartir no la devuelve). */
  'flagRevoke',
  /** Cambiar el nivel de un permiso del vendor por otro camino le saca el vendor. */
  'guardLevel',
] as const;
export type VendorMutant = (typeof VENDOR_MUTANTS)[number];

/**
 * Los chequeos del equipo de un vendor y sus artistas (20261122120000_vendor_artistas.sql) que las pruebas sacan de a
 * uno (`FakeServer.artistMutants`): con cualquiera afuera, una prueba de `src/sync/vendorArtists.test.ts` tiene que fallar.
 */
export const ARTIST_MUTANTS = [
  /** Solo es del equipo quien tiene su correo en un vendor (no en un artista). */
  'teamWho',
  /** El equipo solo saca los correos que sumó el equipo. */
  'teamLocked',
  /** El equipo no se saca a sí mismo. */
  'teamOwn',
  /** Un artista nunca tiene más nivel que su vendor. */
  'artistLevel',
  /** Un artista solo recibe escenas de su vendor. */
  'artistScenes',
  /** Sobre un artista, el proyecto solo saca correos o lo borra. */
  'ownerArtistOps',
  /** La lista del proyecto muestra solo los vendors (los artistas, debajo de cada uno). */
  'listTop',
  /** Sacarle una escena al vendor se la saca a sus artistas. */
  'followScenes',
  /** Bajar el nivel del vendor baja a sus artistas. */
  'followLevel',
  /** Borrar el vendor borra a sus artistas. */
  'followDelete',
] as const;
export type ArtistMutant = (typeof ARTIST_MUTANTS)[number];

/**
 * Los chequeos de las secciones y de lo relacionado con las escenas de un vendor (20261221120000_vendor_relacionadas.sql,
 * D857) que las pruebas sacan de a uno (`FakeServer.sceneLinkMutants`): con cualquiera afuera, una prueba de
 * `src/sync/sceneLinks.test.ts` tiene que fallar.
 */
export const SCENE_LINK_MUTANTS = [
  /** Publica solo un miembro que no es invitado. */
  'publishGuest',
  /** Publica solo quien tiene Editar o más sobre el proyecto entero. */
  'publishLevel',
  /** Los topes por llamada: 300 escenas y 6000 relaciones. */
  'caps',
  /** Con el interruptor de lo borrado apagado no se publica (`clean_off`). */
  'cleanOff',
  /** Toda relación es de una escena de la lista que se reemplaza. */
  'linkInScenes',
  /** La escena de una relación es del proyecto, viva y con la marca de escena. */
  'linkScene',
  /** La página relacionada es de este proyecto. */
  'linkProject',
  /** La página relacionada está viva. */
  'linkAlive',
  /** La página relacionada no es una escena. */
  'linkNotScene',
  /** La página relacionada no es una carpeta (`holds` o `dayReports`). */
  'linkNotFolder',
  /** El tipo real de la página es uno de los seis y es el que dice la relación. */
  'linkKind',
  /** Se reemplazan solo las relaciones de las escenas de la lista. */
  'replaceScoped',
  /** Después de publicar se resincroniza lo que ven los vendors de esas escenas. */
  'resync',
  /** Lo relacionado se da siempre con Ver. */
  'relatedLevel',
  /** No se da nada a quien ya ve la página por otro camino. */
  'relatedAlready',
  /** Solo lo relacionado con las escenas válidas del vendor. */
  'relatedScenes',
  /** Se saca cuando la relación desaparece o la escena sale del vendor. */
  'relatedRemove',
  /** Aceptar la invitación de un vendor trae también lo relacionado. */
  'relatedAccept',
  /** Un permiso `related` vale solo para su página: nunca para lo de abajo (decisión A1 de la auditoría). */
  'relatedOwnPage',
  /** Una escena que va a la papelera o vuelve rearma lo relacionado de sus vendors en ese cambio (A2). */
  'relatedTrash',
  /** `project_page_shares` no cuenta lo relacionado como escenas compartidas. */
  'sharesSkipRelated',
  /** Las secciones son solo lo de arriba de lo que la persona ve (nunca una hermana). */
  'skeletonAncestors',
  /** Una sección es solo lo que la persona no ve. */
  'skeletonUnseen',
  /** De los ajustes de una sección salen solo `holds`, `dayReports` y `graph`. */
  'skeletonSettings',
  /** La huella y la lista, solo para quien puede publicar. */
  'readWho',
] as const;
export type SceneLinkMutant = (typeof SCENE_LINK_MUTANTS)[number];

/** Una fila de `scene_links` del servidor en memoria. */
export interface FakeSceneLink {
  project_id: string;
  scene_id: string;
  page_id: string;
  kind: SceneLinkKind;
  reported_by: string;
  reported_at: string;
}

/** Un vendor del servidor en memoria (`scene_vendors`), o un artista (`parent_id`). */
export interface FakeVendor {
  id: string;
  project_id: string;
  /** El vendor de un artista (base 32); ausente o null: es un vendor. */
  parent_id?: string | null;
  name: string;
  code: string;
  color: string;
  level: 'view' | 'comment';
  created_at: string;
  deleted_at: string | null;
  emails: string[];
  /** Los correos que sumó el equipo del vendor (`by_team`, base 32). */
  byTeam?: string[];
  scenes: string[];
}

/** Una fila de `scene_access_requests` (B-2). */
export interface SceneAccessRequestRow {
  id: string;
  user_id: string;
  project_id: string | null;
  project_text: string | null;
  scene_text: string;
  state: 'pending' | 'accepted' | 'declined' | 'void';
  times: number;
  created_at: string;
  asked_at: string;
  decided_at: string | null;
  decided_by: string | null;
  decided_project: string | null;
  page_id: string | null;
  level: 'view' | 'comment' | null;
}

/** La marca de escena de la fila, como la mira la base (`settings -> 'entity' ->> 'kind' = 'scene'`). */
function isSceneRow(page: PageRow): boolean {
  const entity: unknown = (page.settings as Record<string, unknown> | undefined)?.entity;
  return !!entity && typeof entity === 'object' && !Array.isArray(entity) && (entity as { kind?: unknown }).kind === 'scene';
}

/** `private.folder_marked`: una carpeta de entidades (`holds`, un texto no vacío, o `dayReports`, un objeto). */
function isFolderMarked(settings: unknown): boolean {
  const s = settings && typeof settings === 'object' ? (settings as Record<string, unknown>) : {};
  const reports = s.dayReports;
  return (typeof s.holds === 'string' && s.holds !== '') || (!!reports && typeof reports === 'object' && !Array.isArray(reports));
}

/** La marca de escena en los ajustes (`settings.entity.kind = 'scene'`). */
function isSceneSettings(settings: unknown): boolean {
  const entity = settings && typeof settings === 'object' ? (settings as Record<string, unknown>).entity : undefined;
  return !!entity && typeof entity === 'object' && !Array.isArray(entity) && (entity as { kind?: unknown }).kind === 'scene';
}

/** `private.entity_marked`: escena, locación, día o decorado (`settings.entity.kind`), o una carpeta de entidades. */
function isEntityMarked(settings: unknown): boolean {
  const s = settings && typeof settings === 'object' ? (settings as Record<string, unknown>) : {};
  const entity = s.entity;
  const kind = entity && typeof entity === 'object' && !Array.isArray(entity) ? (entity as { kind?: unknown }).kind : undefined;
  return (typeof kind === 'string' && ['scene', 'location', 'day', 'set'].includes(kind)) || isFolderMarked(settings);
}

export class FakeServer {
  online = true;
  /** Guarda el próximo update pero hace como si la respuesta se hubiera perdido. */
  loseNextPushResponse = false;
  /** Como una base sin la migración del historial: `page_history` no existe (PGRST202). */
  historyMissing = false;
  /** Como una base sin la migración de las versiones con nombre: `list_page_versions` y las demás no existen. */
  versionsMissing = false;
  /**
   * `page_versions` (20261011120000_versiones_con_nombre.sql): nombres y marcas de restauración, con el `id` de su fila
   * (`updateId`) y `removedAt` (nunca se borran).
   */
  readonly versions: (PageVersionRow & { pageId: string; updateId: number; removedAt: string | null; removedBy: string | null })[] = [];
  /** Rechaza las creaciones de páginas como si faltaran permisos. */
  rejectCreates = false;
  /** Tope de tamaño de un update, como en push_page_update (8 MB). */
  maxUpdateBytes = 8 * 1024 * 1024;
  /** Hace fallar las subidas de archivos como si se cortara la red. */
  failUploads = false;
  /**
   * Lo que responde `project_sizes` (P.7) a cualquier sesión, tal cual; `null`, como una base sin la función.
   * El servidor en memoria no lo calcula: las reglas están probadas en supabase/tests/peso_proyectos_permisos.sql.
   */
  sizes: ProjectSizeRow[] | null = null;
  /** Cuántas veces se pidió `project_sizes`. */
  sizesCalls = 0;
  /** Cuántas veces se pidió `clean_work`. */
  cleanWorkCalls = 0;
  readonly pages = new Map<string, PageRow>();
  /**
   * Las filas de `page_updates` de cada página. `id`, `createdBy` y `createdAt` los pone el servidor al subir (como la
   * base con `auth.uid()` y `now()`); una prueba que carga filas a mano puede dejarlos afuera.
   */
  readonly updates = new Map<
    string,
    {
      seq: number;
      clientUpdateId: string;
      data: Uint8Array;
      id?: number;
      createdBy?: string | null;
      createdAt?: string;
      /** La fila entró por un link (`page_updates.plink_author`, entrega 2a): el nombre del visitante. */
      plinkAuthor?: string;
    }[]
  >();
  /** El contador de `page_updates.id` (nunca vuelve atrás). */
  private updateIds = 0;
  /** El reloj del servidor (`now()`): las pruebas del historial lo mueven. */
  now: () => number = () => Date.now();
  /**
   * El reloj con que la base pone `pages.updated_at`. Las pruebas del reloj del dispositivo lo corren horas para un lado
   * o el otro (Doc_Sincronizacion.md, "Topes de largo"); aparte de `now` para no mover el del historial.
   */
  treeClock: () => number = () => Date.now();
  nextUpdateId(): number {
    return ++this.updateIds;
  }
  readonly files = new Map<string, { data: ArrayBuffer; mime: string }>();
  readonly workspaceId = crypto.randomUUID();
  /** El dueño del workspace y creador del primer proyecto; es el usuario de los dispositivos por defecto. */
  readonly ownerId = 'owner-0000';
  readonly projects = new Map<string, ProjectRow>([
    [this.workspaceId, { id: this.workspaceId, name: 'My project', created_at: new Date(0).toISOString(), owner_id: this.ownerId }],
  ]);
  /**
   * Las reglas del paso 9 (supabase/migrations/20260930160000_equipo.sql): con `team`, las páginas y los
   * proyectos se ven y se cambian según `members` y `grants`, como en la base. Apagado, como antes.
   */
  team = false;
  readonly members = new Map<string, { email: string; role: Role; removed_at: string | null }>();
  readonly grants: {
    id: string;
    user_id: string;
    project_id: string | null;
    page_id: string | null;
    level: GrantLevel;
    granted_by?: string;
    /** *Can share scenes* (solo sobre un proyecto). */
    share_scenes?: boolean;
    /** El vendor que maneja este permiso (solo sobre una página). */
    vendor_id?: string | null;
    /** Un permiso de vendor sobre una página relacionada con una de sus escenas (`grants.related`, base 33). */
    related?: boolean;
  }[] = [];
  readonly invitations: {
    id: string;
    email: string;
    role: Exclude<Role, 'owner'>;
    grants: InvitationGrant[];
    used_at: string | null;
    invited_by?: string;
    revoked_at?: string | null;
    /** Cuándo vence (`expires_at`); sin el dato, no vence. */
    expires_at?: string;
    /** Quien entró con ella (para las menciones de un invitado, ME3). */
    used_by?: string;
    /** La de un vendor (sin páginas: las toma del vendor al aceptarla). */
    vendor_id?: string | null;
  }[] = [];
  /** Simula una base sin `list_invitations`/`revoke_invitation` (PGRST202). */
  noInvitationList = false;
  /** Cómo falla la lectura de los permisos propios (para probar que nada de eso se toma por "sacado"). */
  accessFailure: null | 'network' | 'server' | 'empty' | 'weird' = null;
  /** Rechaza la creación de proyectos como si faltaran permisos. */
  rejectProjects = false;
  /** Para darle a cada restauración una generación nunca usada. */
  static generations = 100;

  // --- privacidad de lo borrado (20261010120000_privacidad_borrado.sql) ---------------------------------------
  /** `page_clean_bases`: la base vigente de cada página (una por página). */
  readonly cleanBases = new Map<string, { id: string; toSeq: number; lastUpdateId: number; state: Uint8Array; createdBy: string }>();
  /** `pages.clean_seq`, `clean_at` y `clean_reset_seq` (aparte de `PageRow`: el árbol los trae solo desde la versión 12). */
  readonly cleanMeta = new Map<string, { seq: number; at: number | null; reset: number }>();
  /**
   * Mutantes del servidor para las pruebas (tienen que dar fugas): `raw` le sirve filas a todos; `noreset` no mira
   * `clean_reset_seq` (ni al servir ni al aceptar); `noshare` no reinicia al compartir ni al invitar.
   */
  cleanMutant: null | 'raw' | 'noreset' | 'noshare' = null;
  /** Lo que respondió `push_clean_base`, en orden (para las pruebas). */
  readonly cleanPushes: { pageId: string; toSeq: number; result: string; by: string }[] = [];

  // --- compactar: los snapshots (20261019120000_compactar_leer.sql, Docs/Doc_Compactar.md) -----------------------
  /** `page_snapshots`, en el orden en que se subieron. */
  readonly snapshots: StoredSnapshot[] = [];
  /** `pages.snapshot_seq` y `pages.content_epoch` (aparte de `PageRow`: el árbol los trae solo desde la versión 17). */
  readonly snapshotMeta = new Map<string, { seq: number; epoch: number }>();
  /** `page_compaction`: la reserva y el "no reintentar". */
  readonly compaction = new Map<string, { claimAt: number | null; claimBy: string | null; skipUntil: number | null; skipWhy: string | null }>();
  /** Lo que pide `claim_page_compaction` (100 filas y 64 KB de cola en la base; las pruebas lo achican). */
  snapshotMinRows = 100;
  snapshotMinTailBytes = 65536;
  /** Como una base que dice la versión 17 pero no tiene `pull_page_content` (PGRST202). */
  pullContentMissing = false;
  /**
   * Una base sin la migración de la entrega 3 (20261025120000_compactar_prender.sql): no tiene `pull_page_content` con la
   * versión ni `pull_page_snapshot_checked` (PGRST202), y la de tres argumentos todavía sirve snapshots.
   */
  prenderMissing = false;
  /** Los pedidos de contenido que llegaron, en orden (`pull_page_updates` o `pull_page_content`). */
  readonly contentCalls: string[] = [];
  /** Cuántos snapshots sirvió `pull_page_content` (para las pruebas al azar). */
  snapshotsServed = 0;
  /** Restaurar sin el paso del script que vacía `page_snapshots` (la vigencia mira el id de la fila final). */
  keepSnapshotsOnRestore = false;

  /** Prende los snapshots (`snapshot_min_version`) con la base en la versión 17. Llamarlo después de los otros `enable`. */
  enableSnapshots(minVersion = 0.001): void {
    this.settings = {
      ...(this.settings ?? { generation: 1, minAppVersion: null, mediaUrl: null, schemaVersion: 1 }),
      schemaVersion: Math.max(this.settings?.schemaVersion ?? 1, SNAPSHOT_SCHEMA_VERSION),
      snapshotMinVersion: minVersion,
    };
  }

  /** La base en la versión 17 con los snapshots apagados (la migración aplicada, como queda al publicarla). */
  migrateSnapshots(): void {
    this.settings = {
      ...(this.settings ?? { generation: 1, minAppVersion: null, mediaUrl: null, schemaVersion: 1 }),
      schemaVersion: Math.max(this.settings?.schemaVersion ?? 1, SNAPSHOT_SCHEMA_VERSION),
      snapshotMinVersion: this.settings?.snapshotMinVersion ?? null,
    };
  }

  snapshotsMigrated(): boolean {
    return (this.settings?.schemaVersion ?? 0) >= SNAPSHOT_SCHEMA_VERSION;
  }

  snapshotsOn(): boolean {
    return this.snapshotsMigrated() && this.settings?.snapshotMinVersion != null;
  }

  smeta(pageId: string): { seq: number; epoch: number } {
    let m = this.snapshotMeta.get(pageId);
    if (!m) {
      m = { seq: 0, epoch: 0 };
      this.snapshotMeta.set(pageId, m);
    }
    return m;
  }

  /** `private.current_snapshot`: confirmado, no invalidado, su fila final igual y la cadena de una versión permitida. */
  currentSnapshot(pageId: string): StoredSnapshot | null {
    const page = this.pages.get(pageId);
    const min = this.settings?.snapshotMinVersion;
    if (!page || !this.snapshotsOn() || min == null) return null;
    const rows = this.updates.get(pageId) ?? [];
    let best: StoredSnapshot | null = null;
    for (const sn of this.snapshots) {
      if (sn.pageId !== pageId || sn.confirmedAt === null || sn.invalidAt !== null) continue;
      if (sn.chainMinVersion < min || sn.upToSeq > page.update_seq) continue;
      const row = rows.find((u) => u.seq === sn.upToSeq);
      if (!row || (row.id ?? row.seq) !== sn.lastUpdateId) continue;
      if (!best || sn.upToSeq > best.upToSeq) best = sn;
    }
    return best;
  }

  /** `private.invalidate_snapshot_chain`: toda la cadena; `snapshot_seq` a 0 y la época sube. */
  invalidateChain(pageId: string, chainId: string, reason: string): number {
    let n = 0;
    for (const sn of this.snapshots) {
      if (sn.chainId !== chainId || sn.invalidAt !== null) continue;
      sn.invalidAt = this.now();
      sn.invalidReason = reason;
      n++;
    }
    if (n > 0) {
      const m = this.smeta(pageId);
      m.seq = 0;
      m.epoch += 1;
    }
    return n;
  }


  /** Prende el interruptor (`clean_min_version`) con la base en la versión 12. Llamarlo después de los otros `enable`. */
  enableClean(minVersion = 0.001): void {
    this.settings = {
      ...(this.settings ?? { generation: 1, minAppVersion: null, mediaUrl: null, schemaVersion: 1 }),
      schemaVersion: Math.max(this.settings?.schemaVersion ?? 1, CLEAN_SCHEMA_VERSION),
      cleanMinVersion: minVersion,
    };
  }

  /** El interruptor está prendido (y la base lo tiene). */
  cleanOn(): boolean {
    return (this.settings?.schemaVersion ?? 0) >= CLEAN_SCHEMA_VERSION && this.settings?.cleanMinVersion != null;
  }

  meta(pageId: string): { seq: number; at: number | null; reset: number } {
    let m = this.cleanMeta.get(pageId);
    if (!m) {
      m = { seq: 0, at: null, reset: 0 };
      this.cleanMeta.set(pageId, m);
    }
    return m;
  }

  /** `private.sees_deleted`: Editar o más y no invitado. Sin las reglas del equipo, todos (el dueño). */
  seesDeleted(uid: string, pageId: string): boolean {
    return !this.team || (this.pageLevel(uid, pageId) >= 3 && this.role(uid) !== 'guest');
  }

  /**
   * Los links públicos vivos (Docs/Doc_Link_Publico.md), por token: su página y quién lo creó. Los usa el cliente del modo
   * link de las pruebas (`linkTesting.ts`).
   */
  readonly publicLinks = new Map<string, FakePublicLink>();
  /** El tope de filas por pedido de la API que ve el visitante de un link (de fábrica, 1000). */
  linkMaxRows = 1000;

  // --- link público, entrega 2a: Can edit (20261028120000_link_editar.sql) ------------------------------------------
  /** `public_link_updates`: la sala de espera, en orden de llegada. */
  readonly linkRoom: FakeRoomRow[] = [];
  /** Los topes de los links que miran las pruebas (`plink_limit`, con los valores de la migración). */
  linkLimits = {
    push_max_bytes: 1048576, waiting_bytes: 20971520, push: 2000, push_bytes: 20971520, life_push_bytes: 104857600, pass: 3000,
    // Archivos (entrega 2b, E2.5): 100 por día, 500 de por vida, 500 MB cada uno, 1 GB por día y 5 GB de por vida.
    file: 100, life_files: 500, file_max_bytes: 524288000, upload_bytes: 1073741824, life_upload_bytes: 5368709120,
  };
  /** Lo que contó cada link hoy (`public_link_usage`): `<link>:<tipo>` → cantidad y bytes. */
  readonly linkUsage = new Map<string, { n: number; bytes: number }>();
  /** Los pedidos de la admisión, en orden (`link_admit_pages`, `link_admit_work` con sus páginas, `link_admit`). */
  readonly admitCalls: string[] = [];

  /** Prende *Can edit* por un link (`link_edit_min_version`) con la base en la versión 19. Después de `enableClean`. */
  enableLinkEdit(minVersion = 0.001): void {
    this.settings = {
      ...(this.settings ?? { generation: 1, minAppVersion: null, mediaUrl: null, schemaVersion: 1 }),
      schemaVersion: Math.max(this.settings?.schemaVersion ?? 1, LINK_EDIT_SCHEMA_VERSION),
      linkEditMinVersion: minVersion,
    };
  }

  /** La base en la versión 21 (archivos por un link, entrega 2b) y con portero. Después de `enableLinkEdit`. */
  enableLinkFiles(): void {
    this.settings = { ...this.settings!, schemaVersion: Math.max(this.settings?.schemaVersion ?? 1, LINK_FILES_SCHEMA_VERSION), mediaUrl: PORTERO_URL };
  }

  /** La base en la versión 20 (la lista de lo apartado, entrega 2c). Después de `enableLinkEdit`. */
  enableLinkAside(): void {
    this.settings = { ...this.settings!, schemaVersion: Math.max(this.settings?.schemaVersion ?? 1, LINK_ASIDE_SCHEMA_VERSION) };
  }

  /** `private.link_edit_version_allowed`. */
  linkEditVersionAllowed(version: string | null | undefined): boolean {
    const min = this.settings?.linkEditMinVersion;
    if ((this.settings?.schemaVersion ?? 0) < LINK_EDIT_SCHEMA_VERSION || min == null) return false;
    if (!version || !/^\d{1,4}(\.\d{1,3})?$/.test(version)) return false;
    const v = Number(version);
    const appMin = this.settings?.minAppVersion;
    return v >= min && (appMin == null || v >= appMin);
  }

  /** El link vive (sin revocar, sin vencer, su creador todavía comparte la página). */
  linkAlive(l: FakePublicLink): boolean {
    if (l.revoked || l.expired) return false;
    const role = this.role(l.createdBy);
    return !!role && role !== 'guest' && this.pageLevel(l.createdBy, l.pageId, true) >= 4;
  }

  /** `private.link_page_level`: 3 (Can edit) o 2 (Can view) si la página es de la rama viva del link; si no, 0. */
  linkPageLevel(l: FakePublicLink, pageId: string): number {
    if (!this.linkAlive(l)) return 0;
    let under = false;
    for (let cur: string | null = pageId, n = 0; cur && n < 10000; cur = this.pages.get(cur)?.parent_id ?? null, n++) {
      const p = this.pages.get(cur);
      if (!p || p.deleted_at) return 0;
      if (cur === l.pageId) under = true;
    }
    if (!under || this.pageInDeletedProject(pageId)) return 0;
    return l.level === 'edit' ? 3 : 2;
  }

  linkById(id: string): FakePublicLink | undefined {
    for (const l of this.publicLinks.values()) if (l.id === id) return l;
    return undefined;
  }

  /** `private.link_media_allowed`: el archivo lo registró el link (entrega 2b) o lo usa hoy una página de su rama. */
  linkMediaAllowed(l: FakePublicLink, fileId: string): boolean {
    if (this.mediaFiles.get(fileId)?.plink_id === l.id) return true;
    for (const key of this.pageFiles) {
      const [pageId, file] = key.split(':');
      if (file === fileId && this.linkPageLevel(l, pageId) > 0) return true;
    }
    return false;
  }

  /** Cuenta lo que gasta un link (`plink_count`); con un tope lleno, `link_rate_limited` sin sumar. */
  linkCount(l: FakePublicLink, kind: 'push' | 'pass' | 'file' | 'upload', bytes: number): string | null {
    const key = `${l.id}:${kind}`;
    const cur = this.linkUsage.get(key) ?? { n: 0, bytes: 0 };
    const next = { n: cur.n + 1, bytes: cur.bytes + bytes };
    if (kind !== 'upload' && next.n > this.linkLimits[kind]) return kind;
    if (kind === 'push' && next.bytes > this.linkLimits.push_bytes) return 'push_bytes';
    if (kind === 'upload' && next.bytes > this.linkLimits.upload_bytes) return 'upload_bytes';
    this.linkUsage.set(key, next);
    return null;
  }

  /** `private.plink_file_level` con el link dado: el nivel de la rama si una página viva de la rama usa el archivo. */
  linkFileLevel(l: FakePublicLink, fileId: string): number {
    let level = 0;
    for (const key of this.pageFiles) {
      const [pageId, file] = key.split(':');
      if (file === fileId) level = Math.max(level, this.linkPageLevel(l, pageId));
    }
    return level;
  }

  /**
   * `plink_register_file` (entrega 2b), en el mismo orden que la migración: el nivel, la idempotencia (nunca un id ajeno),
   * la versión, las carpetas, el tamaño, los de por vida y los del día. Lo rechazado no suma. Devuelve el error o `null`.
   */
  linkRegisterFile(l: FakePublicLink, file: NewMediaFile, version: string | null): { message: string; code: string; detail?: string } | null {
    const page = this.pages.get(file.pageId);
    if (!page || this.linkPageLevel(l, file.pageId) < 3) return { message: 'page_not_found', code: 'P0002' };
    const existing = this.mediaFiles.get(file.id);
    if (existing) {
      if (existing.plink_id === l.id && this.pageFiles.has(`${file.pageId}:${file.id}`)) return null;
      return { message: 'file_other_project', code: 'P0001' };
    }
    if (!this.linkEditVersionAllowed(version)) return { message: 'app_outdated', code: 'P0001' };
    if (file.mime === 'inode/directory') return { message: 'folder_not_allowed', code: 'P0001' };
    if (!(file.size > 0) || file.size > this.linkLimits.file_max_bytes) return { message: 'file_too_big', code: '22023' };
    if ((l.filesTotal ?? 0) + 1 > this.linkLimits.life_files) return { message: 'link_rate_limited', code: 'P0001', detail: 'life_files' };
    if ((l.uploadBytes ?? 0) + file.size > this.linkLimits.life_upload_bytes) {
      return { message: 'link_rate_limited', code: 'P0001', detail: 'life_upload_bytes' };
    }
    const usage = new Map(this.linkUsage);
    const over = this.linkCount(l, 'file', 0) ?? this.linkCount(l, 'upload', file.size);
    if (over) {
      // Lo rechazado no suma (la transacción entera vuelve atrás).
      this.linkUsage.clear();
      for (const [k, v] of usage) this.linkUsage.set(k, v);
      return { message: 'link_rate_limited', code: 'P0001', detail: over };
    }
    l.filesTotal = (l.filesTotal ?? 0) + 1;
    l.uploadBytes = (l.uploadBytes ?? 0) + file.size;
    this.mediaFiles.set(file.id, {
      id: file.id, project_id: page.workspace_id, name: file.name || 'file', mime: file.mime, size: file.size, width: file.width,
      height: file.height, duration: file.duration, thumb_at: null, drive_id: null, trashed_at: null, purged_at: null,
      drive_trashed_at: null, plink_id: l.id,
    });
    this.pageFiles.add(`${file.pageId}:${file.id}`);
    this.mediaCalls.push(`plink_register_file ${file.id}`);
    return null;
  }

  /** `plink_set_file_drive` y la política de miniaturas del link: un archivo que registró este link y que la rama usa. */
  linkOwnsFile(l: FakePublicLink, fileId: string): boolean {
    return this.mediaFiles.get(fileId)?.plink_id === l.id && this.linkFileLevel(l, fileId) >= 3;
  }

  /** `private.link_waiting_bytes`: lo que espera del link en las páginas donde hoy edita. */
  linkWaitingBytes(l: FakePublicLink): number {
    return this.linkRoom
      .filter((r) => r.linkId === l.id && r.decidedAt === null && this.linkPageLevel(l, r.pageId) === 3)
      .reduce((a, r) => a + r.bytes, 0);
  }

  /** `private.plink_aside_revoked`: lo que espera de un link revocado o reseteado queda apartado. */
  asideRevoked(linkId: string, by: string | null): void {
    for (const r of this.linkRoom) {
      if (r.linkId === linkId && r.decidedAt === null) {
        Object.assign(r, { decidedAt: this.now(), decidedBy: by, decision: 'aside', reason: 'link_revoked' });
      }
    }
  }

  /** Revocar (o el viejo de *Reset link*): no anda más y lo que esperaba queda apartado. */
  revokePublicLink(token: string, by: string | null = this.ownerId): void {
    const l = this.publicLinks.get(token);
    if (!l) return;
    l.revoked = true;
    this.asideRevoked(l.id, by);
  }

  // --- la admisión (link_admit_pages, link_admit_work, link_admit) -----------------------------------------------

  private admitAllowed(uid: string, version: string): boolean {
    if (this.team && (!this.role(uid) || this.role(uid) === 'guest')) return false;
    const clean = this.settings?.cleanMinVersion;
    if (!this.cleanOn() || clean == null || !/^\d{1,4}(\.\d{1,3})?$/.test(version) || Number(version) < clean) return false;
    return this.linkEditVersionAllowed(version);
  }

  /** `link_admit_pages`: sin bytes, las páginas con algo para decidir; lo retenido no aparece. */
  admitPages(uid: string, version: string): { page_id: string; waiting: number; bytes: number }[] {
    this.admitCalls.push('pages');
    if (!this.admitAllowed(uid, version)) return [];
    const v = Number(version);
    const groups = new Map<string, { page: string; link: FakePublicLink; waiting: number; bytes: number; first: number }>();
    for (const r of this.linkRoom) {
      if (r.decidedAt !== null) continue;
      const l = this.linkById(r.linkId);
      if (!l || l.revoked || l.expired || l.level !== 'edit') continue;
      // El orden es por (página, link, dispositivo) desde la 2c (O3): la versión más vieja, por dispositivo.
      const key = `${r.pageId}:${r.linkId}:${r.device ?? '-'}`;
      const g = groups.get(key) ?? { page: r.pageId, link: l, waiting: 0, bytes: 0, first: r.appVersion };
      g.waiting++;
      g.bytes += r.bytes;
      g.first = Math.min(g.first, r.appVersion);
      groups.set(key, g);
    }
    const pages = new Map<string, { page_id: string; waiting: number; bytes: number; first: number }>();
    for (const g of groups.values()) {
      if (g.first > v || !this.seesDeleted(uid, g.page) || this.linkPageLevel(g.link, g.page) !== 3) continue;
      const p = pages.get(g.page) ?? { page_id: g.page, waiting: 0, bytes: 0, first: g.first };
      p.waiting += g.waiting;
      p.bytes += g.bytes;
      p.first = Math.min(p.first, g.first);
      pages.set(g.page, p);
    }
    return [...pages.values()]
      .sort((a, b) => a.first - b.first || (a.page_id < b.page_id ? -1 : 1))
      .slice(0, 50)
      .map(({ page_id, waiting, bytes }) => ({ page_id, waiting, bytes }));
  }

  /** `link_admit_work`: los bytes, solo de las páginas pedidas, en orden por página, link y llegada. */
  admitWork(uid: string, version: string, pages: string[]): { id: string; page_id: string; link_id: string; n: number; data: Uint8Array }[] {
    this.admitCalls.push(`work:${[...pages].sort().join(',')}`);
    if (!this.admitAllowed(uid, version) || pages.length === 0) return [];
    if (pages.length > 20) throw new RemoteError('too_many_pages', true, '22023');
    const v = Number(version);
    const blocked = new Set<string>();
    const out: { id: string; page_id: string; link_id: string; n: number; data: Uint8Array }[] = [];
    let total = 0;
    const rows = this.linkRoom
      .filter((r) => r.decidedAt === null && pages.includes(r.pageId))
      .sort((a, b) => (a.pageId === b.pageId ? (a.linkId === b.linkId ? a.n - b.n : a.linkId < b.linkId ? -1 : 1) : a.pageId < b.pageId ? -1 : 1));
    for (const r of rows) {
      const l = this.linkById(r.linkId);
      if (!l || l.revoked || l.expired || l.level !== 'edit') continue;
      const key = `${r.pageId}:${r.linkId}`;
      const keyDevice = `${key}:${r.device ?? '-'}`;
      if (blocked.has(key) || blocked.has(keyDevice)) continue;
      if (!this.seesDeleted(uid, r.pageId) || this.linkPageLevel(l, r.pageId) < 3) {
        blocked.add(key);
        continue;
      }
      // Una versión más nueva que la de quien admite traba solo lo que sigue de su dispositivo (O3, 2c).
      if (r.appVersion > v) {
        blocked.add(keyDevice);
        continue;
      }
      if (total > 0 && total + r.bytes > 4194304) break;
      total += r.bytes;
      out.push({ id: r.id, page_id: r.pageId, link_id: r.linkId, n: r.n, data: r.data!.slice() });
    }
    return out;
  }

  /** `link_admit`: decide en orden; mueve los bytes a la página; corta en la primera que decide distinto. */
  admit(uid: string, version: string, pageId: string, decisions: { id: string; ok: boolean; reason?: string; media?: string[] }[]) {
    this.admitCalls.push(`admit:${pageId}:${decisions.length}`);
    const page = this.pages.get(pageId);
    if (!page || !this.seesDeleted(uid, pageId) || (this.team && this.pageLevel(uid, pageId) < 3) || !this.admitAllowed(uid, version)) {
      throw new RemoteError('page_not_found', true, 'P0002');
    }
    const v = Number(version);
    const res: { id: string; decision: 'admitted' | 'aside' | 'held'; seq?: number; reason?: string }[] = [];
    for (const d of decisions) {
      const u = this.linkRoom.find((r) => r.id === d.id && r.pageId === pageId);
      if (!u) throw new RemoteError('admit_not_found', true, 'P0002');
      if (u.decidedAt !== null) {
        res.push({ id: u.id, decision: u.decision!, ...(u.admittedSeq != null ? { seq: u.admittedSeq } : {}), ...(u.reason ? { reason: u.reason } : {}) });
        if ((u.decision === 'admitted') !== d.ok) break;
        continue;
      }
      if (this.linkRoom.some((x) => x.pageId === u.pageId && x.linkId === u.linkId && x.device === u.device && x.n < u.n && x.decidedAt === null)) {
        throw new RemoteError('admit_out_of_order', true, 'P0001');
      }
      if (u.appVersion > v) throw new RemoteError('admit_version', true, 'P0001');
      const l = this.linkById(u.linkId);
      if (!l || this.linkPageLevel(l, u.pageId) < 3) {
        res.push({ id: u.id, decision: 'held' });
        break;
      }
      let ok = d.ok;
      let why = d.reason?.trim().slice(0, 40) || null;
      if (ok && (d.media ?? []).some((m) => !/^[0-9a-f-]{36}$/.test(m) || !this.linkMediaAllowed(l, m))) {
        ok = false;
        why = 'foreign_media';
        Object.assign(u, { decidedAt: this.now(), decidedBy: uid, decision: 'aside', reason: why });
        res.push({ id: u.id, decision: 'aside', reason: why });
        break;
      }
      if (ok) {
        page.update_seq += 1;
        const list = this.updates.get(pageId) ?? [];
        list.push({
          seq: page.update_seq,
          clientUpdateId: u.id,
          data: u.data!.slice(),
          id: this.nextUpdateId(),
          createdBy: null,
          createdAt: new Date(this.now()).toISOString(),
          plinkAuthor: u.author,
        });
        this.updates.set(pageId, list);
        Object.assign(u, { decidedAt: this.now(), decidedBy: uid, decision: 'admitted', admittedSeq: page.update_seq, data: null });
        res.push({ id: u.id, decision: 'admitted', seq: page.update_seq });
      } else {
        Object.assign(u, { decidedAt: this.now(), decidedBy: uid, decision: 'aside', reason: why ?? 'unspecified' });
        res.push({ id: u.id, decision: 'aside', reason: why ?? 'unspecified' });
      }
    }
    return res;
  }

  /** `public_link_updates_of`: lo apartado, lo retenido y lo que espera en una página, para quien ve lo borrado. */
  linkUpdatesOf(uid: string, pageId: string) {
    if (!this.seesDeleted(uid, pageId) || (this.team && this.pageLevel(uid, pageId) < 3)) throw new RemoteError('page_not_found', true, 'P0002');
    return this.linkRoom
      .filter((r) => r.pageId === pageId && (r.decidedAt === null || r.decision === 'aside'))
      .map((r) => {
        const l = this.linkById(r.linkId);
        const state: 'aside' | 'held' | 'waiting' = r.decision === 'aside' ? 'aside' : !l || this.linkPageLevel(l, pageId) < 3 ? 'held' : 'waiting';
        return { id: r.id, link_id: r.linkId, author: r.author, created_at: new Date(r.createdAt).toISOString(), bytes: r.bytes, state, reason: r.reason };
      });
  }

  /** `public_link_aside`: lo apartado de todos los links en las páginas que la persona ve con lo borrado (entrega 2c). */
  linkAside(uid: string) {
    if (this.team && (!this.role(uid) || this.role(uid) === 'guest')) return [];
    const seen = new Map<string, boolean>();
    const sees = (pageId: string) => {
      if (!seen.has(pageId)) seen.set(pageId, this.seesDeleted(uid, pageId) && (!this.team || this.pageLevel(uid, pageId) >= 3));
      return seen.get(pageId)!;
    };
    // Hasta 200 por página, las más nuevas (O3 de la auditoría de la 2c: no un tope para todo el workspace).
    const perPage = new Map<string, number>();
    const root = (linkId: string) => {
      const p = this.linkById(linkId)?.pageId ?? null;
      return p && (!this.team || this.pageLevel(uid, p) >= 1) ? p : null;
    };
    return this.linkRoom
      .filter((r) => r.decision === 'aside' && sees(r.pageId))
      .sort((a, b) => b.n - a.n)
      .filter((r) => {
        const k = (perPage.get(r.pageId) ?? 0) + 1;
        perPage.set(r.pageId, k);
        return k <= 200;
      })
      .map((r) => ({
        id: r.id,
        page_id: r.pageId,
        link_id: r.linkId,
        link_page_id: root(r.linkId),
        author: r.author,
        created_at: new Date(r.createdAt).toISOString(),
        decided_at: r.decidedAt === null ? null : new Date(r.decidedAt).toISOString(),
        bytes: r.bytes,
        reason: r.reason,
      }));
  }

  /** `private.has_plain_readers`: alguien activo con Ver o Comentar, un invitado con cualquier nivel, o un link vivo. */
  hasPlainReaders(pageId: string): boolean {
    if (!this.team) return false;
    for (const l of this.publicLinks.values()) {
      if (l.revoked) continue;
      for (let cur: string | null = pageId, n = 0; cur && n < 10000; cur = this.pages.get(cur)?.parent_id ?? null, n++) {
        if (cur === l.pageId) return true;
      }
    }
    for (const [uid, m] of this.members) {
      if (m.removed_at) continue;
      const level = this.pageLevel(uid, pageId);
      if ((m.role === 'guest' && level >= 1) || (m.role !== 'guest' && level >= 1 && level <= 2)) return true;
    }
    return false;
  }

  /** `private.current_clean_base`. */
  currentBase(pageId: string): { id: string; toSeq: number; lastUpdateId: number; state: Uint8Array } | null {
    const b = this.cleanBases.get(pageId);
    const page = this.pages.get(pageId);
    if (!b || !page) return null;
    if ((this.cleanMutant !== 'noreset' && b.toSeq < this.meta(pageId).reset) || b.toSeq > page.update_seq) return null;
    const row = (this.updates.get(pageId) ?? []).find((u) => u.seq === b.toSeq);
    return row && (row.id ?? row.seq) === b.lastUpdateId ? b : null;
  }

  /** `private.clean_reset`: la página y su rama, o todo el proyecto. */
  cleanReset(target: { projectId: string } | { pageId: string }): void {
    if (this.cleanMutant === 'noshare') return;
    const ids =
      'projectId' in target
        ? [...this.pages.values()].filter((p) => p.workspace_id === target.projectId).map((p) => p.id)
        : this.branch(target.pageId);
    for (const id of ids) {
      const page = this.pages.get(id);
      if (!page) continue;
      const m = this.meta(id);
      m.reset = page.update_seq;
      if (m.seq < page.update_seq) m.seq = 0;
    }
  }

  /** La página y las de adentro. */
  branch(pageId: string): string[] {
    const out = [pageId];
    for (let i = 0; i < out.length; i++) {
      for (const p of this.pages.values()) if (p.parent_id === out[i] && !out.includes(p.id)) out.push(p.id);
    }
    return out;
  }
  /** `workspace_settings`; `null` simula una base sin esa migración. */
  settings: WorkspaceSettings | null = { generation: 1, minAppVersion: null, schemaVersion: 1, mediaUrl: null };
  /**
   * La versión mínima frena el árbol y los comentarios (20261008120000_version_minima_arbol.sql): sin header, solo con
   * una mínima de este número o más. `null` simula una base sin esa migración (el header se ignora).
   */
  writeVersionSince: number | null = WRITE_VERSION_SINCE;
  /**
   * La versión mínima frena también compartir e invitar (20261106120000_version_minima_equipo.sql): los triggers de
   * `grants`, `members` e `invitations`, con la misma regla. Apagado, como una base sin esa migración.
   */
  teamWriteVersion = true;
  /** `files`, con el proyecto (sale de la página), el tamaño y quién lo registró. */
  readonly mediaFiles = new Map<
    string,
    // `uploaded_at`: cuándo lo confirmó el portero (`set_file_drive`); sin él, como un archivo de antes de esa columna.
    MediaFileRow & { project_id: string; size: number; created_by?: string; plink_id?: string; uploaded_at?: string | null }
  >();
  /** `page_files` en uso (sin `removed_at`): `<página>:<archivo>`. */
  readonly pageFiles = new Set<string>();
  /** `page_files` con `removed_at` (la página dejó de usar el archivo; la fila queda). */
  readonly removedPageFiles = new Set<string>();
  /**
   * Usos ajenos (`<página>:<archivo>` de otro proyecto, `page_files.is_foreign`): `link_page_file` y
   * `register_file` los guardan, cuentan como uso para la papelera y devuelven `'file_other_project'`.
   */
  readonly foreignPageFiles = new Set<string>();
  /** El `p_seen_seq` de cada `unlink_page_file`, en orden. */
  readonly seenSeqs: (number | null)[] = [];
  /** Los avisos de "foto de otro proyecto" que mostraron los dispositivos (nombre del archivo o `null`). */
  readonly foreignNotices: (string | null)[] = [];
  /** El bucket `thumbs`. */
  readonly thumbs = new Map<string, Blob>();
  /** Cuántas veces se llamó cada función de archivos (para ver que no se llama de más). */
  readonly mediaCalls: string[] = [];
  /** El portero del workspace, en memoria. */
  readonly portero = new FakePortero(this);
  /**
   * El almacenamiento del navegador para "Available offline" (`estimate()`, `persist()`); sin esto, el navegador
   * no dice cuánto hay (se prueba igual).
   */
  storage: { estimate: () => Promise<StorageEstimate>; persist: () => Promise<boolean>; persisted: () => Promise<boolean> } | undefined =
    undefined;
  /** Funciones de archivos que hacen su trabajo y después pierden la respuesta, una vez cada una. */
  readonly loseMediaResponse = new Set<string>();
  /** Cuánto adelantar el reloj de la cola de archivos (para no esperar de verdad entre reintentos). */
  clockOffset = 0;
  /** El bucket `thumbs` rechaza las miniaturas para siempre (por ejemplo, por tamaño). */
  rejectThumbs = false;
  /** La base de archivos del dispositivo no se puede abrir (los dispositivos nuevos arrancan sin ella). */
  mediaDbFails = false;
  /** Cómo convierten los dispositivos un HEIC a JPEG (por defecto `fakeConvertHeic`; las pruebas lo cambian). */
  convertHeic: (file: Blob) => Promise<Blob> = fakeConvertHeic;
  /** Lo más que la cola espera una conversión (por defecto, el de la app). */
  heicTimeoutMs?: number;
  /** Lo que el navegador saca de un archivo (por defecto `fakeProbe`; las pruebas lo cambian). */
  probe: (file: Blob, mime: string) => Promise<Probe> = fakeProbe;
  /** La imagen nítida de una foto (por defecto `fakeViewImage`; el proyecto de práctica, en un navegador, usa la de verdad). */
  viewImage: (file: Blob, mime: string, side?: number) => Promise<Blob | null> = fakeViewImage;
  /**
   * La vista previa de un adjunto (Docs/Doc_Adjuntos.md, entrega 2). Por defecto ninguna (node no tiene canvas);
   * las pruebas ponen `fakePreview` o una que tira `PreviewUnavailable`.
   */
  preview: (file: Blob, mime: string, name: string, onStart?: () => Promise<boolean>) => Promise<Blob | null> = async () => null;
  /** `comments`, con el texto aunque se haya borrado (como la tabla; la vista lo devuelve vacío). */
  readonly comments = new Map<string, StoredComment>();
  /** La base tiene `import_comment` (versión 8); apagado, la función no existe (PGRST202). */
  importCommentsEnabled = false;
  /** La base tiene `trashed_files_all` (20261108120000_papelera_archivos_todos.sql); apagado, la función no existe. */
  trashAllEnabled = false;
  /** La base tiene `list_comments` (bajar solo lo cambiado); apagado, la app lee la vista entera. */
  listCommentsEnabled = false;
  /**
   * La base tiene `edit_comment(p_id, p_body, p_base)` (20261115120000_comentario_edicion_base.sql): una edición no pisa
   * un texto que ya no es su base. Apagado, como una base sin la migración: la app cae a la firma de dos argumentos y
   * se guarda lo último que llega.
   */
  editBaseEnabled = false;
  /** Cada edición de un comentario que llegó, con la base que traía (`undefined`: la firma de dos argumentos). */
  readonly commentEdits: { id: string; body: string; base: string | undefined }[] = [];
  /** Las funciones de comentarios que se llamaron, en orden (`add <id>`, `edit <id>`...). */
  readonly commentCalls: string[] = [];
  /** Cada `list_comments` que llegó: desde cuándo pidió y cuántas filas se le entregaron. */
  readonly commentLists: { since: string | null; rows: number }[] = [];
  /** Funciones de comentarios que hacen su trabajo y después pierden la respuesta, una vez cada una. */
  readonly loseCommentResponse = new Set<'add' | 'edit' | 'delete' | 'resolve' | 'import' | 'mentions'>();
  /** Funciones de comentarios que fallan una vez como un 500, por el comienzo de su nombre. */
  readonly failCommentOnce = new Set<string>();
  /**
   * La base tiene `patch_page_settings` (20261104120000_ajustes_fusionar.sql): un cambio de ajustes por clave se fusiona
   * con lo que tenga la fila. Apagado, como una base sin la migración: el cliente manda el objeto entero y reemplaza.
   */
  settingsPatch = true;
  /** Los cambios de ajustes que llegaron con sus claves, y si la base los fusionó. */
  readonly settingsPatchCalls: { id: string; keys: string[]; merged: boolean }[] = [];
  /** La base tiene las menciones (versión 15, 20261015120000_menciones.sql). */
  mentionsEnabled = false;
  /** La entrega 2: filas sin acceso y `share_for_mention` (versión 16, 20261016120000_menciones_e2.sql). */
  mentionSharingEnabled = false;
  /** Las llamadas a `share_for_mention` (`<página> <persona>`). */
  readonly mentionShares: string[] = [];
  /** `access_requests` (P.30, entregas 2 y 3): los pedidos de acceso a un archivo o a una página; nada se borra. */
  readonly accessRequests: {
    id: string;
    user_id: string;
    file_id: string | null;
    /** La página pedida (entrega 3); con un archivo, `null`. */
    target_page_id: string | null;
    state: 'pending' | 'accepted' | 'declined' | 'void';
    times: number;
    /** Cuándo se pidió la primera vez (cuenta en el tope de 20 por día y en las 24 horas de un `void`). */
    created_at: string;
    asked_at: string;
    decided_at: string | null;
    decided_by: string | null;
    page_id: string | null;
    level: GrantLevel | null;
  }[] = [];
  /** `scene_access_requests` (B-2): los pedidos de una escena desde su link; nada se borra. */
  readonly sceneAccessRequests: SceneAccessRequestRow[] = [];
  /** `scene_access_calls`: el tope de pedir una escena, por persona (desde cuándo cuenta y cuántas llamadas). */
  readonly sceneAccessCalls = new Map<string, { start: number; calls: number }>();
  /** Mutantes de pedir una escena (`SCENE_REQUEST_MUTANTS`). */
  readonly sceneRequestMutants = new Set<SceneRequestMutant>();

  /** Prende pedir una escena: la base en la versión 29 (después de `enableSceneShares`). */
  enableSceneRequests(): void {
    this.enableSceneShares();
    this.settings = { ...this.settings!, schemaVersion: Math.max(this.settings!.schemaVersion, SCENE_REQUESTS_SCHEMA_VERSION) };
  }

  /** `comment_mentions`, con las filas sacadas (`removed_at`): nada se borra. */
  readonly mentions: {
    id: string;
    comment_id: string;
    page_id: string;
    user_id: string;
    mentioned_by: string;
    label: string;
    created_at: string;
    updated_at: string;
    removed_at: string | null;
    read_at: string | null;
  }[] = [];
  /** Las funciones de comentarios fallan como un 500 (se arregla solo). */
  commentsServerError = false;
  private commentClock = 0;

  /**
   * La papelera de proyectos (P.14): id → cuándo y quién lo borró. Con el proyecto acá, todos los niveles dan 0
   * y no se ve por ningún camino, como en la base (`user_page_level`, `workspaces_select`).
   */
  readonly deletedProjects = new Map<string, { at: string; by: string; purged?: { at: string; by: string } }>();

  /**
   * La carpeta de cada proyecto en la papelera de Drive (P.14, entrega 2, versión 10): pedida, confirmada y, si se
   * restauró sin ella, cuándo. Las pruebas la ponen como lo haría el portero.
   */
  readonly projectDrive = new Map<string, { requested_at: string; trashed_at: string | null; missing_at: string | null }>();

  /** Prende la carpeta de un proyecto en la papelera de Drive: la base en la versión 10. */
  enableProjectDrive(): void {
    this.enableProjectStates();
    this.settings = { ...this.settings!, schemaVersion: Math.max(this.settings!.schemaVersion, PROJECT_DRIVE_SCHEMA_VERSION) };
  }

  /** Prende *Delete forever* (P.14, entrega 3): la base en la versión 23. */
  enableProjectPurge(): void {
    this.enableProjectDrive();
    this.settings = { ...this.settings!, schemaVersion: Math.max(this.settings!.schemaVersion, PROJECT_PURGE_SCHEMA_VERSION) };
  }

  /** Los favoritos de cada usuario (`project_favorites`): `usuario|proyecto`. */
  readonly favorites = new Set<string>();

  /** Prende los favoritos: la base en la versión 30 (`project_favorites`). */
  enableProjectFavorites(): void {
    this.enableProjectColor();
    this.settings = { ...this.settings!, schemaVersion: Math.max(this.settings!.schemaVersion, PROJECT_FAVORITES_SCHEMA_VERSION) };
  }

  /** Prende el color de los proyectos: la base en la versión 27 (`workspaces.color`). */
  enableProjectColor(): void {
    this.enableProjectPurge();
    this.settings = { ...this.settings!, schemaVersion: Math.max(this.settings!.schemaVersion, PROJECT_COLOR_SCHEMA_VERSION) };
  }

  // --- Share scenes (20261118120000_compartir_escenas.sql, Docs/Doc_Compartir_Escenas.md) ---------------------------
  /**
   * Mutantes de *Share scenes* para las pruebas: cada nombre saca un chequeo de seguridad de las tres funciones, y alguna
   * prueba de `src/ui/shareScenes.test.tsx` tiene que fallar con él (la lista, en `SCENE_SHARE_MUTANTS`).
   */
  readonly sceneShareMutants = new Set<SceneShareMutant>();
  /**
   * Los permisos que sacó *Share scenes* (como `unshare` en la base: la fila queda con `revoked_at`). Fuera de `grants`,
   * que tiene solo los vivos; al volver a compartir, la fila vuelve con el mismo id.
   */
  readonly revokedGrants: (FakeServer['grants'][number] & { revoked_at: string; revoked_by: string })[] = [];

  /** Los vendors (`scene_vendors`, con sus correos y escenas adentro). */
  readonly vendors: FakeVendor[] = [];
  /** Mutantes de los vendors (`VENDOR_MUTANTS`). */
  readonly vendorMutants = new Set<VendorMutant>();
  /** Solo para el mutante `flagRevoke`: las casillas de permisos revocados («persona:proyecto»). */
  readonly revokedFlags = new Set<string>();

  /** Prende los vendors y *Can share scenes*: la base en la versión 31. Después de `enableClean`. */
  enableVendors(): void {
    this.enableSceneShares();
    this.settings = { ...this.settings!, schemaVersion: Math.max(this.settings!.schemaVersion, VENDORS_SCHEMA_VERSION) };
  }

  /** Mutantes del equipo de un vendor y sus artistas (`ARTIST_MUTANTS`). */
  readonly artistMutants = new Set<ArtistMutant>();

  /** Prende el equipo de un vendor y los artistas: la base en la versión 32. Después de `enableClean`. */
  enableVendorTeam(): void {
    this.enableVendors();
    this.settings = { ...this.settings!, schemaVersion: Math.max(this.settings!.schemaVersion, VENDOR_TEAM_SCHEMA_VERSION) };
  }

  /** `scene_links`: las relaciones escena ↔ página que publicó la app de quien edita el proyecto (base 33, D857). */
  readonly sceneLinks: FakeSceneLink[] = [];
  /** Mutantes de las secciones y de lo relacionado (`SCENE_LINK_MUTANTS`). */
  readonly sceneLinkMutants = new Set<SceneLinkMutant>();

  /** Prende las secciones y lo relacionado con las escenas de un vendor: la base en la versión 33. Después de `enableClean`. */
  enableSceneLinks(): void {
    this.enableVendorTeam();
    this.settings = { ...this.settings!, schemaVersion: Math.max(this.settings!.schemaVersion, SCENE_LINKS_SCHEMA_VERSION) };
  }

  /** Prende los links a páginas integradas para quien solo lee: la base en la versión 34 (D858). Después de `enableClean`. */
  enableMergedLinks(): void {
    this.enableSceneLinks();
    this.settings = { ...this.settings!, schemaVersion: Math.max(this.settings!.schemaVersion, MERGED_LINKS_SCHEMA_VERSION) };
  }

  /** Si la base tiene las secciones y lo relacionado (versión 33). */
  sceneLinksOn(): boolean {
    return (this.settings?.schemaVersion ?? 0) >= SCENE_LINKS_SCHEMA_VERSION;
  }

  /** Prende *Share scenes*: la base en la versión 28. Llamarlo después de los otros `enable` (y de `enableClean`). */
  enableSceneShares(): void {
    this.settings = {
      ...(this.settings ?? { generation: 1, minAppVersion: null, schemaVersion: 1, mediaUrl: null }),
      schemaVersion: Math.max(this.settings?.schemaVersion ?? 1, SCENE_SHARES_SCHEMA_VERSION),
    };
  }

  /** `private.user_can_share_page`: 4 sobre la página, miembro activo que no es invitado, y dueño o admin o creador. */
  userCanSharePage(uid: string, pageId: string): boolean {
    const role = this.role(uid);
    const page = this.pages.get(pageId);
    if (!role || role === 'guest' || !page) return false;
    return this.pageLevel(uid, pageId) >= 4 && (role === 'owner' || role === 'admin' || this.projects.get(page.workspace_id)?.owner_id === uid);
  }

  /** Prende archivar y borrar proyectos: la base en la versión 9. */
  enableProjectStates(): void {
    this.settings = {
      ...(this.settings ?? { generation: 1, minAppVersion: null, schemaVersion: 1, mediaUrl: null }),
      schemaVersion: Math.max(this.settings?.schemaVersion ?? 1, PROJECT_STATES_SCHEMA_VERSION),
    };
  }

  projectDeleted(projectId: string | undefined): boolean {
    return !!projectId && this.deletedProjects.has(projectId);
  }

  /** La página es de un proyecto borrado. */
  pageInDeletedProject(pageId: string): boolean {
    return this.projectDeleted(this.pages.get(pageId)?.workspace_id);
  }

  /** `private.can_manage_project` (sin mirar el borrado). Sin las reglas del equipo, solo el dueño. */
  canManageProject(uid: string, projectId: string): boolean {
    if (!this.team) return uid === this.ownerId;
    const role = this.role(uid);
    return (
      this.projectLevel(uid, projectId, true) >= 4 &&
      (role === 'owner' || role === 'admin' || this.projects.get(projectId)?.owner_id === uid)
    );
  }

  /** Lo veía (sin mirar el borrado). Sin las reglas del equipo, todos. */
  couldViewProject(uid: string, projectId: string): boolean {
    if (!this.projects.has(projectId)) return false;
    return !this.team || this.canViewProject(uid, projectId, true);
  }

  /** Prende los comentarios: la base en la versión 5 (y las reglas del equipo, que la versión 5 incluye). */
  enableComments(): void {
    this.enableTeam();
    this.settings = { ...this.settings!, schemaVersion: 5 };
  }

  /** Prende los comentarios importados: la base en la versión 8 (`import_comment`). */
  enableImportedComments(): void {
    this.enableComments();
    this.importCommentsEnabled = true;
    this.settings = { ...this.settings!, schemaVersion: 8 };
  }

  /** Prende las menciones: la base en la versión 15, con `list_comments` (y las reglas del equipo). */
  enableMentions(): void {
    this.enableImportedComments();
    this.listCommentsEnabled = true;
    this.mentionsEnabled = true;
    this.settings = { ...this.settings!, schemaVersion: MENTIONS_SCHEMA_VERSION };
  }

  /** La entrega 2 de las menciones (ME2): la base en la versión 16. */
  enableMentionSharing(): void {
    this.enableMentions();
    this.mentionSharingEnabled = true;
    this.settings = { ...this.settings!, schemaVersion: 16 };
  }

  /** `private.page_in_trash`: ella o una de arriba en la papelera. */
  pageInTrash(pageId: string): boolean {
    const seen = new Set<string>();
    for (let cur: string | null = pageId; cur && !seen.has(cur); cur = this.pages.get(cur)?.parent_id ?? null) {
      seen.add(cur);
      if (this.pages.get(cur)?.deleted_at) return true;
    }
    return false;
  }

  /** `private.mention_allowed` (Docs/Doc_Menciones.md, sección 4). */
  mentionAllowed(pageId: string, caller: string, target: string): boolean {
    const cr = this.role(caller);
    const tr = this.role(target);
    if (!target || target === caller || !cr || !tr || this.pageLevel(target, pageId) < 1) return false;
    if (cr === 'owner' || cr === 'admin' || (cr !== 'guest' && tr !== 'guest')) return true;
    for (const c of this.comments.values()) {
      if (c.page_id === pageId && !c.deleted_at && [c.author_id, c.resolved_by, c.imported_by].includes(target)) return true;
    }
    return (
      cr === 'guest' &&
      (this.grants.some((g) => g.user_id === caller && g.granted_by === target) ||
        this.invitations.some((i) => i.used_by === caller && i.invited_by === target))
    );
  }

  /** Una hora del servidor que siempre avanza (para el orden de los comentarios). */
  commentNow(): string {
    return new Date(Date.UTC(2026, 8, 30, 12) + ++this.commentClock * 1000).toISOString();
  }

  /**
   * Una transacción que comenta y **todavía no confirmó**: en Postgres la fila lleva la hora en que la transacción
   * empezó (`now()`) y nadie la ve hasta que confirma. Toma su hora ahora y devuelve cómo confirmarla; lo que cambie
   * en el medio queda con horas posteriores, así que la fila aparece con un `updated_at` anterior a lo ya bajado.
   * `seconds`: cuánto corre además el reloj de la base (lo que tarda la transacción).
   */
  beginComment(c: { id: string; pageId: string; body: string; authorId: string; threadId?: string | null }, seconds = 0): () => void {
    const at = this.commentNow();
    this.commentClock += seconds;
    return () => {
      this.comments.set(c.id, {
        id: c.id, page_id: c.pageId, block_id: null, thread_id: c.threadId ?? null, body: c.body, author_id: c.authorId,
        created_at: at, updated_at: at, edited_at: null, resolved_at: null, resolved_by: null, deleted_at: null, deleted_by: null,
      });
    };
  }

  /** Pierde la respuesta de una función de archivos si se pidió. */
  lostMediaResponse(name: string): void {
    if (this.loseMediaResponse.delete(name)) throw new RemoteError('Failed to fetch', false, undefined, true);
  }

  /**
   * Prende la papelera de archivos: portero, reglas del equipo y la base en la versión 6
   * (supabase/migrations/20260930180000_papelera_archivos.sql), con el borrado automático apagado.
   */
  enableTrash(): void {
    this.enableTeam();
    this.settings = { ...this.settings!, schemaVersion: 6, mediaUrl: PORTERO_URL, autoPurgeFiles: false };
  }

  /** El peso de los proyectos (P.7): base en la versión 7, con la papelera, y `project_sizes` sin filas. */
  enableSizes(rows: ProjectSizeRow[] = []): void {
    this.enableTrash();
    this.settings = { ...this.settings!, schemaVersion: 7 };
    this.sizes = rows;
  }

  /** `private.page_alive`: la página existe y ni ella ni ninguna de arriba está en la papelera de páginas. */
  pageAlive(pageId: string): boolean {
    // Una página de un proyecto borrado no está viva (P.14): sus archivos entran a la papelera.
    if (this.pageInDeletedProject(pageId)) return false;
    const seen = new Set<string>();
    for (let cur: string | null = pageId; cur && !seen.has(cur); ) {
      seen.add(cur);
      const page = this.pages.get(cur);
      if (!page || page.deleted_at) return false;
      cur = page.parent_id;
    }
    return true;
  }

  /**
   * `private.refresh_file_trash`: entra a la papelera (con la hora de ahora) si ninguna página viva lo usa y
   * sale si alguna lo usa. Uno con `purged_at` no cambia más.
   */
  refreshFileTrash(fileId: string): void {
    const f = this.mediaFiles.get(fileId);
    if (!f || f.purged_at) return;
    const used = [...this.pageFiles, ...this.foreignPageFiles].some(
      (k) => k.endsWith(`:${fileId}`) && this.pageAlive(k.slice(0, k.indexOf(':'))),
    );
    if (used) f.trashed_at = null;
    else if (!f.trashed_at) f.trashed_at = new Date().toISOString();
  }

  /** Si lo usa una página que está en la papelera de páginas (ella o una de arriba), y su título. */
  trashedPageUse(fileId: string): { in_trashed_page: boolean; trashed_page_title: string | null } {
    for (const k of this.pageFiles) {
      if (!k.endsWith(`:${fileId}`)) continue;
      const pageId = k.slice(0, k.indexOf(':'));
      if (this.pages.has(pageId) && !this.pageAlive(pageId)) {
        return { in_trashed_page: true, trashed_page_title: this.pages.get(pageId)!.title };
      }
    }
    return { in_trashed_page: false, trashed_page_title: null };
  }

  /** Los triggers de `pages`: una página entra, sale o se mueve de la papelera de páginas. */
  refreshAllFileTrash(): void {
    for (const id of this.mediaFiles.keys()) this.refreshFileTrash(id);
  }

  /** `private.can_see_file_trash`. Sin las reglas del equipo, solo el dueño. Nunca un invitado (privacidad de lo borrado). */
  canSeeFileTrash(uid: string, projectId: string): boolean {
    if (!this.team) return uid === this.ownerId;
    const role = this.role(uid);
    if (role === 'guest') return false;
    return this.projectLevel(uid, projectId) >= 4 || ((role === 'owner' || role === 'admin') && this.projectLevel(uid, projectId) >= 1);
  }

  /** `private.can_purge_files`. Sin las reglas del equipo, solo el dueño. */
  canPurgeFiles(uid: string, projectId: string): boolean {
    if (!this.team) return uid === this.ownerId;
    const role = this.role(uid);
    return (role === 'owner' || role === 'admin') && this.projectLevel(uid, projectId) >= 1;
  }

  /**
   * Desde qué versión mínima `purge_file` rechaza un pedido sin versión (`private.require_file_trash_version`).
   * `null`: una base sin esa migración, que no mira la versión.
   */
  trashVersionSince: number | null = TRASH_VERSION_SINCE;

  /**
   * `purge_file`, como lo llama el portero con la sesión de la persona. `appVersion`: la versión que el portero le
   * pasa en el header `x-shotdocs-version` (`null`: no la pasa). Con versión, se compara con la mínima; sin versión,
   * pasa salvo con una mínima de `trashVersionSince` o más. El permiso y el estado del archivo van antes, y pedir de
   * nuevo lo ya pedido no pasa por la versión.
   */
  purgeFile(uid: string, fileId: string, appVersion: string | null = null): void {
    const f = this.mediaFiles.get(fileId);
    if (!f) throw fileNotFound();
    if (!this.canPurgeFiles(uid, f.project_id)) throw new RemoteError('not_allowed', true, '42501');
    if (!f.trashed_at) throw new RemoteError('file_not_trashed', true, 'P0001');
    if (!f.purged_at && this.fileInDeletedProject(fileId)) throw new RemoteError('file_in_deleted_project', true, 'P0001');
    if (!f.purged_at && !this.trashVersionAllowed(appVersion)) throw new RemoteError('app_outdated', false, 'P0001');
    f.purged_at ??= new Date().toISOString();
  }

  /** `private.require_file_trash_version`: ¿este pedido puede mandar un archivo a la papelera de Drive? */
  private trashVersionAllowed(appVersion: string | null): boolean {
    const min = this.settings?.minAppVersion;
    if (this.trashVersionSince === null || min == null) return true;
    const version = appVersion?.trim() || null;
    if (version === null) return min < this.trashVersionSince;
    return /^\d{1,4}(\.\d{1,3})?$/.test(version) && Number(version) >= min;
  }

  /** `private.file_in_deleted_project` (P.14): lo usa una página de un proyecto borrado. */
  fileInDeletedProject(fileId: string): boolean {
    return [...this.pageFiles, ...this.foreignPageFiles].some(
      (k) => k.endsWith(`:${fileId}`) && this.pageInDeletedProject(k.slice(0, k.indexOf(':'))),
    );
  }

  /** Prende el portero y la base con archivos (versión 3). */
  enableMedia(): void {
    this.settings = { ...(this.settings ?? { generation: 1, minAppVersion: null, schemaVersion: 1, mediaUrl: null }), schemaVersion: 3, mediaUrl: PORTERO_URL };
  }

  /** Una copia de seguridad: todo lo que hay en la base en este momento. */
  backup(): () => void {
    const pages = new Map([...this.pages].map(([id, p]) => [id, { ...p }]));
    const updates = new Map([...this.updates].map(([id, list]) => [id, list.map((u) => ({ ...u }))]));
    const projects = new Map([...this.projects].map(([id, p]) => [id, { ...p }]));
    const files = new Map(this.files);
    const mediaFiles = new Map([...this.mediaFiles].map(([id, f]) => [id, { ...f }]));
    const pageFiles = new Set(this.pageFiles);
    const thumbs = new Map(this.thumbs);
    const comments = new Map([...this.comments].map(([id, c]) => [id, { ...c }]));
    /** Restaura la copia y sube la generación, como scripts/restore.sh del repo de copias. */
    return () => {
      this.comments.clear();
      for (const [id, c] of comments) this.comments.set(id, { ...c });
      this.pages.clear();
      for (const [id, p] of pages) this.pages.set(id, { ...p });
      this.updates.clear();
      for (const [id, list] of updates) this.updates.set(id, list.map((u) => ({ ...u })));
      this.projects.clear();
      for (const [id, p] of projects) this.projects.set(id, { ...p });
      this.files.clear();
      for (const [path, f] of files) this.files.set(path, f);
      this.mediaFiles.clear();
      for (const [id, f] of mediaFiles) this.mediaFiles.set(id, { ...f });
      this.pageFiles.clear();
      for (const k of pageFiles) this.pageFiles.add(k);
      this.thumbs.clear();
      for (const [id, t] of thumbs) this.thumbs.set(id, t);
      // Como scripts/restore.sh: un valor que no se usó nunca, aunque la copia traiga uno viejo.
      if (this.settings) this.settings = { ...this.settings, generation: ++FakeServer.generations };
      // Como tiene que hacer el script de restaurar desde la privacidad de lo borrado (requisito para prender el
      // interruptor): sin bases, y las que vengan tienen que llegar a lo restaurado. Sin el script (`keepCleanBases`),
      // las bases quedan y la vigencia mira el id de su fila final.
      if (!this.keepCleanBasesOnRestore) {
        this.cleanBases.clear();
        this.cleanMeta.clear();
        for (const p of this.pages.values()) this.meta(p.id).reset = p.update_seq;
      }
      // Como tiene que hacer el script de restaurar antes de prender los snapshots (Docs/Doc_Compactar.md, sección 9):
      // `page_snapshots` vacía, `snapshot_seq` en 0 y la época de contenido que nunca vuelve atrás (la de hoy se queda).
      // Empieza por anularlas todas (D142, entrega 3): la época de cada página con una cadena válida sube.
      if (!this.keepSnapshotsOnRestore) {
        for (const sn of [...this.snapshots]) {
          if (sn.invalidAt === null) this.invalidateChain(sn.pageId, sn.chainId, 'restore');
        }
        this.snapshots.splice(0);
        this.compaction.clear();
        for (const m of this.snapshotMeta.values()) m.seq = 0;
      }
    };
  }

  /** Restaurar sin el paso del script que vacía las bases (para probar la vigencia por el id de la fila final). */
  keepCleanBasesOnRestore = false;

  check(): void {
    if (!this.online) throw new RemoteError('Failed to fetch', false, undefined, true);
  }

  /** Prende las reglas del equipo: base en la versión 4, con el dueño como `owner`. */
  enableTeam(): void {
    this.team = true;
    this.settings = { ...(this.settings ?? { generation: 1, minAppVersion: null, mediaUrl: null, schemaVersion: 1 }), schemaVersion: 4 };
    if (!this.members.has(this.ownerId)) this.members.set(this.ownerId, { email: 'owner@test', role: 'owner', removed_at: null });
  }

  /** Suma un miembro activo (como si hubiera entrado con una invitación). */
  addMember(userId: string, role: Role, email = `${userId}@test`): void {
    this.members.set(userId, { email, role, removed_at: null });
  }

  /** Da o cambia un permiso (como `share`). */
  grant(userId: string, target: { projectId: string } | { pageId: string }, level: GrantLevel): string {
    const project = 'projectId' in target ? target.projectId : null;
    const page = 'pageId' in target ? target.pageId : null;
    const found = this.grants.find((g) => g.user_id === userId && g.project_id === project && g.page_id === page);
    if (found) {
      // Otro camino que cambia el nivel le saca el vendor (`grants_vendor_guard`).
      if (found.level !== level && !this.vendorMutants.has('guardLevel')) found.vendor_id = null;
      found.level = level;
      return found.id;
    }
    const id = crypto.randomUUID();
    this.grants.push({ id, user_id: userId, project_id: project, page_id: page, level });
    return id;
  }

  /** `private.workspace_role`: el rol activo, o `null`. */
  role(uid: string): Role | null {
    const m = this.members.get(uid);
    return m && !m.removed_at ? m.role : null;
  }

  /** `private.page_level`. */
  pageLevel(uid: string, pageId: string, ignoreDeleted = false): number {
    if (!this.role(uid)) return 0;
    const page = this.pages.get(pageId);
    if (!page) return 0;
    if (!ignoreDeleted && this.projectDeleted(page.workspace_id)) return 0;
    const chain = new Set<string>();
    for (let cur: string | null = pageId; cur && !chain.has(cur); cur = this.pages.get(cur)?.parent_id ?? null) chain.add(cur);
    let level = this.projects.get(page.workspace_id)?.owner_id === uid ? 4 : 0;
    for (const g of this.grants) {
      if (g.user_id !== uid) continue;
      // Un permiso de página relacionada (`grants.related`) cuenta solo en esa página, nunca por herencia.
      if (g.related && g.page_id !== pageId && !this.sceneLinkMutants.has('relatedOwnPage')) continue;
      if (g.project_id === page.workspace_id || (g.page_id && chain.has(g.page_id))) level = Math.max(level, levelValue(g.level));
    }
    // La papelera de páginas (20261009120000_papelera_lectores.sql): en la papelera (ella o una de arriba) solo
    // quien puede editar y no es invitado. Como `user_page_level_any`, `ignoreDeleted` no la mira.
    if (!ignoreDeleted && level > 0 && (level < 3 || this.role(uid) === 'guest')) {
      for (const id of chain) if (this.pages.get(id)?.deleted_at) return 0;
    }
    return level;
  }

  /** `private.project_level`. */
  projectLevel(uid: string, projectId: string, ignoreDeleted = false): number {
    if (!this.role(uid)) return 0;
    if (!ignoreDeleted && this.projectDeleted(projectId)) return 0;
    let level = this.projects.get(projectId)?.owner_id === uid ? 4 : 0;
    for (const g of this.grants) {
      if (g.user_id === uid && g.project_id === projectId) level = Math.max(level, levelValue(g.level));
    }
    return level;
  }

  /** `private.can_create_page`. */
  canCreatePage(uid: string, projectId: string, parentId: string | null): boolean {
    if (!parentId) return this.projectLevel(uid, projectId) >= 4;
    return this.pageLevel(uid, parentId) >= 4 && this.pages.get(parentId)?.workspace_id === projectId;
  }

  /** `private.can_view_project_row`. */
  canViewProject(uid: string, projectId: string, ignoreDeleted = false): boolean {
    if (!this.role(uid)) return false;
    if (!ignoreDeleted && this.projectDeleted(projectId)) return false;
    if (this.projects.get(projectId)?.owner_id === uid || this.projectLevel(uid, projectId, ignoreDeleted) >= 1) return true;
    return this.grants.some((g) => g.user_id === uid && g.page_id && this.pages.get(g.page_id)?.workspace_id === projectId);
  }

  /**
   * `remove_member`: pone `removed_at`, no borra nada, y pasa cada proyecto compartido a un dueño o admin
   * con permiso sobre el proyecto entero (gana `edit_pages`). Compartido solo por páginas: sin heredero.
   */
  removeMember(uid: string): { transferred: number; withoutHeir: number } {
    const m = this.members.get(uid);
    if (!m || m.removed_at) return { transferred: 0, withoutHeir: 0 };
    m.removed_at = new Date().toISOString();
    let transferred = 0;
    let withoutHeir = 0;
    const rank = { view: 1, comment: 2, edit: 3, edit_pages: 4 } as Record<string, number>;
    for (const p of this.projects.values()) {
      if (p.owner_id !== uid) continue;
      const others = this.grants.filter(
        (g) => g.user_id !== uid && (g.project_id === p.id || (g.page_id && this.pages.get(g.page_id)?.workspace_id === p.id)),
      );
      if (others.length === 0) continue;
      const heir = others
        .filter((g) => g.project_id === p.id && (this.role(g.user_id) === 'owner' || this.role(g.user_id) === 'admin'))
        .sort((a, b) => (rank[b.level] ?? 0) - (rank[a.level] ?? 0))[0];
      if (heir) {
        p.owner_id = heir.user_id;
        transferred++;
      } else withoutHeir++;
    }
    return { transferred, withoutHeir };
  }
}

export const PORTERO_URL = 'https://portero.test';

/** El usuario de un pedido al portero en memoria (`Bearer token:<usuario>`; si no, el dueño). */
function porteroUser(server: FakeServer, headers: Headers): string {
  return /^Bearer token:(.+)$/.exec(headers.get('Authorization') ?? '')?.[1] ?? server.ownerId;
}

interface FakeUpload {
  file: string;
  size: number;
  data: Uint8Array;
  received: number;
  done?: { id: string; name: string; mimeType: string; size: number };
  /** Subida de un portero anterior al paso 6 (ver `FakePortero.legacy`). */
  legacy?: boolean;
  /** La abrió un link (entrega 2b): solo ese token la sigue. */
  link?: string;
}

/**
 * El portero en memoria, con las mismas respuestas que portero/src/core.ts para los archivos de la app:
 * `POST /upload` con `file` (pregunta a la base si existe y si ya está en Drive), `PUT /upload/<id>` por
 * partes (o `bytes *\/total` para preguntar cuánto llegó), y `POST /pass` con `file`.
 */
export class FakePortero {
  readonly uploads = new Map<string, FakeUpload>();
  /** Lo que llegó a Drive: id de Drive → contenido y carpeta. */
  readonly drive = new Map<string, { file: string; data: Uint8Array; folder: string; name: string }>();
  readonly calls: { method: string; path: string; range?: string; body?: Record<string, unknown> }[] = [];
  /** Después de esta cantidad de partes, se corta la red (todas las partes fallan). */
  cutAfterParts: number | null = null;
  /** La base no se entera al terminar (`set_file_drive` falla por red): responde `linked: false`. */
  failLink = false;
  /** Responde 403 a las subidas, como si la persona no pudiera editar la página. */
  forbid = false;
  /** Los pedidos de subida nunca contestan (sin error de red) hasta que se abortan. */
  hang = false;
  /** El Drive del dueño no está conectado: las subidas responden 409 `drive_not_connected`. */
  disconnected = false;
  /**
   * Lo que pasa mientras sale una parte (pruebas del vigilante): la prueba avisa con `sent` cuántos bytes
   * van saliendo y la parte recién le llega al portero cuando la promesa se resuelve. Una promesa que nunca
   * se resuelve es una parte colgada. Sin esto, la parte sale entera al instante.
   */
  partDelay: ((part: { uploadId: string; size: number; sent: (bytes: number) => void }) => Promise<void>) | null = null;
  /** La parte le llega al portero (y a Drive) pero la respuesta nunca vuelve. */
  loseAnswer = false;
  /** La base apunta a otro archivo de Drive (409 que no se arregla solo). */
  conflict = false;
  /** La versión de la app que dijo cada `POST /trash` (`null`: no la dijo, como una app anterior). */
  readonly trashVersions: (string | null)[] = [];
  /** `false`: un portero anterior, que no le pasa a la base la versión de la app ni conoce su rechazo. */
  forwardsAppVersion = true;
  /**
   * Un portero anterior al paso 6: ignora `file`, sube igual, responde `done` sin `linked` y no le avisa a
   * la base.
   */
  legacy = false;
  /** Responde `linked: true` pero la base no quedó con el id de Drive. */
  lieLinked = false;
  /** Los archivos de Drive que `/trash` mandó a la papelera de Drive (nunca se borra nada). */
  readonly driveTrash = new Set<string>();
  /** Archivos de la app para los que Drive falla al mandarlos a la papelera (502, sin confirmar). */
  readonly failTrash = new Set<string>();
  /** El Drive del dueño no está conectado: `/trash` responde 503 con `code: 'drive_not_connected'`. */
  driveDisconnected = false;
  /** Lo que dice que entiende (`/drive/status`): el de la entrega 0 de P.10. Vacío: un portero anterior. */
  features: string[] = ['verify', 'known', 'offline', 'codes'];
  /** `/verify` no contesta (se cortó la red justo ahí). */
  failVerify = false;
  /** Lo que pasa mientras `/verify` pregunta (una carrera con el dispositivo). */
  beforeVerify: (() => unknown) | null = null;
  /** Drive no da el MD5 en `/verify` (pasa con algunos archivos). */
  noMd5 = false;
  /** El portero no encuentra nada por la marca (lo que subió se perdió del todo): `only: 'known'` responde `unknown`. */
  forgetMarks = false;
  /** Archivos que la persona ya no puede ver (`not_found`): un permiso quitado. */
  readonly hidden = new Set<string>();
  /** Pases (ids de Drive) que la próxima vez responden como vencidos. */
  readonly expiredPasses = new Set<string>();
  /** Sin `?offline=1`, las partes salen de este largo como mucho (la caché del arranque del portero). */
  shortParts = 0;
  /** No hace caso del `Range` (un portero muy viejo): siempre el archivo entero. */
  ignoreRanges = false;
  /** Un portero anterior a la entrega 0 de P.10: no conoce `?offline=1` (la caché del arranque corta igual). */
  oldOffline = false;
  private parts = 0;
  private next = 1;

  constructor(private readonly server: FakeServer) {}

  readonly fetch = async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input));
    const method = init.method ?? 'GET';
    const headers = new Headers(init.headers);
    const range = headers.get('Content-Range') ?? undefined;
    const body = typeof init.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined;
    this.calls.push({ method, path: url.pathname, range, body });
    if (!this.server.online) throw new TypeError('Failed to fetch');
    // Un link público (portero/src/core.ts): lo de ver y, desde la entrega 2b, subir lo que registró él (cada parte vuelve
    // a preguntar). Nunca carpetas, la papelera ni lo del dueño.
    const linkToken = headers.get('x-shotdocs-link');
    if (linkToken !== null) {
      const denied = this.linkDenied(method, url.pathname, linkToken, body, range);
      if (denied) return denied;
    }
    if (this.disconnected && url.pathname.startsWith('/upload')) {
      return json({ error: 'Google Drive is not connected.', code: 'drive_not_connected' }, 409);
    }
    if (this.hang && url.pathname.startsWith('/upload')) {
      return new Promise<Response>((_, reject) =>
        init.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true }),
      );
    }

    if (method === 'POST' && url.pathname === '/upload' && this.legacy) {
      const uploadId = `up-${this.next++}`;
      const size = Number(body?.size);
      this.uploads.set(uploadId, { file: String(body?.file ?? ''), size, data: new Uint8Array(size), received: 0, legacy: true });
      return json({ uploadId });
    }
    if (method === 'POST' && url.pathname === '/upload') {
      const id = String(body?.file ?? '');
      const media = this.server.mediaFiles.get(id);
      if (!media) return json({ error: 'This file does not exist or you cannot see it.' }, 404);
      if (this.forbid) return json({ error: 'You cannot add files to this page.' }, 403);
      if (this.conflict) {
        return json({ error: 'This file is registered with a different Drive file: ask the workspace owner.' }, 409);
      }
      if (typeof body?.day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(body.day)) return json({ error: 'The day must look like 2026-09-30.' }, 400);
      if (Number(body.size) !== media.size) return json({ error: 'The size does not match the file.' }, 400);
      if (media.drive_id) {
        return json({ status: 'done', file: { id: media.drive_id, name: media.name, mimeType: media.mime, size: media.size } });
      }
      // Ya está en Drive pero la base no se enteró (o, desde la entrega 2 de P.10, el portero lo encuentra por su
      // marca `sdFile`, fuera de la papelera de Drive y con el mismo peso): se le avisa ahora.
      const stored = this.forgetMarks
        ? undefined
        : [...this.drive].find(([driveId, d]) => d.file === id && d.data.length === media.size && !this.driveTrash.has(driveId));
      if (stored) {
        const linked = this.link(id, stored[0], linkToken);
        return json({ status: 'done', file: { id: stored[0], name: media.name, mimeType: media.mime, size: media.size }, linked });
      }
      // `only: 'known'`: el portero no lo recuerda ni lo encuentra; no abre nada.
      if (body?.only === 'known') return json({ status: 'unknown' });
      const uploadId = `up-${this.next++}`;
      this.uploads.set(uploadId, { file: id, size: media.size, data: new Uint8Array(media.size), received: 0, ...(linkToken ? { link: linkToken } : {}) });
      return json({ uploadId, folder: `LGA_ShotDocs/${this.server.projects.get(media.project_id)?.name}/${body.day}` });
    }
    const uploadId = /^\/upload\/(.+)$/.exec(url.pathname)?.[1];
    if (method === 'PUT' && uploadId) {
      const up = this.uploads.get(uploadId);
      if (!up) return json({ error: 'This upload does not exist anymore: start it again.' }, 404);
      if (up.done && up.legacy) return json({ status: 'done', file: up.done });
      if (up.done) return json({ status: 'done', file: up.done, linked: this.link(up.file, up.done.id, linkToken) });
      const part = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(range ?? '');
      if (part && init.body instanceof Blob) {
        if (this.cutAfterParts !== null && this.parts >= this.cutAfterParts) throw new TypeError('Load failed');
        const start = Number(part[1]);
        if (start !== up.received) return json({ error: 'The part does not match the upload.' }, 400);
        const bytes = new Uint8Array(await init.body.arrayBuffer());
        up.data.set(bytes, start);
        up.received = start + bytes.byteLength;
        this.parts++;
      }
      if (up.received === up.size) {
        const media = this.server.mediaFiles.get(up.file)!;
        const driveId = `drive-${up.file.slice(0, 8)}-${this.drive.size + 1}`;
        up.done = { id: driveId, name: media.name, mimeType: media.mime, size: up.size };
        if (up.legacy) {
          // A `Media_Test`, sin la marca del archivo ni aviso a la base.
          this.drive.set(driveId, { file: '', data: up.data, folder: 'LGA_ShotDocs/Media_Test', name: media.name });
          return json({ status: 'done', file: up.done });
        }
        this.drive.set(driveId, { file: up.file, data: up.data, folder: `LGA_ShotDocs/${this.server.projects.get(media.project_id)?.name}`, name: media.name });
        return json({ status: 'done', file: up.done, linked: this.link(up.file, driveId, linkToken) });
      }
      return json({ status: 'incomplete', received: up.received });
    }
    if (method === 'POST' && url.pathname === '/trash') {
      // Como portero/src/core.ts (`trashFile`): `purge_file` con la sesión, recién ahí Drive, y al final
      // `media_purged`.
      const id = String(body?.file ?? '').toLowerCase();
      const uid = porteroUser(this.server, headers);
      if (this.driveDisconnected) {
        return json({ error: 'Google Drive is not connected yet.', code: 'drive_not_connected' }, 503);
      }
      // La versión de la app, del header o del cuerpo (`requestAppVersion` del portero); un portero anterior no la pasa.
      const said = headers.get('x-shotdocs-version') ?? (typeof body?.appVersion === 'string' ? body.appVersion : null);
      const version = !said?.trim() ? null : /^[0-9]{1,4}(\.[0-9]{1,3})?$/.test(said.trim()) ? said.trim() : 'invalid';
      this.trashVersions.push(version);
      try {
        this.server.purgeFile(uid, id, this.forwardsAppVersion ? version : null);
      } catch (err) {
        const message = err instanceof Error ? err.message : '';
        if (message === 'app_outdated') {
          // Un portero anterior no conoce este rechazo: contesta que la base no respondió bien.
          if (!this.forwardsAppVersion) return json({ error: 'The workspace did not answer (503).', code: 'db_error' }, 502);
          return json({ error: 'This workspace needs a newer version of the app. Reload the app to update it and try again.', code: 'app_outdated' }, 426);
        }
        if (message === 'not_allowed') {
          return json({ error: 'Only the owner or an admin of the workspace can send files to the Google Drive trash.' }, 403);
        }
        if (message === 'file_not_trashed') {
          return json({ error: 'A page still uses this file: it is not in the trash.', code: 'in_use' }, 409);
        }
        return json({ error: 'This file does not exist or you cannot see it.' }, 404);
      }
      const media = this.server.mediaFiles.get(id)!;
      if (media.drive_trashed_at) return json({ status: 'done', file: id, drive: media.drive_id ? 'trashed' : 'none' });
      if (this.failTrash.has(id)) return json({ error: 'Could not send the file to the Google Drive trash (500).' }, 502);
      let drive: 'trashed' | 'missing' | 'none' = 'none';
      if (media.drive_id) {
        drive = this.drive.has(media.drive_id) ? 'trashed' : 'missing';
        if (drive === 'trashed') this.driveTrash.add(media.drive_id);
      }
      media.drive_trashed_at = new Date().toISOString();
      return json({ status: 'done', file: id, drive });
    }
    if (method === 'GET' && url.pathname.startsWith('/m/')) {
      // El archivo con un pase (el pase de prueba es el id de Drive), entero o por partes (`Range`). Un pase en
      // `expiredPasses` responde como vencido.
      const driveId = decodeURIComponent(url.pathname.slice(3));
      if (this.expiredPasses.delete(driveId)) {
        return json({ error: 'This link expired: open the file again from the app.', code: 'pass_expired' }, 403);
      }
      const stored = this.drive.get(driveId);
      if (!stored) return json({ error: 'This file is not in Google Drive anymore.', code: 'drive_missing' }, 404);
      const mime = this.server.mediaFiles.get(stored.file)?.mime ?? 'application/octet-stream';
      const asked = /^bytes=(\d+)-(\d*)$/.exec(headers.get('Range') ?? '');
      if (asked && !this.ignoreRanges) {
        const start = Number(asked[1]);
        // Como la caché del arranque del portero sin `?offline=1`: una parte más corta que la pedida.
        const cap = this.shortParts && (this.oldOffline || url.searchParams.get('offline') !== '1') ? this.shortParts : Infinity;
        const end = Math.min(asked[2] ? Number(asked[2]) : stored.data.length - 1, stored.data.length - 1, start + cap - 1);
        if (start >= stored.data.length) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${stored.data.length}` } });
        return new Response(new Blob([stored.data.slice(start, end + 1) as BlobPart], { type: mime }), {
          status: 206,
          headers: { 'Content-Type': mime, 'Content-Range': `bytes ${start}-${end}/${stored.data.length}` },
        });
      }
      return new Response(new Blob([stored.data as BlobPart], { type: mime }), { status: 200, headers: { 'Content-Type': mime } });
    }
    if (method === 'POST' && url.pathname === '/pass') {
      const media = this.server.mediaFiles.get(String(body?.file ?? ''));
      if (!media || this.hidden.has(String(body?.file ?? ''))) {
        return json({ error: 'This file does not exist or you cannot see it.', code: 'not_found' }, 404);
      }
      // Como el portero: una carpeta (P.9) no se baja con un pase.
      if (media.mime === 'inode/directory') return json({ error: 'This is a folder: open it in the app to see its files.', code: 'is_folder' }, 409);
      if (!media.drive_id) return json({ error: 'This file has not finished uploading yet.', code: 'not_uploaded' }, 409);
      if (!this.drive.has(media.drive_id)) return json({ error: 'This file is not in Google Drive anymore.', code: 'drive_missing' }, 404);
      return json({ url: `${PORTERO_URL}/m/${media.drive_id}` });
    }
    if (method === 'GET' && url.pathname === '/drive/status') {
      return json({ connected: true, broken: null, email: null, isOwner: true, folder: null, picker: false, features: this.features });
    }
    if (method === 'POST' && url.pathname === '/verify') {
      if (this.failVerify) throw new TypeError('Failed to fetch');
      await this.beforeVerify?.();
      const results: Record<string, unknown> = {};
      for (const id of (body?.files as string[]) ?? []) {
        const media = this.server.mediaFiles.get(id);
        if (!media || this.hidden.has(id)) results[id] = { error: 'not found', code: 'not_found' };
        else if (!media.drive_id) results[id] = { error: 'not uploaded', code: 'not_uploaded' };
        else if (!this.drive.has(media.drive_id)) results[id] = { error: 'missing', code: 'drive_missing' };
        else {
          const d = this.drive.get(media.drive_id)!;
          results[id] = {
            driveId: media.drive_id,
            size: d.data.length,
            trashed: this.driveTrash.has(media.drive_id),
            marked: d.file === id,
            md5: this.noMd5 ? null : new Md5().update(d.data).digest(),
          };
        }
      }
      return json({ results });
    }
    return json({ error: 'Not found' }, 404);
  };

  /**
   * Las partes, como las manda la app (`PartSender`): avisa los bytes que salen y después hace el mismo
   * pedido que `fetch`.
   */
  readonly send: PartSender = async (input, init) => {
    const { signal } = init;
    // Lo que queda esperando se suelta cuando el pedido se aborta, como un pedido de verdad.
    const aborted = new Promise<never>((_, reject) => {
      const stop = () => reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
      if (signal?.aborted) stop();
      else signal?.addEventListener('abort', stop, { once: true });
    });
    aborted.catch(() => undefined);
    if (this.partDelay) {
      const uploadId = /\/upload\/(.+)$/.exec(new URL(input).pathname)?.[1] ?? '';
      await Promise.race([this.partDelay({ uploadId, size: init.body.size, sent: init.onSent }), aborted]);
    }
    init.onSent(init.body.size);
    const res = await this.fetch(input, { method: init.method, headers: init.headers, body: init.body, signal });
    if (this.loseAnswer) return aborted;
    return res;
  };

  /** Lo que el portero le contesta a un link antes de hacer nada (`null`: sigue como con una cuenta). */
  private linkDenied(method: string, path: string, token: string, body: Record<string, unknown> | undefined, range?: string): Response | null {
    const upload = method === 'POST' && path === '/upload';
    const part = method === 'PUT' && /^\/upload\/[^/]+$/.test(path);
    if (!upload && !part) {
      if (['POST /pass', 'POST /verify', 'POST /folder/list', 'GET /drive/status'].includes(`${method} ${path}`)) return null;
      return json({ error: 'This is not available through a link.', code: 'link_denied' }, 403);
    }
    if (part && path.startsWith('/upload/f.')) return json({ error: 'This is not available through a link.', code: 'link_denied' }, 403);
    const l = this.server.publicLinks.get(token);
    if (!l || this.server.linkPageLevel(l, l.pageId) === 0) return json({ error: 'This link does not work anymore.', code: 'link_not_found' }, 401);
    let file: string;
    if (upload) {
      if (body?.file === undefined) return json({ error: 'This is not available through a link.', code: 'link_denied' }, 403);
      file = String(body.file);
    } else {
      const up = this.uploads.get(path.slice('/upload/'.length));
      if (!up || up.link !== token) return json({ error: 'This upload does not exist anymore: start it again.' }, 404);
      // Preguntar cuánto llegó no manda nada: no vuelve a preguntarle a la base.
      if (!/^bytes \d+-\d+\/\d+$/.test(range ?? '')) return null;
      file = up.file;
    }
    const level = this.server.linkFileLevel(l, file);
    if (level < 1) return json({ error: 'This file does not exist or you cannot see it.', code: 'not_found' }, 404);
    if (level < 3) return json({ error: 'You cannot add files to this page.', code: 'not_allowed' }, 403);
    if (this.server.mediaFiles.get(file)?.plink_id !== l.id) {
      return json({ error: 'Only files added through this link can be uploaded with it.', code: 'not_mine' }, 403);
    }
    return null;
  }

  /** `set_file_drive` (o `plink_set_file_drive`, con un link), como lo llama el portero. */
  private link(file: string, driveId: string, linkToken: string | null = null): boolean {
    if (this.failLink) return false;
    if (this.lieLinked) return true;
    // Con un link, `plink_set_file_drive`: solo lo que registró él, con el link andando (si no, queda en Drive sin
    // confirmar).
    if (linkToken !== null) {
      const l = this.server.publicLinks.get(linkToken);
      if (!l || !this.server.linkOwnsFile(l, file)) return false;
    }
    const media = this.server.mediaFiles.get(file);
    if (media && !media.drive_id) {
      media.drive_id = driveId;
      media.uploaded_at = new Date().toISOString();
    }
    return true;
  }

  /** Vuelve a dejar pasar las partes. */
  reconnect(): void {
    this.cutAfterParts = null;
    this.parts = 0;
  }
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const ROLE_RANK: Record<Role, number> = { guest: 1, member: 2, admin: 3, owner: 4 };

/** Los errores de `register_file` y compañía (ver supabase/migrations/20260930150000_archivos.sql). */
const pageNotFound = () => new RemoteError('page_not_found', true, 'P0002');
const fileNotFound = () => new RemoteError('file_not_found', true, 'P0002');
// Los pedidos de acceso (P.30): las mismas horas y el mismo tope que la base.
const ACCESS_HOUR_MS = 3_600_000;
const ACCESS_DAY_MS = 24 * ACCESS_HOUR_MS;
/** `access_requests_pending` y decidir: los de 30 días (LF14; O2 de la auditoría de E2). */
export const ACCESS_REQUEST_DAYS_MS = 30 * ACCESS_DAY_MS;
/** De cada persona, cuántos pendientes muestra la lista de quien decide (B-2). */
const ACCESS_OPEN_PER_PERSON = 20;
/** Filas nuevas por persona y día, archivos y páginas juntos. */
export const ACCESS_REQUESTS_PER_DAY = 20;

export class FakeRemote
  implements
    Remote,
    MediaRemote,
    TeamRemote,
    CommentRemote,
    MentionsRemote,
    ProjectStatesRemote,
    HistoryRemote,
    NamedVersionsRemote,
    SnapshotsRemote,
    FilesBySizeRemote,
    SceneSharesRemote,
    SceneLinksRemote,
    MergedLinksRemote
{
  /** La sesión: por defecto, el dueño del workspace. */
  readonly userId: string;
  readonly email: string;

  /**
   * Si los pedidos llevan el header con la versión (`x-shotdocs-version`), como el cliente de la app desde v0.099
   * (`appVersionHeaders` en workspace.ts; sin versión, ninguno). `false`: una versión anterior.
   */
  versionHeader = true;

  constructor(
    readonly server: FakeServer,
    readonly appVersion = '',
    userId?: string,
    email?: string,
  ) {
    this.userId = userId ?? server.ownerId;
    this.email = (email ?? server.members.get(this.userId)?.email ?? `${this.userId}@test`).toLowerCase();
  }

  private get team(): boolean {
    return this.server.team;
  }

  private denied(message: string): RemoteError {
    return new RemoteError(message, true, '42501');
  }

  /** Como `private.app_version_allowed` de la base: con mínimo, una versión menor o ilegible no pasa. */
  private checkAppVersion(): void {
    const min = this.server.settings?.minAppVersion;
    if (min != null && !(/^\d{1,4}(\.\d{1,3})?$/.test(this.appVersion) && Number(this.appVersion) >= min)) {
      throw new RemoteError('app_outdated', true, 'P0001');
    }
  }

  /**
   * Como `private.require_write_version` de la base, al escribir el árbol o un comentario: con header, la versión contra
   * la mínima; sin header, se rechaza solo con una mínima de `writeVersionSince` o más. El rechazo es pasajero (503,
   * `app_outdated`): todas las versiones lo reintentan sin marcarlo como rechazado.
   */
  private checkWriteVersion(): void {
    const since = this.server.writeVersionSince;
    const min = this.server.settings?.minAppVersion;
    if (since == null || min == null) return;
    const allowed =
      this.versionHeader && this.appVersion !== ''
        ? /^\d{1,4}(\.\d{1,3})?$/.test(this.appVersion) && Number(this.appVersion) >= min
        : min < since;
    if (!allowed) throw new RemoteError('app_outdated', false, 'P0001');
  }

  /**
   * Los triggers de `grants`, `members` e `invitations` (`private.team_write_version`): justo antes de que una función del
   * equipo cree o cambie una fila, después de sus permisos. Lo que no escribe nada (repetir algo ya hecho) no pasa por
   * acá. Quien llama lo pone antes de cualquier cambio: en la base, el rechazo deshace todo el pedido.
   */
  private checkTeamWriteVersion(): void {
    if (this.server.teamWriteVersion) this.checkWriteVersion();
  }

  /** Como el cliente de verdad: los snapshots prendidos según los últimos ajustes leídos (`SupabaseRemote.snapshotsOn`). */
  private snapshotsOn = false;
  /** Como el cliente de verdad: cuándo vio que faltaba `pull_page_content`. */
  private pullContentMissingAt = 0;

  async fetchWorkspaceSettings(): Promise<WorkspaceSettings | null> {
    this.server.check();
    this.snapshotsOn = this.server.snapshotsOn();
    return this.server.settings && { ...this.server.settings };
  }

  async ensureWorkspace(): Promise<string | null> {
    this.server.check();
    if (!this.team) return this.server.workspaceId;
    const uid = this.userId;
    if (!this.server.role(uid)) return null;
    // Como la base (P.14): nunca uno borrado, y los archivados después de todos los demás.
    const byAge = [...this.server.projects.values()]
      .filter((p) => !this.server.projectDeleted(p.id))
      .sort((a, b) => (a.created_at < b.created_at ? -1 : 1));
    const steps = [
      (p: ProjectRow) => p.owner_id === uid,
      (p: ProjectRow) => this.server.grants.some((g) => g.user_id === uid && g.project_id === p.id),
      (p: ProjectRow) => this.server.canViewProject(uid, p.id),
    ];
    for (const archived of [false, true]) {
      for (const step of steps) {
        const found = byAge.find((p) => !!p.archived_at === archived && step(p));
        if (found) return found.id;
      }
    }
    return null;
  }

  async fetchTree(projectIds: string[], schemaVersion?: number | null, _known?: number): Promise<PageRow[]> {
    this.server.check();
    const ids = new Set(projectIds);
    // `clean_seq`, como pide la columna la app: con la versión 12 o más (y si la base la tiene).
    const clean = (schemaVersion ?? 0) >= CLEAN_SCHEMA_VERSION && (this.server.settings?.schemaVersion ?? 0) >= CLEAN_SCHEMA_VERSION;
    // `snapshot_seq` y `content_epoch`: con la versión 17 o más (y si la base las tiene).
    const snap = (schemaVersion ?? 0) >= SNAPSHOT_SCHEMA_VERSION && this.server.snapshotsMigrated();
    return [...this.server.pages.values()]
      .filter((p) => ids.has(p.workspace_id) && !this.server.projectDeleted(p.workspace_id))
      // `can_view_page_row`: el nivel de la página ya cuenta el del proyecto, el del dueño, los de arriba y la papelera.
      .filter((p) => !this.team || this.server.pageLevel(this.userId, p.id) >= 1)
      .map((p) => ({
        ...p,
        ...(clean ? { clean_seq: this.server.cleanMeta.get(p.id)?.seq ?? 0 } : {}),
        ...(snap ? { snapshot_seq: this.server.smeta(p.id).seq, content_epoch: this.server.smeta(p.id).epoch } : {}),
      }));
  }

  /** Las versiones de la base que pasó la app a `fetchProjects`, en orden. */
  readonly fetchProjectsVersions: (number | null | undefined)[] = [];

  async fetchProjects(schemaVersion?: number | null): Promise<ProjectRow[]> {
    this.server.check();
    this.fetchProjectsVersions.push(schemaVersion);
    // Como pide las columnas la app: `archived_at` solo con la versión 9 o más; las de Drive, con la 10.
    const withArchived = (schemaVersion ?? 0) >= PROJECT_STATES_SCHEMA_VERSION;
    const withDrive =
      (schemaVersion ?? 0) >= PROJECT_DRIVE_SCHEMA_VERSION && (this.server.settings?.schemaVersion ?? 0) >= PROJECT_DRIVE_SCHEMA_VERSION;
    // El color, con la 27.
    const withColor =
      (schemaVersion ?? 0) >= PROJECT_COLOR_SCHEMA_VERSION && (this.server.settings?.schemaVersion ?? 0) >= PROJECT_COLOR_SCHEMA_VERSION;
    // Los favoritos de la sesión, con la 30.
    const withFavorites =
      (schemaVersion ?? 0) >= PROJECT_FAVORITES_SCHEMA_VERSION &&
      (this.server.settings?.schemaVersion ?? 0) >= PROJECT_FAVORITES_SCHEMA_VERSION;
    // La columna calculada `vendor_team`, con la 32.
    const withVendorTeam =
      (schemaVersion ?? 0) >= VENDOR_TEAM_SCHEMA_VERSION && (this.server.settings?.schemaVersion ?? 0) >= VENDOR_TEAM_SCHEMA_VERSION;
    return [...this.server.projects.values()]
      .filter((p) => !this.server.projectDeleted(p.id))
      .filter((p) => !this.team || this.server.canViewProject(this.userId, p.id))
      .map(({ archived_at, drive_trash_requested_at: _r, drive_missing_at: _m, color, ...p }) => {
        const d = this.server.projectDrive.get(p.id);
        return {
          ...p,
          ...(withColor ? { color: color ?? null } : {}),
          ...(withFavorites ? { favorite: this.server.favorites.has(`${this.userId}|${p.id}`) } : {}),
          ...(withVendorTeam ? { vendor_team: !!this.vendorTeamOf(p.id) } : {}),
          ...(withArchived ? { archived_at: archived_at ?? null } : {}),
          ...(withDrive ? { drive_trash_requested_at: d?.requested_at ?? null, drive_missing_at: d?.missing_at ?? null } : {}),
        };
      });
  }

  // --- archivar, borrar y restaurar proyectos (P.14) ---------------------------------------------------

  private projectStatesCheck(projectId: string): ProjectRow {
    this.server.check();
    if ((this.server.settings?.schemaVersion ?? 0) < PROJECT_STATES_SCHEMA_VERSION) {
      throw new RemoteError('Could not find the function', true, 'PGRST202');
    }
    const project = this.server.projects.get(projectId);
    if (!project || !this.server.couldViewProject(this.userId, projectId)) {
      throw new RemoteError('project_not_found', true, 'P0002');
    }
    if (!this.server.canManageProject(this.userId, projectId)) throw this.denied('not_allowed');
    return project;
  }

  async setProjectArchived(projectId: string, archived: boolean): Promise<void> {
    const project = this.projectStatesCheck(projectId);
    if (this.server.projectDeleted(projectId)) throw new RemoteError('project_deleted', true, 'P0001');
    // La versión se mira solo si cambia algo (como en la base: repetirlo no escribe).
    if (archived !== !!project.archived_at) this.checkWriteVersion();
    if (archived && !project.archived_at) project.archived_at = new Date().toISOString();
    else if (!archived) project.archived_at = null;
  }

  async deleteProject(projectId: string): Promise<string> {
    this.projectStatesCheck(projectId);
    const existing = this.server.deletedProjects.get(projectId);
    if (existing) return existing.at;
    this.checkWriteVersion();
    const at = new Date().toISOString();
    this.server.deletedProjects.set(projectId, { at, by: this.userId });
    this.server.refreshAllFileTrash();
    return at;
  }

  async restoreProject(projectId: string, withoutDrive = false): Promise<void> {
    this.projectStatesCheck(projectId);
    if (!this.server.deletedProjects.has(projectId)) return;
    // Como la migración 23: uno borrado para siempre no vuelve.
    if (this.server.deletedProjects.get(projectId)!.purged) throw new RemoteError('project_purged', true, 'P0001');
    this.checkWriteVersion();
    // Como la migración 10: con la carpeta pedida para la papelera de Drive, primero traerla (o sin ella, con marca).
    const d = this.server.projectDrive.get(projectId);
    if (d && !d.missing_at) {
      if (!withoutDrive) throw new RemoteError('drive_untrash_first', true, 'P0001');
      d.missing_at = new Date().toISOString();
    }
    this.server.deletedProjects.delete(projectId);
    this.server.refreshAllFileTrash();
  }

  async trashedProjects(): Promise<TrashedProjectRow[] | null> {
    this.server.check();
    if ((this.server.settings?.schemaVersion ?? 0) < PROJECT_STATES_SCHEMA_VERSION) return null;
    const day = 86_400_000;
    const role = this.server.role(this.userId);
    const staff = !this.team || role === 'owner' || role === 'admin';
    return [...this.server.deletedProjects.entries()]
      .filter(([id, d]) => !d.purged && this.server.couldViewProject(this.userId, id))
      .sort((a, b) => (a[1].at < b[1].at ? 1 : -1))
      .map(([id, d]) => {
        const p = this.server.projects.get(id)!;
        const can = this.server.canManageProject(this.userId, id);
        const drive = can ? this.server.projectDrive.get(id) : undefined;
        const email = this.server.members.get(d.by)?.email ?? d.by + '@test';
        return {
          id,
          name: p.name,
          archived_at: p.archived_at ?? null,
          deleted_at: d.at,
          deleted_by: can || staff ? d.by : null,
          deleted_by_email: can || staff ? email : null,
          days_left: Math.max(0, Math.ceil((Date.parse(d.at) + 30 * day - Date.now()) / day)),
          can_restore: can,
          pages: can ? [...this.server.pages.values()].filter((pg) => pg.workspace_id === id && !pg.deleted_at).length : null,
          files: can
            ? [...this.server.mediaFiles.values()].filter((f) => f.project_id === id && f.drive_id && !f.drive_trashed_at).length
            : null,
          drive_trash_requested_at: drive?.requested_at ?? null,
          drive_trashed_at: drive?.trashed_at ?? null,
          drive_missing_at: drive?.missing_at ?? null,
          can_purge: can && (role === 'owner' || role === 'admin' || !this.team),
        };
      });
  }

  /**
   * *Delete forever* como `purge_project` (migración 23): una marca; ninguna fila se borra. Los archivos subidos quedan
   * como mandados a la papelera de Drive, que tiene que tener la carpeta antes (`drive_trash_first`).
   */
  async purgeProject(projectId: string): Promise<void> {
    this.server.check();
    if ((this.server.settings?.schemaVersion ?? 0) < PROJECT_PURGE_SCHEMA_VERSION) {
      throw new RemoteError('Could not find the function', true, 'PGRST202');
    }
    const project = this.server.projects.get(projectId);
    if (!project || !this.server.couldViewProject(this.userId, projectId)) {
      throw new RemoteError('project_not_found', true, 'P0002');
    }
    const role = this.server.role(this.userId);
    const staff = !this.team || role === 'owner' || role === 'admin';
    if (!staff || !this.server.canManageProject(this.userId, projectId)) throw this.denied('not_allowed');
    const d = this.server.deletedProjects.get(projectId);
    if (d?.purged) return;
    if (!d) throw new RemoteError('project_not_deleted', true, 'P0001');
    if (Date.parse(d.at) > Date.now() - 30 * 86_400_000) throw new RemoteError('project_trash_not_due', true, 'P0001');
    const drive = this.server.projectDrive.get(projectId);
    const folderGone = !!drive && (!!drive.trashed_at || !!drive.missing_at);
    // La carpeta mandada cubre solo lo subido hasta el pedido (`uploaded_at <= drive_trash_requested_at`, sin fecha
    // cuenta como de antes): lo subido después fue a otra carpeta y la vuelve a pedir, como en la base (O3).
    const covered = (f: { uploaded_at?: string | null }) =>
      !!drive && (!f.uploaded_at || Date.parse(f.uploaded_at) <= Date.parse(drive.requested_at));
    const files = [...this.server.mediaFiles.values()].filter((f) => f.project_id === projectId && f.drive_id && !f.drive_trashed_at);
    if (files.some((f) => !(folderGone && covered(f)))) throw new RemoteError('drive_trash_first', true, 'P0001');
    this.checkWriteVersion();
    // `project_files_purged`: los subidos que cubre la carpeta, con las fechas del pedido y de la confirmación.
    if (drive) {
      for (const f of this.server.mediaFiles.values()) {
        if (f.project_id !== projectId || !f.drive_id || !covered(f)) continue;
        f.trashed_at ??= drive.requested_at;
        f.purged_at ??= drive.requested_at;
        f.drive_trashed_at ??= drive.trashed_at ?? drive.missing_at ?? drive.requested_at;
      }
    }
    this.server.projectDrive.delete(projectId);
    d.purged = { at: new Date().toISOString(), by: this.userId };
  }

  async projectDeleteInfo(projectId: string): Promise<ProjectDeleteInfo> {
    this.projectStatesCheck(projectId);
    const pages = [...this.server.pages.values()].filter((p) => p.workspace_id === projectId);
    const files = [...this.server.mediaFiles.values()].filter((f) => f.project_id === projectId && f.drive_id && !f.drive_trashed_at);
    return {
      pages: pages.filter((p) => !p.deleted_at).length,
      trashed_pages: pages.filter((p) => !!p.deleted_at).length,
      files: files.length,
      drive_bytes: files.reduce((n, f) => n + f.size, 0),
      pending_files: [...this.server.mediaFiles.values()].filter((f) => f.project_id === projectId && !f.drive_id).length,
      used_elsewhere: 0,
      foreign_only_here: 0,
      shared_with: new Set(
        this.server.grants
          .filter((g) => g.project_id === projectId || (g.page_id && this.server.pages.get(g.page_id)?.workspace_id === projectId))
          .map((g) => g.user_id)
          .filter((u) => u !== this.userId),
      ).size,
    };
  }

  async createProject(project: NewProject): Promise<void> {
    this.server.check();
    // La política de la versión mira la fila propuesta aunque el proyecto ya exista (`upsert` sin pisar).
    this.checkWriteVersion();
    if (this.server.projects.has(project.id)) return;
    checkProjectName(project.name);
    const role = this.server.role(this.userId);
    if (this.server.rejectProjects || (this.team && role !== 'owner' && role !== 'admin')) {
      throw new RemoteError('new row violates row-level security policy for table "workspaces"', true, '42501');
    }
    this.server.projects.set(project.id, { ...project, created_at: new Date().toISOString(), owner_id: this.userId });
  }

  async renameProject(id: string, name: string): Promise<void> {
    this.server.check();
    const project = this.server.projects.get(id);
    if (!project || (this.team && this.server.projectLevel(this.userId, id) < 4)) {
      throw new RemoteError('project_not_found', true, 'P0002');
    }
    this.checkWriteVersion();
    checkProjectName(name);
    this.server.projects.set(id, { ...project, name });
  }

  async colorProject(id: string, color: string | null): Promise<void> {
    this.server.check();
    const project = this.server.projects.get(id);
    if (!project || (this.team && this.server.projectLevel(this.userId, id) < 4)) {
      throw new RemoteError('project_not_found', true, 'P0002');
    }
    this.checkWriteVersion();
    if (color !== null && !/^#[0-9a-f]{6}$/.test(color)) {
      throw new RemoteError('new row for relation "workspaces" violates check constraint "workspaces_color_hex"', true, '23514');
    }
    this.server.projects.set(id, { ...project, color });
  }

  async favoriteProject(id: string, favorite: boolean): Promise<void> {
    this.server.check();
    const key = `${this.userId}|${id}`;
    if (!favorite) {
      this.server.favorites.delete(key);
      return;
    }
    // Como la política de la base: solo un proyecto que la sesión ve (y que existe).
    if (!this.server.projects.has(id) || this.server.projectDeleted(id) || (this.team && !this.server.canViewProject(this.userId, id))) {
      throw new RemoteError('new row violates row-level security policy for table "project_favorites"', true, '42501');
    }
    this.server.favorites.add(key);
  }

  async createPage(page: NewPage): Promise<void> {
    this.server.check();
    // Como en los proyectos: la versión se mira aunque la página ya exista.
    this.checkWriteVersion();
    if (this.server.pages.has(page.id)) return;
    checkPageLengths(page);
    if (this.server.rejectCreates) {
      throw new RemoteError('new row violates row-level security policy for table "pages"', true, '42501');
    }
    if (!this.server.projects.has(page.workspace_id) || this.server.projectDeleted(page.workspace_id)) {
      throw new RemoteError('new row violates row-level security policy for table "pages"', true, '42501');
    }
    const parent = page.parent_id ? this.server.pages.get(page.parent_id) : undefined;
    if (page.parent_id && parent?.workspace_id !== page.workspace_id) {
      throw new RemoteError('page_parent_invalid', true, '23503');
    }
    if (this.team && !this.server.canCreatePage(this.userId, page.workspace_id, page.parent_id)) {
      throw this.denied('page_create_denied');
    }
    const now = new Date(this.server.treeClock()).toISOString();
    this.server.pages.set(page.id, {
      ...page,
      icon: null,
      settings: {},
      update_seq: 0,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    });
  }

  async updatePage(id: string, patch: PagePatch, settingsKeys?: string[]): Promise<void> {
    this.server.check();
    const page = this.server.pages.get(id);
    if (!page || this.server.pageInDeletedProject(id)) throw new RemoteError('page_not_found', true, 'P0002');
    // `patch_page_settings`: con las claves que tocó el cambio (y solo ajustes en él), la base las fusiona con las que
    // tenga la fila, con los mismos permisos y la misma versión que el update de siempre. Sin la función (una base sin
    // la migración), el cliente manda el objeto entero.
    if (settingsKeys?.length && patch.settings && Object.keys(patch).length === 1) {
      this.server.settingsPatchCalls.push({ id, keys: [...settingsKeys], merged: this.server.settingsPatch });
      if (this.server.settingsPatch) patch = { settings: mergeSettings(page.settings, patch.settings, settingsKeys) };
    }
    if (this.team) {
      const uid = this.userId;
      // La política de update pide 3: sin eso, la fila no se ve y el update no toca nada.
      if (this.server.pageLevel(uid, id) < 3) throw new RemoteError('page_not_found', true, 'P0002');
      const parentId = patch.parent_id !== undefined ? patch.parent_id : page.parent_id;
      const moves = parentId !== page.parent_id || (patch.sort_key !== undefined && patch.sort_key !== page.sort_key);
      if (moves && (this.server.pageLevel(uid, id) < 4 || !this.server.canCreatePage(uid, page.workspace_id, parentId))) {
        throw this.denied('page_move_denied');
      }
      if (patch.deleted_at !== undefined && patch.deleted_at !== page.deleted_at && this.server.pageLevel(uid, id) < 4) {
        throw this.denied('page_trash_denied');
      }
    }
    if (patch.parent_id && this.server.pages.get(patch.parent_id)?.workspace_id !== page.workspace_id) {
      throw new RemoteError('page_parent_invalid', true, '23503');
    }
    if (patch.parent_id !== undefined && patch.parent_id !== null) {
      for (let cur: string | null = patch.parent_id; cur; cur = this.server.pages.get(cur)?.parent_id ?? null) {
        if (cur === id) throw new RemoteError('page_cycle', true, '23514');
      }
    }
    // `pages_scene_share_guard` (20261118120000_compartir_escenas.sql): nada marcado adentro de una escena compartida.
    this.sceneShareGuard(page, patch);
    // La política de la versión mira la fila nueva, después de los triggers (como en la base).
    this.checkWriteVersion();
    checkPageLengths({ ...page, ...patch });
    this.server.pages.set(id, { ...page, ...patch, updated_at: new Date(this.server.treeClock()).toISOString() });
    // `pages_clean_move`: mover a una rama con lectores reinicia la página y su rama.
    if (patch.parent_id !== undefined && patch.parent_id !== page.parent_id && this.server.hasPlainReaders(id)) {
      this.server.cleanReset({ pageId: id });
    }
    // Los triggers de la papelera de archivos: la página entró, salió o se movió de la papelera de páginas.
    if (patch.deleted_at !== undefined || patch.parent_id !== undefined) this.server.refreshAllFileTrash();
    // La papelera y lo relacionado: una escena (o algo de arriba) que entra o sale de la papelera cambia lo que sus
    // vendors ven por relacionado, en este mismo cambio.
    if (patch.deleted_at !== undefined && patch.deleted_at !== page.deleted_at) this.relatedTrashSync(page.workspace_id, id);
  }

  async pushUpdate(pageId: string, clientUpdateId: string, update: Uint8Array): Promise<number> {
    this.server.check();
    const page = this.server.pages.get(pageId);
    if (!page || this.server.pageInDeletedProject(pageId) || (this.team && this.server.pageLevel(this.userId, pageId) < 3)) {
      throw new RemoteError('page_not_found', true, 'P0002');
    }
    this.checkAppVersion();
    const list = this.server.updates.get(pageId) ?? [];
    const existing = list.find((u) => u.clientUpdateId === clientUpdateId);
    if (existing) return existing.seq;
    if (update.length === 0 || update.length > this.server.maxUpdateBytes) {
      throw new RemoteError('update_size_invalid', true, '22023');
    }
    page.update_seq += 1;
    list.push({
      seq: page.update_seq,
      clientUpdateId,
      data: update.slice(),
      id: this.server.nextUpdateId(),
      createdBy: this.userId,
      createdAt: new Date(this.server.now()).toISOString(),
    });
    this.server.updates.set(pageId, list);
    if (this.server.loseNextPushResponse) {
      this.server.loseNextPushResponse = false;
      throw new RemoteError('Failed to fetch', false, undefined, true);
    }
    return page.update_seq;
  }

  async pullUpdates(pageId: string, afterSeq: number, limit: number): Promise<RemoteUpdate[]> {
    this.server.check();
    this.server.contentCalls.push('pull_page_updates');
    return this.serveUpdates(pageId, afterSeq, limit);
  }

  /** `pull_page_updates` en la base (sin anotar el pedido: `pull_page_content` lo llama por dentro). */
  private serveUpdates(pageId: string, afterSeq: number, limit: number): RemoteUpdate[] {
    if (
      !this.server.pages.has(pageId) ||
      this.server.pageInDeletedProject(pageId) ||
      (this.team && this.server.pageLevel(this.userId, pageId) < 1)
    ) {
      throw new RemoteError('page_not_found', true, 'P0002');
    }
    // Con el interruptor prendido, quien no ve lo borrado recibe solo la base vigente (o nada).
    if (this.server.cleanOn() && !this.server.seesDeleted(this.userId, pageId) && this.server.cleanMutant !== 'raw') {
      const base = this.server.currentBase(pageId);
      return base && base.toSeq > afterSeq ? [{ seq: base.toSeq, data: base.state.slice() }] : [];
    }
    return (this.server.updates.get(pageId) ?? [])
      .filter((u) => u.seq > afterSeq)
      .slice(0, Math.min(Math.max(limit, 1), 1000))
      .map((u) => ({ seq: u.seq, data: u.data.slice() }));
  }

  // --- compactar: los snapshots (20261019120000_compactar_leer.sql) ------------------------------------------------

  /**
   * Una versión de v0.127 a v0.133: llama a `pull_page_content` sin la versión. Con la migración de la entrega 3, esa
   * nunca sirve un snapshot (solo filas con la época); sin ella (`prenderMissing`), como antes.
   */
  legacyContent = false;

  /**
   * Como `SupabaseRemote.pullContent`: apagados (según los últimos ajustes leídos) o sin la función, `pullUpdates`; si
   * no, `pull_page_content` con la versión (entrega 3) y las mismas reglas que la base: el snapshot con su huella, solo a
   * una versión permitida. Con `legacyContent`, la de tres argumentos.
   */
  async pullContent(pageId: string, afterSeq: number, limit: number): Promise<RemoteUpdate[]> {
    if (!this.snapshotsOn || Date.now() - this.pullContentMissingAt < 10 * 60_000) return this.pullUpdates(pageId, afterSeq, limit);
    this.server.check();
    if (this.server.pullContentMissing || !this.server.snapshotsMigrated() || (!this.legacyContent && this.server.prenderMissing)) {
      this.pullContentMissingAt = Date.now();
      return this.pullUpdates(pageId, afterSeq, limit);
    }
    this.server.contentCalls.push('pull_page_content');
    // La de tres argumentos con la migración de la entrega 3: nunca un snapshot.
    const servesSnapshots = this.legacyContent ? this.server.prenderMissing : this.versionAllowed();
    const withSha = !this.legacyContent;
    const lim = Math.min(Math.max(limit, 1), 1000);
    // `pull_page_updates` mira el permiso de ver y tira `page_not_found` igual que `pull_page_content`.
    const epoch = this.server.pages.has(pageId) ? this.server.smeta(pageId).epoch : 0;
    const withEpoch = (rows: RemoteUpdate[]) => rows.map((r) => ({ ...r, contentEpoch: epoch }));
    if (!this.server.pages.has(pageId) || this.server.pageInDeletedProject(pageId) || (this.team && this.server.pageLevel(this.userId, pageId) < 1)) {
      throw new RemoteError('page_not_found', true, 'P0002');
    }
    if (!servesSnapshots || !this.server.seesDeleted(this.userId, pageId)) return withEpoch(this.serveUpdates(pageId, afterSeq, lim));
    const sn = this.server.currentSnapshot(pageId);
    const rows = this.server.updates.get(pageId) ?? [];
    const replaced = rows.filter((u) => u.seq > afterSeq && u.seq <= (sn?.upToSeq ?? 0)).reduce((n, u) => n + u.data.length, 0);
    if (!sn || sn.upToSeq <= afterSeq || sn.state.length >= replaced) return withEpoch(this.serveUpdates(pageId, afterSeq, lim));
    this.server.snapshotsServed++;
    const out: RemoteUpdate[] = [
      { seq: sn.upToSeq, data: sn.state.slice(), snapshotId: sn.id, ...(withSha ? { snapshotSha256: sn.sha256 } : {}) },
    ];
    if (lim > 1) out.push(...rows.filter((u) => u.seq > sn.upToSeq).slice(0, lim - 1).map((u) => ({ seq: u.seq, data: u.data.slice() })));
    return withEpoch(out);
  }

  /** Como `private.app_version_allowed`: sin mínimo, cualquiera; con mínimo, una versión legible que alcance. */
  private versionAllowed(): boolean {
    const min = this.server.settings?.minAppVersion;
    return min == null || (/^\d{1,4}(\.\d{1,3})?$/.test(this.appVersion) && Number(this.appVersion) >= min);
  }

  /** Como `private.snapshots_allowed`. */
  private snapshotsAllowed(): boolean {
    const min = this.server.settings?.minAppVersion;
    const snap = this.server.settings?.snapshotMinVersion;
    if (!this.server.snapshotsOn() || snap == null) return false;
    if (!/^\d{1,4}(\.\d{1,3})?$/.test(this.appVersion)) return false;
    const v = Number(this.appVersion);
    return v >= snap && (min == null || v >= min);
  }

  /** Ver la página (`can_view_page`), o `page_not_found`. */
  private snapshotView(pageId: string): void {
    this.server.check();
    if (!this.server.snapshotsMigrated()) throw new RemoteError('Could not find the function', true, 'PGRST202');
    if (!this.server.pages.has(pageId) || this.server.pageInDeletedProject(pageId) || (this.team && this.server.pageLevel(this.userId, pageId) < 1)) {
      throw new RemoteError('page_not_found', true, 'P0002');
    }
  }

  /** Un snapshot que la sesión ve (su página), o `snapshot_not_found`. */
  private snapshotById(id: string): StoredSnapshot {
    this.server.check();
    if (!this.server.snapshotsMigrated()) throw new RemoteError('Could not find the function', true, 'PGRST202');
    const sn = this.server.snapshots.find((x) => x.id === id);
    if (!sn || this.server.pageInDeletedProject(sn.pageId) || (this.team && this.server.pageLevel(this.userId, sn.pageId) < 1)) {
      throw new RemoteError('snapshot_not_found', true, 'P0002');
    }
    return sn;
  }

  async claimCompaction(pageId: string): Promise<CompactionClaim | null> {
    this.snapshotView(pageId);
    const page = this.server.pages.get(pageId)!;
    if (!this.server.seesDeleted(this.userId, pageId) || !this.snapshotsAllowed() || this.server.pageInTrash(pageId)) return null;
    const now = this.server.now();
    const c = this.server.compaction.get(pageId);
    if (c?.skipUntil != null && c.skipUntil > now) return null;
    if (c?.claimAt != null && c.claimAt > now - 10 * 60_000 && c.claimBy !== this.userId) return null;
    const cur = this.server.currentSnapshot(pageId);
    const baseSeq = cur?.upToSeq ?? 0;
    const top = page.update_seq;
    if (top - baseSeq < this.server.snapshotMinRows) return null;
    const rows = this.server.updates.get(pageId) ?? [];
    const tail = rows.filter((u) => u.seq > baseSeq && u.seq <= top).reduce((n, u) => n + u.data.length, 0);
    if (tail < this.server.snapshotMinTailBytes || tail < (cur?.state.length ?? 0) / 2) return null;
    const last = rows.find((u) => u.seq === top);
    if (!last) return null;
    this.server.compaction.set(pageId, { skipUntil: null, skipWhy: null, ...c, claimAt: now, claimBy: this.userId });
    return { baseId: cur?.id ?? null, baseSeq, upToSeq: top, lastUpdateId: last.id ?? last.seq };
  }

  async pushSnapshot(n: NewSnapshot): Promise<SnapshotPushResult> {
    this.snapshotView(n.pageId);
    const page = this.server.pages.get(n.pageId)!;
    if (!this.server.seesDeleted(this.userId, n.pageId)) throw this.denied('not_allowed');
    if (this.server.settings?.snapshotMinVersion == null) throw new RemoteError('snapshot_off', true, 'P0001');
    if (!this.snapshotsAllowed()) throw new RemoteError('app_outdated', true, 'P0001');
    if (n.state.length === 0 || n.state.length > 8 * 1024 * 1024) throw new RemoteError('state_size_invalid', true, '22023');
    if ((await sha256Hex(n.state)) !== n.sha256) throw new RemoteError('sha256_mismatch', true, '22023');
    const row = (this.server.updates.get(n.pageId) ?? []).find((u) => u.seq === n.upToSeq);
    if (n.upToSeq < 1 || n.upToSeq > page.update_seq || !row || (row.id ?? row.seq) !== n.lastUpdateId) {
      throw new RemoteError('snapshot_row_mismatch', true, 'P0001');
    }
    const ver = Number(this.appVersion);
    const other = this.server.snapshots.find((x) => x.pageId === n.pageId && x.upToSeq === n.upToSeq && x.invalidAt === null);
    const now = this.server.now();
    const make = (base: StoredSnapshot | null, invalid: boolean): StoredSnapshot => {
      const id = crypto.randomUUID();
      return {
        id, pageId: n.pageId, upToSeq: n.upToSeq, lastUpdateId: n.lastUpdateId, baseId: n.baseId,
        chainId: invalid ? id : base?.chainId ?? id,
        chainMinVersion: invalid ? ver : Math.min(base?.chainMinVersion ?? ver, ver),
        state: n.state.slice(), sv: n.sv.slice(), sha256: n.sha256, appVersion: ver, createdBy: this.userId, createdAt: now,
        confirmedAt: null, invalidAt: invalid ? now : null, invalidReason: invalid ? 'snapshot_mismatch' : null,
      };
    };
    if (other) {
      if (other.baseId === n.baseId && other.sha256 === n.sha256) return { id: other.id, result: 'ok' };
      if (other.baseId === n.baseId && other.appVersion === ver) {
        const bad = make(null, true);
        this.server.snapshots.push(bad);
        this.server.invalidateChain(n.pageId, other.chainId, 'snapshot_mismatch');
        return { id: bad.id, result: 'snapshot_mismatch' };
      }
      return { id: other.id, result: 'snapshot_exists' };
    }
    const cur = this.server.currentSnapshot(n.pageId);
    if ((cur?.id ?? null) !== n.baseId || n.upToSeq <= (cur?.upToSeq ?? 0)) throw new RemoteError('snapshot_base_stale', true, 'P0001');
    const sn = make(cur, false);
    this.server.snapshots.push(sn);
    return { id: sn.id, result: 'ok' };
  }

  async pullSnapshot(id: string): Promise<Uint8Array> {
    const sn = this.snapshotById(id);
    if (!this.server.seesDeleted(this.userId, sn.pageId)) throw this.denied('not_allowed');
    if (sn.invalidAt !== null) throw new RemoteError('snapshot_not_found', true, 'P0002');
    if (sn.confirmedAt === null ? sn.createdBy !== this.userId : this.server.currentSnapshot(sn.pageId)?.id !== sn.id) {
      throw new RemoteError('snapshot_not_found', true, 'P0002');
    }
    return sn.state.slice();
  }

  /** `pull_page_snapshot_checked` (entrega 3): lo mismo que `pull_page_snapshot` y la huella guardada. */
  async pullSnapshotChecked(id: string): Promise<{ state: Uint8Array; sha256: string } | null> {
    this.server.check();
    if (this.server.prenderMissing) return null;
    const state = await this.pullSnapshot(id);
    return { state, sha256: this.server.snapshots.find((x) => x.id === id)!.sha256 };
  }

  async confirmSnapshot(id: string, sha256: string): Promise<boolean> {
    const sn = this.snapshotById(id);
    if (!this.server.seesDeleted(this.userId, sn.pageId) || sn.createdBy !== this.userId) throw this.denied('not_allowed');
    const min = this.server.settings?.snapshotMinVersion;
    if (min == null) throw new RemoteError('snapshot_off', true, 'P0001');
    if (sha256 !== sn.sha256) throw new RemoteError('sha256_mismatch', true, '22023');
    if (sn.invalidAt !== null) return false;
    if (sn.confirmedAt !== null) return true;
    const page = this.server.pages.get(sn.pageId)!;
    const cur = this.server.currentSnapshot(sn.pageId);
    const row = (this.server.updates.get(sn.pageId) ?? []).find((u) => u.seq === sn.upToSeq);
    if ((cur?.id ?? null) !== sn.baseId || sn.upToSeq <= (cur?.upToSeq ?? 0) || sn.upToSeq > page.update_seq) return false;
    if (!row || (row.id ?? row.seq) !== sn.lastUpdateId || sn.chainMinVersion < min) return false;
    const now = this.server.now();
    sn.confirmedAt = now;
    this.server.smeta(sn.pageId).seq = sn.upToSeq;
    const c = this.server.compaction.get(sn.pageId);
    if (c) Object.assign(c, { claimAt: null, claimBy: null });
    // La limpieza: quedan este y su base.
    const baseSeq = cur?.upToSeq ?? sn.upToSeq;
    const drop = (x: StoredSnapshot) =>
      x.pageId === sn.pageId && x.id !== sn.id && x.id !== cur?.id &&
      ((x.confirmedAt !== null && x.invalidAt === null && x.upToSeq < baseSeq) ||
        (x.confirmedAt === null && x.invalidAt === null && x.createdAt < now - 86_400_000) ||
        (x.invalidAt !== null && x.invalidAt < now - 30 * 86_400_000));
    const keep = this.server.snapshots.filter((x) => !drop(x));
    this.server.snapshots.splice(0, this.server.snapshots.length, ...keep);
    return true;
  }

  async skipCompaction(pageId: string, reason: string): Promise<void> {
    this.snapshotView(pageId);
    if (!this.server.seesDeleted(this.userId, pageId)) throw this.denied('not_allowed');
    this.server.compaction.set(pageId, { claimAt: null, claimBy: null, skipUntil: this.server.now() + 86_400_000, skipWhy: reason.slice(0, 500) });
  }

  async invalidateSnapshot(id: string, reason: string): Promise<boolean> {
    const sn = this.snapshotById(id);
    // Quien ve lo borrado, como el resto de compactar (20261020120000_compactar_crear.sql; antes, Editar alcanzaba).
    if (!this.server.seesDeleted(this.userId, sn.pageId)) throw this.denied('not_allowed');
    return this.server.invalidateChain(sn.pageId, sn.chainId, reason.slice(0, 500)) > 0;
  }

  /** Como `private.clean_version_allowed`. */
  private cleanVersionAllowed(): boolean {
    const min = this.server.settings?.minAppVersion;
    const clean = this.server.settings?.cleanMinVersion;
    if (!this.server.cleanOn() || clean == null) return false;
    if (!/^\d{1,4}(\.\d{1,3})?$/.test(this.appVersion)) return false;
    const v = Number(this.appVersion);
    return v >= clean && (min == null || v >= min);
  }

  /** `clean_work` (la cadencia de la sección 4.1 del doc, con el reloj del servidor). */
  async cleanWork({ pages, urgent = false }: { pages?: string[]; urgent?: boolean } = {}): Promise<CleanWorkRow[]> {
    this.server.check();
    this.server.cleanWorkCalls++;
    if ((this.team && !this.server.role(this.userId)) || !this.cleanVersionAllowed()) return [];
    const now = this.server.now();
    const out: CleanWorkRow[] = [];
    for (const page of this.server.pages.values()) {
      if (pages && !pages.includes(page.id)) continue;
      if (page.update_seq === 0 || this.server.pageInDeletedProject(page.id)) continue;
      const base = this.server.currentBase(page.id);
      const m = this.server.meta(page.id);
      if (base && page.update_seq <= m.seq) continue;
      const last = (this.server.updates.get(page.id) ?? []).find((u) => u.seq === page.update_seq);
      if (!last) continue;
      const f = Math.max(1, (this.server.cleanBases.get(page.id)?.state.length ?? 0) / 102400);
      const lastAt = last.createdAt ? Date.parse(last.createdAt) : 0;
      const due = !base || urgent || lastAt < now - 20_000 * f || m.at === null || m.at < now - 120_000 * f;
      if (!due || !this.server.seesDeleted(this.userId, page.id) || !this.server.hasPlainReaders(page.id)) continue;
      out.push({ page_id: page.id, update_seq: page.update_seq, last_update_id: last.id ?? last.seq, clean_seq: m.seq, base_bytes: 0 });
    }
    return out.slice(0, 50);
  }

  /** `push_clean_base`, con las mismas comprobaciones y respuestas. */
  async pushCleanBase(b: NewCleanBase): Promise<CleanPushResult> {
    this.server.check();
    const page = this.server.pages.get(b.pageId);
    const done = (result: CleanPushResult) => {
      this.server.cleanPushes.push({ pageId: b.pageId, toSeq: b.toSeq, result, by: this.userId });
      return result;
    };
    if (!page || this.server.pageInDeletedProject(b.pageId) || (this.team && this.server.pageLevel(this.userId, b.pageId) < 1)) {
      throw new RemoteError('page_not_found', true, 'P0002');
    }
    if (!this.server.seesDeleted(this.userId, b.pageId)) throw this.denied('not_allowed');
    if (!this.server.cleanOn()) throw new RemoteError('clean_off', true, 'P0001');
    if (!this.cleanVersionAllowed()) throw new RemoteError('app_outdated', true, 'P0001');
    const current = this.server.cleanBases.get(b.pageId);
    if (current?.id === b.id) return done('ok');
    if (b.state.length === 0 || b.state.length > 8 * 1024 * 1024) throw new RemoteError('state_size_invalid', true, '22023');
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', b.state as Uint8Array<ArrayBuffer>));
    if ([...digest].map((x) => x.toString(16).padStart(2, '0')).join('') !== b.sha256) {
      throw new RemoteError('sha256_mismatch', true, '22023');
    }
    const row = (this.server.updates.get(b.pageId) ?? []).find((u) => u.seq === b.toSeq);
    if (b.toSeq < 1 || b.toSeq > page.update_seq || !row || (row.id ?? row.seq) !== b.lastUpdateId) {
      throw new RemoteError('clean_row_mismatch', true, 'P0001');
    }
    const m = this.server.meta(b.pageId);
    if (b.toSeq < m.reset && this.server.cleanMutant !== 'noreset') return done('clean_stale');
    const vigente = this.server.currentBase(b.pageId);
    if (vigente && b.toSeq <= vigente.toSeq) {
      m.seq = vigente.toSeq;
      return done('clean_old');
    }
    this.server.cleanBases.set(b.pageId, { id: b.id, toSeq: b.toSeq, lastUpdateId: b.lastUpdateId, state: b.state.slice(), createdBy: this.userId });
    m.seq = b.toSeq;
    m.at = this.server.now();
    return done('ok');
  }

  /** `page_history` (20261007120000_historial.sql): nivel 3 o más, no invitado, no en la papelera. */
  private checkHistory(pageId: string): void {
    this.server.check();
    if (
      !this.server.pages.has(pageId) ||
      this.server.pageInDeletedProject(pageId) ||
      (this.team && (this.server.pageLevel(this.userId, pageId) < 3 || this.server.role(this.userId) === 'guest'))
    ) {
      throw new RemoteError('page_not_found', true, 'P0002');
    }
    for (let p = this.server.pages.get(pageId); p; p = p.parent_id ? this.server.pages.get(p.parent_id) : undefined) {
      if (p.deleted_at) throw new RemoteError('page_in_trash', true, 'P0001');
    }
  }

  async pageHistory(pageId: string, afterSeq: number, limit: number): Promise<HistoryRow[]> {
    if (this.server.historyMissing) throw new RemoteError('Could not find the function public.page_history', true, 'PGRST202');
    this.checkHistory(pageId);
    return (this.server.updates.get(pageId) ?? [])
      .filter((u) => u.seq > afterSeq)
      .slice(0, Math.min(Math.max(limit, 1), 1000))
      .map((u) => ({
        id: u.id ?? u.seq,
        seq: u.seq,
        createdBy: u.plinkAuthor ? linkAuthorKey(u.plinkAuthor) : u.createdBy === undefined ? this.server.ownerId : u.createdBy,
        createdAt: u.createdAt ?? new Date(0).toISOString(),
        data: u.data.slice(),
      }));
  }

  // --- la admisión de lo que escribe un link (src/sync/linkAdmit.ts) ------------------------------------------------

  async admitPages(): Promise<AdmitPageRow[]> {
    this.server.check();
    return this.server.admitPages(this.userId, this.appVersion);
  }

  async admitWork(pages: string[]): Promise<AdmitWorkRow[]> {
    this.server.check();
    return this.server.admitWork(this.userId, this.appVersion, pages);
  }

  async admit(pageId: string, decisions: AdmitDecision[]): Promise<AdmitResult[]> {
    this.server.check();
    return this.server.admit(this.userId, this.appVersion, pageId, decisions);
  }

  async linkUpdatesOf(pageId: string): Promise<LinkUpdateRow[]> {
    this.server.check();
    if ((this.server.settings?.schemaVersion ?? 0) < LINK_EDIT_SCHEMA_VERSION) return [];
    return this.server.linkUpdatesOf(this.userId, pageId);
  }

  async linkAside(): Promise<LinkAsideRow[]> {
    this.server.check();
    if ((this.server.settings?.schemaVersion ?? 0) < LINK_ASIDE_SCHEMA_VERSION) return [];
    return this.server.linkAside(this.userId);
  }

  async linkUpdateBytes(id: string): Promise<Uint8Array> {
    this.server.check();
    const r = this.server.linkRoom.find((x) => x.id === id);
    if (!r || !r.data || !this.server.seesDeleted(this.userId, r.pageId)) throw new RemoteError('not_found', true, 'P0002');
    return r.data.slice();
  }

  async pageHistoryAuthors(pageId: string): Promise<HistoryAuthor[]> {
    this.checkHistory(pageId);
    const ids = new Set((this.server.updates.get(pageId) ?? []).map((u) => (u.createdBy === undefined ? this.server.ownerId : u.createdBy)));
    return [...ids]
      .filter((id): id is string => !!id)
      .map((id) => ({ user_id: id, email: this.server.members.get(id)?.email ?? `${id}@test` }))
      .sort((a, b) => a.email.localeCompare(b.email));
  }

  // --- Versiones con nombre (las reglas de 20261011120000_versiones_con_nombre.sql) ------------------------------------

  private checkVersions(pageId: string): void {
    if (this.server.versionsMissing) throw new RemoteError('Could not find the function public.list_page_versions', true, 'PGRST202');
    this.checkHistory(pageId);
  }

  private rowOf(pageId: string, seq: number): { id: number; createdBy: string | null } | null {
    const u = (this.server.updates.get(pageId) ?? []).find((x) => x.seq === seq);
    return u ? { id: u.id ?? u.seq, createdBy: u.createdBy === undefined ? this.server.ownerId : u.createdBy } : null;
  }

  private static plain(v: FakeServer['versions'][number]): PageVersionRow {
    return { id: v.id, seq: v.seq, kind: v.kind, label: v.label, restoredFromSeq: v.restoredFromSeq, createdBy: v.createdBy, createdAt: v.createdAt };
  }

  private static label(label: string): string {
    const v = label.replace(/\s+/g, ' ').trim();
    if (v.length < 1 || v.length > 100) throw new RemoteError('label_invalid', true, '22023');
    return v;
  }

  async listPageVersions(pageId: string): Promise<PageVersionRow[]> {
    this.checkVersions(pageId);
    return this.server.versions
      .filter((v) => v.pageId === pageId && v.removedAt === null && this.rowOf(pageId, v.seq)?.id === v.updateId)
      .sort((a, b) => a.seq - b.seq || a.createdAt.localeCompare(b.createdAt))
      .map((v) => FakeRemote.plain(v));
  }

  async namePageVersion(id: string, pageId: string, seq: number, label: string): Promise<PageVersionRow> {
    this.checkVersions(pageId);
    const known = this.server.versions.find((v) => v.id === id);
    if (known) {
      if (known.pageId !== pageId || known.seq !== seq || known.kind !== 'named') throw new RemoteError('version_conflict', true, 'P0001');
      if (known.removedAt) throw new RemoteError('version_not_found', true, 'P0002');
      return FakeRemote.plain(known);
    }
    const text = FakeRemote.label(label);
    const row = this.rowOf(pageId, seq);
    if (!row) throw new RemoteError('version_not_found', true, 'P0002');
    if (this.server.versions.some((v) => v.pageId === pageId && v.seq === seq && v.kind === 'named' && v.removedAt === null)) {
      throw new RemoteError('version_named', true, 'P0001');
    }
    this.checkWriteVersion();
    const v = {
      id,
      pageId,
      seq,
      updateId: row.id,
      kind: 'named' as const,
      label: text,
      restoredFromSeq: null,
      createdBy: this.userId,
      createdAt: new Date(this.server.now()).toISOString(),
      removedAt: null,
      removedBy: null,
    };
    this.server.versions.push(v);
    return FakeRemote.plain(v);
  }

  private manageable(id: string): FakeServer['versions'][number] {
    const v = this.server.versions.find((x) => x.id === id);
    if (!v) throw new RemoteError('version_not_found', true, 'P0002');
    this.checkVersions(v.pageId);
    return v;
  }

  private checkManage(v: FakeServer['versions'][number]): void {
    if (v.kind !== 'named') throw new RemoteError('version_not_named', true, 'P0001');
    if (v.createdBy !== this.userId && this.team && this.server.pageLevel(this.userId, v.pageId) < 4) {
      throw new RemoteError('not_allowed', true, '42501');
    }
  }

  async renamePageVersion(id: string, label: string): Promise<PageVersionRow> {
    const v = this.manageable(id);
    if (v.removedAt) throw new RemoteError('version_not_found', true, 'P0002');
    this.checkManage(v);
    const text = FakeRemote.label(label);
    if (text !== v.label) {
      this.checkWriteVersion();
      v.label = text;
    }
    return FakeRemote.plain(v);
  }

  async removePageVersion(id: string): Promise<void> {
    const v = this.manageable(id);
    this.checkManage(v);
    if (v.removedAt) return;
    this.checkWriteVersion();
    v.removedAt = new Date(this.server.now()).toISOString();
    v.removedBy = this.userId;
  }

  async markPageRestored(id: string, pageId: string, seq: number, fromSeq: number): Promise<PageVersionRow> {
    this.checkVersions(pageId);
    const known = this.server.versions.find((v) => v.id === id);
    if (known) {
      if (known.pageId !== pageId || known.seq !== seq || known.kind !== 'restore' || known.restoredFromSeq !== fromSeq) {
        throw new RemoteError('version_conflict', true, 'P0001');
      }
      return FakeRemote.plain(known);
    }
    const row = this.rowOf(pageId, seq);
    if (!(fromSeq < seq) || !this.rowOf(pageId, fromSeq) || !row || row.createdBy !== this.userId) {
      throw new RemoteError('version_not_found', true, 'P0002');
    }
    this.checkWriteVersion();
    const v = {
      id,
      pageId,
      seq,
      updateId: row.id,
      kind: 'restore' as const,
      label: null,
      restoredFromSeq: fromSeq,
      createdBy: this.userId,
      createdAt: new Date(this.server.now()).toISOString(),
      removedAt: null,
      removedBy: null,
    };
    this.server.versions.push(v);
    return FakeRemote.plain(v);
  }

  async uploadFile(path: string, data: ArrayBuffer, mime: string): Promise<void> {
    this.server.check();
    if (this.server.failUploads) throw new RemoteError('Failed to fetch', false, undefined, true);
    const pageId = path.split('/')[0];
    if (!this.server.pages.has(pageId)) throw new RemoteError('new row violates row-level security policy', true);
    if (!this.server.files.has(path)) this.server.files.set(path, { data: data.slice(0), mime });
  }

  async downloadFile(path: string): Promise<Blob> {
    this.server.check();
    const file = this.server.files.get(path);
    if (!file) throw new RemoteError('Object not found', true);
    return new Blob([file.data], { type: file.mime });
  }

  // --- equipo (mismas reglas que supabase/migrations/20260930160000_equipo.sql) ---

  async fetchMyAccess(userId: string): Promise<AccessSnapshot | null> {
    this.server.check();
    if (!this.team) return null;
    switch (this.server.accessFailure) {
      case 'network':
        throw new RemoteError('Failed to fetch', false, undefined, true);
      case 'server':
        throw new RemoteError('Internal Server Error', false, '500');
      case 'empty':
        return parseAccess(null, []);
      case 'weird':
        try {
          return parseAccess({ role: 'captain', removed_at: 12 }, 'nope');
        } catch (err) {
          throw new RemoteError(String(err), false);
        }
    }
    const m = this.server.members.get(userId);
    return parseAccess(
      m ? { role: m.role, removed_at: m.removed_at } : null,
      this.server.grants.filter((g) => g.user_id === userId).map(({ user_id: _u, ...g }) => g),
    );
  }

  async acceptInvitations(): Promise<number | null> {
    this.server.check();
    if (!this.team) return null;
    const uid = this.userId;
    let n = 0;
    for (const inv of this.server.invitations) {
      if (inv.vendor_id || inv.used_at || inv.revoked_at || inv.email !== this.email) continue;
      this.checkTeamWriteVersion();
      const cur = this.server.members.get(uid);
      if (!cur) this.server.members.set(uid, { email: this.email, role: inv.role, removed_at: null });
      else if (cur.removed_at) {
        // Vuelve sin los permisos de antes.
        for (let i = this.server.grants.length - 1; i >= 0; i--) if (this.server.grants[i].user_id === uid) this.server.grants.splice(i, 1);
        this.server.members.set(uid, { ...cur, role: inv.role, removed_at: null });
      } else if (cur.role !== 'owner' && ROLE_RANK[inv.role] > ROLE_RANK[cur.role]) {
        cur.role = inv.role;
      }
      for (const g of inv.grants) {
        const target = 'project_id' in g ? { projectId: g.project_id } : { pageId: g.page_id };
        const existing = this.server.grants.find(
          (x) => x.user_id === uid && ('projectId' in target ? x.project_id === target.projectId : x.page_id === target.pageId),
        );
        if (!existing || levelValue(g.level) > levelValue(existing.level)) this.server.grant(uid, target, g.level);
      }
      inv.used_at = new Date().toISOString();
      n++;
    }
    // Las de vendors: entra como invitado y recibe las escenas vivas que el vendor tiene ahora, con su nivel.
    for (const inv of this.liveVendorInvitations(this.email)) {
      this.checkTeamWriteVersion();
      const cur = this.server.members.get(uid);
      if (!cur) this.server.members.set(uid, { email: this.email, role: 'guest', removed_at: null });
      else if (cur.removed_at) {
        for (let i = this.server.grants.length - 1; i >= 0; i--) if (this.server.grants[i].user_id === uid) this.server.grants.splice(i, 1);
        this.server.members.set(uid, { ...cur, role: 'guest', removed_at: null });
      }
      const v = this.server.vendors.find((x) => x.id === inv.vendor_id)!;
      const scenes = this.server.vendorMutants.has('acceptNow') ? v.scenes.slice(0, 1) : v.scenes;
      for (const p of scenes) {
        if (!this.vendorSceneOk(p) || this.server.pageLevel(uid, p) >= levelValue(v.level)) continue;
        this.vendorGrant(uid, p, v);
      }
      if (!this.lm.has('relatedAccept')) this.syncRelated(uid, v.project_id, v);
      inv.used_at = new Date().toISOString();
      inv.used_by = uid;
      n++;
    }
    return n;
  }

  async listMembers(): Promise<MemberRow[]> {
    this.server.check();
    const admin = ['owner', 'admin'].includes(this.server.role(this.userId) ?? '');
    return [...this.server.members]
      .filter(([id]) => admin || id === this.userId)
      .map(([id, m]) => ({ user_id: id, email: m.email, role: m.role, created_at: '', removed_at: m.removed_at }));
  }

  async createInvitation(email: string, role: Exclude<Role, 'owner'>, grants: InvitationGrant[]): Promise<string> {
    this.server.check();
    const mine = this.server.role(this.userId);
    if (mine !== 'owner' && mine !== 'admin') throw this.denied('not_allowed');
    if (role === 'admin' && mine !== 'owner') throw this.denied('not_allowed');
    for (const g of grants) {
      const level = 'project_id' in g ? this.server.projectLevel(this.userId, g.project_id) : this.server.pageLevel(this.userId, g.page_id);
      if (level < 4) throw this.denied('grant_not_allowed');
    }
    const em = email.trim().toLowerCase();
    const live = this.server.invitations.find((i) => i.email === em && !i.used_at && !i.revoked_at);
    if (live && (live.invited_by ?? this.server.ownerId) !== this.userId) throw new RemoteError('invitation_exists', true, 'P0001');
    // La invitación se crea o se cambia siempre (como mínimo, su vencimiento): el rechazo por versión deshace también el
    // reinicio de abajo.
    this.checkTeamWriteVersion();
    // Al invitar (no al aceptar): a un invitado, o con Ver o Comentar, lo alcanzado empieza de una base nueva.
    for (const g of grants) {
      if (role === 'guest' || g.level === 'view' || g.level === 'comment') {
        this.server.cleanReset('project_id' in g ? { projectId: g.project_id } : { pageId: g.page_id });
      }
    }
    if (live) {
      if (ROLE_RANK[role] > ROLE_RANK[live.role]) live.role = role;
      live.grants.push(...grants);
      return live.id;
    }
    const id = crypto.randomUUID();
    this.server.invitations.push({ id, email: em, role, grants: [...grants], used_at: null, invited_by: this.userId });
    return id;
  }

  async listInvitations(): Promise<InvitationRow[] | null> {
    this.server.check();
    if (this.server.noInvitationList) return null;
    const mine = this.server.role(this.userId);
    if (mine !== 'owner' && mine !== 'admin') return [];
    return this.server.invitations
      .filter((i) => !i.used_at && !i.revoked_at && (!i.vendor_id || this.server.vendorMutants.has('membersHide')))
      .map((i) => ({
        id: i.id,
        email: i.email,
        role: i.role,
        grants: i.grants,
        invited_by: i.invited_by ?? null,
        invited_by_email: this.server.members.get(i.invited_by ?? '')?.email ?? null,
        created_at: '',
        expires_at: '',
      }));
  }

  async revokeInvitation(id: string): Promise<void> {
    this.server.check();
    const inv = this.server.invitations.find((i) => i.id === id);
    const mine = this.server.role(this.userId);
    if (!inv || (mine !== 'owner' && (mine !== 'admin' || inv.invited_by !== this.userId))) {
      throw new RemoteError('invitation_not_found', true, 'P0002');
    }
    if (inv.used_at) throw new RemoteError('invitation_used', true, 'P0001');
    if (inv.revoked_at) return;
    this.checkTeamWriteVersion();
    inv.revoked_at = new Date().toISOString();
  }

  async setMemberRole(userId: string, role: Exclude<Role, 'owner'>): Promise<void> {
    this.server.check();
    const mine = this.server.role(this.userId);
    const cur = this.server.members.get(userId);
    if (mine !== 'owner' && mine !== 'admin') throw this.denied('not_allowed');
    if (!cur || cur.removed_at) throw new RemoteError('member_not_found', true, 'P0002');
    if (cur.role === 'owner') throw this.denied('owner_cannot_change');
    if ((cur.role === 'admin' || role === 'admin') && mine !== 'owner') throw this.denied('not_allowed');
    if (cur.role === role) return;
    this.checkTeamWriteVersion();
    cur.role = role;
  }

  async removeMember(userId: string): Promise<{ transferred: number; withoutHeir: number }> {
    this.server.check();
    const mine = this.server.role(this.userId);
    const cur = this.server.members.get(userId);
    if (mine !== 'owner' && mine !== 'admin') throw this.denied('not_allowed');
    if (!cur) throw new RemoteError('member_not_found', true, 'P0002');
    if (cur.role === 'owner') throw this.denied('owner_cannot_change');
    if (cur.role === 'admin' && mine !== 'owner') throw this.denied('not_allowed');
    // A alguien ya sacado la base no le toca nada.
    if (!cur.removed_at) this.checkTeamWriteVersion();
    return this.server.removeMember(userId);
  }

  async share(userId: string, target: { projectId: string } | { pageId: string }, level: GrantLevel): Promise<string> {
    this.server.check();
    if (!this.canShare(target)) throw this.denied('not_allowed');
    if (!this.server.role(userId)) throw new RemoteError('member_not_found', true, 'P0002');
    // El mismo permiso dado por la misma persona no cambia la fila: no pasa por el trigger.
    const same = this.server.grants.find(
      (g) =>
        g.user_id === userId &&
        g.project_id === ('projectId' in target ? target.projectId : null) &&
        g.page_id === ('pageId' in target ? target.pageId : null) &&
        g.level === level &&
        (g.granted_by ?? this.userId) === this.userId,
    );
    if (!same) this.checkTeamWriteVersion();
    const id = this.server.grant(userId, target, level);
    if ('projectId' in target && this.server.revokedFlags.delete(`${userId}:${target.projectId}`)) {
      this.server.grants.find((g) => g.id === id)!.share_scenes = true;
    }
    // Con Ver, Comentar o a un invitado, lo alcanzado empieza de una base nueva.
    if (level === 'view' || level === 'comment' || this.server.role(userId) === 'guest') this.server.cleanReset(target);
    return id;
  }

  async unshare(grantId: string): Promise<void> {
    this.server.check();
    const at = this.server.grants.findIndex((g) => g.id === grantId);
    const g = this.server.grants[at];
    if (!g || !this.canShare(g.project_id ? { projectId: g.project_id } : { pageId: g.page_id! })) {
      throw new RemoteError('grant_not_found', true, 'P0002');
    }
    this.checkTeamWriteVersion();
    if (g.share_scenes && g.project_id && this.server.vendorMutants.has('flagRevoke')) this.server.revokedFlags.add(`${g.user_id}:${g.project_id}`);
    this.server.grants.splice(at, 1);
  }

  async listAccess(target: { projectId: string } | { pageId: string }): Promise<AccessRow[]> {
    this.server.check();
    if (!this.canShare(target)) throw this.denied('not_allowed');
    const projectId = 'projectId' in target ? target.projectId : this.server.pages.get(target.pageId)!.workspace_id;
    const chain = new Set<string>();
    if ('pageId' in target) {
      for (let cur: string | null = target.pageId; cur && !chain.has(cur); cur = this.server.pages.get(cur)?.parent_id ?? null) chain.add(cur);
    }
    const rows: AccessRow[] = [];
    const add = (uid: string, level: GrantLevel, source: AccessRow['source'], grant: string | null, project: string | null, page: string | null, flag = false) => {
      const m = this.server.members.get(uid);
      if (m && !m.removed_at) {
        rows.push({ user_id: uid, email: m.email, role: m.role, level, source, grant_id: grant, project_id: project, page_id: page, share_scenes: flag });
      }
    };
    const owner = this.server.projects.get(projectId)?.owner_id;
    if (owner) add(owner, 'edit_pages', 'creator', null, projectId, null);
    for (const g of this.server.grants) {
      if (g.project_id === projectId) add(g.user_id, g.level, 'project', g.id, g.project_id, null, g.share_scenes === true);
      else if (g.page_id && chain.has(g.page_id)) {
        // Lo relacionado no se hereda: no figura en lo de abajo.
        if (g.related && 'pageId' in target && g.page_id !== target.pageId) continue;
        add(g.user_id, g.level, 'pageId' in target && g.page_id === target.pageId ? 'page' : 'parent_page', g.id, null, g.page_id);
      }
    }
    return rows;
  }

  // --- Share scenes: las reglas de 20261118120000_compartir_escenas.sql, con sus mutantes (`SCENE_SHARE_MUTANTS`) ---

  private get sceneMutants(): Set<SceneShareMutant> {
    return this.server.sceneShareMutants;
  }

  /** `project_page_shares` y `set_page_shares`: dueño o admin activo que puede compartir el proyecto. */
  private sceneSharesAllowed(projectId: string): void {
    const m = this.sceneMutants;
    const role = this.server.role(this.userId);
    const admin = role === 'owner' || role === 'admin';
    if (!role || (!admin && !m.has('role')) || (!m.has('canShare') && !this.canShare({ projectId }))) throw this.denied('not_allowed');
  }

  /** `private.live_invitations`: sin usar, sin revocar, sin vencer y de un dueño o admin activo. */
  private liveInvitations(email?: string): FakeServer['invitations'] {
    const now = this.server.now();
    return this.server.invitations.filter((i) => {
      const by = this.server.role(i.invited_by ?? this.server.ownerId);
      const alive = !i.expires_at || Date.parse(i.expires_at) > now;
      return !i.vendor_id && !i.used_at && !i.revoked_at && alive && (email === undefined || i.email === email) && (by === 'owner' || by === 'admin');
    });
  }

  /** `private.live_vendor_invitations`: vivas, con el vendor sin borrar y el correo todavía en él. */
  private liveVendorInvitations(email?: string): FakeServer['invitations'] {
    const now = this.server.now();
    return this.server.invitations.filter((i) => {
      if (!i.vendor_id || i.used_at || i.revoked_at || (i.expires_at && Date.parse(i.expires_at) <= now)) return false;
      if (email !== undefined && i.email !== email) return false;
      const v = this.server.vendors.find((x) => x.id === i.vendor_id);
      if (this.server.vendorMutants.has('deleteRevokes')) return !!v;
      const projectAlive = this.server.vendorMutants.has('deletedProject') || !this.server.projectDeleted(v?.project_id);
      return !!v && !v.deleted_at && v.emails.includes(i.email) && projectAlive;
    });
  }

  /** Las escenas vivas que ven por invitaciones de vendors, con quiénes (`i:<id>`). */
  private vendorInvitationReaders(): [string, string][] {
    if (this.server.vendorMutants.has('outside')) return [];
    const out: [string, string][] = [];
    for (const inv of this.liveVendorInvitations()) {
      const v = this.server.vendors.find((x) => x.id === inv.vendor_id)!;
      for (const p of v.scenes) out.push([p, `i:${inv.id}`]);
    }
    return out;
  }

  /** `private.page_outside_readers`: un permiso o una invitación de afuera puestos sobre esa misma página. */
  private pageOutsideReaders(pageId: string, inherited = false): boolean {
    for (const g of this.server.grants) {
      if (g.page_id !== pageId) continue;
      // Un permiso de página relacionada no vale para lo de abajo.
      if (inherited && g.related) continue;
      const role = this.server.role(g.user_id);
      if (!role) continue;
      const level = this.server.pageLevel(g.user_id, pageId);
      if (role === 'guest' || (level >= 1 && level <= 2)) return true;
    }
    if (this.vendorInvitationReaders().some(([p]) => p === pageId)) return true;
    return this.liveInvitations().some(
      (inv) => inv.grants.some((el) => 'page_id' in el && el.page_id === pageId && (inv.role === 'guest' || el.level === 'view' || el.level === 'comment')),
    );
  }

  /** `private.chain_outside_readers`: la página o una de arriba (`onlyScenes`: solo las marcadas como escena). */
  private chainOutsideReaders(pageId: string, onlyScenes: boolean): boolean {
    const seen = new Set<string>();
    for (let cur: string | null = pageId; cur && !seen.has(cur); cur = this.server.pages.get(cur)?.parent_id ?? null) {
      seen.add(cur);
      const page = this.server.pages.get(cur);
      if (!page) return false;
      if ((!onlyScenes || isSceneRow(page)) && this.pageOutsideReaders(cur, cur !== pageId)) return true;
    }
    return false;
  }

  /**
   * `private.branch_has_entities`: algo adentro (sin contarla a ella, también en la papelera) marcado, o cualquier cosa
   * adentro si ella es una carpeta de entidades.
   */
  private branchHasEntities(pageId: string): boolean {
    const folder = isFolderMarked(this.server.pages.get(pageId)?.settings);
    const seen = new Set<string>([pageId]);
    const stack = [pageId];
    while (stack.length > 0) {
      const parent = stack.pop()!;
      for (const p of this.server.pages.values()) {
        if (p.parent_id !== parent || seen.has(p.id)) continue;
        if (folder || isEntityMarked(p.settings)) return true;
        seen.add(p.id);
        stack.push(p.id);
      }
    }
    return false;
  }

  /** `private.nearest_shared_scene`: la escena compartida más cercana hacia arriba (ella incluida), o null. */
  private nearestSharedScene(pageId: string | null): string | null {
    const seen = new Set<string>();
    for (let cur = pageId; cur && !seen.has(cur); cur = this.server.pages.get(cur)?.parent_id ?? null) {
      seen.add(cur);
      const page = this.server.pages.get(cur);
      if (!page) return null;
      if (isSceneRow(page) && this.pageOutsideReaders(cur)) return cur;
    }
    return null;
  }

  /** El trigger `pages_scene_share_guard`, al cambiar el padre o los ajustes de una página. */
  private sceneShareGuard(page: PageRow, patch: PagePatch): void {
    const m = this.sceneMutants;
    if (m.has('guard')) return;
    const parentId = patch.parent_id !== undefined ? patch.parent_id : page.parent_id;
    const settings = patch.settings !== undefined ? patch.settings : page.settings;
    const blocked = () => new RemoteError('entity_in_shared_scene', true, 'P0001');
    // Moverla a una escena compartida: solo desde adentro de esa misma escena (la regla de los movimientos, D843).
    if (parentId !== page.parent_id && parentId && !m.has('guardMove')) {
      const dest = this.nearestSharedScene(parentId);
      if (dest && dest !== this.nearestSharedScene(page.parent_id)) throw new RemoteError('moved_into_shared_scene', true, 'P0001');
    }
    if (patch.settings === undefined || JSON.stringify(patch.settings) === JSON.stringify(page.settings)) return;
    const oldScene = isSceneSettings(page.settings);
    const newScene = isSceneSettings(settings);
    if (!m.has('guardUnmark')) {
      if (oldScene && !newScene && this.pageOutsideReaders(page.id)) throw blocked();
      if (newScene && !oldScene && this.pageOutsideReaders(page.id) && this.branchHasEntities(page.id)) throw blocked();
    }
    if (isFolderMarked(settings) && !isFolderMarked(page.settings) && this.chainOutsideReaders(page.id, true)) throw blocked();
    if (parentId && isEntityMarked(settings) && !isEntityMarked(page.settings) && this.chainOutsideReaders(parentId, true)) throw blocked();
  }

  async projectPageShares(projectId: string): Promise<PageShareRow[]> {
    this.server.check();
    this.sceneSharesAllowed(projectId);
    const m = this.sceneMutants;
    const inProject = (pageId: string) =>
      this.server.pages.has(pageId) && (m.has('listProject') || this.server.pages.get(pageId)!.workspace_id === projectId);
    const rows: PageShareRow[] = [];
    for (const g of this.server.grants) {
      const member = this.server.members.get(g.user_id);
      if (!member || member.removed_at) continue;
      if (g.project_id !== projectId && !(g.page_id && inProject(g.page_id))) continue;
      // Lo relacionado (D857) no es una escena compartida: no entra a esta lista.
      if (g.related && !this.lm.has('sharesSkipRelated')) continue;
      const trash = !!g.page_id && !m.has('listTrash') && !this.pageAlive(g.page_id);
      rows.push({ row_key: `g:${g.id}`, email: member.email, user_id: g.user_id, role: member.role, page_id: g.page_id, level: g.level, grant_id: g.id, invitation_id: null, in_trash: trash });
    }
    for (const inv of this.liveInvitations()) {
      for (const el of inv.grants) {
        const pageId = 'page_id' in el ? el.page_id : null;
        if (pageId === null ? !('project_id' in el && el.project_id === projectId) : !(inProject(pageId) && (m.has('listAlive') || this.pageAlive(pageId)))) continue;
        rows.push({
          row_key: `i:${inv.id}:${pageId ?? 'project'}`,
          email: inv.email,
          user_id: null,
          role: inv.role,
          page_id: pageId,
          level: el.level,
          grant_id: null,
          invitation_id: inv.id,
          in_trash: false,
        });
      }
    }
    return rows;
  }

  async setPageShares(projectId: string, email: string, add: string[], remove: string[], level: 'view' | 'comment'): Promise<PageSharesResult> {
    this.server.check();
    const m = this.sceneMutants;
    const fail = (message: string, code = '22023') => new RemoteError(message, true, code);
    this.sceneSharesAllowed(projectId);
    if (!m.has('clean') && !this.server.cleanOn()) throw fail('clean_off', 'P0001');
    if (!m.has('level') && level !== 'view' && level !== 'comment') throw fail('level_invalid');
    const em = email.trim().toLowerCase();
    if (!m.has('email') && (!/^[^@\s]+@[^@\s]+$/.test(em) || em.length > 320)) throw fail('email_invalid');
    const all = [...add, ...remove];
    if (!m.has('cap') && all.length > 200) throw fail('too_many_pages');
    if (!m.has('pagesList') && (all.length === 0 || new Set(all).size !== all.length)) throw fail('pages_invalid');
    // Sacar no pide que esté viva: así se saca un permiso que quedó en la papelera.
    const valid = (pageId: string, adding: boolean): boolean => {
      const page = this.server.pages.get(pageId);
      if (!page) return false;
      if (!m.has('project') && page.workspace_id !== projectId) return false;
      if (!m.has('sharePage') && !this.server.userCanSharePage(this.userId, pageId)) return false;
      if (!adding) return true;
      if (!m.has('alive') && !this.pageAlive(pageId)) return false;
      return m.has('mark') || isSceneRow(page);
    };
    // Todo o nada: cada página se valida antes de escribir. La mutante valida a medida que escribe (lo de antes queda).
    const late = m.has('allOrNothing');
    if (!late) {
      for (const p of all) if (!valid(p, add.includes(p))) throw fail('page_invalid');
      if (!m.has('entities') && add.some((p) => this.branchHasEntities(p))) throw fail('scene_contains_entities', 'P0001');
      if (!m.has('entitiesSelf') && add.some((p) => isFolderMarked(this.server.pages.get(p)?.settings))) {
        throw fail('scene_contains_entities', 'P0001');
      }
    }
    const lateCheck = (p: string, adding: boolean) => {
      if (late && !valid(p, adding)) throw fail('page_invalid');
    };

    const target = [...this.server.members].find(([, x]) => !x.removed_at && x.email.toLowerCase() === em)?.[0];
    if (target) {
      if (!m.has('memberInvitation') && this.liveInvitations(em).length > 0) throw fail('invitation_exists', 'P0001');
      for (const p of add) {
        lateCheck(p, true);
        if (!m.has('lowers') && this.server.pageLevel(target, p) >= levelValue(level)) continue;
        this.checkTeamWriteVersion();
        // El upsert propio: una fila revocada vuelve (con el mismo id); una viva solo sube.
        const live = this.server.grants.find((g) => g.user_id === target && g.page_id === p);
        if (live) {
          if (m.has('upsert') || levelValue(level) > levelValue(live.level)) Object.assign(live, { level, granted_by: this.userId });
        } else {
          const at = this.server.revokedGrants.findIndex((g) => g.user_id === target && g.page_id === p);
          const id = at >= 0 ? this.server.revokedGrants.splice(at, 1)[0].id : crypto.randomUUID();
          this.server.grants.push({ id, user_id: target, project_id: null, page_id: p, level, granted_by: this.userId });
        }
        this.server.cleanReset({ pageId: p });
      }
      for (const p of remove) {
        lateCheck(p, false);
        const projectOf = this.server.pages.get(p)?.workspace_id;
        const grants = this.server.grants;
        for (let i = grants.length - 1; i >= 0; i--) {
          const g = grants[i];
          if (g.user_id !== target) continue;
          const here = g.page_id === p || (m.has('removesProject') && g.project_id === projectOf);
          if (!here || (!m.has('removesHigher') && g.level !== 'view' && g.level !== 'comment')) continue;
          this.checkTeamWriteVersion();
          // Como `unshare`: la fila queda con `revoked_at`.
          const [gone] = grants.splice(i, 1);
          this.server.revokedGrants.push({ ...gone, revoked_at: new Date(this.server.now()).toISOString(), revoked_by: this.userId });
        }
      }
      const pages = new Set(
        this.server.grants
          .filter((g) => g.user_id === target && g.page_id && this.server.pages.get(g.page_id)?.workspace_id === projectId && this.pageAlive(g.page_id))
          .map((g) => g.page_id),
      );
      return { result: 'member', pages: pages.size };
    }

    // Alguien nuevo: una invitación de invitado, solo para agregar.
    if (!m.has('inviteRemove') && remove.length > 0) throw fail('invitation_remove', 'P0001');
    const live = this.liveInvitations(em)[0];
    if (live) {
      if (!m.has('inviteOwner') && (live.invited_by ?? this.server.ownerId) !== this.userId) throw fail('invitation_exists', 'P0001');
      if (!m.has('inviteRole') && live.role !== 'guest') throw fail('invitation_role', 'P0001');
    }
    // Uno por página, el nivel más alto (`merge_invitation_grants`).
    const merged = new Map<string, InvitationGrant>();
    for (const g of [...(live?.grants ?? []), ...add.map((p) => ({ page_id: p, level }) as InvitationGrant)]) {
      const key = 'page_id' in g ? `page:${g.page_id}` : `project:${g.project_id}`;
      const had = merged.get(key);
      if (!had || levelValue(g.level) > levelValue(had.level)) merged.set(key, g);
    }
    for (const p of remove) merged.delete(`page:${p}`);
    if (!m.has('inviteCap') && merged.size > 200) throw fail('too_many_pages');
    // Lo que vuelve a pedir `create_invitation`: 4 sobre cada página.
    for (const p of add) {
      lateCheck(p, true);
      if (this.server.pageLevel(this.userId, p) < 4) throw this.denied('grant_not_allowed');
    }
    this.checkTeamWriteVersion();
    for (const p of add) this.server.cleanReset({ pageId: p });
    let inv = live;
    if (inv) inv.grants = [...merged.values()];
    else {
      inv = {
        id: crypto.randomUUID(),
        email: em,
        role: 'guest',
        grants: [...merged.values()],
        used_at: null,
        invited_by: this.userId,
        expires_at: new Date(this.server.now() + 30 * 86_400_000).toISOString(),
      };
      this.server.invitations.push(inv);
    }
    const pages = inv.grants.filter((g) => 'page_id' in g && this.server.pages.get(g.page_id)?.workspace_id === projectId && this.pageAlive(g.page_id));
    return { result: 'invited', pages: pages.length };
  }

  async pagesWithOutsideReaders(projectId: string): Promise<Map<string, number>> {
    this.server.check();
    const m = this.sceneMutants;
    const role = this.server.role(this.userId);
    if (!role || (!m.has('readersGuest') && role === 'guest') || (!m.has('readersCanShare') && !this.canShare({ projectId }))) {
      throw this.denied('not_allowed');
    }
    const inProject = (pageId: string) => m.has('readersProject') || this.server.pages.get(pageId)?.workspace_id === projectId;
    const who = new Map<string, Set<string>>();
    const note = (pageId: string, id: string) => who.set(pageId, (who.get(pageId) ?? new Set()).add(id));
    for (const g of this.server.grants) {
      if (!g.page_id || !this.server.pages.has(g.page_id) || !inProject(g.page_id)) continue;
      const role = this.server.role(g.user_id);
      if (!role) continue;
      const level = this.server.pageLevel(g.user_id, g.page_id);
      if (role === 'guest' || (level >= 1 && level <= 2)) note(g.page_id, `u:${g.user_id}`);
    }
    for (const inv of this.liveInvitations()) {
      for (const el of inv.grants) {
        if (!('page_id' in el) || !this.server.pages.has(el.page_id) || !inProject(el.page_id)) continue;
        if (inv.role === 'guest' || el.level === 'view' || el.level === 'comment') note(el.page_id, `i:${inv.id}`);
      }
    }
    for (const [p, id] of this.vendorInvitationReaders()) if (this.server.pages.has(p) && inProject(p)) note(p, id);
    return new Map([...who].filter(([pageId]) => this.pageAlive(pageId)).map(([pageId, ids]) => [pageId, ids.size]));
  }

  async pageHasOutsideReaders(pageId: string): Promise<boolean> {
    this.server.check();
    const role = this.server.role(this.userId);
    if (!this.server.pages.has(pageId) || !role) return false;
    if (!this.sceneMutants.has('hasEdit') && (role === 'guest' || this.server.pageLevel(this.userId, pageId) < 3)) return false;
    return this.chainOutsideReaders(pageId, false);
  }

  // --- Vendors: las reglas de 20261121120000_vendors.sql, con sus mutantes (`VENDOR_MUTANTS`) ---

  private get vm(): Set<VendorMutant> {
    return this.server.vendorMutants;
  }

  private get am(): Set<ArtistMutant> {
    return this.server.artistMutants;
  }

  /** Un vendor (o artista) como lo devuelven las listas: correos con su estado y `by_team`, escenas y artistas. */
  private vendorRow(v: FakeVendor, withArtists: boolean): SceneVendor {
    const joined = (email: string) => [...this.server.members.values()].some((m) => !m.removed_at && m.email.toLowerCase() === email);
    const row: SceneVendor = {
      id: v.id,
      name: v.name,
      code: v.code,
      color: v.color,
      level: v.level,
      created_at: v.created_at,
      emails: v.emails.map((email) => ({
        email,
        state: joined(email) ? ('joined' as const) : this.liveVendorInvitations(email).some((i) => i.vendor_id === v.id) ? ('invited' as const) : ('expired' as const),
        ...(v.byTeam?.includes(email) ? { by_team: true } : {}),
      })),
      scenes: v.scenes.map((page_id) => ({ page_id, alive: this.pageAlive(page_id), ok: this.vendorSceneOk(page_id) })),
    };
    // Solo en los vendors: un artista no lo trae.
    if (this.server.sceneLinksOn() && !v.parent_id) row.related = this.relatedPagesOf(v).length;
    if (withArtists && !v.parent_id) {
      row.artists = this.server.vendors.filter((a) => a.parent_id === v.id && !a.deleted_at).map((a) => this.vendorRow(a, false));
    }
    return row;
  }

  /** `private.vendor_team_of`: el vendor (sin padre, vivo) que tiene el correo de la sesión. */
  private vendorTeamOf(projectId: string): FakeVendor | undefined {
    if (!this.server.role(this.userId) || this.server.projectDeleted(projectId)) return undefined;
    const me = this.email.toLowerCase();
    return this.server.vendors.find(
      (v) => v.project_id === projectId && !v.deleted_at && (!v.parent_id || this.am.has('teamWho')) && v.emails.includes(me),
    );
  }

  /**
   * `private.vendor_artists_follow`: lo que un cambio sobre un vendor les hace a sus artistas (escenas que el vendor ya no
   * tiene, nivel por encima del suyo, borrado). Devuelve los correos de los artistas que cambiaron.
   */
  private followArtists(v: FakeVendor): string[] {
    if (v.parent_id) return [];
    const out: string[] = [];
    for (const a of this.server.vendors) {
      if (a.parent_id !== v.id || a.deleted_at) continue;
      let changed = false;
      if (v.deleted_at) {
        if (!this.am.has('followDelete')) {
          a.deleted_at = v.deleted_at;
          changed = true;
        }
      } else {
        if (!this.am.has('followScenes')) {
          const keep = a.scenes.filter((p) => v.scenes.includes(p));
          if (keep.length !== a.scenes.length) {
            a.scenes = keep;
            changed = true;
          }
        }
        if (!this.am.has('followLevel') && levelValue(a.level) > levelValue(v.level)) {
          a.level = v.level;
          changed = true;
        }
      }
      if (changed) out.push(...a.emails);
    }
    return out;
  }

  /** `private.vendor_cap`: 0 no los maneja, 1 Ver, 2 Comentar. */
  private vendorCap(projectId: string): number {
    const role = this.server.role(this.userId);
    if (!role) return 0;
    if ((role === 'owner' || role === 'admin') && this.canShare({ projectId })) return 2;
    const g = this.server.grants.find((x) => x.user_id === this.userId && x.project_id === projectId);
    if (!g || (!g.share_scenes && !this.vm.has('manage'))) return 0;
    return this.vm.has('capLevel') ? 2 : Math.min(2, this.server.projectLevel(this.userId, projectId));
  }

  /**
   * Un permiso del vendor sobre una página (el upsert que solo sube un permiso de vendor; uno propio, sin vendor, no se
   * toma), y la rama empieza de una base nueva. Devuelve si cambió algo.
   */
  private vendorGrant(uid: string, pageId: string, v: FakeVendor): boolean {
    const live = this.server.grants.find((g) => g.user_id === uid && g.page_id === pageId);
    if (live) {
      if (!live.vendor_id && !this.vm.has('ownGrant')) return false;
      if (levelValue(v.level) <= levelValue(live.level)) return false;
      Object.assign(live, { level: v.level, vendor_id: v.id, granted_by: this.userId });
    } else {
      this.server.grants.push({ id: crypto.randomUUID(), user_id: uid, project_id: null, page_id: pageId, level: v.level, granted_by: this.userId, vendor_id: v.id });
    }
    this.server.cleanReset({ pageId });
    return true;
  }

  /** `private.vendor_scene_ok`: viva, con la marca de escena, sin la de carpeta y sin otra entidad adentro. */
  private vendorSceneOk(pageId: string): boolean {
    if (this.vm.has('sceneOk')) return this.pageAlive(pageId);
    const page = this.server.pages.get(pageId);
    return !!page && isSceneRow(page) && !isFolderMarked(page.settings) && this.pageAlive(pageId) && !this.branchHasEntities(pageId);
  }

  /** `private.vendor_sync_email`: lo que el correo ve por vendors en el proyecto, igual a lo que dicen los vendors. */
  private vendorSyncEmail(projectId: string, email: string): string[] {
    const reset: string[] = [];
    const vendor = this.server.vendors.find((v) => v.project_id === projectId && !v.deleted_at && v.emails.includes(email));
    const ids = new Set(this.server.vendors.filter((v) => v.project_id === projectId).map((v) => v.id));
    const now = this.server.now();
    const revokeInvitations = (keep?: string) => {
      for (const i of this.server.invitations) {
        if (i.email === email && i.vendor_id && ids.has(i.vendor_id) && !i.used_at && !i.revoked_at && i.vendor_id !== keep) {
          i.revoked_at = new Date(now).toISOString();
        }
      }
    };
    const uid = [...this.server.members].find(([, m]) => !m.removed_at && m.email.toLowerCase() === email)?.[0];
    if (uid) {
      const grants = this.server.grants;
      for (let i = grants.length - 1; i >= 0; i--) {
        const g = grants[i];
        if (g.user_id !== uid || !g.vendor_id || !ids.has(g.vendor_id)) continue;
        // Lo relacionado tiene su propia cuenta (`syncRelated`): no es una escena del vendor ni sigue su nivel.
        if (g.related) continue;
        const stays =
          !!vendor && g.vendor_id === vendor.id && (vendor.scenes.includes(g.page_id ?? '') || this.vm.has('syncRemove')) && this.vendorSceneOk(g.page_id ?? '');
        if (!stays) {
          grants.splice(i, 1);
          continue;
        }
        if (g.level !== vendor!.level && !this.vm.has('syncLevel')) g.level = vendor!.level;
      }
      if (vendor) {
        for (const p of vendor.scenes) {
          if (!this.vendorSceneOk(p) || this.server.pageLevel(uid, p) >= levelValue(vendor.level)) continue;
          if (this.vendorGrant(uid, p, vendor)) reset.push(p);
        }
      }
      reset.push(...this.syncRelated(uid, projectId, vendor));
      revokeInvitations();
      return reset;
    }
    revokeInvitations(vendor?.id);
    if (vendor) {
      const live = this.server.invitations.find(
        (i) => i.email === email && i.vendor_id === vendor.id && !i.used_at && !i.revoked_at && (!i.expires_at || Date.parse(i.expires_at) > now),
      );
      const expires = new Date(now + 30 * 86_400_000).toISOString();
      if (live) live.expires_at = expires;
      else {
        this.server.invitations.push({ id: crypto.randomUUID(), email, role: 'guest', grants: [], used_at: null, invited_by: this.userId, vendor_id: vendor.id, expires_at: expires });
        for (const p of vendor.scenes) {
          if (!this.vendorSceneOk(p)) continue;
          this.server.cleanReset({ pageId: p });
          reset.push(p);
        }
      }
    }
    return reset;
  }

  // --- Las secciones y lo relacionado con las escenas de un vendor: las reglas de
  // 20261221120000_vendor_relacionadas.sql (D857), con sus mutantes (`SCENE_LINK_MUTANTS`) ---

  private get lm(): Set<SceneLinkMutant> {
    return this.server.sceneLinkMutants;
  }

  /** Quien publica y lee las relaciones: miembro activo, no invitado, con Editar o más sobre el proyecto entero. */
  private canPublishLinks(projectId: string): boolean {
    const role = this.server.role(this.userId);
    if (!role || this.server.projectDeleted(projectId)) return false;
    if (role === 'guest' && !this.lm.has('publishGuest')) return false;
    return this.lm.has('publishLevel') ? this.server.projectLevel(this.userId, projectId) >= 1 : this.server.projectLevel(this.userId, projectId) >= 3;
  }

  /**
   * Los tipos que acepta una página para las relaciones: su propia marca (`entity.kind`) o, sin ella, el de la carpeta
   * más cercana hacia arriba (`holds`; adentro de una de reportes, `dayReports`, vale `day` o `plan`: se guarda el que
   * manda la app). Vacío si no es ninguno de los seis.
   */
  private linkKindsOf(pageId: string): SceneLinkKind[] {
    const six = (k: unknown): SceneLinkKind[] => ((SCENE_LINK_KINDS as readonly unknown[]).includes(k) ? [k as SceneLinkKind] : []);
    const own = (this.server.pages.get(pageId)?.settings as Record<string, unknown> | undefined)?.entity;
    if (own && typeof own === 'object' && !Array.isArray(own) && typeof (own as { kind?: unknown }).kind === 'string') return six((own as { kind: string }).kind);
    const seen = new Set<string>([pageId]);
    for (let cur = this.server.pages.get(pageId)?.parent_id ?? null; cur && !seen.has(cur); cur = this.server.pages.get(cur)?.parent_id ?? null) {
      seen.add(cur);
      const s = (this.server.pages.get(cur)?.settings ?? {}) as Record<string, unknown>;
      if (typeof s.holds === 'string' && s.holds !== '') return six(s.holds);
      if (s.dayReports && typeof s.dayReports === 'object' && !Array.isArray(s.dayReports)) return ['day', 'plan'];
    }
    return [];
  }

  /**
   * El trigger `pages_trash_related`: la página (una escena o algo de arriba) entró o salió de la papelera. Se rearma lo
   * relacionado de cada miembro activo de los vendors y artistas vivos que tienen una escena en esa rama.
   */
  private relatedTrashSync(projectId: string, pageId: string): void {
    if (!this.server.sceneLinksOn() || this.lm.has('relatedTrash')) return;
    const inBranch = (id: string) => {
      const seen = new Set<string>();
      for (let cur: string | null = id; cur && !seen.has(cur); cur = this.server.pages.get(cur)?.parent_id ?? null) {
        if (cur === pageId) return true;
        seen.add(cur);
      }
      return false;
    };
    for (const v of this.server.vendors) {
      if (v.project_id !== projectId || v.deleted_at || !v.scenes.some(inBranch)) continue;
      for (const email of v.emails) {
        const uid = [...this.server.members].find(([, m]) => !m.removed_at && m.email.toLowerCase() === email)?.[0];
        if (uid) this.syncRelated(uid, projectId, v);
      }
    }
  }

  /** Las páginas relacionadas con las escenas válidas de un vendor (o artista), sin repetir. */
  private relatedPagesOf(v: FakeVendor): string[] {
    const scenes = new Set(this.lm.has('relatedScenes') ? this.server.pages.keys() : v.scenes.filter((p) => this.vendorSceneOk(p)));
    // Como `private.vendor_related_pages`: las de sus escenas que hoy pueden ser relacionadas (`scene_link_page_ok`).
    return [...new Set(this.server.sceneLinks.filter((l) => l.project_id === v.project_id && scenes.has(l.scene_id) && this.linkPageOk(l.page_id, l.kind)).map((l) => l.page_id))];
  }

  /** `private.scene_link_page_ok`: viva, no es una escena ni una carpeta, y su tipo real es el que dice la relación. */
  private linkPageOk(pageId: string, kind: SceneLinkKind): boolean {
    const page = this.server.pages.get(pageId);
    return !!page && this.pageAlive(pageId) && !isSceneRow(page) && !isFolderMarked(page.settings) && this.linkKindsOf(pageId).includes(kind);
  }

  /**
   * Lo relacionado que ve una persona por su vendor (la parte nueva de `private.vendor_sync_email`): un permiso `view`
   * con el vendor y `related` sobre cada página relacionada con una escena válida del vendor. No le da nada a quien ya
   * ve la página por otro camino, no toca un permiso propio, y saca lo que ya no corresponde. Devuelve lo que empieza a
   * verse.
   */
  private syncRelated(uid: string, projectId: string, vendor: FakeVendor | undefined): string[] {
    if (!this.server.sceneLinksOn()) return [];
    const lm = this.lm;
    const ids = new Set(this.server.vendors.filter((v) => v.project_id === projectId).map((v) => v.id));
    const want = new Set(vendor ? this.relatedPagesOf(vendor) : []);
    const grants = this.server.grants;
    for (let i = grants.length - 1; i >= 0; i--) {
      const g = grants[i];
      if (g.user_id !== uid || !g.related || !g.vendor_id || !ids.has(g.vendor_id)) continue;
      const stays = !!vendor && g.vendor_id === vendor.id && (want.has(g.page_id ?? '') || lm.has('relatedRemove'));
      if (!stays) grants.splice(i, 1);
    }
    const reset: string[] = [];
    if (!vendor) return reset;
    for (const p of want) {
      if (!this.pageAlive(p) || grants.some((g) => g.user_id === uid && g.page_id === p)) continue;
      if (!lm.has('relatedAlready') && this.server.pageLevel(uid, p) >= 1) continue;
      grants.push({
        id: crypto.randomUUID(),
        user_id: uid,
        project_id: null,
        page_id: p,
        level: lm.has('relatedLevel') ? vendor.level : 'view',
        granted_by: this.userId,
        vendor_id: vendor.id,
        related: true,
      });
      this.server.cleanReset({ pageId: p });
      reset.push(p);
    }
    return reset;
  }

  /** `public.visible_skeleton`: lo vivo de arriba de lo que la sesión ve, que ella no ve, con tres ajustes. */
  async fetchSkeleton(projectId: string): Promise<SkeletonRow[]> {
    this.server.check();
    if (!this.team || !this.server.sceneLinksOn()) throw new RemoteError('visible_skeleton does not exist', true, 'PGRST202');
    if (this.server.projectDeleted(projectId) || !this.server.role(this.userId)) return [];
    const lm = this.lm;
    const sees = (id: string) => this.server.pageLevel(this.userId, id) >= 1;
    const mine = [...this.server.pages.values()].filter((p) => p.workspace_id === projectId && sees(p.id));
    if (mine.length === 0) return [];
    const out = new Map<string, SkeletonRow>();
    const add = (page: PageRow) => {
      const from = (page.settings ?? {}) as Record<string, unknown>;
      const settings: Record<string, unknown> = {};
      for (const key of lm.has('skeletonSettings') ? Object.keys(from) : ['holds', 'dayReports', 'graph']) if (from[key] !== undefined) settings[key] = from[key];
      out.set(page.id, { id: page.id, parent_id: page.parent_id, title: page.title, icon: page.icon, sort_key: page.sort_key, settings: settings as SkeletonRow['settings'] });
    };
    if (lm.has('skeletonAncestors')) {
      for (const p of this.server.pages.values()) if (p.workspace_id === projectId && this.pageAlive(p.id) && !sees(p.id)) add(p);
      return [...out.values()];
    }
    for (const page of mine) {
      const seen = new Set<string>();
      for (let cur = page.parent_id; cur && !seen.has(cur); cur = this.server.pages.get(cur)?.parent_id ?? null) {
        seen.add(cur);
        const up = this.server.pages.get(cur);
        if (!up || !this.pageAlive(cur)) break;
        if (sees(cur) && !lm.has('skeletonUnseen')) continue;
        add(up);
      }
    }
    return [...out.values()];
  }

  /** Lo que contestó `merged_links`, en orden (para mirar que no se cuele nada y que lo repetido no se vuelva a bajar). */
  readonly mergedLinksAnswers: MergedLinks[] = [];

  /** `public.merged_links` (20261223120000_enlaces_integrados.sql): solo lo que lleva a una página viva que la sesión ve. */
  async fetchMergedLinks(projectId: string, sig: string | null): Promise<MergedLinks> {
    this.server.check();
    if ((this.server.settings?.schemaVersion ?? 0) < MERGED_LINKS_SCHEMA_VERSION) throw new RemoteError('merged_links does not exist', true, 'PGRST202');
    const role = this.server.role(this.userId);
    const links: MergedLink[] = [];
    if (role && (role === 'guest' || this.server.projectLevel(this.userId, projectId) < 3)) {
      const pointer = (id: string) => {
        const row = this.server.pages.get(id);
        const raw = row?.deleted_at && row.workspace_id === projectId ? row.settings?.merged : undefined;
        return raw && typeof raw.into === 'string' && typeof raw.seq === 'number' ? raw : undefined;
      };
      for (const row of this.server.pages.values()) {
        const first = pointer(row.id);
        if (!first || this.server.pageLevel(this.userId, row.id) >= 1) continue;
        const seen = new Set([row.id]);
        let into = first.into;
        while (pointer(into) && !seen.has(into) && seen.size < 5) {
          seen.add(into);
          into = pointer(into)!.into;
        }
        if (this.server.pages.get(into)?.workspace_id !== projectId || !this.pageAlive(into) || this.server.pageLevel(this.userId, into) < 1) continue;
        links.push({ id: row.id, into, ...(typeof first.block === 'string' ? { block: first.block } : {}) });
      }
    }
    links.sort((a, b) => (a.id < b.id ? -1 : 1));
    const now = await sha256Hex(new TextEncoder().encode(JSON.stringify(links)));
    const answer: MergedLinks = now === sig ? { sig: now } : { sig: now, links };
    this.mergedLinksAnswers.push(answer);
    return answer;
  }

  private projectLinks(projectId: string): SceneLink[] {
    return this.server.sceneLinks.filter((l) => l.project_id === projectId).map((l) => ({ scene: l.scene_id, page: l.page_id, kind: l.kind }));
  }

  /** `public.scene_links_digest`: la huella de las relaciones del proyecto, o `null` a quien no las publica. */
  async sceneLinksDigest(projectId: string): Promise<string | null> {
    this.server.check();
    if (!this.server.sceneLinksOn()) throw new RemoteError('scene_links_digest does not exist', true, 'PGRST202');
    if (!this.lm.has('readWho') && !this.canPublishLinks(projectId)) return null;
    return sceneLinksDigest(this.projectLinks(projectId));
  }

  /** `public.scene_links_list`: todas las relaciones del proyecto, para quien las publica. */
  async sceneLinksList(projectId: string): Promise<SceneLink[]> {
    this.server.check();
    if (!this.server.sceneLinksOn()) throw new RemoteError('scene_links_list does not exist', true, 'PGRST202');
    if (!this.lm.has('readWho') && !this.canPublishLinks(projectId)) throw new RemoteError('forbidden', true);
    return sortSceneLinks(this.projectLinks(projectId));
  }

  /** Cuántas veces se llamó a `set_scene_links`, con qué (para las pruebas del publicador). */
  readonly setSceneLinksCalls: { projectId: string; scenes: string[]; links: SceneLink[] }[] = [];

  /** `public.set_scene_links`: reemplaza las relaciones de `scenes` por `links`, todo o nada, y resincroniza a los vendors. */
  async setSceneLinks(projectId: string, scenes: string[], links: SceneLink[]): Promise<SceneLinksResult> {
    this.server.check();
    if (!this.server.sceneLinksOn()) throw new RemoteError('set_scene_links does not exist', true, 'PGRST202');
    this.setSceneLinksCalls.push({ projectId, scenes: [...scenes], links: links.map((l) => ({ ...l })) });
    const lm = this.lm;
    if (!this.canPublishLinks(projectId)) throw new RemoteError('forbidden', true);
    if (!lm.has('caps') && (scenes.length > SCENE_LINKS_MAX_SCENES || links.length > SCENE_LINKS_MAX_LINKS)) throw new RemoteError('too_many', true);
    const listed = new Set(scenes);
    if (!lm.has('cleanOff') && !this.server.cleanOn()) throw new RemoteError('clean_off', true);
    if (!lm.has('linkInScenes') && links.some((l) => !listed.has(l.scene))) throw new RemoteError('invalid', true);
    const pages = this.server.pages;
    const sceneOk = (id: string) => {
      const page = pages.get(id);
      return lm.has('linkScene') ? !!page : !!page && page.workspace_id === projectId && isSceneRow(page) && this.pageAlive(id);
    };
    const pageOk = (l: SceneLink) => {
      const page = pages.get(l.page);
      if (!page) return false;
      if (!lm.has('linkProject') && page.workspace_id !== projectId) return false;
      if (!lm.has('linkAlive') && !this.pageAlive(l.page)) return false;
      if (!lm.has('linkNotScene') && isSceneRow(page)) return false;
      if (!lm.has('linkNotFolder') && isFolderMarked(page.settings)) return false;
      if (!lm.has('linkKind') && !this.linkKindsOf(l.page).includes(l.kind)) return false;
      return true;
    };
    const next = new Map<string, FakeSceneLink>();
    let skipped = 0;
    const now = new Date(this.server.now()).toISOString();
    for (const l of links) {
      const key = `${l.scene}|${l.page}`;
      if (next.has(key) || !sceneOk(l.scene) || !pageOk(l)) {
        // También lo repetido cuenta como descartado.
        skipped++;
        continue;
      }
      next.set(key, { project_id: projectId, scene_id: l.scene, page_id: l.page, kind: l.kind, reported_by: this.userId, reported_at: now });
    }
    const all = this.server.sceneLinks;
    const replaced = (l: FakeSceneLink) => l.project_id === projectId && (lm.has('replaceScoped') || listed.has(l.scene_id));
    const before = new Map(all.filter(replaced).map((l) => [`${l.scene_id}|${l.page_id}`, l]));
    const removed = [...before.keys()].filter((k) => !next.has(k)).length;
    const added = [...next.keys()].filter((k) => !before.has(k)).length;
    for (let i = all.length - 1; i >= 0; i--) if (replaced(all[i])) all.splice(i, 1);
    all.push(...next.values());
    if (!lm.has('resync')) {
      // Lo que ve cada correo de los vendors (y artistas) que tienen alguna de esas escenas.
      for (const v of this.server.vendors) {
        if (v.project_id !== projectId || v.deleted_at || !v.scenes.some((p) => listed.has(p))) continue;
        for (const email of v.emails) {
          const uid = [...this.server.members].find(([, m]) => !m.removed_at && m.email.toLowerCase() === email)?.[0];
          if (uid) this.syncRelated(uid, projectId, v);
        }
      }
    }
    return { added, removed, skipped };
  }

  async sceneVendorsList(projectId: string): Promise<SceneVendorsList> {
    this.server.check();
    const cap = this.vendorCap(projectId);
    if (cap === 0) throw this.denied('not_allowed');
    const role = this.server.role(this.userId);
    const admin = (role === 'owner' || role === 'admin') && this.canShare({ projectId });
    const team = (this.server.settings?.schemaVersion ?? 0) >= VENDOR_TEAM_SCHEMA_VERSION;
    const vendors = this.server.vendors
      .filter((v) => v.project_id === projectId && !v.deleted_at && (!team || !v.parent_id || this.am.has('listTop')))
      .map((v) => this.vendorRow(v, team));
    // Lo que ven personas de afuera sin vendor.
    const who = new Map<string, Set<string>>();
    const note = (pageId: string, id: string) => who.set(pageId, (who.get(pageId) ?? new Set()).add(id));
    for (const g of this.server.grants) {
      if (!g.page_id || g.vendor_id || this.server.pages.get(g.page_id)?.workspace_id !== projectId) continue;
      const r = this.server.role(g.user_id);
      const level = this.server.pageLevel(g.user_id, g.page_id);
      if (r && (r === 'guest' || (level >= 1 && level <= 2))) note(g.page_id, `u:${g.user_id}`);
    }
    for (const inv of this.liveInvitations()) {
      for (const el of inv.grants) {
        if ('page_id' in el && this.server.pages.get(el.page_id)?.workspace_id === projectId && (inv.role === 'guest' || el.level === 'view' || el.level === 'comment')) {
          note(el.page_id, `i:${inv.id}`);
        }
      }
    }
    const others = new Map([...who].filter(([p]) => this.pageAlive(p)).map(([p, ids]) => [p, ids.size]));
    return { cap: cap as 1 | 2, admin, vendors, others };
  }

  async saveSceneVendors(projectId: string, ops: VendorOp[]): Promise<SaveVendorsResult> {
    this.server.check();
    const vm = this.vm;
    const fail = (message: string, code = '22023') => new RemoteError(message, true, code);
    const cap = this.vendorCap(projectId);
    if (cap === 0) throw this.denied('not_allowed');
    const role = this.server.role(this.userId);
    const admin = (role === 'owner' || role === 'admin') && this.canShare({ projectId });
    if (!this.server.cleanOn()) throw fail('clean_off', 'P0001');
    if (!Array.isArray(ops) || ops.length === 0 || ops.length > 100) throw fail('ops_invalid');
    const lv = (l: string) => levelValue(l as GrantLevel);
    const validFields = (name: unknown, code: unknown, color: unknown, level: unknown) =>
      typeof name === 'string' && name === name.trim() && name.length >= 1 && name.length <= 80 &&
      typeof code === 'string' && /^[A-Z0-9]{0,4}$/.test(code) &&
      typeof color === 'string' && /^#[0-9a-f]{6}$/.test(color) &&
      (level === 'view' || level === 'comment');
    const backup = vm.has('allOrNothing') ? null : structuredClone(this.server.vendors);
    const keys: Record<string, string> = {};
    const seen = new Set<string>();
    const emails = new Set<string>();
    const resetPages: string[] = [];
    try {
      for (const op of ops) {
        let v: FakeVendor;
        let touch = false;
        if (op.op === 'create') {
          if (this.server.vendors.filter((x) => x.project_id === projectId && !x.deleted_at && !x.parent_id).length >= 100) throw fail('too_many_vendors');
          const name = typeof op.name === 'string' ? op.name.trim() : op.name;
          if (!validFields(name, op.code ?? '', op.color, op.level)) throw fail('vendor_invalid');
          if (lv(op.level) > cap && !vm.has('levelSet')) throw this.denied('level_not_allowed');
          v = { id: crypto.randomUUID(), project_id: projectId, name: name as string, code: op.code ?? '', color: op.color, level: op.level, created_at: new Date(this.server.now()).toISOString(), deleted_at: null, emails: [], scenes: [] };
          this.server.vendors.push(v);
          if (op.key) keys[op.key] = v.id;
        } else if (op.op === 'update' || op.op === 'delete') {
          const found = this.server.vendors.find((x) => x.id === op.id && x.project_id === projectId && !x.deleted_at);
          if (!found) throw new RemoteError('vendor_not_found', true, 'P0002');
          if (seen.has(found.id)) throw fail('ops_invalid');
          // Un artista: el proyecto solo lo borra o le saca correos.
          if (found.parent_id && op.op === 'update' && !this.am.has('ownerArtistOps') &&
              Object.keys(op).some((k) => !['op', 'id', 'remove_emails'].includes(k))) {
            throw fail('ops_invalid');
          }
          v = found;
          seen.add(v.id);
          if (op.op === 'delete') {
            v.deleted_at = new Date(this.server.now()).toISOString();
            if (!vm.has('deleteRevokes')) for (const e of v.emails) emails.add(e);
            for (const e of this.followArtists(v)) emails.add(e);
            continue;
          }
          const next = {
            name: op.name !== undefined ? op.name.trim() : v.name,
            code: op.code !== undefined ? op.code : v.code,
            color: op.color !== undefined ? op.color : v.color,
            level: op.level !== undefined ? op.level : v.level,
          };
          if (!validFields(next.name, next.code, next.color, next.level)) throw fail('vendor_invalid');
          if (op.level !== undefined && op.level !== v.level) {
            if (lv(op.level) > cap && lv(op.level) > lv(v.level) && !vm.has('levelSet')) throw this.denied('level_not_allowed');
            touch = true;
          }
          Object.assign(v, next);
        } else {
          throw fail('ops_invalid');
        }
        seen.add(v.id);
        const list = (key: 'add_scenes' | 'remove_scenes' | 'add_emails' | 'remove_emails' | 'reinvite'): string[] => {
          const x = (op as Record<string, unknown>)[key];
          if (x === undefined) return [];
          if (!Array.isArray(x) || x.some((y) => typeof y !== 'string')) throw fail('ops_invalid');
          return x as string[];
        };
        const more = list('add_scenes').length + list('add_emails').length + list('reinvite').length > 0;
        if (more && lv(v.level) > cap && !vm.has('levelAdd')) throw this.denied('level_not_allowed');
        for (const p of list('remove_scenes')) {
          const at = v.scenes.indexOf(p);
          if (at < 0) throw fail('page_invalid');
          v.scenes.splice(at, 1);
          touch = true;
        }
        const added: string[] = [];
        for (const p of list('add_scenes')) {
          const page = this.server.pages.get(p);
          const ok =
            !!page &&
            (vm.has('sceneProject') || page.workspace_id === projectId) &&
            (vm.has('sceneAlive') || this.pageAlive(p)) &&
            (vm.has('sceneMark') || isSceneRow(page)) &&
            (vm.has('sceneSees') || (admin ? this.server.userCanSharePage(this.userId, p) : this.server.pageLevel(this.userId, p) >= 1));
          if (!ok) throw fail('page_invalid');
          if (!vm.has('sceneEntities') && (isFolderMarked(page.settings) || this.branchHasEntities(p))) throw fail('scene_contains_entities', 'P0001');
          if (v.scenes.includes(p)) throw fail('page_invalid');
          v.scenes.push(p);
          added.push(p);
          touch = true;
        }
        for (const raw of list('remove_emails')) {
          const e = raw.trim().toLowerCase();
          const at = v.emails.indexOf(e);
          if (at < 0) throw new RemoteError('email_not_found', true, 'P0002');
          v.emails.splice(at, 1);
          v.byTeam = v.byTeam?.filter((x) => x !== e);
          emails.add(e);
        }
        for (const raw of list('add_emails')) {
          const e = raw.trim().toLowerCase();
          if (!/^[^@\s]+@[^@\s]+$/.test(e) || e.length > 320) throw fail('email_invalid');
          if (!admin && !vm.has('ownEmail') && e === this.email.toLowerCase()) throw this.denied('own_email');
          if (v.emails.includes(e)) throw new RemoteError('email_exists', true, 'P0001');
          v.emails.push(e);
          emails.add(e);
        }
        for (const raw of list('reinvite')) {
          const e = raw.trim().toLowerCase();
          if (!v.emails.includes(e)) throw new RemoteError('email_not_found', true, 'P0002');
          emails.add(e);
        }
        if (v.emails.length > 30) throw fail('too_many_emails');
        if (touch) {
          for (const e of v.emails) emails.add(e);
          for (const e of this.followArtists(v)) emails.add(e);
        }
        if (added.length > 0 && v.emails.length > 0) resetPages.push(...added);
      }
      if (!vm.has('emailOne')) {
        const count = new Map<string, number>();
        for (const v of this.server.vendors) {
          if (v.project_id !== projectId || v.deleted_at) continue;
          for (const e of v.emails) count.set(e, (count.get(e) ?? 0) + 1);
        }
        if ([...count.values()].some((n) => n > 1)) throw fail('email_in_other_vendor', 'P0001');
      }
      this.checkTeamWriteVersion();
    } catch (err) {
      if (backup) this.server.vendors.splice(0, this.server.vendors.length, ...backup);
      throw err;
    }
    for (const p of resetPages) this.server.cleanReset({ pageId: p });
    const reset = new Set(resetPages);
    const pending: string[] = [];
    for (const e of [...emails].sort()) {
      for (const p of this.vendorSyncEmail(projectId, e)) reset.add(p);
      if (this.liveVendorInvitations(e).some((i) => this.server.vendors.find((v) => v.id === i.vendor_id)?.project_id === projectId)) pending.push(e);
    }
    return { keys, reset: [...reset], pending };
  }

  async setShareScenes(projectId: string, userId: string, on: boolean): Promise<void> {
    this.server.check();
    const role = this.server.role(this.userId);
    if (!role || (!this.vm.has('flagWho') && (!(role === 'owner' || role === 'admin') || !this.canShare({ projectId })))) {
      throw this.denied('not_allowed');
    }
    const g = this.server.grants.find((x) => x.user_id === userId && x.project_id === projectId);
    if (!g || !this.server.role(userId)) throw new RemoteError('grant_not_found', true, 'P0002');
    this.checkTeamWriteVersion();
    g.share_scenes = on;
  }

  // --- El equipo de un vendor y sus artistas: las reglas de 20261122120000_vendor_artistas.sql (`ARTIST_MUTANTS`) ---

  async vendorTeamGet(projectId: string): Promise<VendorTeam> {
    this.server.check();
    const v = this.vendorTeamOf(projectId);
    if (!v) throw this.denied('not_allowed');
    const row = this.vendorRow(v, true);
    const artists = row.artists ?? [];
    delete row.artists;
    return { me: this.email.toLowerCase(), vendor: row, artists };
  }

  async saveVendorTeam(projectId: string, ops: VendorTeamOp[], vendorId?: string): Promise<SaveVendorsResult> {
    this.server.check();
    const am = this.am;
    const fail = (message: string, code = '22023') => new RemoteError(message, true, code);
    const parent = this.vendorTeamOf(projectId);
    if (!parent) throw this.denied('not_allowed');
    // La ventana tenía abierto otro vendor (a la sesión la pasaron de equipo mientras tanto).
    if (vendorId && vendorId !== parent.id) throw fail('vendor_changed', 'P0001');
    if (!this.server.cleanOn()) throw fail('clean_off', 'P0001');
    if (!Array.isArray(ops) || ops.length === 0 || ops.length > 100) throw fail('ops_invalid');
    const me = this.email.toLowerCase();
    const validFields = (name: unknown, code: unknown, color: unknown, level: unknown) =>
      typeof name === 'string' && name === name.trim() && name.length >= 1 && name.length <= 80 &&
      typeof code === 'string' && /^[A-Z0-9]{0,4}$/.test(code) &&
      typeof color === 'string' && /^#[0-9a-f]{6}$/.test(color) &&
      (level === 'view' || level === 'comment');
    const backup = structuredClone(this.server.vendors);
    const keys: Record<string, string> = {};
    const seen = new Set<string>();
    const emails = new Set<string>();
    const resetPages: string[] = [];
    const list = (op: VendorTeamOp, key: 'add_scenes' | 'remove_scenes' | 'add_emails' | 'remove_emails' | 'reinvite'): string[] => {
      const x = (op as Record<string, unknown>)[key];
      if (x === undefined) return [];
      if (!Array.isArray(x) || x.some((y) => typeof y !== 'string')) throw fail('ops_invalid');
      return x as string[];
    };
    try {
      for (const op of ops) {
        if (op.op === 'team') {
          if (Object.keys(op).some((k) => !['op', 'add_emails', 'remove_emails', 'reinvite'].includes(k))) throw fail('ops_invalid');
          for (const raw of list(op, 'remove_emails')) {
            const e = raw.trim().toLowerCase();
            if (e === me && !am.has('teamOwn')) throw this.denied('own_email');
            const at = parent.emails.indexOf(e);
            if (at >= 0 && !parent.byTeam?.includes(e) && !am.has('teamLocked')) throw this.denied('email_locked');
            if (at < 0) throw new RemoteError('email_not_found', true, 'P0002');
            parent.emails.splice(at, 1);
            parent.byTeam = parent.byTeam?.filter((x) => x !== e);
            emails.add(e);
          }
          for (const raw of list(op, 'add_emails')) {
            const e = raw.trim().toLowerCase();
            if (!/^[^@\s]+@[^@\s]+$/.test(e) || e.length > 320) throw fail('email_invalid');
            if (parent.emails.includes(e)) throw new RemoteError('email_exists', true, 'P0001');
            parent.emails.push(e);
            parent.byTeam = [...(parent.byTeam ?? []), e];
            emails.add(e);
          }
          for (const raw of list(op, 'reinvite')) {
            const e = raw.trim().toLowerCase();
            if (!parent.emails.includes(e)) throw new RemoteError('email_not_found', true, 'P0002');
            emails.add(e);
          }
          if (parent.emails.length > 30) throw fail('too_many_emails');
          continue;
        }
        let a: FakeVendor;
        let touch = false;
        if (op.op === 'create') {
          if (this.server.vendors.filter((x) => x.parent_id === parent.id && !x.deleted_at).length >= 100) throw fail('too_many_vendors');
          const name = typeof op.name === 'string' ? op.name.trim() : op.name;
          if (!validFields(name, op.code ?? '', op.color, op.level)) throw fail('vendor_invalid');
          a = { id: crypto.randomUUID(), project_id: projectId, parent_id: parent.id, name: name as string, code: op.code ?? '', color: op.color, level: op.level, created_at: new Date(this.server.now()).toISOString(), deleted_at: null, emails: [], byTeam: [], scenes: [] };
          this.server.vendors.push(a);
          if (op.key) keys[op.key] = a.id;
        } else if (op.op === 'update' || op.op === 'delete') {
          const found = this.server.vendors.find((x) => x.id === op.id && x.parent_id === parent.id && !x.deleted_at);
          if (!found) throw new RemoteError('vendor_not_found', true, 'P0002');
          if (seen.has(found.id)) throw fail('ops_invalid');
          a = found;
          seen.add(a.id);
          if (op.op === 'delete') {
            a.deleted_at = new Date(this.server.now()).toISOString();
            for (const e of a.emails) emails.add(e);
            continue;
          }
          const next = {
            name: op.name !== undefined ? op.name.trim() : a.name,
            code: op.code !== undefined ? op.code : a.code,
            color: op.color !== undefined ? op.color : a.color,
            level: op.level !== undefined ? op.level : a.level,
          };
          if (!validFields(next.name, next.code, next.color, next.level)) throw fail('vendor_invalid');
          if (op.level !== undefined && op.level !== a.level) touch = true;
          Object.assign(a, next);
        } else {
          throw fail('ops_invalid');
        }
        seen.add(a.id);
        if (levelValue(a.level) > levelValue(parent.level) && !am.has('artistLevel')) throw this.denied('level_not_allowed');
        for (const p of list(op, 'remove_scenes')) {
          const at = a.scenes.indexOf(p);
          if (at < 0) throw fail('page_invalid');
          a.scenes.splice(at, 1);
          touch = true;
        }
        const added: string[] = [];
        for (const p of list(op, 'add_scenes')) {
          if ((!parent.scenes.includes(p) && !am.has('artistScenes')) || !this.vendorSceneOk(p) || a.scenes.includes(p)) throw fail('page_invalid');
          a.scenes.push(p);
          added.push(p);
          touch = true;
        }
        for (const raw of list(op, 'remove_emails')) {
          const e = raw.trim().toLowerCase();
          const at = a.emails.indexOf(e);
          if (at < 0) throw new RemoteError('email_not_found', true, 'P0002');
          a.emails.splice(at, 1);
          emails.add(e);
        }
        for (const raw of list(op, 'add_emails')) {
          const e = raw.trim().toLowerCase();
          if (!/^[^@\s]+@[^@\s]+$/.test(e) || e.length > 320) throw fail('email_invalid');
          if (e === me) throw this.denied('own_email');
          if (a.emails.includes(e)) throw new RemoteError('email_exists', true, 'P0001');
          a.emails.push(e);
          a.byTeam = [...(a.byTeam ?? []), e];
          emails.add(e);
        }
        for (const raw of list(op, 'reinvite')) {
          const e = raw.trim().toLowerCase();
          if (!a.emails.includes(e)) throw new RemoteError('email_not_found', true, 'P0002');
          emails.add(e);
        }
        if (a.emails.length > 30) throw fail('too_many_emails');
        if (touch) for (const e of a.emails) emails.add(e);
        if (added.length > 0 && a.emails.length > 0) resetPages.push(...added);
      }
      // Un correo, un solo lugar vivo del proyecto. El error no dice dónde está el otro.
      const count = new Map<string, number>();
      for (const v of this.server.vendors) {
        if (v.project_id !== projectId || v.deleted_at) continue;
        for (const e of v.emails) count.set(e, (count.get(e) ?? 0) + 1);
      }
      if ([...count.values()].some((n) => n > 1)) throw fail('email_in_use', 'P0001');
      this.checkTeamWriteVersion();
    } catch (err) {
      this.server.vendors.splice(0, this.server.vendors.length, ...backup);
      throw err;
    }
    for (const p of resetPages) this.server.cleanReset({ pageId: p });
    const reset = new Set(resetPages);
    const pending: string[] = [];
    for (const e of [...emails].sort()) {
      for (const p of this.vendorSyncEmail(projectId, e)) reset.add(p);
      if (this.liveVendorInvitations(e).some((i) => this.server.vendors.find((v) => v.id === i.vendor_id)?.project_id === projectId)) pending.push(e);
    }
    return { keys, reset: [...reset], pending };
  }

  /** `private.can_share`. */
  // --- pedidos de acceso (P.30): las reglas de 20261031120000_access_requests.sql y 20261102120000_access_requests_paginas.sql,
  // con el tope de 20 filas nuevas por persona y día, renovar como mucho una vez por hora, las 24 horas de un rechazo y de
  // un `void`, y los 30 días de la lista y de decidir; el reloj es el del servidor (`server.now()`) ---

  /** Las páginas vivas que usan el archivo (sin los usos ajenos ni los sacados). */
  private aliveFilePages(fileId: string): string[] {
    return [...this.server.pageFiles]
      .map((k) => k.split(':'))
      .filter(([, f]) => f === fileId)
      .map(([p]) => p)
      .filter((p) => this.server.pages.has(p) && !this.server.pageInTrash(p) && !this.server.pageInDeletedProject(p));
  }

  /** El archivo se mandó a la papelera de Drive (`files.purged_at`): no vale pedirlo ni decidirlo. */
  private filePurged(fileId: string): boolean {
    return !!this.server.mediaFiles.get(fileId)?.purged_at;
  }

  /** Hace cuánto (en ms, con el reloj del servidor) pasó algo guardado como texto ISO. */
  private agoMs(iso: string | null): number {
    return iso === null ? Infinity : this.server.now() - Date.parse(iso);
  }

  /** Un rechazo de lo mismo a esa persona en las últimas 24 horas (`decided_at > now() - interval '24 hours'`). */
  private declinedLately(match: (r: FakeServer['accessRequests'][number]) => boolean): boolean {
    return this.server.accessRequests.some((r) => match(r) && r.state === 'declined' && this.agoMs(r.decided_at) < ACCESS_DAY_MS);
  }

  /**
   * El camino común de `request_access` y `request_page_access` después de `has_access`: el pedido abierto se renueva
   * (una vez por hora; un `void` de más de un día se vuelve a mirar), y uno nuevo cuenta en el tope y queda `void` si no vale.
   */
  private askAccess(match: (r: FakeServer['accessRequests'][number]) => boolean, valid: () => boolean, target: { file_id: string | null; target_page_id: string | null }): 'sent' {
    const now = new Date(this.server.now()).toISOString();
    const open = this.server.accessRequests.find((r) => match(r) && (r.state === 'pending' || r.state === 'void'));
    if (open) {
      if (this.agoMs(open.asked_at) > ACCESS_HOUR_MS) {
        open.asked_at = now;
        open.times = Math.min(open.times + 1, 1000);
        if (open.state === 'void' && this.agoMs(open.created_at) > ACCESS_DAY_MS && valid()) open.state = 'pending';
      }
      return 'sent';
    }
    const today = this.server.accessRequests.filter((r) => r.user_id === this.userId && this.agoMs(r.created_at) < ACCESS_DAY_MS).length;
    if (today >= ACCESS_REQUESTS_PER_DAY) throw new RemoteError('rate_limited', true, 'P0001');
    this.server.accessRequests.push({
      id: crypto.randomUUID(),
      user_id: this.userId,
      ...target,
      state: valid() ? 'pending' : 'void',
      times: 1,
      created_at: now,
      asked_at: now,
      decided_at: null,
      decided_by: null,
      page_id: null,
      level: null,
    });
    return 'sent';
  }

  /** `request_access`: `sent` exista o no el archivo (`void` si no vale), `has_access` si ya lo ve. */
  async requestAccess(fileId: string): Promise<'sent' | 'has_access'> {
    this.server.check();
    if (!this.server.role(this.userId)) throw new RemoteError('not_member', true, '42501');
    if (this.aliveFilePages(fileId).some((p) => this.server.pageLevel(this.userId, p) >= 1)) return 'has_access';
    const mine = (r: FakeServer['accessRequests'][number]) => r.user_id === this.userId && r.file_id === fileId;
    return this.askAccess(mine, () => !this.filePurged(fileId) && this.aliveFilePages(fileId).length > 0 && !this.declinedLately(mine), {
      file_id: fileId,
      target_page_id: null,
    });
  }

  /** La página está viva (ni ella ni una de arriba en la papelera, proyecto sin borrar). */
  private pageAlive(pageId: string): boolean {
    return this.server.pages.has(pageId) && !this.server.pageInTrash(pageId) && !this.server.pageInDeletedProject(pageId);
  }

  /** `request_page_access` (entrega 3): `sent` exista o no la página (`void` si no vale), `has_access` si ya la ve. */
  async requestPageAccess(pageId: string): Promise<'sent' | 'has_access'> {
    this.server.check();
    if (!this.server.role(this.userId)) throw new RemoteError('not_member', true, '42501');
    if (this.server.pages.has(pageId) && this.server.pageLevel(this.userId, pageId) >= 1) return 'has_access';
    const mine = (r: FakeServer['accessRequests'][number]) => r.user_id === this.userId && r.target_page_id === pageId;
    return this.askAccess(mine, () => this.pageAlive(pageId) && !this.declinedLately(mine), { file_id: null, target_page_id: pageId });
  }

  // --- Pedir una escena desde su link (B-2): las reglas de 20261119120000_pedir_escena.sql, con sus mutantes ---

  /**
   * `private.scene_request_projects`: los proyectos sin borrar que nombra un pedido, entre los que quien llama puede
   * compartir (el id, o el texto: entero gana a la primera palabra), con `exact` (por el id o el nombre entero).
   */
  private sceneRequestProjects(r: Pick<SceneAccessRequestRow, 'project_id' | 'project_text'>, skipShare: boolean): { pid: string; exact: boolean }[] {
    const m = this.server.sceneRequestMutants;
    const mine = (id: string) => skipShare || this.canShare({ projectId: id });
    const live = [...this.server.projects.values()].filter((p) => !this.server.projectDeleted(p.id) && (m.has('shareFirst') || mine(p.id)));
    const after = (list: { pid: string; exact: boolean }[]) => (m.has('shareFirst') ? list.filter((x) => mine(x.pid)) : list);
    if (r.project_id !== null) return after(live.some((p) => p.id === r.project_id) ? [{ pid: r.project_id, exact: true }] : []);
    const text = r.project_text ?? '';
    const exact = live.filter((p) => projectTextKey(p.name) === text).map((p) => ({ pid: p.id, exact: true }));
    const byCode = live.filter((p) => projectTextCode(projectTextKey(p.name)) === text).map((p) => ({ pid: p.id, exact: false }));
    if (m.has('listExact')) return after([...exact, ...byCode.filter((b) => !exact.some((e) => e.pid === b.pid))]);
    return after(exact.length > 0 ? exact : byCode);
  }

  /** `request_scene_access`: siempre `sent`; el tope cuenta todas las llamadas; un repetido renueva su fila. */
  async requestSceneAccess(target: SceneTarget): Promise<'sent'> {
    this.server.check();
    const m = this.server.sceneRequestMutants;
    if (!m.has('member') && !this.server.role(this.userId)) throw new RemoteError('not_member', true, '42501');
    const text = target.projectText === null ? null : projectTextKey(target.projectText);
    const scene = sceneTextKey(target.scene ?? '');
    if (
      (target.projectId === null) === (text === null) ||
      (text !== null && (text.length < 1 || text.length > 200)) ||
      scene.length < 1 ||
      scene.length > 80
    ) {
      throw new RemoteError('target_invalid', true, '22023');
    }
    if (m.has('sameAnswer') && target.projectId !== null && !this.server.projects.has(target.projectId)) return 'no_project' as 'sent';
    const nowMs = this.server.now();
    const now = new Date(nowMs).toISOString();
    const key = target.projectId ?? `t:${text}`;
    const same = (r: SceneAccessRequestRow) =>
      r.user_id === this.userId && (r.project_id ?? `t:${r.project_text}`) === key && r.scene_text.toLowerCase() === scene.toLowerCase();
    // Las propias creadas hace más de 30 días, en cualquier estado: se borran al pedir (antes de buscar el repetido, como
    // la base). Depende solo de cuándo pidió la persona, nunca de lo que decidió otro.
    const stale = (r: SceneAccessRequestRow) =>
      r.user_id === this.userId &&
      (m.has('cleanup') ? r.state !== 'pending' && this.agoMs(r.decided_at ?? r.asked_at) >= ACCESS_REQUEST_DAYS_MS : this.agoMs(r.created_at) >= ACCESS_REQUEST_DAYS_MS);
    const open = m.has('dedup') ? undefined : this.server.sceneAccessRequests.find((r) => same(r) && (r.state === 'pending' || r.state === 'void') && !stale(r));
    // El tope: todas las llamadas de la ventana de 24 horas. Si se pasa, el error deshace también la cuenta.
    const calls = this.server.sceneAccessCalls.get(this.userId);
    const next = !calls || nowMs - calls.start >= ACCESS_DAY_MS ? { start: nowMs, calls: 1 } : { start: calls.start, calls: calls.calls + 1 };
    if (m.has('allCalls')) {
      const today = this.server.sceneAccessRequests.filter((r) => r.user_id === this.userId && this.agoMs(r.created_at) < ACCESS_DAY_MS).length;
      if (!open && today >= ACCESS_REQUESTS_PER_DAY) throw new RemoteError('rate_limited', true, 'P0001');
    } else if (next.calls > ACCESS_REQUESTS_PER_DAY) {
      throw new RemoteError('rate_limited', true, 'P0001');
    }
    this.server.sceneAccessCalls.set(this.userId, next);
    for (let i = this.server.sceneAccessRequests.length - 1; i >= 0; i--) {
      if (stale(this.server.sceneAccessRequests[i])) this.server.sceneAccessRequests.splice(i, 1);
    }
    const voided = this.server.sceneAccessRequests.some((r) => same(r) && r.state === 'declined' && this.agoMs(r.decided_at) < ACCESS_DAY_MS);
    if (open) {
      if (this.agoMs(open.asked_at) > ACCESS_HOUR_MS) {
        open.asked_at = now;
        open.times = Math.min(open.times + 1, 1000);
      }
      if (open.state === 'void' && !voided) open.state = 'pending';
      return 'sent';
    }
    this.server.sceneAccessRequests.push({
      id: crypto.randomUUID(),
      user_id: this.userId,
      project_id: target.projectId,
      project_text: text,
      scene_text: scene,
      state: voided ? 'void' : 'pending',
      times: 1,
      created_at: now,
      asked_at: now,
      decided_at: null,
      decided_by: null,
      decided_project: null,
      page_id: null,
      level: null,
    });
    return 'sent';
  }

  /** `scene_access_requests_pending`: dueño o admin; una fila por proyecto del pedido que puede compartir. */
  private sceneRequestsPending(): AccessRequest[] {
    const m = this.server.sceneRequestMutants;
    const role = this.server.role(this.userId);
    if (!role || (!m.has('listRole') && role !== 'owner' && role !== 'admin')) return [];
    const out: AccessRequest[] = [];
    const rows = this.server.sceneAccessRequests
      .filter((r) => r.state === 'pending' && (m.has('listOwn') || r.user_id !== this.userId))
      .filter((r) => m.has('listRecent') || this.agoMs(r.asked_at) < ACCESS_REQUEST_DAYS_MS)
      .filter((r) => m.has('listRemoved') || !!this.server.role(r.user_id))
      .sort((a, b) => (a.asked_at < b.asked_at ? 1 : a.asked_at > b.asked_at ? -1 : a.id < b.id ? -1 : 1));
    // De cada persona, solo sus 20 pendientes más nuevos (antes de resolver el proyecto, como el `row_number` de la base).
    const seen = new Map<string, number>();
    const capped = rows.filter((r) => {
      const n = (seen.get(r.user_id) ?? 0) + 1;
      seen.set(r.user_id, n);
      return m.has('openCap') || n <= ACCESS_OPEN_PER_PERSON;
    });
    for (const r of capped) {
      for (const { pid: projectId, exact } of this.sceneRequestProjects(r, m.has('listShare')).sort((a, b) => (a.pid < b.pid ? -1 : 1))) {
        if (!m.has('listSees') && this.server.projectLevel(r.user_id, projectId) >= 1) continue;
        out.push({
          id: r.id,
          userId: r.user_id,
          email: this.server.members.get(r.user_id)?.email ?? '',
          role: this.server.members.get(r.user_id)?.role ?? 'guest',
          fileId: null,
          targetPageId: null,
          fileName: '',
          mime: '',
          askedAt: r.asked_at,
          times: r.times,
          pages: [],
          scene: m.has('projectText') ? { projectId, text: r.scene_text, linkText: null, exact: true } : { projectId, text: r.scene_text, linkText: r.project_text, exact },
        });
      }
    }
    return out.slice(0, 100);
  }

  /** `decide_scene_access_request`: el mismo `request_not_found` para todo lo que no toca; dar acceso es `set_page_shares`. */
  private async decideSceneRequest(id: string, accept: boolean, projectId: string, pageId: string | null, level: 'view' | 'comment'): Promise<'accepted' | 'declined'> {
    this.server.check();
    const m = this.server.sceneRequestMutants;
    const r = this.server.sceneAccessRequests.find((x) => x.id === id);
    const role = this.server.role(this.userId);
    if (
      !r ||
      (!m.has('decideState') && r.state !== 'pending') ||
      (!m.has('decideRecent') && this.agoMs(r.asked_at) >= ACCESS_REQUEST_DAYS_MS) ||
      (!m.has('decideOwn') && r.user_id === this.userId) ||
      !role ||
      (!m.has('decideRole') && role !== 'owner' && role !== 'admin') ||
      !projectId ||
      (!m.has('decideCandidate') && !this.sceneRequestProjects(r, m.has('decideShare')).some((c) => c.pid === projectId))
    ) {
      throw new RemoteError('request_not_found', true, 'P0002');
    }
    const now = new Date(this.server.now()).toISOString();
    if (!accept) {
      Object.assign(r, { state: 'declined', decided_at: now, decided_by: this.userId, decided_project: projectId });
      return 'declined';
    }
    if (!m.has('level') && level !== 'view' && level !== 'comment') throw new RemoteError('level_invalid', true, '22023');
    if (!pageId) throw new RemoteError('page_invalid', true, '22023');
    const member = this.server.members.get(r.user_id);
    if (!m.has('decideMember') && !this.server.role(r.user_id)) throw new RemoteError('member_not_found', true, 'P0002');
    if (m.has('reuse')) await this.share(r.user_id, { pageId }, level);
    else await this.setPageShares(projectId, member?.email ?? '', [pageId], [], level);
    Object.assign(r, { state: 'accepted', decided_at: now, decided_by: this.userId, decided_project: projectId, page_id: pageId, level });
    return 'accepted';
  }

  /** `access_requests_pending` y `decide_access_request` de esta sesión. */
  accessRequestsRemote(): AccessRequestsRemote {
    const canDecide = () => this.server.role(this.userId) !== 'guest';
    // Dónde se puede dar el permiso: las páginas vivas con el archivo que se pueden compartir, o la página pedida.
    const shareable = (r: FakeServer['accessRequests'][number]) =>
      r.target_page_id !== null
        ? this.pageAlive(r.target_page_id) && canDecide() && this.canShare({ pageId: r.target_page_id })
          ? [r.target_page_id]
          : []
        : this.filePurged(r.file_id!)
          ? []
          : this.aliveFilePages(r.file_id!).filter((p) => canDecide() && this.canShare({ pageId: p }));
    // Los de más de 30 días ni se listan ni se deciden (`asked_at > now() - interval '30 days'`).
    const recent = (r: FakeServer['accessRequests'][number]) => this.agoMs(r.asked_at) < ACCESS_REQUEST_DAYS_MS;
    const sees = (r: FakeServer['accessRequests'][number]) =>
      r.target_page_id !== null
        ? this.server.pageLevel(r.user_id, r.target_page_id) >= 1
        : this.aliveFilePages(r.file_id!).some((p) => this.server.pageLevel(r.user_id, p) >= 1);
    return {
      pending: async (opts) => {
        this.server.check();
        if (!this.server.role(this.userId) || this.server.role(this.userId) === 'guest') return [];
        // B-2: los de escenas, con la base en la 29 (la app los pide solo entonces y para dueño o admin).
        const scenes = opts?.scenes && (this.server.settings?.schemaVersion ?? 0) >= SCENE_REQUESTS_SCHEMA_VERSION ? this.sceneRequestsPending() : [];
        const filesAndPages: AccessRequest[] = this.server.accessRequests
          .filter((r) => r.state === 'pending' && recent(r) && r.user_id !== this.userId && this.server.role(r.user_id))
          .filter((r) => !sees(r))
          .map((r) => ({ r, pages: shareable(r) }))
          .filter(({ pages }) => pages.length > 0)
          .map(({ r, pages }) => ({
            id: r.id,
            userId: r.user_id,
            email: this.server.members.get(r.user_id)?.email ?? '',
            role: this.server.role(r.user_id)!,
            fileId: r.file_id,
            targetPageId: r.target_page_id,
            fileName: r.file_id ? (this.server.mediaFiles.get(r.file_id)?.name ?? '') : '',
            mime: r.file_id ? (this.server.mediaFiles.get(r.file_id)?.mime ?? '') : '',
            askedAt: r.asked_at,
            times: r.times,
            pages: pages.map((p) => ({ pageId: p, title: this.server.pages.get(p)?.title ?? '' })),
          }));
        return [...filesAndPages, ...scenes];
      },
      decideScene: (id, accept, projectId, pageId, level) => this.decideSceneRequest(id, accept, projectId, pageId, level),
      decide: async (id, accept, pageId, level) => {
        this.server.check();
        const r = this.server.accessRequests.find((x) => x.id === id);
        if (!r || r.state !== 'pending' || !recent(r) || shareable(r).length === 0) throw new RemoteError('request_not_found', true, 'P0002');
        const now = new Date(this.server.now()).toISOString();
        if (!accept) {
          Object.assign(r, { state: 'declined', decided_at: now, decided_by: this.userId });
          return 'declined';
        }
        if (!pageId || !shareable(r).includes(pageId)) throw new RemoteError('page_invalid', true, '22023');
        if (!this.server.role(r.user_id)) throw new RemoteError('member_not_found', true, 'P0002');
        // Nunca baja (LF11).
        if (this.server.pageLevel(r.user_id, pageId) < levelValue(level)) await this.share(r.user_id, { pageId }, level);
        Object.assign(r, { state: 'accepted', decided_at: now, decided_by: this.userId, page_id: pageId, level });
        return 'accepted';
      },
    };
  }

  private canShare(target: { projectId: string } | { pageId: string }): boolean {
    const uid = this.userId;
    const role = this.server.role(uid);
    if (!role) return false;
    const projectId = 'projectId' in target ? target.projectId : this.server.pages.get(target.pageId)?.workspace_id;
    if (!projectId) return false;
    const level = 'projectId' in target ? this.server.projectLevel(uid, projectId) : this.server.pageLevel(uid, target.pageId);
    return level >= 4 && (role === 'owner' || role === 'admin' || this.server.projects.get(projectId)?.owner_id === uid);
  }

  // --- archivos grandes (mismas reglas que la base) ---

  async registerFile(file: NewMediaFile): Promise<LinkResult> {
    this.server.check();
    this.server.mediaCalls.push(`register_file ${file.id}`);
    const page = this.server.pages.get(file.pageId);
    // `private.page_level(p_page_id) < 3`: sin poder editar la página (o en un proyecto borrado), no existe.
    if (!page || this.server.pageInDeletedProject(file.pageId) || (this.team && this.server.pageLevel(this.userId, file.pageId) < 3)) throw pageNotFound();
    // supabase/migrations/20261006120000_version_minima_archivos.sql: la cola de archivos también manda la versión.
    this.checkAppVersion();
    const existing = this.server.mediaFiles.get(file.id);
    if (existing && existing.project_id !== page.workspace_id) {
      // De otro proyecto (que la sesión ve): guarda el uso ajeno y lo dice con el valor, sin error.
      this.server.foreignPageFiles.add(`${file.pageId}:${file.id}`);
      this.server.refreshFileTrash(file.id);
      this.server.lostMediaResponse('register_file');
      return 'foreign';
    }
    if (!existing) {
      if (!/^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/.test(file.mime)) {
        throw new RemoteError('new row for relation "files" violates check constraint "files_mime_check"', true, '23514');
      }
      this.server.mediaFiles.set(file.id, {
        id: file.id,
        project_id: page.workspace_id,
        name: file.name,
        mime: file.mime,
        size: file.size,
        width: file.width,
        height: file.height,
        duration: file.duration,
        thumb_at: null,
        drive_id: null,
        trashed_at: null,
        purged_at: null,
        drive_trashed_at: null,
        created_by: this.userId,
      });
    }
    this.server.pageFiles.add(`${file.pageId}:${file.id}`);
    this.server.removedPageFiles.delete(`${file.pageId}:${file.id}`);
    this.server.refreshFileTrash(file.id);
    this.server.lostMediaResponse('register_file');
    return 'ok';
  }

  async linkPageFile(pageId: string, fileId: string): Promise<LinkResult> {
    this.server.check();
    this.server.mediaCalls.push(`link_page_file ${pageId} ${fileId}`);
    const page = this.server.pages.get(pageId);
    if (!page || this.server.pageInDeletedProject(pageId) || (this.team && this.server.pageLevel(this.userId, pageId) < 3)) throw pageNotFound();
    this.checkAppVersion();
    const file = this.server.mediaFiles.get(fileId);
    if (!file) throw fileNotFound();
    if (file.project_id !== page.workspace_id) {
      // Uso ajeno: se guarda (cuenta para la papelera) y se dice con el valor, sin error.
      this.server.foreignPageFiles.add(`${pageId}:${fileId}`);
      this.server.refreshFileTrash(fileId);
      this.server.lostMediaResponse('link_page_file');
      return 'foreign';
    }
    this.server.pageFiles.add(`${pageId}:${fileId}`);
    this.server.removedPageFiles.delete(`${pageId}:${fileId}`);
    this.server.refreshFileTrash(fileId);
    this.server.lostMediaResponse('link_page_file');
    return 'ok';
  }

  // --- papelera de archivos (supabase/migrations/20260930180000_papelera_archivos.sql) ---

  async unlinkPageFile(pageId: string, fileId: string, seenSeq?: number | null): Promise<boolean> {
    this.server.check();
    this.server.mediaCalls.push(`unlink_page_file ${pageId} ${fileId}`);
    this.server.seenSeqs.push(seenSeq ?? null);
    const page = this.server.pages.get(pageId);
    if (!page || (this.team && this.server.pageLevel(this.userId, pageId) < 3)) throw pageNotFound();
    this.checkAppVersion();
    // `p_seen_seq`: si la página cambió después del documento con el que se decidió, no hace nada.
    if (seenSeq != null && page.update_seq > seenSeq) {
      this.server.lostMediaResponse('unlink_page_file');
      return false;
    }
    const key = `${pageId}:${fileId}`;
    if (this.server.foreignPageFiles.delete(key)) this.server.refreshFileTrash(fileId);
    // La fila queda, marcada; si no existe o ya estaba marcada, no hace nada.
    if (this.server.pageFiles.delete(key)) {
      this.server.removedPageFiles.add(key);
      this.server.refreshFileTrash(fileId);
    }
    this.server.lostMediaResponse('unlink_page_file');
    return true;
  }

  async trashedFiles(projectId: string): Promise<TrashedFileRow[]> {
    this.server.check();
    this.server.mediaCalls.push(`trashed_files ${projectId}`);
    if (!this.server.canSeeFileTrash(this.userId, projectId)) throw this.denied('not_allowed');
    return this.trashedRows(projectId);
  }

  /**
   * `trashed_files_all` (20261108120000_papelera_archivos_todos.sql): de cada proyecto sin borrar cuya papelera de
   * archivos ve la sesión, lo mismo que `trashed_files`; uno que ve y está vacío, con la lista vacía; los que no ve, no
   * están. `null` con una base sin la función (como `SupabaseRemote` ante `PGRST202`).
   */
  async trashedFilesAll(): Promise<Map<string, TrashedFileRow[]> | null> {
    this.server.check();
    this.server.mediaCalls.push('trashed_files_all');
    if (!this.server.trashAllEnabled) return null;
    const all = new Map<string, TrashedFileRow[]>();
    for (const id of [...this.server.projects.keys()].sort()) {
      if (!this.server.projectDeleted(id) && this.server.canSeeFileTrash(this.userId, id)) all.set(id, this.trashedRows(id));
    }
    return all;
  }

  /** Las filas de la papelera de archivos de un proyecto, ya decidido que la sesión la ve. */
  private trashedRows(projectId: string): TrashedFileRow[] {
    const day = 86_400_000;
    return [...this.server.mediaFiles.values()]
      .filter((f) => f.project_id === projectId && f.trashed_at && !f.drive_trashed_at)
      .sort((a, b) => (a.trashed_at! < b.trashed_at! ? 1 : a.trashed_at! > b.trashed_at! ? -1 : a.id < b.id ? -1 : 1))
      .map((f) => ({
        id: f.id,
        name: f.name,
        mime: f.mime,
        size: f.size,
        thumb_at: f.thumb_at,
        trashed_at: f.trashed_at!,
        days_left: Math.max(0, Math.ceil((Date.parse(f.trashed_at!) + 30 * day - Date.now()) / day)),
        purged_at: f.purged_at ?? null,
        ...this.server.trashedPageUse(f.id),
        in_deleted_project: this.server.fileInDeletedProject(f.id),
      }));
  }

  async filesDueForPurge(projectId: string): Promise<DueFileRow[]> {
    this.server.check();
    this.server.mediaCalls.push(`files_due_for_purge ${projectId}`);
    if (!this.server.canPurgeFiles(this.userId, projectId)) throw this.denied('not_allowed');
    if (this.server.settings?.autoPurgeFiles !== true) return [];
    const limit = Date.now() - 30 * 86_400_000;
    return [...this.server.mediaFiles.values()]
      .filter((f) => f.project_id === projectId && f.trashed_at && Date.parse(f.trashed_at) <= limit && !f.drive_trashed_at)
      .sort((a, b) => (a.trashed_at! < b.trashed_at! ? -1 : 1))
      .map((f) => ({ id: f.id, name: f.name, trashed_at: f.trashed_at! }));
  }

  // `_stalledBefore`: el tope lo pone el cliente de verdad (`thumbUploadLimit`); acá no hay tope.
  async uploadThumb(fileId: string, data: Blob, _stalledBefore?: number): Promise<void> {
    this.server.check();
    this.server.mediaCalls.push(`thumb ${fileId}`);
    if (!this.server.mediaFiles.has(fileId)) throw new RemoteError('new row violates row-level security policy', true, '42501');
    if (this.server.rejectThumbs) throw new RemoteError('The object exceeded the maximum allowed size', true);
    // Sin upsert: si ya existe, está hecho.
    if (!this.server.thumbs.has(fileId)) this.server.thumbs.set(fileId, data);
    this.server.lostMediaResponse('thumb');
  }

  async setFileThumb(fileId: string): Promise<void> {
    this.server.check();
    this.server.mediaCalls.push(`set_file_thumb ${fileId}`);
    const file = this.server.mediaFiles.get(fileId);
    if (!file) throw fileNotFound();
    file.thumb_at = new Date().toISOString();
    this.server.lostMediaResponse('set_file_thumb');
  }

  async downloadThumb(fileId: string): Promise<Blob> {
    this.server.check();
    const thumb = this.server.thumbs.get(fileId);
    if (!thumb) throw new RemoteError('Object not found', true);
    return thumb;
  }

  async fetchMediaFiles(ids: string[]): Promise<MediaFileRow[]> {
    this.server.check();
    return ids.flatMap((id) => {
      const f = this.server.mediaFiles.get(id);
      if (!f) return [];
      const { created_by: _c, ...row } = f;
      return [{ ...row }];
    });
  }

  /** `page_files` con su política: los usos de las páginas que la sesión ve (activos, quitados y ajenos). */
  async fetchPageUses(pageIds: string[]): Promise<PageUseRow[]> {
    this.server.check();
    this.server.mediaCalls.push(`page_files ${pageIds.length}`);
    const rows: PageUseRow[] = [];
    for (const pageId of new Set(pageIds)) {
      if (!this.server.pages.has(pageId) || this.server.pageInDeletedProject(pageId)) continue;
      if (this.team && this.server.pageLevel(this.userId, pageId) < 1) continue;
      // Los usos sacados, solo a quien ve lo borrado de la página.
      const seesRemoved = this.server.seesDeleted(this.userId, pageId);
      for (const [set, removed, foreign] of [
        [this.server.pageFiles, false, false],
        [this.server.removedPageFiles, true, false],
        [this.server.foreignPageFiles, false, true],
      ] as const) {
        for (const key of set) {
          const [p, f] = key.split(':');
          if (p === pageId && (!removed || seesRemoved)) {
            rows.push({ page_id: p, file_id: f, removed_at: removed ? new Date().toISOString() : null, is_foreign: foreign });
          }
        }
      }
    }
    return rows;
  }

  // --- los archivos por peso (P.8): `files` y `page_files`, leídos con sus políticas ---

  /** `private.can_view_file`: lo propio, o lo que usa (sin ser un uso ajeno) una página que la sesión ve. */
  private seesFile(fileId: string): boolean {
    const f = this.server.mediaFiles.get(fileId);
    if (!f) return false;
    if (!this.team) return true;
    if (f.created_by === this.userId && this.server.role(this.userId) && !this.server.projectDeleted(f.project_id)) return true;
    const pagesIn = (set: Set<string>) => [...set].filter((k) => k.endsWith(`:${fileId}`)).map((k) => k.slice(0, k.indexOf(':')));
    return (
      pagesIn(this.server.pageFiles).some((p) => this.server.pageLevel(this.userId, p) >= 1) ||
      // Un uso sacado cuenta solo para quien ve lo borrado de esa página.
      pagesIn(this.server.removedPageFiles).some((p) => this.server.pageLevel(this.userId, p) >= 1 && this.server.seesDeleted(this.userId, p))
    );
  }

  /** `files` del proyecto que ocupan lugar en el Drive, por peso; solo las filas que la sesión ve. */
  async filesBySize(projectId: string, after: SizeCursor | null, limit: number): Promise<SizedFileRow[]> {
    this.server.check();
    this.server.mediaCalls.push(`files_by_size ${projectId} ${after ? after.id : 'start'}`);
    return [...this.server.mediaFiles.values()]
      .filter((f) => f.project_id === projectId && !!f.drive_id && !f.drive_trashed_at && this.seesFile(f.id))
      .filter((f) => !after || f.size < after.size || (f.size === after.size && f.id > after.id))
      .sort((a, b) => b.size - a.size || (a.id < b.id ? -1 : 1))
      .slice(0, limit)
      .map((f) => ({ id: f.id, name: f.name, mime: f.mime, size: f.size, thumb_at: f.thumb_at, trashed_at: f.trashed_at ?? null }));
  }

  /** Los usos activos de estos archivos en páginas que la sesión ve (uno ajeno, solo a quien ve el archivo). */
  async fileUses(fileIds: string[]): Promise<PageUseRow[]> {
    this.server.check();
    this.server.mediaCalls.push(`file_uses ${fileIds.length}`);
    const wanted = new Set(fileIds);
    const rows: PageUseRow[] = [];
    for (const [set, foreign] of [
      [this.server.pageFiles, false],
      [this.server.foreignPageFiles, true],
    ] as const) {
      for (const key of set) {
        const [p, f] = key.split(':');
        if (!wanted.has(f) || !this.server.pages.has(p) || this.server.pageInDeletedProject(p)) continue;
        if (this.team && this.server.pageLevel(this.userId, p) < 1) continue;
        if (foreign && !this.seesFile(f)) continue;
        rows.push({ page_id: p, file_id: f, removed_at: null, is_foreign: foreign });
      }
    }
    return rows;
  }

  // --- comentarios (mismas reglas que supabase/migrations/20260930170000_comentarios.sql) ---

  /** `private.page_level`; sin las reglas del equipo, quien ve la página la puede todo (como antes). */
  private commentLevel(pageId: string): number {
    if (!this.server.pages.has(pageId) || this.server.pageInDeletedProject(pageId)) return 0;
    return this.team ? this.server.pageLevel(this.userId, pageId) : 4;
  }

  private commentCheck(name: string): void {
    this.server.check();
    this.server.commentCalls.push(name);
    if (this.server.commentsServerError) throw new RemoteError('Internal Server Error', false, '500');
    // Una función que falla una vez como un 500 (se arregla sola), por el comienzo de su nombre (`edit`, `set_comment_mentions`).
    for (const prefix of this.server.failCommentOnce) {
      if (name.startsWith(prefix)) {
        this.server.failCommentOnce.delete(prefix);
        throw new RemoteError('Internal Server Error', false, '500');
      }
    }
  }

  private lostCommentResponse(name: 'add' | 'edit' | 'delete' | 'resolve' | 'import' | 'mentions'): void {
    if (this.server.loseCommentResponse.delete(name)) throw new RemoteError('Failed to fetch', false, undefined, true);
  }

  async fetchComments(pageId: string): Promise<CommentRow[]> {
    this.server.check();
    // La política de la tabla: se ven los de las páginas que se ven.
    if (this.commentLevel(pageId) < 1) return [];
    return [...this.server.comments.values()]
      .filter((c) => c.page_id === pageId)
      .sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : a.id < b.id ? -1 : 1))
      .map(({ updated_at: _u, ...c }) => ({ ...c, body: c.deleted_at ? null : c.body }));
  }

  async listComments(pageId: string, since: string | null): Promise<(CommentRow & { updated_at?: string })[] | null> {
    this.server.check();
    if (!this.server.listCommentsEnabled) return null;
    this.server.commentCalls.push(`list ${since ?? 'all'}`);
    if (this.commentLevel(pageId) < 1) throw new RemoteError('page_not_found', true, 'P0002');
    const listed = [...this.server.comments.values()]
      // Desde `since` **inclusive**, como la función de la base (`updated_at >= p_since`).
      .filter((c) => c.page_id === pageId && (since === null || (c.updated_at ?? c.created_at) >= since))
      .map((c) => ({
        ...c,
        body: c.deleted_at ? null : c.body,
        updated_at: c.updated_at ?? c.created_at,
        // Desde la versión 15, las menciones activas al final (nulo si se borró).
        ...(this.server.mentionsEnabled
          ? {
              mentions: c.deleted_at
                ? null
                : this.server.mentions
                    .filter((m) => m.comment_id === c.id && !m.removed_at)
                    .map((m) => ({ user_id: m.user_id, label: m.label })),
            }
          : {}),
      }));
    this.server.commentLists.push({ since, rows: listed.length });
    return listed;
  }

  async fetchCommentAuthors(pageId: string): Promise<CommentAuthor[]> {
    this.server.check();
    this.server.commentCalls.push('authors');
    if (this.commentLevel(pageId) < 1) throw new RemoteError('page_not_found', true, 'P0002');
    const ids = new Set<string>();
    for (const c of this.server.comments.values()) {
      if (c.page_id !== pageId) continue;
      for (const id of [c.author_id, c.resolved_by, c.deleted_by, c.imported_by]) if (id) ids.add(id);
    }
    // Las mencionadas en comentarios sin borrar (versión 15).
    for (const m of this.server.mentions) {
      if (m.page_id === pageId && !m.removed_at && !this.server.comments.get(m.comment_id)?.deleted_at) ids.add(m.user_id);
    }
    return [...ids].map((id) => ({ user_id: id, email: this.server.members.get(id)?.email ?? `${id}@test` }));
  }

  async addComment(c: NewComment): Promise<void> {
    this.commentCheck(`add ${c.id}`);
    const lvl = this.commentLevel(c.pageId);
    if (lvl < 1) throw new RemoteError('page_not_found', true, 'P0002');
    if (lvl < 2) throw new RemoteError('comment_denied', true, '42501');
    let block = c.blockId;
    if (c.threadId) {
      if (c.threadId === c.id) throw new RemoteError('thread_invalid', true, '22023');
      const root = this.server.comments.get(c.threadId);
      if (!root) throw new RemoteError('thread_not_found', true, 'P0002');
      if (root.page_id !== c.pageId) throw new RemoteError('thread_other_page', true, 'P0001');
      if (root.thread_id || (block !== null && block !== root.block_id)) throw new RemoteError('thread_invalid', true, '22023');
      block = root.block_id;
    }
    if (!/\S/.test(c.body) || c.body.length > 10000 || (block !== null && !/^[A-Za-z0-9_-]{1,128}$/.test(block))) {
      throw new RemoteError('new row for relation "comments" violates check constraint', true, '23514');
    }
    const cur = this.server.comments.get(c.id);
    if (cur) {
      if (cur.author_id !== this.userId || cur.page_id !== c.pageId || cur.block_id !== block || cur.thread_id !== c.threadId || cur.body !== c.body) {
        throw new RemoteError('comment_conflict', true, 'P0001');
      }
    } else {
      // El trigger de la versión corre solo cuando la función escribe (un reintento de algo que ya está, no).
      this.checkWriteVersion();
      this.server.comments.set(c.id, {
        id: c.id,
        page_id: c.pageId,
        block_id: block,
        thread_id: c.threadId,
        body: c.body,
        author_id: this.userId,
        created_at: this.server.commentNow(),
        updated_at: this.server.commentNow(),
        edited_at: null,
        resolved_at: null,
        resolved_by: null,
        deleted_at: null,
        deleted_by: null,
      });
    }
    this.lostCommentResponse('add');
  }

  /** Las reglas de `import_comment` (20260930200000_comentarios_importados.sql). */
  async importComment(c: ImportedComment): Promise<void> {
    this.commentCheck(`import ${c.id}`);
    const name = c.authorName?.trim() || null;
    const email = name ? c.authorEmail?.trim().toLowerCase() || null : null;
    const author = name ? null : this.userId;
    // Las fechas se comparan como fechas (la base las guarda como timestamptz, no como el texto que llega).
    const time = (iso: string | null | undefined) => (iso ? Date.parse(iso) : NaN);
    // El mismo comentario importado por la misma persona: todo igual salvo, quizás, el bloque y el texto.
    const sameOrigin = (cur: StoredComment) =>
      cur.imported_by === this.userId && cur.page_id === c.pageId && cur.thread_id === c.threadId &&
      time(cur.created_at) === time(c.createdAt) && cur.imported_from === c.source && cur.author_id === author &&
      (cur.imported_author ?? null) === name && (cur.imported_author_email ?? null) === email;
    const existing = this.server.comments.get(c.id);
    const exactBlock = existing && (existing.block_id === c.blockId || (c.threadId !== null && c.blockId === null));
    if (existing && sameOrigin(existing) && existing.body === c.body && exactBlock) {
      this.lostCommentResponse('import');
      return;
    }
    if (!this.server.importCommentsEnabled) throw new RemoteError('Could not find the function public.import_comment', true, 'PGRST202');
    const lvl = this.commentLevel(c.pageId);
    if (lvl < 1) throw new RemoteError('page_not_found', true, 'P0002');
    if (lvl < 4) throw new RemoteError('import_denied', true, '42501');
    const min = Date.parse('2000-01-01T00:00:00Z');
    const created = time(c.createdAt);
    if (!(created >= min) || created > time(this.server.commentNow()) + 5 * 60_000) throw new RemoteError('created_invalid', true, '22023');
    if (c.resolvedAt && (c.threadId || !(time(c.resolvedAt) >= min))) throw new RemoteError('resolved_invalid', true, '22023');
    let block = c.blockId;
    if (c.threadId) {
      if (c.threadId === c.id) throw new RemoteError('thread_invalid', true, '22023');
      const root = this.server.comments.get(c.threadId);
      if (!root) throw new RemoteError('thread_not_found', true, 'P0002');
      if (root.page_id !== c.pageId) throw new RemoteError('thread_other_page', true, 'P0001');
      if (root.thread_id || (block !== null && block !== root.block_id)) throw new RemoteError('thread_invalid', true, '22023');
      block = root.block_id;
    }
    // `'shotdocs'` (un archivo exportado que vuelve) desde la versión 18 de la base (20261026120000_comentarios_archivo.sql).
    const sources = (this.server.settings?.schemaVersion ?? 0) >= ARCHIVE_COMMENTS_SCHEMA_VERSION ? ['coda', 'shotdocs'] : ['coda'];
    if (!sources.includes(c.source) || !/\S/.test(c.body) || c.body.length > 10000 || (block !== null && !/^[A-Za-z0-9_-]{1,128}$/.test(block))) {
      throw new RemoteError('new row for relation "comments" violates check constraint', true, '23514');
    }
    if (existing) {
      if (!sameOrigin(existing)) throw new RemoteError('comment_conflict', true, 'P0001');
      // Importado de nuevo: el hilo va al bloque de ahora, con sus respuestas (el texto de la base queda).
      if (existing.thread_id === null && !existing.deleted_at && block !== null && existing.block_id !== block) {
        this.checkWriteVersion();
        const at = this.server.commentNow();
        for (const r of this.server.comments.values()) {
          if (r.id === c.id || (r.thread_id === c.id && r.page_id === c.pageId)) {
            r.block_id = block;
            r.updated_at = at;
          }
        }
      }
    } else {
      this.checkWriteVersion();
      this.server.comments.set(c.id, {
        id: c.id,
        page_id: c.pageId,
        block_id: block,
        thread_id: c.threadId,
        body: c.body,
        author_id: author,
        created_at: c.createdAt,
        updated_at: this.server.commentNow(),
        edited_at: null,
        resolved_at: c.resolvedAt,
        resolved_by: null,
        deleted_at: null,
        deleted_by: null,
        imported_from: c.source,
        imported_author: name,
        imported_author_email: email,
        imported_by: this.userId,
      });
    }
    this.lostCommentResponse('import');
  }

  /**
   * Con `base` y la base migrada, las reglas de `edit_comment(p_id, p_body, p_base)`
   * (20261115120000_comentario_edicion_base.sql): el mismo texto da bien antes de mirar el permiso, y un texto que ya
   * no es la base no se pisa (contesta el conflicto, después de los controles de siempre). Sin `base`, o con la base
   * sin migrar (lo que hace `SupabaseCommentRemote` con un `PGRST202`), la firma de dos argumentos.
   */
  async editComment(id: string, body: string, base?: string): Promise<EditConflict | void> {
    this.commentCheck(`edit ${id}`);
    const checked = base !== undefined && this.server.editBaseEnabled;
    this.server.commentEdits.push({ id, body, base: checked ? base : undefined });
    const cur = this.server.comments.get(id);
    if (checked && cur && cur.author_id === this.userId && !cur.deleted_at && cur.body === body) {
      this.lostCommentResponse('edit');
      return;
    }
    const lvl = cur ? this.commentLevel(cur.page_id) : 0;
    if (!cur || lvl < 1) throw new RemoteError('comment_not_found', true, 'P0002');
    if (cur.author_id !== this.userId) throw new RemoteError('not_allowed', true, '42501');
    if (lvl < 2) throw new RemoteError('comment_denied', true, '42501');
    if (cur.deleted_at) throw new RemoteError('comment_deleted', true, 'P0001');
    if (checked && cur.body !== base) {
      this.lostCommentResponse('edit');
      return { conflict: true, body: cur.body, editedAt: cur.edited_at };
    }
    if (cur.body !== body) {
      if (!/\S/.test(body) || body.length > 10000) throw new RemoteError('check constraint', true, '23514');
      this.checkWriteVersion();
      cur.body = body;
      cur.edited_at = this.server.commentNow();
      cur.updated_at = cur.edited_at;
    }
    this.lostCommentResponse('edit');
  }

  async deleteComment(id: string): Promise<void> {
    this.commentCheck(`delete ${id}`);
    const cur = this.server.comments.get(id);
    const lvl = cur ? this.commentLevel(cur.page_id) : 0;
    if (!cur || lvl < 1) throw new RemoteError('comment_not_found', true, 'P0002');
    if (!((cur.author_id === this.userId && lvl >= 2) || lvl >= 4)) throw new RemoteError('not_allowed', true, '42501');
    if (!cur.deleted_at) {
      this.checkWriteVersion();
      cur.deleted_at = this.server.commentNow();
      cur.deleted_by = this.userId;
      cur.updated_at = cur.deleted_at;
    }
    this.lostCommentResponse('delete');
  }

  async resolveThread(threadId: string, resolved: boolean): Promise<void> {
    this.commentCheck(`resolve ${threadId} ${resolved}`);
    const root = this.server.comments.get(threadId);
    const lvl = root ? this.commentLevel(root.page_id) : 0;
    if (!root || lvl < 1) throw new RemoteError('thread_not_found', true, 'P0002');
    if (root.thread_id) throw new RemoteError('thread_invalid', true, '22023');
    if (lvl < 2) throw new RemoteError('comment_denied', true, '42501');
    if (resolved !== !!root.resolved_at) this.checkWriteVersion();
    if (resolved && !root.resolved_at) {
      root.resolved_at = this.server.commentNow();
      root.resolved_by = this.userId;
      root.updated_at = root.resolved_at;
    } else if (!resolved && root.resolved_at) {
      root.resolved_at = null;
      root.resolved_by = null;
      root.updated_at = this.server.commentNow();
    }
    this.lostCommentResponse('resolve');
  }

  // --- menciones (mismas reglas que supabase/migrations/20261015120000_menciones.sql) ---

  private mentionsCheck(name: string): void {
    this.commentCheck(name);
    if (!this.server.mentionsEnabled) throw new RemoteError(`Could not find the function public.${name.split(' ')[0]}`, true, 'PGRST202');
  }

  /** Lo que la sesión ve: miembro activo (como `workspace_role()`). */
  private get member(): boolean {
    return !this.team || !!this.server.role(this.userId);
  }

  async setCommentMentions(commentId: string, mentions: { user_id: string; label: string }[]): Promise<string[]> {
    this.mentionsCheck(`set_comment_mentions ${commentId}`);
    const invalid = () => new RemoteError('mentions_invalid', true, '22023');
    if (!Array.isArray(mentions) || mentions.length > 20) throw invalid();
    for (const m of mentions) {
      const label = typeof m?.label === 'string' ? m.label.trim() : '';
      if (
        Object.keys(m ?? {}).length !== 2 ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(m.user_id ?? '') ||
        label.length < 1 ||
        label.length > 64 ||
        // Los mismos caracteres que rechaza la base (también los invisibles).
        label !== cleanLabel(label)
      ) {
        throw invalid();
      }
    }
    const uid = this.userId;
    const wanted = mentions.map((m) => m.user_id);
    const cur = this.server.comments.get(commentId);
    const active = () => this.server.mentions.filter((m) => m.comment_id === commentId && !m.removed_at);
    // El reintento del mismo conjunto da bien antes de mirar el permiso.
    if (
      cur &&
      cur.author_id === uid &&
      !cur.deleted_at &&
      active().every((m) => wanted.includes(m.user_id)) &&
      wanted.every((w) => w === uid || active().some((m) => m.user_id === w))
    ) {
      this.lostCommentResponse('mentions');
      return active().map((m) => m.user_id);
    }
    const lvl = cur ? this.commentLevel(cur.page_id) : 0;
    if (!cur || lvl < 1) throw new RemoteError('comment_not_found', true, 'P0002');
    if (cur.author_id !== uid) throw new RemoteError('not_allowed', true, '42501');
    if (lvl < 2) throw new RemoteError('comment_denied', true, '42501');
    if (cur.deleted_at) throw new RemoteError('comment_deleted', true, 'P0001');
    this.checkWriteVersion();
    const accepted: string[] = [];
    let changed = false;
    const at = this.server.commentNow();
    for (const m of mentions) {
      if (accepted.includes(m.user_id) || !this.server.mentionAllowed(cur.page_id, uid, m.user_id)) continue;
      const label = m.label.trim();
      const row = this.server.mentions.find((r) => r.comment_id === commentId && r.user_id === m.user_id);
      if (!row) {
        this.server.mentions.push({
          id: crypto.randomUUID(), comment_id: commentId, page_id: cur.page_id, user_id: m.user_id, mentioned_by: uid,
          label, created_at: at, updated_at: at, removed_at: null, read_at: null,
        });
        changed = true;
      } else if (row.removed_at || row.label !== label) {
        Object.assign(row, { removed_at: null, label, updated_at: at });
        changed = true;
      }
      accepted.push(m.user_id);
    }
    for (const row of active()) {
      if (accepted.includes(row.user_id)) continue;
      Object.assign(row, { removed_at: at, updated_at: at });
      changed = true;
    }
    if (changed) cur.updated_at = at;
    this.lostCommentResponse('mentions');
    return accepted;
  }

  async mentionCandidates(pageId: string): Promise<MentionCandidate[]> {
    this.mentionsCheck('mention_candidates');
    const lvl = this.commentLevel(pageId);
    if (lvl < 1 || !this.member) throw new RemoteError('page_not_found', true, 'P0002');
    if (lvl < 2) throw new RemoteError('comment_denied', true, '42501');
    const inside: MentionCandidate[] = [...this.server.members]
      .filter(([id, m]) => !m.removed_at && this.server.mentionAllowed(pageId, this.userId, id))
      .map(([id, m]) => ({ userId: id, email: m.email, label: labelForEmail(m.email) }))
      .sort((a, b) => (a.email < b.email ? -1 : 1));
    // ME2 (20261016120000_menciones_e2.sql): solo el dueño y los admins que pueden compartir la página, fuera de la
    // papelera, reciben a quienes no la ven.
    if (!this.mentionOutsidersAllowed(pageId)) return inside;
    const outside: MentionCandidate[] = [...this.server.members]
      .filter(([id, m]) => !m.removed_at && id !== this.userId && this.server.pageLevel(id, pageId) < 1)
      .map(([id, m]) => ({ userId: id, email: m.email, label: labelForEmail(m.email), hasAccess: false as const }))
      .sort((a, b) => (a.email < b.email ? -1 : 1));
    return [...inside, ...outside];
  }

  private mentionOutsidersAllowed(pageId: string): boolean {
    const role = this.server.role(this.userId);
    return (
      this.server.mentionSharingEnabled &&
      (role === 'owner' || role === 'admin') &&
      this.canShare({ pageId }) &&
      !this.server.pageInTrash(pageId)
    );
  }

  /** `share_for_mention`: *Can comment* sobre esa página, con las mismas reglas que la base. */
  async shareForMention(pageId: string, userId: string): Promise<boolean> {
    this.mentionsCheck(`share_for_mention ${pageId}`);
    if (!this.server.mentionSharingEnabled) throw new RemoteError('Could not find the function public.share_for_mention', true, 'PGRST202');
    if (this.commentLevel(pageId) < 1 || !this.member) throw new RemoteError('page_not_found', true, 'P0002');
    const role = this.server.role(this.userId);
    if ((role !== 'owner' && role !== 'admin') || !this.canShare({ pageId })) throw this.denied('not_allowed');
    if (this.server.pageInTrash(pageId)) throw this.denied('page_in_trash');
    if (!this.server.role(userId)) throw new RemoteError('member_not_found', true, 'P0002');
    this.server.mentionShares.push(`${pageId} ${userId}`);
    if (userId === this.userId || this.server.pageLevel(userId, pageId) >= 1) return false;
    await this.share(userId, { pageId }, 'comment');
    return true;
  }

  /** Lo que `mentions_inbox` y `mentions_index` dan por ido. */
  private mentionGone(m: FakeServer['mentions'][number]): boolean {
    return !!m.removed_at || !!this.server.comments.get(m.comment_id)?.deleted_at || this.server.pageLevel(this.userId, m.page_id) < 1;
  }

  async mentionsInbox(since: string | null, limit: number): Promise<InboxResponse> {
    this.mentionsCheck('mentions_inbox');
    const now = this.server.commentNow();
    if (!this.server.role(this.userId)) return { now, unread: 0, rows: [] };
    const mine = this.server.mentions.filter((m) => m.user_id === this.userId);
    const unread = Math.min(mine.filter((m) => !m.read_at && !this.mentionGone(m)).length, 10);
    const rows = mine
      .filter((m) => since === null || m.updated_at >= since)
      .sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))
      .slice(0, Math.min(Math.max(limit || 30, 1), 50))
      .map((m) => {
        if (this.mentionGone(m)) return { id: m.id, gone: true, updated_at: m.updated_at };
        const c = this.server.comments.get(m.comment_id)!;
        const root = c.thread_id ? this.server.comments.get(c.thread_id) : null;
        const page = this.server.pages.get(m.page_id);
        return {
          id: m.id, gone: false, updated_at: m.updated_at, created_at: m.created_at, read_at: m.read_at,
          comment_id: m.comment_id, page_id: m.page_id, thread_id: c.thread_id, block_id: c.block_id, label: m.label,
          mentioned_by: m.mentioned_by, mentioned_by_email: this.server.members.get(m.mentioned_by)?.email ?? null,
          snippet: c.body.slice(0, 280), resolved: !!c.resolved_at || !!root?.resolved_at,
          page_title: page?.title ?? '', project_id: page?.workspace_id ?? null,
        };
      });
    return { now, unread, rows };
  }

  async mentionsIndex(): Promise<[string, boolean, boolean][]> {
    this.mentionsCheck('mentions_index');
    if (!this.server.role(this.userId)) return [];
    return this.server.mentions
      .filter((m) => m.user_id === this.userId)
      .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
      .slice(0, 200)
      .map((m) => [m.id, this.mentionGone(m), !!m.read_at]);
  }

  async markMentionsRead(ids: string[] | null, upTo: string | null): Promise<number> {
    this.mentionsCheck('mark_mentions_read');
    this.server.commentCalls.push(`read ${ids?.length ?? 0} ${upTo ?? '-'}`);
    if (!this.server.role(this.userId)) return 0;
    const at = this.server.commentNow();
    let n = 0;
    for (const m of this.server.mentions) {
      if (m.user_id !== this.userId || m.read_at) continue;
      if ((ids ?? []).includes(m.id) || (upTo !== null && m.created_at <= upTo)) {
        m.read_at = at;
        m.updated_at = at;
        n++;
      }
    }
    return n;
  }
}


/**
 * Lo que el navegador saca de un archivo, simulado: una foto o un video tienen medidas y miniatura; un HEIC
 * no (como en Chrome de Windows).
 */
/** Una vista previa de mentira para un PDF (un JPEG corto que dice de qué archivo es); nada para lo demás. */
export async function fakePreview(_file: Blob, mime: string, name: string, onStart?: () => Promise<boolean>): Promise<Blob | null> {
  if (mime !== 'application/pdf') return null;
  // Como la de verdad: avisa que empieza a dibujar.
  if (onStart && !(await onStart())) return null;
  return new Blob([new Uint8Array([0xff, 0xd8, 0xff]), new TextEncoder().encode(`preview:${name}`)], { type: 'image/jpeg' });
}

export async function fakeProbe(_file: Blob, mime: string): Promise<Probe> {
  if (mime === 'image/heic') return { width: null, height: null, duration: null, thumb: null };
  const video = mime.startsWith('video/');
  return {
    width: video ? 3840 : 4032,
    height: video ? 2160 : 3024,
    duration: video ? 21.4 : null,
    thumb: new Blob([new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3])], { type: 'image/jpeg' }),
  };
}

/**
 * La conversión de un HEIC a JPEG, simulada (node no tiene Worker ni canvas): un JPEG corto que dice cuánto
 * pesaba el HEIC.
 */
export async function fakeConvertHeic(file: Blob): Promise<Blob> {
  return new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), `jpeg-of:${file.size}`], { type: 'image/jpeg' });
}

/**
 * La imagen nítida de prueba (jsdom no dibuja): un JPEG corto que dice de qué tamaño vino el original, o `null`
 * para un HEIC (el navegador no lo abre).
 */
export async function fakeViewImage(file: Blob, mime: string, side = 2048): Promise<Blob | null> {
  if (!mime.startsWith('image/') || mime === 'image/heic') return null;
  return new Blob([new Uint8Array([0xff, 0xd8, 0xff, 9]), `view:${file.size}:${side}`], { type: 'image/jpeg' });
}

export interface Device {
  db: LocalDb;
  tree: PageTree;
  docs: PageDocs;
  files: PageFiles;
  media: MediaQueue;
  mediaDb: MediaDb;
  engine: SyncEngine;
  remote: FakeRemote;
  access: AccessStore;
  comments: CommentQueue;
  commentsDb: CommentsDb;
  /** La campana (no arranca sola: las pruebas llaman a `poll`). */
  mentions: MentionsInbox;
  sizes: ProjectSizes;
  offline: OfflineManager;
  /** Lo que compactó el motor de este dispositivo (compactar, entrega 2), en orden. */
  compactions: { pageId: string; outcome: CompactOutcome }[];
}

/** Un dispositivo con su propia base local. Reusar `dbName` simula cerrar y volver a abrir la app. */
export async function makeDevice(
  server: FakeServer,
  dbName: string = crypto.randomUUID(),
  appVersion = '0.021',
  docsOptions: PageDocsOptions = {},
  schemaVersion?: number,
  /** La persona que usa el dispositivo; por defecto, el dueño del workspace. */
  user: { id?: string; email?: string } = {},
  /** Compactar (Docs/Doc_Compactar.md): las opciones del compactador. Cada compactación queda en `compactions`. */
  compact?: CompactOptions,
): Promise<Device> {
  const db = await openLocalDb(dbName);
  const remote = new FakeRemote(server, appVersion, user.id, user.email);
  const access = new AccessStore(db, remote.userId);
  await access.load();
  const tree = new PageTree(db, (server.team ? await remote.ensureWorkspace().catch(() => null) : null) ?? server.workspaceId);
  await tree.load();
  // Como la app: sin "Edit", las reparaciones quedan en memoria.
  const docs = new PageDocs(db, {
    normalize: normalizeStructure,
    seed: seedIfEmpty,
    canWrite: (pageId) => new Permissions(tree, access.get(), remote.userId).canEditPage(pageId),
    ...docsOptions,
  });
  const files = new PageFiles(db, remote);
  const mediaDb = await openMediaDb(mediaDbName(dbName));
  // Como la app (services.ts): "Available offline" se arma después y la cola le avisa por acá.
  let offlineRef: OfflineManager | null = null;
  const media = new MediaQueue(server.mediaDbFails ? null : mediaDb, remote, {
    onUse: (id, how) => offlineRef?.used(id, how),
    makeRoom: async (bytes) => (offlineRef ? offlineRef.makeRoom(bytes) : 0),
    onRejected: (file) => offlineRef?.rejected(file),
    // El portero en memoria sabe quién pide por el token (`token:<usuario>`).
    portero: (url) =>
      new Portero(url, {
        fetch: server.portero.fetch,
        send: server.portero.send,
        token: async () => `token:${remote.userId}`,
        wait: async () => undefined,
        now: () => Date.now() + server.clockOffset,
        appVersion,
      }),
    projectOf: (pageId) => tree.get(pageId)?.workspace_id,
    onForeignFile: (name) => server.foreignNotices.push(name),
    probe: (file, mime) => server.probe(file, mime),
    preview: (file, mime, name, onStart) => server.preview(file, mime, name, onStart),
    playMark: async (thumb) => thumb,
    viewImage: (file, mime, side) => server.viewImage(file, mime, side),
    convertHeic: (file) => server.convertHeic(file),
    heicTimeoutMs: server.heicTimeoutMs,
    // Sin red, el dispositivo lo sabe (como `navigator.onLine` en false).
    offline: () => !server.online,
    now: () => Date.now() + server.clockOffset,
  });
  await media.load();
  const commentsDb = await openCommentsDb(commentsDbName(dbName));
  const comments = new CommentQueue(commentsDb, remote, remote.userId, { now: () => Date.now() + server.clockOffset });
  await comments.load();
  const mentions = new MentionsInbox(commentsDb, remote, comments, { now: () => Date.now() + server.clockOffset, online: () => server.online });
  await mentions.load();
  const sizes = new ProjectSizes(db, {
    projectSizes: async () => {
      server.check();
      server.sizesCalls++;
      return server.sizes && server.sizes.map((r) => ({ ...r }));
    },
  });
  await sizes.load();
  const compactions: { pageId: string; outcome: CompactOutcome }[] = [];
  const engine = new SyncEngine(remote, tree, docs, files, {
    appVersion,
    schemaVersion,
    media,
    access,
    comments,
    sizes,
    compact,
    onCompacted: (pageId, outcome) => compactions.push({ pageId, outcome }),
    // La pausa de la admisión (la última edición local) con el reloj del servidor de la prueba.
    now: () => server.now(),
  });
  const offline = new OfflineManager({
    db: server.mediaDbFails ? null : mediaDb,
    media,
    tree,
    docs,
    remote,
    comments,
    older: files,
    online: () => server.online,
    fetch: (url, init) => server.portero.fetch(url, init),
    storage: () => server.storage,
    now: () => Date.now() + server.clockOffset,
    dbName,
    local: null,
  });
  await offline.load();
  offlineRef = offline;
  return { db, tree, docs, files, media, mediaDb, engine, remote, access, comments, commentsDb, mentions, sizes, offline, compactions };
}

/** Lo que se corta al matar la app (un dispositivo, o la versión publicada sin motor). */
export interface Killable {
  docs: { dispose(): void };
  engine?: { stop(): void };
  db: { close(): void };
}

/** Deja correr `n` microtareas (sin que avance IndexedDB, que va por tareas). */
export const microtasks = async (n = 20) => {
  for (let i = 0; i < n; i++) await Promise.resolve();
};

/**
 * La página se va de golpe (una recarga, un cierre, el sistema que mata la app): se pierde todo lo que está
 * en memoria y el navegador aborta las transacciones que todavía no se estaban confirmando. Las que ya
 * llamaron a `commit()` terminan (es lo que se midió en el navegador: ver
 * Docs/Doc_Investigacion_Intermitente.md). Hay que llamar a `watchTransactions` antes de lo que se quiera
 * cortar.
 */
export function watchTransactions(): { kill: (d: Killable) => Promise<void>; restore: () => void } {
  const proto = IDBDatabase.prototype as unknown as { transaction: (...args: unknown[]) => IDBTransaction };
  const txProto = IDBTransaction.prototype as unknown as { commit: () => void };
  const realTransaction = proto.transaction;
  const realCommit = txProto.commit;
  const open = new Set<IDBTransaction>();
  const committing = new WeakSet<IDBTransaction>();
  proto.transaction = function (this: IDBDatabase, ...args: unknown[]) {
    const tx = realTransaction.apply(this, args);
    open.add(tx);
    const finish = () => open.delete(tx);
    tx.addEventListener('complete', finish);
    tx.addEventListener('abort', finish);
    tx.addEventListener('error', finish);
    return tx;
  };
  txProto.commit = function (this: IDBTransaction) {
    committing.add(this);
    return realCommit.call(this);
  };
  const restore = () => {
    proto.transaction = realTransaction;
    txProto.commit = realCommit;
  };
  return {
    restore,
    kill: async (d: Killable) => {
      for (const tx of open) {
        // Las de solo lectura no cambian nada de lo guardado: da igual si terminan.
        if (committing.has(tx) || tx.mode !== 'readwrite') continue;
        // En el navegador no queda nadie esperando a la transacción; acá sí, y su rechazo no se atiende.
        (wrap(tx) as unknown as { done: Promise<void> }).done.catch(() => undefined);
        try {
          tx.abort();
        } catch {
          // Ya estaba terminando.
        }
      }
      restore();
      // Lo de memoria se pierde: no se escribe nada más desde este dispositivo.
      d.docs.dispose();
      d.engine?.stop();
      d.db.close();
      // Que terminen de abortarse (y de confirmarse) antes de volver a abrir la base.
      await new Promise((r) => setTimeout(r, 20));
    },
  };
}
