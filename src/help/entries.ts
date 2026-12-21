import type { Key } from '../i18n';
import '../i18n/lazy/help';

// Las entradas de la ayuda (Docs/Doc_Tutorial.md, sección 5). Regla del repo: toda función nueva que ve un
// usuario suma acá su entrada (con sus textos en `src/i18n/lazy/help.ts`, en los dos idiomas) y sus atajos en
// `src/ui/shortcuts.ts`, en la misma tanda. Las claves van escritas enteras: la prueba del diccionario las busca
// literales en el código.

export type HelpSection =
  | 'start'
  | 'pages'
  | 'overview'
  | 'writing'
  | 'photos'
  | 'attachments'
  | 'drive'
  | 'comments'
  | 'find'
  | 'collapse'
  | 'sharing'
  | 'trash'
  | 'sync'
  | 'print'
  | 'prefs'
  | 'keys';

export const HELP_SECTIONS: { id: HelpSection; title: Key }[] = [
  { id: 'start', title: 'help.section.start' },
  { id: 'pages', title: 'help.section.pages' },
  { id: 'overview', title: 'help.section.overview' },
  { id: 'writing', title: 'help.section.writing' },
  { id: 'photos', title: 'help.section.photos' },
  { id: 'attachments', title: 'help.section.attachments' },
  { id: 'drive', title: 'help.section.drive' },
  { id: 'comments', title: 'help.section.comments' },
  { id: 'find', title: 'help.section.find' },
  { id: 'collapse', title: 'help.section.collapse' },
  { id: 'sharing', title: 'help.section.sharing' },
  { id: 'trash', title: 'help.section.trash' },
  { id: 'sync', title: 'help.section.sync' },
  { id: 'print', title: 'help.section.print' },
  { id: 'prefs', title: 'help.section.prefs' },
  { id: 'keys', title: 'help.section.keys' },
];

/** Para quién está una función: si la persona no la puede usar, la entrada se ve apagada con el porqué. */
export type HelpWhen = 'portero' | 'admin' | 'owner' | 'notInstalled';

export interface HelpEntry {
  id: string;
  section: HelpSection;
  title: Key;
  text: Key;
  /** En una pantalla táctil (por el puntero, como los tooltips, D226), si el texto nombra una tecla. */
  textTouch?: Key;
  /**
   * Los atajos que nombra el texto: `{nombre}` del texto → id del registro (shortcuts.ts). El rótulo sale del
   * registro al mostrarla, así nunca queda viejo; la búsqueda también los encuentra ("ctrl f").
   */
  keys?: Record<string, string>;
  /** Más atajos de la función, que la búsqueda encuentra aunque el texto no los nombre. */
  more?: string[];
  /** Palabras que la búsqueda encuentra aunque el texto no las diga (en cualquier idioma). */
  words?: string[];
  /** Lo que hace el botón de la entrada (la recorrida, la práctica). */
  action?: 'tour' | 'practice' | 'install';
  /** El paso de la recorrida que la muestra ("Mostrame", entrega 3): un id de `TOUR_STEPS` (src/tutorial/steps.ts). */
  showMe?: string;
  /**
   * La versión de la app que la trajo (para las novedades, entrega 3; src/help/news.ts). Lo que ya estaba antes de la
   * ayuda lleva `BEFORE_HELP`. Cuando una función cambia algo que el usuario nota, su entrada sube a la versión del
   * cambio (así sale en las novedades, como `attach` con la vista previa). Sin publicar, `0.0XX`: quien publica pone
   * el número.
   */
  since: string;
  when?: HelpWhen;
}

/** Lo que ya existía cuando llegó la ayuda (v0.082). */
const BEFORE_HELP = '0.081';
/** La versión que trajo la ayuda. */
const HELP = '0.082';
/** "Available offline" y el espacio en el dispositivo (P.10, Docs/Doc_Copias_Locales.md). */
const OFFLINE = '0.083';
/** La que trajo colapsar para todos y mover la sección entera (Doc_Colapsar.md, 1b y 2). */
const COLLAPSE_2 = '0.084';
/** El salto de hoja (fase 4, Docs/Doc_Hojas_PDF.md): la versión se pone al publicar, igual que en el changelog. */
const PAGE_BREAK = '0.093';
/**
 * La vista previa de los PDF adjuntos y los adjuntos en el carrete (Doc_Adjuntos.md, entrega 2).
 */
const ATTACH_PREVIEW = '0.091';
/** Quién ve lo borrado (Docs/Doc_Privacidad_Borrado.md, entregas 0 y 1): la versión se pone al publicar. */
const DELETED_PRIVACY = '0.104';
/** El historial de versiones de una página (P.18, Docs/Doc_Historial.md, entrega 1). */
const HISTORY = '0.098';
/** Los cambios marcados por persona en el historial (entrega 2; la versión la pone quien publica). */
const HISTORY_CHANGES = '0.103';
/** Las versiones con nombre y el historial sin red (entrega 3; la versión la pone quien publica). */
const HISTORY_NAMES = '0.106';
/** Reemplazar en todo el proyecto (Doc_Buscar.md, "Reemplazar en el proyecto"). */
const REPLACE_PROJECT = '0.094';
/** El aviso de lo que escribiste en algo que otro borró (roadmap B.16, Doc_Sincronizacion.md): la versión se pone al publicar. */
const REMOVED_WRITING = '0.095';
/** Las fotos en las celdas de una tabla (Doc_Fotos_En_Linea.md, entrega 5): la versión se pone al publicar. */
const CELL_PHOTOS = '0.107';
/** El alto de las miniaturas de una tabla (Doc_Fotos_En_Linea.md, D27 → B): la versión se pone al publicar. */
const CELL_THUMBS = '0.129';
/** La que trajo "Update now" que espera la versión nueva y "Force the update" (Doc_Sincronizacion.md, "Volver después de mucho tiempo sin red"). */
const UPDATE_APP = '0.097';
/** *Download all* de una carpeta (P.9, entrega 2, Doc_Carpetas.md): la versión se pone al publicar, igual que en el changelog. */
const FOLDER_ZIP = '0.105';
/** Sacar una foto o filmar desde la página y guardar en Fotos (camera.ts): la versión se pone al publicar. */
const CAMERA = '0.110';
/** El asistente, entrega A1 (Docs/Doc_Asistente.md): la versión se pone al publicar, igual que en el changelog. */
const ASSISTANT = '0.118';
/** El asistente, entrega A2 (la página entera, *Format as…*, la política del workspace): la versión la pone quien publica. */
const ASSISTANT_A2 = '0.126';
/** El asistente, entrega A3 (*Suggest caption* sobre una foto): la versión la pone quien publica. */
const ASSISTANT_A3 = '0.146';
/** La pantalla de permiso de un asistente (MCP, Doc_Asistente.md, 9.2): la versión la pone quien publica. */
const MCP_CONSENT = '0.147';
/** *Dictate to report* (Docs/Doc_Dictado.md, entrega V1): la versión la pone quien publica. */
const DICTATION = '0.135';
/** *Dictate to report*, entrega V2 (la cola sin red): la versión la pone quien publica. */
const DICTATION_QUEUE = '0.139';
/** *Dictate to report*, entrega V3 (el micrófono propio): la versión la pone quien publica. */
const DICTATION_VOICE = '0.139';
/** *Dictate to report*, entrega V4 (el plano activo, las correcciones, la página del plano, el Atajo de iOS): la versión la pone quien publica. */
const DICTATION_V4 = '0.150';
/** Una sola papelera en el selector de proyectos (Doc_Proyectos_Borrar.md, "Cómo quedó: una sola papelera"): la versión la pone quien publica. */
const ONE_TRASH = '0.162';
/** *Delete forever* de un proyecto borrado (P.14, entrega 3, Doc_Proyectos_Borrar.md): la versión la pone quien publica. */
const PROJECT_PURGE = '0.167';
/** Las tablas anchas se desplazan de costado en el teléfono (P.28, Doc_Tabla_Telefono.md): la versión la pone quien publica. */
const TABLE_PHONE = '0.156';
/** Las plantillas propias (Docs/Doc_Plantillas.md, entrega 3): la versión la pone quien publica. */
const OWN_TEMPLATES = '0.124';
/** El link público, *Can view* (Doc_Link_Publico.md, entrega 1): la versión se pone al publicar, igual que en el changelog. */
const PUBLIC_LINK = '0.111';
/** El ícono del árbol de las páginas con link y quién lo creó, en *Share* (Doc_Link_Publico.md): la versión la pone quien publica. */
const PUBLIC_LINK_TREE = '0.215';
/** *Files by size* en el selector de proyectos (P.8, Doc_Peso_Proyectos.md): la versión la pone quien publica. */
const FILES_BY_SIZE = '0.220';
/** *Can edit* por un link (Doc_Link_Publico.md, entrega 2a): la versión la pone quien publica, igual que en el changelog. */
const LINK_EDIT = '0.151';
/** Lo apartado a la vista (Doc_Link_Publico.md, entrega 2c): la versión la pone quien publica, igual que en el changelog. */
const LINK_ASIDE = '0.157';
/** Fotos y archivos por un link (Doc_Link_Publico.md, entrega 2b): la versión la pone quien publica, igual que en el changelog. */
const LINK_FILES = '0.164';
/** De qué link vino cada comentario hecho por un link (Doc_Link_Publico.md, "De qué link vino cada comentario"). */
const LINK_COMMENTS = '0.222';
/** Dos ediciones del mismo comentario desde dos dispositivos (Doc_Sincronizacion.md): la versión la pone quien publica. */
const COMMENT_EDIT_CONFLICT = '0.227';
/** Un cuadro de comentario abierto y lo que llega de afuera (Doc_Sincronizacion.md): la versión la pone quien publica. */
const COMMENT_BOX_KEPT = '0.229';
/** El índice del proyecto arranca al abrirlo y se guarda en el dispositivo (relaciones en vivo, E1). */
const INDEX_READING = '0.237';
/**
 * La cabecera viva de escena y locación (relaciones en vivo, E3): llegó en v0.238 y sube con los renglones por etapa de la
 * escena y *Bring them into this page* (D784, D785).
 */
const LIVE_HEADER = '0.279';
/** Los campos de las fichas en la cabecera viva (pregunta abierta, decorados, INT/EXT, coordenadas; E3b). */
const LIVE_FIELDS = '0.240';
/** Las fotos por fuente de la cabecera viva y el carrete de varias páginas (relaciones en vivo, E8). */
const LIVE_PHOTOS = '0.243';
/**
 * El panorama del proyecto (antes *Map*), Copy overview / JSON y la lupa por escenas y locaciones (relaciones en vivo,
 * E9): llegó en v0.242, sube con el bloque *Overview* de la barra (D772) y con la forma de la post y el nombre de plano
 * en la lupa (`1074`, `ERSO_1074_010`, v0.319).
 */
const LIVE_MAP = '0.319';
/**
 * La sección automática *Scenes* de la barra lateral y las páginas de cada escena (Doc_Relaciones.md, sección 21): llegó
 * en v0.260, sube con *Export…* en la vista de una escena (D769), pasa adentro de *Overview* (D772) y sube con los
 * renglones por etapa (D783), con *Copy link* (D837) y con el número de la post en el link (v0.319).
 */
const SCENES_SECTION = '0.319';
/**
 * El subrayado de escenas y locaciones, su adelanto, volverlo link y la barra Today (relaciones en vivo, E6): llegó en
 * v0.244, sube con el texto en el color de cada cosa (D774), con «Escena» dibujada junto a su número (D776) y con el link
 * a un decorado en violeta (D828).
 */
const LIVE_UNDERLINE = '0.314';
/** Otros nombres de una locación y Dejar fuera de las relaciones (D526–D545). */
const LOCATION_NAMES = '0.247';
/**
 * Lo que quedó de las auditorías de la tanda 5 (E19): *Merge* (E16, 0.253) copia solo lo que la otra no tiene y distingue las
 * páginas con el mismo título, el título del reporte de mañana (E15, 0.251) con el lugar del desglose, el aviso con *Undo*
 * que espera al mouse. Sube `liveDay` y `mergePages`. La versión se pone al publicar.
 */
const RESTOS_E19 = '0.254';
/** Exportar una rama o un proyecto como PDF (P.22, Doc_Exportar.md, entrega 1): la versión se pone al publicar. */
const EXPORT_PDF = '0.122';
/** Exportar como zip (P.22, Doc_Exportar.md, entrega 2): la versión se pone al publicar. */
const EXPORT_ZIP = '0.129';
/** Volver a Shot Docs desde un zip exportado (P.22, entrega 3). */
const IMPORT_ARCHIVE = '0.141';
/** Las menciones en comentarios (P.21, Doc_Menciones.md, entrega 1): la versión se pone al publicar, igual que en el changelog. */
const MENTIONS = '0.120';
/** Menciones, entrega 2: compartir desde la mención, el punto del árbol y el número afuera (la versión la pone quien publica). */
const MENTIONS_SHARE = '0.125';
/** Ver las anotaciones de las fotos (P.20, Doc_Anotar_Fotos.md, entrega 1): la versión se pone al publicar. */
const PHOTO_MARKUP = '0.116';
/** Anotar las fotos en la compu (P.20, entrega 2). El número lo pone quien publica. */
const ANNOTATE = '0.123';
/** Anotar con el dedo y con el lápiz (P.20, entrega 3). El número lo pone quien publica. */
const ANNOTATE_TOUCH = '0.129';
/** Copiar y pegar una foto con sus anotaciones (P.20, D46). El número lo pone quien publica. */
const ANNOTATE_COPY = '0.132';
/** La clave del asistente sincronizada, entrega S1 (Doc_Clave_Sincronizada.md). El número lo pone quien publica. */
const ASSISTANT_SYNC = '0.138';
/** La clave sincronizada, entrega S2 (cambiar la frase, computadora prestada, varios workspaces). El número lo pone quien publica. */
const ASSISTANT_SYNC_S2 = '0.143';
/** Deshacer en el orden en que editaste, con anotar una foto como un paso (P.26, entrega 3). */
const UNDO_ORDER = '0.152';
/** El título de hasta 500 caracteres, lo que sobra va a la página (v0.152). */
const TITLE_LONG = '0.152';
/** "Mostrame" y las novedades (Doc_Tutorial.md, entrega 3): el número lo pone quien publica. */
const HELP_3 = '0.158';
/** El contraste del texto (Docs/Doc_Contraste.md). */
const CONTRAST = '0.161';
/** Los links a los archivos en el PDF (P.30, Doc_Links_PDF.md, entrega 1): el número lo pone quien publica. */
const FILE_LINKS = '0.164';
/**
 * *Request access*: llegó en v0.166 desde la dirección de un archivo (P.30, entrega 2), subió en v0.169 con la entrega 3,
 * que lo suma a una página sin acceso, y sube con los restos (Doc_Links_PDF.md, sección 19): también sin ningún proyecto,
 * y el link de una página con más de un workspace en el dispositivo. El número lo pone quien publica.
 */
const ACCESS_REQUESTS_RESTOS = '0.173';

export const HELP_ENTRIES: HelpEntry[] = [
  // --- Primeros pasos ---
  { id: 'tour', section: 'start', title: 'help.tour.title', text: 'help.tour.text', action: 'tour', since: HELP },
  { id: 'practice', section: 'start', title: 'help.practice.title', text: 'help.practice.text', action: 'practice', since: HELP },
  {
    id: 'news',
    section: 'start',
    title: 'help.news.title',
    text: 'help.news.text',
    textTouch: 'help.news.textTouch',
    words: ['novedades', 'nuevo', 'qué hay de nuevo', 'punto', 'actualización', "what's new", 'new', 'dot', 'update', 'changes'],
    since: HELP_3,
  },
  {
    id: 'showMe',
    section: 'start',
    title: 'help.showMe.title',
    text: 'help.showMe.text',
    textTouch: 'help.showMe.textTouch',
    words: ['mostrame', 'mostrar', 'práctica', 'ejemplo', 'show me', 'practice', 'example', 'tour', 'recorrida'],
    since: HELP_3,
  },
  {
    id: 'install',
    section: 'start',
    title: 'help.install.title',
    text: 'help.install.text',
    action: 'install',
    when: 'notInstalled',
    words: ['instalar', 'app', 'pantalla de inicio', 'home screen', 'iPhone', 'Android', 'PWA', 'Dock'],
    since: BEFORE_HELP,
  },

  // --- Páginas y proyectos ---
  {
    id: 'navButtons',
    section: 'pages',
    title: 'help.navButtons.title',
    text: 'help.navButtons.text',
    textTouch: 'help.navButtons.textTouch',
    keys: { back: 'navBack', forward: 'navForward' },
    words: ['back', 'forward', 'previous', 'next', 'history', 'navigate', 'atrás', 'adelante', 'anterior', 'siguiente', 'volver', 'historial', 'navegar'],
    since: '0.259',
  },
  {
    // Los tabs de la app instalada (D811) y las pestañas del navegador (D812): Docs/Doc_Navegacion.md, «Tabs».
    id: 'tabs',
    section: 'pages',
    title: 'help.tabs.title',
    text: 'help.tabs.text',
    keys: { new: 'newTab', close: 'closeTab', next: 'nextTab', prev: 'prevTab' },
    words: ['tab', 'tabs', 'pestaña', 'pestañas', 'new tab', 'tab nuevo', 'ventana', 'window', 'browser', 'navegador', 'Ctrl+T', 'abrir aparte', 'color', 'proyecto', 'project'],
    // Subió con el punto de color de cada tab y Ctrl/⌘+clic en la lista de proyectos (v0.320).
    since: '0.320',
  },
  {
    id: 'pagesTree',
    section: 'pages',
    title: 'help.pagesTree.title',
    text: 'help.pagesTree.text',
    showMe: 'pages',
    words: ['fold', 'plegar', 'collapse', 'colapsar', 'sidebar', 'barra lateral', 'scroll', 'sticky', 'fijo', 'dónde estoy'],
    // *Pages* se pliega entera desde su título (D770, v0.267) y lo de arriba queda fijo (D771, v0.268); subió con el día
    // de rodaje que se abre en *Pages* desde el *Overview* (D815).
    since: '0.307',
  },
  { id: 'pagesExpand', section: 'pages', title: 'help.pagesExpand.title', text: 'help.pagesExpand.text', words: ['expand', 'subpages', 'click', 'manual', 'account', 'expandir', 'subpáginas', 'clic', 'cuenta'], since: '0.311' },
  { id: 'pagesArrange', section: 'pages', title: 'help.pagesArrange.title', text: 'help.pagesArrange.text', showMe: 'pages', since: BEFORE_HELP },
  {
    id: 'pagesKeys',
    section: 'pages',
    title: 'help.pagesKeys.title',
    text: 'help.pagesKeys.text',
    keys: { step: 'treeStep', ends: 'treeEnds' },
    more: ['treeExpand', 'treeCollapse', 'treeOpen', 'treeRename', 'sidebarResize'],
    since: BEFORE_HELP,
  },
  { id: 'pagesTitles', section: 'pages', title: 'help.pagesTitles.title', text: 'help.pagesTitles.text', since: '0.281' },
  { id: 'title', section: 'pages', title: 'help.title.title', text: 'help.title.text', keys: { enter: 'titleEnter' }, since: TITLE_LONG },
  {
    id: 'templates',
    section: 'pages',
    title: 'help.templates.title',
    text: 'help.templates.text',
    keys: { enter: 'titleEnter', undo: 'undo' },
    words: ['template', 'plantilla', 'report', 'reporte', 'on-set', 'rodaje', 'breakdown', 'desglose', 'preproducción', 'pre-production', 'apply', 'aplicar', 'scene', 'escena', 'location', 'locación', 'scout', 'scouting'],
    // Subió con *Day plan* y la tira en las carpetas de planes (llegó en v0.117).
    since: '0.277',
  },
  {
    id: 'ownTemplates',
    section: 'pages',
    title: 'help.ownTemplates.title',
    text: 'help.ownTemplates.text',
    words: ['template', 'plantilla', 'save as template', 'guardar como plantilla', 'customize', 'personalizar', 'templates folder', 'carpeta plantillas', 'clear', 'vaciar'],
    since: OWN_TEMPLATES,
  },
  {
    id: 'projects',
    section: 'pages',
    title: 'help.projects.title',
    text: 'help.projects.text',
    keys: { search: 'search' },
    showMe: 'project-switcher',
    since: BEFORE_HELP,
  },
  {
    // El color de cada proyecto (Docs/Doc_Navegacion.md, «Color del proyecto»).
    id: 'projectsColor',
    section: 'pages',
    title: 'help.projectsColor.title',
    text: 'help.projectsColor.text',
    showMe: 'project-switcher',
    words: ['color', 'colour', 'picker', 'paleta', 'palette', 'punto', 'dot', 'hex', 'proyecto', 'project', 'tab'],
    more: ['colorAdjust', 'colorAccept'],
    since: '0.320',
  },
  {
    // Los proyectos favoritos (Docs/Doc_Navegacion.md, «Proyectos favoritos»).
    id: 'projectsFavorites',
    section: 'pages',
    title: 'help.projectsFavorites.title',
    text: 'help.projectsFavorites.text',
    showMe: 'project-switcher',
    words: ['favorito', 'favorite', 'favourite', 'estrella', 'star', 'orden', 'order', 'primero', 'first', 'proyecto', 'project'],
    since: '0.327',
  },
  { id: 'projectsArchive', section: 'pages', title: 'help.projectsArchive.title', text: 'help.projectsArchive.text', since: BEFORE_HELP },
  { id: 'projectsDrive', section: 'pages', title: 'help.projectsDrive.title', text: 'help.projectsDrive.text', when: 'admin', since: BEFORE_HELP },
  {
    id: 'projectsFilesBySize',
    section: 'pages',
    title: 'help.projectsFilesBySize.title',
    text: 'help.projectsFilesBySize.text',
    when: 'portero',
    words: ['peso', 'tamaño', 'size', 'weight', 'pesado', 'heavy', 'heaviest', 'espacio', 'space', 'drive', 'archivos', 'files', 'fotos', 'videos', 'liberar', 'free up', 'ocupa', 'GB'],
    since: FILES_BY_SIZE,
  },
  {
    id: 'projectsPurge',
    section: 'pages',
    title: 'help.projectsPurge.title',
    text: 'help.projectsPurge.text',
    words: ['delete forever', 'borrar para siempre', 'para siempre', 'forever', 'definitivo', 'permanently', 'purge', 'purgar', '30 days', '30 días'],
    when: 'admin',
    since: PROJECT_PURGE,
  },
  { id: 'workspaces', section: 'pages', title: 'help.workspaces.title', text: 'help.workspaces.text', since: BEFORE_HELP },

  // --- Overview, escenas y rodaje (el panorama de solo lectura, las cabeceras y el día de rodaje, D813 y D815) ---
  {
    id: 'relationsMap',
    section: 'overview',
    title: 'help.relationsMap.title',
    text: 'help.relationsMap.text',
    words: ['overview', 'panorama', 'map', 'mapa', 'locations', 'locaciones', 'sets', 'decorados', 'timeline', 'scenes', 'escenas', 'scouting', 'tests', 'pruebas', 'shoot days', 'días', 'shots', 'planos', 'bd main', 'breakdown table', 'tabla', 'pending', 'pendientes', 'copy map', 'copy overview', 'json', 'assistant', 'asistente', 'ai', 'ia'],
    // Subió con *Sets* (D804), con *Shots*, la tabla de planos (D813), con el Overview de solo lectura (D815) y con
    // otro clic que pliega la parte abierta (D826).
    since: '0.311',
  },
  {
    id: 'scenesSection',
    section: 'overview',
    title: 'help.scenesSection.title',
    text: 'help.scenesSection.text',
    words: ['scenes', 'escenas', 'scene list', 'lista de escenas', 'episode', 'episodio', 'pages', 'páginas', 'mentions', 'menciones', 'where', 'dónde', 'backlinks', 'related', 'relacionado', 'index pages', 'páginas índice', 'export', 'exportar', 'pdf', 'zip', 'stage', 'etapa', 'copy link', 'copiar link', 'link', 'share', 'compartir', 'pipesync'],
    since: SCENES_SECTION,
  },
  {
    id: 'scenesPage',
    section: 'pages',
    title: 'help.scenesPage.title',
    text: 'help.scenesPage.text',
    textTouch: 'help.scenesPage.textTouch',
    keys: { esc: 'backToTable' },
    words: ['new scene', 'nueva escena', 'new location', 'nueva locación', 'new set', 'nuevo decorado', 'create page', 'crear la página', 'scenes', 'escenas', 'locations', 'locaciones', 'set', 'decorado', 'table', 'tabla', 'new project', 'proyecto nuevo', 'number', 'número', 'escape', 'esc', 'volver', 'thumbnail', 'miniatura', 'photo', 'foto'],
    // La carpeta de Escenas y de Locaciones, el título partido y los decorados adentro de su locación (D817, D818); Esc
    // vuelve a la tabla (D822); la miniatura de la fila se elige en su carrete (D824).
    since: '0.310',
  },
  {
    id: 'tableColumns',
    section: 'pages',
    title: 'help.tableColumns.title',
    text: 'help.tableColumns.text',
    words: ['column', 'columna', 'width', 'ancho', 'resize', 'agrandar', 'table', 'tabla', 'header', 'encabezado'],
    // Las tablas que arma la app (D821) y, desde D827, el encabezado pegado de las tablas de una página.
    since: '0.313',
  },
  {
    id: 'pageTypes',
    section: 'overview',
    title: 'help.pageTypes.title',
    text: 'help.pageTypes.text',
    words: ['type', 'tipo', 'scene', 'escena', 'location', 'locación', 'set', 'decorado', 'shoot day', 'día de rodaje', 'breakdown', 'desglose', 'scout', 'scouting', 'test', 'prueba', 'episode', 'episodio', 'folder', 'carpeta'],
    // El tipo de página y de carpeta (Doc_Estructura_Proyecto.md, «Tipo de página»); subió con los decorados (D804), con
    // las etiquetas PLAN y REPORTE de la semana de rodaje (D815) y con los números de escena de la post (`1074`, v0.319).
    since: '0.319',
  },
  {
    id: 'liveHeader',
    section: 'overview',
    title: 'help.liveHeader.title',
    text: 'help.liveHeader.text',
    words: ['scene', 'escena', 'location', 'locación', 'shot at', 'filmada', 'scouting', 'breakdown', 'desglose', 'header', 'cabecera', 'related', 'relacionado', 'split', 'repartir', 'dividir', 'move report', 'mover reporte'],
    since: LIVE_HEADER,
  },
  {
    id: 'liveHeaderFields',
    section: 'overview',
    title: 'help.liveHeaderFields.title',
    text: 'help.liveHeaderFields.text',
    words: ['open question', 'pregunta abierta', 'consultas', 'sets', 'decorados', 'int/ext', 'where', 'coordenadas', 'coordinates', 'card', 'ficha', 'campo', 'field'],
    since: LIVE_FIELDS,
  },
  {
    id: 'livePhotos',
    section: 'overview',
    title: 'help.livePhotos.title',
    text: 'help.livePhotos.text',
    words: ['photos', 'fotos', 'by source', 'por fuente', 'gallery', 'galería', 'tech scout', 'creative scout', 'scouting técnico', 'scouting creativo', 'carrete', 'viewer', 'go to place'],
    since: LIVE_PHOTOS,
  },
  {
    id: 'liveDay',
    section: 'overview',
    title: 'help.liveDay.title',
    text: 'help.liveDay.text',
    words: ['day plan', 'plan de jornada', 'planeamiento', 'shoot day', 'día de rodaje', 'tomorrow', 'mañana', 'prepare', 'preparar', 'report', 'reporte', 'plan', 'planning', 'fecha rodaje', 'call sheet', 'new day report', 'create tomorrow', 'crear mañana', 'empty copy', 'copia vacía'],
    // Subió con los planes fuera del día (v0.277) y con la tarjeta Tomorrow por estados (v0.281, D788).
    // Las secciones de mañana después del resumen (simulación de D813).
    since: '0.305',
  },
  {
    id: 'dayReports',
    section: 'overview',
    title: 'help.dayReports.title',
    text: 'help.dayReports.text',
    keys: { newReport: 'newDayReport' },
    words: ['day report', 'reporte del día', 'shoot day', 'día de rodaje', 'on-set', 'rodaje', 'unit', 'unidad', 'location', 'locación'],
    // Llegó en v0.121 (entrega 2); sube con el día con su lugar en el título, el reporte desde su plan y la semana
    // (simulación de D813).
    since: '0.305',
  },
  {
    id: 'linkScenes',
    section: 'overview',
    title: 'help.linkScenes.title',
    text: 'help.linkScenes.text',
    more: ['slashScene', 'slashLocation'],
    words: ['/e', '/l', 'slash', 'link', 'linkear', 'create scene', 'crear escena', 'create location', 'crear locación', 'assign', 'asignar', 'pending', 'pendiente', 'no scene number', 'sin número', 'undo', 'deshacer', 'part', 'parte'],
    // Llegó en v0.245 (E7) y subió en v0.248 (E11); sube con /e y /l que crean la carpeta si no hay (simulación de D813).
    since: '0.305',
  },
  {
    id: 'liveUnderline',
    section: 'overview',
    title: 'help.liveUnderline.title',
    text: 'help.liveUnderline.text',
    textTouch: 'help.liveUnderline.textTouch',
    keys: { link: 'relLink' },
    more: ['peekClose'],
    words: ['underline', 'subrayado', 'subrayada', 'preview', 'adelanto', 'make it a link', 'volverlo link', 'link', 'today', 'hoy', 'pending', 'pendiente', 'chip', 'ficha', 'set', 'decorado', 'violet', 'violeta'],
    since: LIVE_UNDERLINE,
  },
  {
    id: 'searchEntities',
    section: 'overview',
    title: 'help.searchEntities.title',
    text: 'help.searchEntities.text',
    words: ['scene number', 'número de escena', '5027', '1074', '101_074', 'shot', 'plano', 'location', 'locación', 'search', 'buscar'],
    since: LIVE_MAP,
  },
  {
    id: 'locationNames',
    section: 'overview',
    title: 'help.locationNames.title',
    text: 'help.locationNames.text',
    words: ['other names', 'otros nombres', 'also known as', 'aka', 'alias', 'nickname', 'apodo', 'abbreviation', 'abreviatura', 'location', 'locación', 'studio', 'estudio', 'day title', 'título del día', 'link to a location', 'vincular'],
    since: LOCATION_NAMES,
  },
  {
    id: 'foldShots',
    section: 'overview',
    title: 'help.foldShots.title',
    text: 'help.foldShots.text',
    words: ['shots', 'planos', 'subpages', 'subpáginas', 'cards', 'fichas', 'bring', 'traer', 'into this page', 'a esta página', 'coda', 'sub-rows', 'subfilas', 'one page', 'una sola página'],
    since: LIVE_HEADER,
  },
  {
    id: 'mergePages',
    section: 'overview',
    title: 'help.mergePages.title',
    text: 'help.mergePages.text',
    words: ['merge', 'unir', 'juntar', 'duplicate', 'duplicada', 'repetida', 'two pages', 'dos páginas', 'same scene', 'misma escena', 'same day', 'mismo día', 'in 2 pages', 'en 2 páginas', 'pending', 'pendiente'],
    since: RESTOS_E19,
  },
  {
    id: 'leaveOut',
    section: 'overview',
    title: 'help.leaveOut.title',
    text: 'help.leaveOut.text',
    showMe: 'page-menu',
    words: ['leave out', 'dejar fuera', 'left out', 'fuera', 'archive', 'archivo', 'backup', 'copia', 'relations', 'relaciones', 'map', 'mapa', 'ignore', 'ignorar'],
    since: LOCATION_NAMES,
  },
  {
    id: 'indexReading',
    section: 'overview',
    title: 'help.indexReading.title',
    text: 'help.indexReading.text',
    words: ['reading', 'leyendo', 'index', 'índice', 'first time', 'primera vez', 'scenes', 'escenas', 'locations', 'locaciones'],
    since: INDEX_READING,
  },

  // --- Escribir ---
  { id: 'slash', section: 'writing', title: 'help.slash.title', text: 'help.slash.text', more: ['mdSlash'], showMe: 'slash', since: BEFORE_HELP },
  {
    id: 'blocks',
    section: 'writing',
    title: 'help.blocks.title',
    text: 'help.blocks.text',
    keys: { up: 'moveUp', down: 'moveDown', indent: 'indent', outdent: 'outdent' },
    showMe: 'slash',
    since: BEFORE_HELP,
  },
  {
    id: 'format',
    section: 'writing',
    title: 'help.format.title',
    text: 'help.format.text',
    keys: { bold: 'bold', italic: 'italic', underline: 'underline', strike: 'strike', code: 'code', link: 'link' },
    more: ['lineBreak'],
    // La paleta de colores de la app (D827) y los links con puntitos (D829).
    since: '0.315',
  },
  {
    id: 'tablePhone',
    section: 'writing',
    title: 'help.tablePhone.title',
    text: 'help.tablePhone.text',
    words: ['tabla', 'table', 'columna', 'column', 'teléfono', 'phone', 'iphone', 'desplazar', 'scroll', 'costado', 'sideways'],
    since: TABLE_PHONE,
  },
  {
    id: 'blockTypes',
    section: 'writing',
    title: 'help.blockTypes.title',
    text: 'help.blockTypes.text',
    keys: {
      heading: 'heading',
      paragraph: 'paragraph',
      quote: 'quote',
      numbered: 'numbered',
      bullet: 'bullet',
      checklist: 'checklist',
      toggle: 'toggle',
    },
    since: BEFORE_HELP,
  },
  {
    id: 'markdown',
    section: 'writing',
    title: 'help.markdown.title',
    text: 'help.markdown.text',
    more: ['mdHeading', 'mdBullet', 'mdNumbered', 'mdChecklist', 'mdQuote', 'mdDivider', 'mdCode'],
    since: BEFORE_HELP,
  },
  { id: 'pageLinks', section: 'writing', title: 'help.pageLinks.title', text: 'help.pageLinks.text', words: ['workspace', 'page links', 'enlaces', 'links', 'copiar dirección', 'copy link address'], since: '0.206' },
  { id: 'script', section: 'writing', title: 'help.script.title', text: 'help.script.text', keys: { script: 'script' }, more: ['scriptEnter'], since: BEFORE_HELP },
  { id: 'undo', section: 'writing', title: 'help.undo.title', text: 'help.undo.text', keys: { undo: 'undo', redo: 'redo' }, more: ['selectAll'], since: UNDO_ORDER },
  {
    id: 'assistant',
    section: 'writing',
    title: 'help.assistant.title',
    text: 'help.assistant.text',
    keys: { open: 'assistant', undo: 'undo', apply: 'assistantApply' },
    words: ['asistente', 'corregir', 'ortografía', 'gramática', 'traducir', 'resumir', 'acortar', 'mejorar', 'assistant', 'fix', 'spelling', 'grammar', 'translate', 'improve', 'shorter', 'ai', 'ia', 'claude', 'gpt', 'gemini', 'nvidia', 'stop', 'parar', 'cancelar', 'cancel', 'portero', 'gateway', 'confirmado'],
    since: ASSISTANT,
  },
  {
    id: 'assistantKey',
    section: 'writing',
    title: 'help.assistantKey.title',
    text: 'help.assistantKey.text',
    words: ['clave', 'api key', 'key', 'proveedor', 'provider', 'nvidia', 'qwen', 'llama', 'anthropic', 'openai', 'gemini', 'openrouter', 'ollama', 'lm studio', 'tope', 'gasto', 'spending limit', 'olvidar', 'forget', 'local'],
    since: ASSISTANT,
  },
  {
    id: 'assistantSync',
    section: 'writing',
    title: 'help.assistantSync.title',
    text: 'help.assistantSync.text',
    words: ['sincronizar', 'frase', 'contraseña', 'dispositivos', 'iphone', 'perdido', 'robado', 'sync', 'passphrase', 'password', 'devices', 'lost', 'stolen', 'sign out other devices', 'cerrar la sesión en los otros dispositivos', 'clave', 'key', 'asistente', 'assistant'],
    since: ASSISTANT_SYNC,
  },
  {
    id: 'assistantSyncMore',
    section: 'writing',
    title: 'help.assistantSyncMore.title',
    text: 'help.assistantSyncMore.text',
    words: ['cambiar la frase', 'computadora prestada', 'pestaña', 'guardar la clave en este dispositivo', 'otro workspace', 'más vieja', 'voz', 'change passphrase', 'borrowed computer', 'tab', 'keep the key on this device', 'also sync', 'older', 'voice', 'sincronizar', 'sync', 'frase', 'passphrase'],
    since: ASSISTANT_SYNC_S2,
  },
  {
    id: 'assistantPage',
    section: 'writing',
    title: 'help.assistantPage.title',
    text: 'help.assistantPage.text',
    keys: { undo: 'undo' },
    words: ['resumen', 'resumir', 'traducir página', 'subpágina', 'reemplazar', 'summary', 'summarize', 'translate page', 'subpage', 'replace', 'asistente', 'assistant'],
    since: ASSISTANT_A2,
  },
  {
    id: 'assistantCaption',
    section: 'writing',
    title: 'help.assistantCaption.title',
    text: 'help.assistantCaption.text',
    keys: { apply: 'assistantApply', undo: 'undo' },
    words: ['pie de foto', 'leyenda', 'foto', 'describir', 'claqueta', 'caption', 'photo', 'describe', 'slate', 'image', 'asistente', 'assistant'],
    since: ASSISTANT_A3,
  },
  {
    id: 'assistantFormat',
    section: 'writing',
    title: 'help.assistantFormat.title',
    text: 'help.assistantFormat.text',
    keys: { apply: 'assistantApply', undo: 'undo' },
    words: ['formato', 'forma', 'viñetas', 'casillas', 'tabla', 'títulos', 'format', 'bullets', 'checklist', 'table', 'headings', 'guion', 'script', 'asistente', 'assistant'],
    since: ASSISTANT_A2,
  },
  {
    id: 'dictation',
    section: 'writing',
    title: 'help.dictation.title',
    text: 'help.dictation.text',
    keys: { open: 'dictate', place: 'dictationPlace', apply: 'assistantApply', undo: 'undo' },
    words: ['dictar', 'dictado', 'voz', 'nota', 'reporte', 'ubicar', 'anotalo donde corresponda', 'dictate', 'dictation', 'voice', 'note', 'report', 'place', "couldn't place", 'asistente', 'assistant'],
    since: DICTATION,
  },
  {
    id: 'dictationQueue',
    section: 'writing',
    title: 'help.dictationQueue.title',
    text: 'help.dictationQueue.text',
    words: ['sin red', 'sin internet', 'guardar para después', 'notas guardadas', 'notas de voz', 'insertar como texto', 'offline', 'save for later', 'saved notes', 'voice notes', 'insert as text', 'dictar', 'dictate'],
    since: DICTATION_QUEUE,
  },
  {
    id: 'dictationVoice',
    section: 'writing',
    title: 'help.dictationVoice.title',
    text: 'help.dictationVoice.text',
    words: ['grabar', 'micrófono', 'voz', 'nota de voz', 'transcribir', 'insertar en el cursor', 'record', 'microphone', 'voice', 'voice note', 'transcribe', 'insert at cursor', 'openai', 'gemini', 'whisper', 'dictar', 'dictate'],
    since: DICTATION_VOICE,
  },
  {
    id: 'dictationShot',
    section: 'writing',
    title: 'help.dictationShot.title',
    text: 'help.dictationShot.text',
    words: ['plano activo', 'este plano', 'corregir', 'no, era', 'desglose de plano', 'agregar como comentario', 'active shot', 'this shot', 'correct', 'shot breakdown', 'add as comment', 'dictar', 'dictate'],
    since: DICTATION_V4,
  },
  {
    id: 'dictationShortcut',
    section: 'writing',
    title: 'help.dictationShortcut.title',
    text: 'help.dictationShortcut.text',
    words: ['atajo', 'atajos', 'botón de acción', 'siri', 'iphone', 'shortcut', 'shortcuts', 'action button', 'dictar', 'dictate'],
    since: DICTATION_V4,
  },
  {
    id: 'keyboardDictation',
    section: 'writing',
    title: 'help.keyboardDictation.title',
    text: 'help.keyboardDictation.text',
    words: ['dictar', 'dictado', 'voz', 'micrófono', 'teclado', 'siri', 'win+h', 'dictate', 'dictation', 'voice', 'microphone', 'keyboard', 'iphone', 'android', 'windows', 'mac'],
    since: DICTATION,
  },
  {
    id: 'assistantPolicy',
    section: 'writing',
    title: 'help.assistantPolicy.title',
    text: 'help.assistantPolicy.text',
    words: ['política', 'apagar', 'modelos locales', 'policy', 'turn off', 'local models', 'asistente', 'assistant', 'dueño', 'owner', 'admin'],
    when: 'admin',
    since: ASSISTANT_A2,
  },

  // --- Fotos y videos ---
  { id: 'photosAdd', section: 'photos', title: 'help.photosAdd.title', text: 'help.photosAdd.text', keys: { paste: 'pasteFiles' }, since: BEFORE_HELP },
  {
    id: 'photosReplaceBlock',
    section: 'photos',
    title: 'help.photosReplaceBlock.title',
    text: 'help.photosReplaceBlock.text',
    words: ['replace', 'reemplazar', 'bloque', 'block', 'fila', 'row'],
    since: '0.184',
  },
  {
    id: 'photosInline',
    section: 'photos',
    title: 'help.photosInline.title',
    text: 'help.photosInline.text',
    keys: { select: 'photoInlineSelect', delete: 'photoDelete' },
    more: ['photoInlineType', 'photoOpen'],
    words: ['shift', 'clic', 'click', 'arrastrar', 'drag', 'elegir', 'select'],
    showMe: 'practice-photos',
    since: BEFORE_HELP,
  },
  {
    id: 'photosOpen',
    section: 'photos',
    title: 'help.photosOpen.title',
    text: 'help.photosOpen.text',
    keys: { open: 'photoOpen' },
    showMe: 'practice-photos',
    since: BEFORE_HELP,
  },
  {
    id: 'photosRows',
    section: 'photos',
    title: 'help.photosRows.title',
    text: 'help.photosRows.text',
    keys: { next: 'photoRowNext', prev: 'photoRowPrev', leave: 'photoRowLeave', enter: 'photoRowEnter' },
    more: ['photoInlineSelect', 'photoInlineType'],
    words: ['same height', 'misma altura', 'vertical', 'alto', 'height'],
    showMe: 'practice-photos',
    // Subió con las filas con la misma altura (Doc_Fotos_En_Linea.md, D842).
    since: '0.322',
  },
  {
    id: 'photosCells',
    section: 'photos',
    title: 'help.photosCells.title',
    text: 'help.photosCells.text',
    words: ['tabla', 'table', 'celda', 'cell', 'miniatura', 'thumbnail'],
    since: CELL_PHOTOS,
  },
  {
    id: 'photosCellsSize',
    section: 'photos',
    title: 'help.photosCellsSize.title',
    text: 'help.photosCellsSize.text',
    words: ['tabla', 'table', 'miniatura', 'thumbnail', 'tamaño', 'size', 'alto', 'height', 'chico', 'grande', 'small', 'large'],
    since: CELL_THUMBS,
  },
  {
    id: 'carrete',
    section: 'photos',
    title: 'help.carrete.title',
    text: 'help.carrete.text',
    keys: { prev: 'carretePrev', next: 'carreteNext', ends: 'carreteEnds', close: 'carreteClose' },
    since: BEFORE_HELP,
  },
  {
    id: 'photosDownloadAnnotated',
    section: 'photos',
    title: 'help.photosDownloadAnnotated.title',
    text: 'help.photosDownloadAnnotated.text',
    words: ['download', 'annotations', 'descargar', 'anotaciones', 'jpeg', 'png', 'webp', 'original'],
    since: '0.178',
  },
  {
    id: 'photosCopyAnnotated',
    section: 'photos',
    title: 'help.photosCopyAnnotated.title',
    text: 'help.photosCopyAnnotated.text',
    words: ['copy', 'clipboard', 'annotations', 'webp', 'png', 'copiar', 'portapapeles', 'anotaciones', 'pegar'],
    since: '0.180',
  },
  {
    id: 'photosMarkup',
    section: 'photos',
    title: 'help.photosMarkup.title',
    text: 'help.photosMarkup.text',
    words: ['annotate', 'annotations', 'anotar', 'anotaciones', 'flecha', 'arrow', 'dibujo', 'drawing', 'framerev', 'hide', 'ocultar'],
    since: PHOTO_MARKUP,
  },
  {
    id: 'photosAnnotate',
    section: 'photos',
    title: 'help.photosAnnotate.title',
    text: 'help.photosAnnotate.text',
    keys: { viewer: 'carreteAnnotate', width: 'annotateWidth', next: 'annotateWidthNext', undo: 'annotateUndo', pageUndo: 'undo', close: 'annotateEscape' },
    more: [
      'annotateSelect',
      'annotateRectangle',
      'annotateEllipse',
      'annotateArrow',
      'annotateLine',
      'annotatePencil',
      'annotateMarker',
      'annotateText',
      'annotateNumber',
      'annotateRedo',
      'annotateDelete',
      'annotateFit',
      'annotatePan',
      'annotateSave',
    ],
    words: ['annotate', 'anotar', 'flecha', 'arrow', 'círculo', 'circle', 'texto', 'lápiz', 'pencil', 'marker', 'marcador', 'número', 'framerev', 'dibujar', 'draw'],
    since: ANNOTATE,
  },
  {
    id: 'photosAnnotateTouch',
    section: 'photos',
    title: 'help.photosAnnotateTouch.title',
    text: 'help.photosAnnotateTouch.text',
    words: ['annotate', 'anotar', 'dedo', 'finger', 'pellizco', 'pinch', 'zoom', 'ampliar', 'lápiz', 'pencil', 'apple pencil', 'ipad', 'iphone', 'teléfono', 'phone', 'touch'],
    since: ANNOTATE_TOUCH,
  },
  {
    id: 'photosAnnotateCopy',
    section: 'photos',
    title: 'help.photosAnnotateCopy.title',
    text: 'help.photosAnnotateCopy.text',
    keys: { paste: 'pasteFiles', undo: 'undo' },
    words: ['copy', 'copiar', 'paste', 'pegar', 'cut', 'cortar', 'annotations', 'anotaciones', 'flechas', 'arrows', 'otra página', 'another page'],
    since: ANNOTATE_COPY,
  },
  { id: 'photosPhone', section: 'photos', title: 'help.photosPhone.title', text: 'help.photosPhone.text', since: BEFORE_HELP },
  {
    id: 'photosCamera',
    section: 'photos',
    title: 'help.photosCamera.title',
    text: 'help.photosCamera.text',
    words: ['camera', 'cámara', 'camara', 'foto', 'filmar', 'video', 'record', 'carrete', 'camera roll', 'galería', 'fotos', 'guardar', 'save'],
    since: CAMERA,
  },
  { id: 'photosOffline', section: 'photos', title: 'help.photosOffline.title', text: 'help.photosOffline.text', since: BEFORE_HELP },

  // --- Adjuntos y links de Drive ---
  {
    id: 'driveConnect',
    section: 'attachments',
    title: 'help.driveConnect.title',
    text: 'help.driveConnect.text',
    when: 'owner',
    words: ['google drive', 'drive', 'conectar', 'connect', 'reconectar', 'reconnect', 'carpeta', 'folder', 'LGA_ShotDocs', 'espacio', 'space', 'dueño', 'owner'],
    since: BEFORE_HELP,
  },
  {
    id: 'attach',
    section: 'attachments',
    title: 'help.attach.title',
    text: 'help.attach.text',
    when: 'portero',
    // La vista previa del PDF y la tarjeta grande en el carrete llegaron después (Doc_Adjuntos.md, entrega 2): sale en
    // las novedades con esa versión.
    words: ['pdf', 'vista previa', 'preview', 'miniatura', 'thumbnail', 'primera página', 'first page', 'carrete', 'viewer'],
    since: ATTACH_PREVIEW,
  },
  {
    id: 'folderDrop',
    section: 'attachments',
    title: 'help.folderDrop.title',
    text: 'help.folderDrop.text',
    when: 'portero',
    words: ['carpeta', 'folder', 'subir', 'arrastrar', 'soltar', 'drive'],
    since: BEFORE_HELP,
  },
  {
    id: 'folderUpload',
    section: 'attachments',
    title: 'help.folderUpload.title',
    text: 'help.folderUpload.text',
    when: 'portero',
    words: ['pausar', 'retomar', 'faltan', 'error', 'dejar de subir'],
    since: BEFORE_HELP,
  },
  {
    id: 'folderOpen',
    section: 'attachments',
    title: 'help.folderOpen.title',
    text: 'help.folderOpen.text',
    keys: { open: 'photoOpen', up: 'folderUp' },
    when: 'portero',
    words: ['ver', 'visor', 'migas', 'bajar', 'download'],
    since: BEFORE_HELP,
  },
  {
    id: 'folderDownload',
    section: 'attachments',
    title: 'help.folderDownload.title',
    text: 'help.folderDownload.text',
    when: 'portero',
    words: ['bajar todo', 'download all', 'zip', 'descargar', 'carpeta entera', 'MISSING_FILES'],
    since: FOLDER_ZIP,
  },
  {
    id: 'folderWho',
    section: 'attachments',
    title: 'help.folderWho.title',
    text: 'help.folderWho.text',
    when: 'portero',
    words: ['permisos', 'compartir', 'invitado'],
    since: BEFORE_HELP,
  },
  {
    id: 'driveLinks',
    section: 'drive',
    title: 'help.driveLinks.title',
    text: 'help.driveLinks.text',
    keys: { pick: 'listPick' },
    more: ['listClose'],
    since: BEFORE_HELP,
  },
  {
    id: 'driveCard',
    section: 'drive',
    title: 'help.driveCard.title',
    text: 'help.driveCard.text',
    words: ['tarjeta', 'card', 'video', 'miniatura', 'thumbnail', 'reproductor', 'player', 'ancho', 'width', 'tamaño', 'size', 'mitad', 'half', 'tercio', 'third', 'carpeta', 'folder'],
    since: '0.285',
  },

  // --- Comentarios y preguntas ---
  {
    id: 'comments',
    section: 'comments',
    title: 'help.comments.title',
    text: 'help.comments.text',
    keys: { comment: 'comment', send: 'commentsSend' },
    more: ['commentsCancel'],
    showMe: 'comments',
    since: BEFORE_HELP,
  },
  {
    id: 'mentions',
    section: 'comments',
    title: 'help.mentions.title',
    text: 'help.mentions.text',
    keys: { pick: 'mentionPick', close: 'mentionClose' },
    words: ['@', 'mention', 'mencionar', 'mención', 'campana', 'bell', 'notification', 'aviso', 'unread', 'sin leer'],
    since: MENTIONS,
  },
  {
    id: 'mentionsShare',
    section: 'comments',
    title: 'help.mentionsShare.title',
    text: 'help.mentionsShare.text',
    keys: { cancel: 'mentionShareCancel' },
    words: ['@', 'mention', 'mencionar', 'share', 'compartir', 'access', 'acceso'],
    when: 'admin',
    since: MENTIONS_SHARE,
  },
  { id: 'questions', section: 'comments', title: 'help.questions.title', text: 'help.questions.text', keys: { question: 'question' }, showMe: 'comments', since: BEFORE_HELP },
  {
    id: 'commentEditConflict',
    section: 'comments',
    title: 'help.commentEditConflict.title',
    text: 'help.commentEditConflict.text',
    words: ['conflict', 'conflicto', 'two devices', 'dos dispositivos', 'phone', 'teléfono', 'offline', 'sin conexión', 'overwrite', 'pisar', 'keep mine', 'dejar el mío', 'discard mine', 'descartar el mío'],
    since: COMMENT_EDIT_CONFLICT,
  },
  {
    id: 'commentBoxKept',
    section: 'comments',
    title: 'help.commentBoxKept.title',
    text: 'help.commentBoxKept.text',
    words: ['resolved', 'resuelto', 'deleted', 'borrado', 'copy text', 'copiar el texto', 'half written', 'a medio escribir', 'lost', 'perder', 'reply', 'respuesta', 'sign out', 'cerrar sesión'],
    since: COMMENT_BOX_KEPT,
  },

  // --- Buscar ---
  {
    id: 'findPage',
    section: 'find',
    title: 'help.findPage.title',
    text: 'help.findPage.text',
    keys: { find: 'find', next: 'findNext', prev: 'findPrev', close: 'findClose' },
    showMe: 'find',
    // Page | Project (D856).
    since: '0.336',
  },
  {
    id: 'findProject',
    section: 'find',
    title: 'help.findProject.title',
    text: 'help.findProject.text',
    keys: { search: 'search' },
    more: ['listPick', 'listClose'],
    showMe: 'project-switcher',
    // El campo del selector busca en el proyecto y Page | Project (D856).
    since: '0.336',
  },
  {
    id: 'replaceProject',
    section: 'find',
    title: 'help.replaceProject.title',
    text: 'help.replaceProject.text',
    keys: { search: 'search', undo: 'undo', redo: 'redo' },
    words: ['replace all', 'reemplazar todo', 'find and replace', 'buscar y reemplazar'],
    since: REPLACE_PROJECT,
  },

  // --- Colapsar ---
  { id: 'collapse', section: 'collapse', title: 'help.collapse.title', text: 'help.collapse.text', keys: { collapse: 'collapse' }, since: '0.274' },
  {
    id: 'collapseEveryone',
    section: 'collapse',
    title: 'help.collapseEveryone.title',
    text: 'help.collapseEveryone.text',
    keys: { everyone: 'collapseEveryone' },
    words: ['shift', 'clic', 'click', 'para todos', 'everyone', 'compartido', 'shared', 'tooltip'],
    since: COLLAPSE_2,
  },
  {
    id: 'collapseMove',
    section: 'collapse',
    title: 'help.collapseMove.title',
    text: 'help.collapseMove.text',
    keys: { up: 'moveUp', down: 'moveDown' },
    words: ['mover', 'move', 'arrastrar', 'drag', 'puntos', 'dots', 'sección', 'section', 'reordenar', 'reorder', 'vecino', 'neighbor', 'deshacer', 'undo'],
    since: COLLAPSE_2,
  },
  { id: 'collapsePrint', section: 'collapse', title: 'help.collapsePrint.title', text: 'help.collapsePrint.text', since: BEFORE_HELP },

  // --- Compartir ---
  { id: 'share', section: 'sharing', title: 'help.share.title', text: 'help.share.text', showMe: 'page-menu', since: BEFORE_HELP },
  { id: 'members', section: 'sharing', title: 'help.members.title', text: 'help.members.text', when: 'admin', since: BEFORE_HELP },
  // *Share scenes* y la marca del árbol de lo que ven personas de afuera (Doc_Compartir_Escenas.md, B-1, D843).
  {
    id: 'shareScenes',
    section: 'sharing',
    title: 'help.shareScenes.title',
    text: 'help.shareScenes.text',
    words: ['vendor', 'escenas', 'scenes', 'share scenes', 'compartir escenas', 'guest', 'invitado', 'ojo', 'eye', 'afuera', 'outside', 'nda', 'ordenar', 'sort', 'decorado', 'locación'],
    // Sin `when`: el ojo y los avisos les llegan también a quienes solo editan. Sube con lo relacionado y las secciones
    // (D857): quien publica pone el número.
    since: '0.340',
  },
  // El equipo de un vendor y sus artistas (Doc_Compartir_Escenas.md, sección 12, D854).
  {
    id: 'vendorTeam',
    section: 'sharing',
    title: 'help.vendorTeam.title',
    text: 'help.vendorTeam.text',
    words: ['vendor', 'artist', 'artista', 'team', 'equipo', 'share all scenes', 'compartir todas las escenas', 'producer', 'productor', 'coordinator', 'coordinador'],
    // Sin `when`: la lee quien recibe escenas de un vendor (un invitado) y quien maneja los vendors.
    since: '0.334',
  },
  // Importar vendors desde una planilla (Doc_Compartir_Escenas.md, sección 13, D855).
  {
    id: 'vendorImport',
    section: 'sharing',
    title: 'help.vendorImport.title',
    text: 'help.vendorImport.text',
    words: ['import', 'importar', 'spreadsheet', 'planilla', 'excel', 'xlsx', 'csv', 'breakdown', 'vendor', 'shot name', 'shotname', 'plano'],
    since: '0.335',
  },
  // Pedir una escena desde su link (Doc_Compartir_Escenas.md, B-2).
  {
    id: 'sceneRequests',
    section: 'sharing',
    title: 'help.sceneRequests.title',
    text: 'help.sceneRequests.text',
    words: ['request access', 'pedir acceso', 'pipesync', 'link', 'scene', 'escena', 'vendor', 'nda', 'bell', 'campana'],
    // Sin `when`: lo ve quien pide (cualquier miembro, también un invitado) y quien decide.
    since: '0.324',
  },
  {
    id: 'publicLink',
    section: 'sharing',
    title: 'help.publicLink.title',
    text: 'help.publicLink.text',
    words: ['link', 'enlace', 'público', 'public', 'anyone', 'cualquiera', 'sin cuenta', 'without an account', 'reset', 'renovar', 'vence', 'expires', 'árbol', 'tree', 'papelera', 'trash'],
    since: PUBLIC_LINK_TREE,
  },
  {
    id: 'openedWithLink',
    section: 'sharing',
    title: 'help.openedWithLink.title',
    text: 'help.openedWithLink.text',
    words: ['link', 'visitante', 'visitor', 'nombre', 'name', 'via link', 'vía link', 'sin cuenta', 'without an account'],
    since: PUBLIC_LINK,
  },
  {
    id: 'linkEdit',
    section: 'sharing',
    title: 'help.linkEdit.title',
    text: 'help.linkEdit.text',
    words: ['link', 'editar', 'edit', 'can edit', 'puede editar', 'sala', 'waiting', 'esperando', 'apartado', 'set aside', 'via link', 'vía link'],
    since: LINK_EDIT,
  },
  {
    id: 'editingWithLink',
    section: 'sharing',
    title: 'help.editingWithLink.title',
    text: 'help.editingWithLink.text',
    words: ['link', 'editar', 'edit', 'visitante', 'visitor', 'nombre', 'name', 'esperando', 'waiting', 'apartado', 'set aside', 'bajar', 'download'],
    since: LINK_EDIT,
  },
  {
    id: 'linkFiles',
    section: 'sharing',
    title: 'help.linkFiles.title',
    text: 'help.linkFiles.text',
    words: ['link', 'foto', 'photo', 'video', 'archivo', 'file', 'subir', 'upload', 'drive', 'tope', 'limit', '500 MB', 'carpeta', 'folder'],
    since: LINK_FILES,
  },
  {
    id: 'accessRequests',
    section: 'sharing',
    title: 'help.accessRequests.title',
    text: 'help.accessRequests.text',
    words: ['request access', 'pedir acceso', 'pedido', 'request', 'campana', 'bell', 'give access', 'dar acceso', 'decline', 'rechazar', 'pdf', 'archivo', 'file', 'página', 'page', 'sin acceso', 'no access', 'workspace', 'sin proyectos', 'no projects'],
    since: ACCESS_REQUESTS_RESTOS,
  },
  {
    id: 'linkComments',
    section: 'sharing',
    title: 'help.linkComments.title',
    text: 'help.linkComments.text',
    words: ['link', 'comentario', 'comment', 'visitante', 'visitor', 'via link', 'vía link', 'quién', 'who', 'cerrado', 'closed', 'vencido', 'expired', 'apagar', 'turn off', 'spam'],
    since: LINK_COMMENTS,
  },
  {
    id: 'linkAside',
    section: 'sharing',
    title: 'help.linkAside.title',
    text: 'help.linkAside.text',
    words: ['link', 'apartado', 'set aside', 'bajar', 'download', 'historial', 'history', 'árbol', 'tree', 'compartir', 'share'],
    since: LINK_ASIDE,
  },
  {
    id: 'linkStartOver',
    section: 'sharing',
    title: 'help.linkStartOver.title',
    text: 'help.linkStartOver.text',
    words: ['link', 'apartado', 'set aside', 'versión del equipo', "team's version", 'volver', 'start over', 'bajar', 'download', 'visitante', 'visitor'],
    since: LINK_ASIDE,
  },
  {
    id: 'deletedPrivacy',
    section: 'sharing',
    title: 'help.deletedPrivacy.title',
    text: 'help.deletedPrivacy.text',
    words: ['borrado', 'borrar', 'privacidad', 'cliente', 'invitado', 'deleted', 'privacy', 'client', 'guest', 'preparación', 'prepared'],
    since: DELETED_PRIVACY,
  },
  {
    id: 'mcpConnect',
    section: 'sharing',
    title: 'help.mcpConnect.title',
    text: 'help.mcpConnect.text',
    words: ['mcp', 'conector', 'connector', 'claude', 'chatgpt', 'cursor', 'asistente', 'assistant', 'conectar', 'connect', 'permitir', 'allow', 'deny', 'oauth', 'permiso', 'consent'],
    since: MCP_CONSENT,
    when: 'portero',
  },

  // --- Papelera ---
  {
    id: 'trash',
    section: 'trash',
    title: 'help.trash.title',
    text: 'help.trash.text',
    words: ['papelera', 'borrado', 'borrados', 'restaurar', 'proyectos borrados', 'deleted', 'deleted projects', 'restore', 'trash', 'recuperar', 'recover'],
    showMe: 'project-switcher',
    since: ONE_TRASH,
  },
  {
    id: 'history',
    section: 'trash',
    title: 'help.history.title',
    text: 'help.history.text',
    keys: { open: 'history', undo: 'undo' },
    words: ['historial', 'versiones', 'versión', 'restaurar', 'revisiones', 'history', 'versions', 'restore', 'revisions', 'quién cambió', 'no se puede mostrar', 'error', 'página rota', "can't be shown", 'broken page'],
    since: HISTORY,
  },
  {
    id: 'historyChanges',
    section: 'trash',
    title: 'help.historyChanges.title',
    text: 'help.historyChanges.text',
    words: ['cambios', 'mostrar cambios', 'marcas', 'colores', 'tachado', 'subrayado', 'quién escribió', 'show changes', 'changes', 'who wrote', 'compare'],
    since: HISTORY_CHANGES,
  },
  {
    id: 'historyNames',
    section: 'trash',
    title: 'help.historyNames.title',
    text: 'help.historyNames.text',
    words: ['nombre', 'nombrar', 'versión con nombre', 'restaurada desde', 'sin conexión', 'name', 'named versions', 'restored from', 'offline'],
    since: HISTORY_NAMES,
  },

  // --- Sin red ---
  { id: 'syncStatus', section: 'sync', title: 'help.syncStatus.title', text: 'help.syncStatus.text', showMe: 'sync', since: BEFORE_HELP },
  { id: 'syncSafe', section: 'sync', title: 'help.syncSafe.title', text: 'help.syncSafe.text', since: BEFORE_HELP },
  { id: 'localSaveExit', section: 'sync', title: 'help.localSaveExit.title', text: 'help.localSaveExit.text', since: '0.199' },
  {
    id: 'updateApp',
    section: 'sync',
    title: 'help.updateApp.title',
    text: 'help.updateApp.text',
    words: ['actualizar', 'update', 'versión', 'version', 'forzar', 'force', 'vieja', 'old'],
    since: UPDATE_APP,
  },
  {
    id: 'removedWriting',
    section: 'sync',
    title: 'help.removedWriting.title',
    text: 'help.removedWriting.text',
    words: ['borrado', 'borró', 'deleted', 'perdí', 'lost', 'a la vez', 'same time', 'recuperar', 'recover', 'moviste', 'moved'],
    since: REMOVED_WRITING,
  },
  {
    id: 'availableOffline',
    section: 'sync',
    title: 'help.availableOffline.title',
    text: 'help.availableOffline.text',
    words: ['offline', 'sin red', 'sin conexión', 'modo avión', 'rodaje', 'descargar', 'bajar', 'download'],
    since: OFFLINE,
  },
  {
    id: 'storageDevice',
    section: 'sync',
    title: 'help.storageDevice.title',
    text: 'help.storageDevice.text',
    words: ['espacio', 'almacenamiento', 'storage', 'tope', 'límite', 'liberar', 'free up', 'lleno', 'disco'],
    since: OFFLINE,
  },

  // --- Hojas y PDF ---
  { id: 'sheets', section: 'print', title: 'help.sheets.title', text: 'help.sheets.text', showMe: 'page-menu', since: BEFORE_HELP },
  {
    id: 'pageBreak',
    section: 'print',
    title: 'help.pageBreak.title',
    text: 'help.pageBreak.text',
    keys: { pageBreak: 'pageBreak' },
    words: ['salto', 'salto de página', 'hoja nueva', 'page break', 'new page', 'new sheet', 'corte', 'ctrl enter'],
    since: PAGE_BREAK,
  },
  { id: 'pdf', section: 'print', title: 'help.pdf.title', text: 'help.pdf.text', keys: { print: 'print' }, showMe: 'page-menu', since: BEFORE_HELP },
  {
    id: 'export',
    section: 'print',
    title: 'help.export.title',
    text: 'help.export.text',
    words: ['exportar', 'export', 'pdf', 'índice', 'contents', 'proyecto entero', 'whole project', 'entregar', 'cliente', 'client', 'reporte', 'partes', 'parts', 'resolución', 'resolution', 'liviano', 'smaller file'],
    since: EXPORT_PDF,
  },
  {
    id: 'fileLinks',
    section: 'print',
    title: 'help.fileLinks.title',
    text: 'help.fileLinks.text',
    words: ['link', 'links', 'pdf', 'video', 'adjunto', 'attachment', 'carpeta', 'folder', 'acceso', 'access', 'cliente', 'client', 'link público', 'public link'],
    since: FILE_LINKS,
  },
  {
    id: 'exportZip',
    section: 'print',
    title: 'help.exportZip.title',
    text: 'help.exportZip.text',
    words: ['zip', 'archivar', 'archive', 'backup', 'respaldo', 'markdown', 'html', 'originales', 'originals', 'descargar', 'download'],
    since: EXPORT_ZIP,
  },
  {
    id: 'importArchive',
    section: 'print',
    title: 'help.importArchive.title',
    text: 'help.importArchive.text',
    words: ['importar', 'import', 'zip', 'archivo', 'archive', 'restaurar', 'restore', 'volver', 'proyecto nuevo', 'new project', 'respaldo', 'backup'],
    since: IMPORT_ARCHIVE,
    when: 'admin',
  },

  // --- Preferencias ---
  { id: 'prefs', section: 'prefs', title: 'help.prefs.title', text: 'help.prefs.text', since: BEFORE_HELP },
  {
    id: 'contrast',
    section: 'prefs',
    title: 'help.contrast.title',
    text: 'help.contrast.text',
    words: ['contraste', 'contrast', 'negrita', 'bold', 'encabezado', 'heading', 'gris', 'gray', 'grey', 'tono', 'legible', 'readable', 'pdf'],
    since: CONTRAST,
  },
  { id: 'language', section: 'prefs', title: 'help.language.title', text: 'help.language.text', since: BEFORE_HELP },

  // --- Atajos (la tabla entera va abajo de esta entrada) ---
  { id: 'keys', section: 'keys', title: 'help.keys.title', text: 'help.keys.text', more: ['tabsMove'], since: HELP },
];

/** Los atajos de una entrada: los que nombra el texto y los demás. */
export function entryShortcuts(entry: HelpEntry): string[] {
  return [...Object.values(entry.keys ?? {}), ...(entry.more ?? [])];
}
