import { useSyncExternalStore } from 'react';

// El estado de la barra de buscar y reemplazar en la página (Docs/Doc_Buscar.md, sección 5). Vive afuera del
// editor: el editor se vuelve a montar (al terminar de bajar la página, al cambiar el permiso o el idioma) y
// la barra sigue abierta con lo mismo. La lupa de la barra de arriba (siempre cargada) solo la abre; la barra
// se dibuja con el editor.

export interface FindUiState {
  open: boolean;
  /** El renglón de reemplazar a la vista (solo se ofrece a quien puede editar). */
  expanded: boolean;
  query: string;
  replacement: string;
  matchCase: boolean;
  wholeWord: boolean;
  /** Sube cada vez que se pide llevar el foco al campo (abrir, o Ctrl/⌘+F con la barra ya abierta). */
  focus: number;
  /** El resultado del último reemplazo ("2 reemplazos · Deshacer"): sigue aunque la barra se vuelva a montar. */
  status: FindStatus | null;
  /** Al abrir con el foco, tomar lo elegido en el editor como búsqueda (no al ir a un resultado del proyecto). */
  prefill: boolean;
  /**
   * La coincidencia a la que hay que ir en cuanto se busque (un resultado de la búsqueda del proyecto): la
   * `occurrence` de las del bloque `blockId`. La barra la usa una sola vez (`takeFindTarget`).
   */
  target: FindTarget | null;
}

export interface FindTarget {
  /** La página del pedido: solo la barra de esa página lo usa. */
  pageId: string;
  blockId: string;
  occurrence: number;
  /** Cambia en cada pedido, así el mismo resultado dos veces vuelve a ir. */
  nonce: number;
}

export interface FindStatus {
  text: string;
  /** El paso de deshacer de "Reemplazar todo" (el *Deshacer* solo sirve mientras sea el último). */
  undoItem?: unknown;
}

let state: FindUiState = {
  open: false,
  expanded: false,
  query: '',
  replacement: '',
  matchCase: false,
  wholeWord: false,
  focus: 0,
  status: null,
  prefill: true,
  target: null,
};
let nonce = 0;
/** El último pedido de foco ya atendido: la barra no vuelve a robar el foco al montarse otra vez. */
let focusHandled = 0;
const listeners = new Set<() => void>();

function set(patch: Partial<FindUiState>): void {
  state = { ...state, ...patch };
  for (const fn of listeners) fn();
}

export function getFindUi(): FindUiState {
  return state;
}

export function useFindUi(): FindUiState {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );
}

/** Abre la barra (o, si ya está abierta, lleva el foco al campo). La barra toma lo elegido en el editor. */
export function openFindBar(): void {
  set({ open: true, focus: state.focus + 1, prefill: true });
}

/**
 * Abre la barra buscando `query` (sin *Aa* ni palabra entera, como la búsqueda del proyecto) y va a la
 * coincidencia pedida (Docs/Doc_Buscar.md, sección 8). Con `focus`, el foco va al campo (así se sigue con
 * Enter); en el teléfono no, para no tapar la página con el teclado.
 */
export function openFindBarAt(
  query: string,
  target: Omit<FindTarget, 'nonce'> | null,
  { focus = true, matchCase = false, wholeWord = false }: { focus?: boolean; matchCase?: boolean; wholeWord?: boolean } = {},
): void {
  set({
    open: true,
    query,
    matchCase,
    wholeWord,
    status: null,
    prefill: false,
    focus: focus ? state.focus + 1 : state.focus,
    target: target ? { ...target, nonce: ++nonce } : null,
  });
}

/** El último pedido de ir a una coincidencia ya atendido (queda en el estado: borrarlo volvería a buscar). */
let targetHandled = 0;

/** Si hay una coincidencia pedida sin atender para esa página. */
export function hasFindTarget(pageId: string | undefined): boolean {
  return !!state.target && state.target.pageId === pageId && state.target.nonce > targetHandled;
}

/**
 * La coincidencia pedida sin atender para esa página, si hay. Se marca como atendida salvo con `keep`: una
 * página que todavía está bajando se vuelve a abrir al completarse, y ahí se vuelve a ir a la coincidencia
 * pedida (mientras tanto, cambiar lo buscado o salir de la página la descarta).
 */
export function takeFindTarget(pageId: string | undefined, { keep = false }: { keep?: boolean } = {}): FindTarget | null {
  if (!hasFindTarget(pageId)) return null;
  if (!keep) targetHandled = state.target!.nonce;
  return state.target;
}

/**
 * Descarta la coincidencia pedida para esa página: la persona se fue a otro lado (desplazó o tocó algo) y, si
 * el editor se vuelve a montar (la página terminó de bajar), no hay que volver a llevarla ahí.
 */
export function dropFindTarget(pageId: string | undefined): void {
  if (state.target && state.target.pageId === pageId) targetHandled = Math.max(targetHandled, state.target.nonce);
}

// --- Lo que Esc dejó elegido -------------------------------------------------------------------------------
//
// Esc en la barra deja elegida la coincidencia (como VS Code). Con texto elegido en el editor, Ctrl/⌘+K es
// "crear un link" de BlockNote; pero si lo elegido es justo lo que dejó la barra (nadie lo tocó después), la
// persona no eligió nada: Ctrl/⌘+K abre la búsqueda del proyecto. Sin tipos de ProseMirror: esto va en la
// primera carga y el editor se baja aparte.

interface ViewLike {
  isDestroyed: boolean;
  dom: Element;
  state: { doc: unknown; selection: { from: number; to: number } };
}

let findSelection: { view: ViewLike; doc: unknown; from: number; to: number; stop: () => void } | null = null;

/** Se olvida lo que dejó Esc (y se dejan de escuchar el click y las teclas del editor). */
export function clearFindSelection(): void {
  findSelection?.stop();
  findSelection = null;
}

/**
 * La barra se cerró dejando elegida esa coincidencia (`closeFind`). Cualquier click o tecla en el editor lo
 * olvida: si después la persona elige lo mismo (un doble click en la palabra para hacerle un link), lo eligió
 * ella. Ctrl/⌘+K no llega hasta acá cuando abre la búsqueda (la captura de `Workspace.tsx` lo frena antes).
 */
export function recordFindSelection(view: ViewLike, from: number, to: number): void {
  clearFindSelection();
  // Apretar solo ⌘, Ctrl, Shift o Alt (el principio de Ctrl/⌘+K) no cuenta.
  const forget = (e: Event) => {
    if (e instanceof KeyboardEvent && ['Control', 'Meta', 'Shift', 'Alt', 'AltGraph', 'OS'].includes(e.key)) return;
    clearFindSelection();
  };
  const events = ['pointerdown', 'mousedown', 'keydown'] as const;
  for (const type of events) view.dom.addEventListener(type, forget, true);
  findSelection = {
    view,
    doc: view.state.doc,
    from,
    to,
    stop: () => {
      for (const type of events) view.dom.removeEventListener(type, forget, true);
    },
  };
}

/** Si el evento es en el editor y lo elegido ahí sigue siendo exactamente lo que dejó la barra al cerrarse. */
export function isFindSelectionTarget(target: EventTarget | null): boolean {
  const record = findSelection;
  if (!record) return false;
  if (record.view.isDestroyed) {
    // El editor ya no está: no se retiene.
    clearFindSelection();
    return false;
  }
  if (!(target instanceof Node) || !record.view.dom.contains(target)) return false;
  const { doc, selection } = record.view.state;
  return doc === record.doc && selection.from === record.from && selection.to === record.to;
}

/** Cierra la barra; un pedido de ir a una coincidencia que quedaba se descarta (al salir de la página, también). */
export function closeFindBar(): void {
  if (state.open || state.target) set({ open: false, status: null, target: null });
}

/** Si hay un pedido de foco sin atender (y lo marca como atendido). */
export function takeFocusRequest(): boolean {
  if (state.focus <= focusHandled) return false;
  focusHandled = state.focus;
  return true;
}

export function updateFindUi(patch: Partial<Omit<FindUiState, 'open' | 'focus' | 'target' | 'prefill'>>): void {
  // Cambiar lo buscado descarta la coincidencia pedida: ya es otra búsqueda.
  if (patch.query !== undefined && patch.query !== state.query && state.target) set({ ...patch, target: null });
  else set(patch);
}

// La plataforma sale del registro de atajos (una sola copia para toda la app).
import { IS_MAC } from './shortcuts';
export { IS_MAC };

interface KeyLike {
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  key: string;
  code?: string;
}

/** ⌘ en la Mac, Ctrl en el resto (`mac` para probar las dos). */
export function modPressed(e: { ctrlKey: boolean; metaKey: boolean }, mac = IS_MAC): boolean {
  return mac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
}

/**
 * Si la tecla es esa letra. Se mira la letra que escribe la tecla (con Dvorak, Ctrl+F está en otro lugar); la
 * posición (`code`) solo si la tecla no da una letra latina (un teclado ruso, griego…).
 */
export function isLetter(e: { key: string; code?: string }, letter: string): boolean {
  if (/^[a-z]$/i.test(e.key)) return e.key.toLowerCase() === letter;
  return e.code === `Key${letter.toUpperCase()}`;
}

/** Ctrl/⌘+F, sin Alt ni Shift. */
export function isFindShortcut(e: KeyLike, mac = IS_MAC): boolean {
  return modPressed(e, mac) && !e.altKey && !e.shiftKey && isLetter(e, 'f');
}

/** F3 o Ctrl/⌘+G: siguiente (con Shift, anterior). */
export function isStepShortcut(e: KeyLike, mac = IS_MAC): boolean {
  if (e.key === 'F3' && !e.ctrlKey && !e.metaKey && !e.altKey) return true;
  return modPressed(e, mac) && !e.altKey && isLetter(e, 'g');
}

/** Un diálogo o el carrete abiertos (no todos los diálogos tienen `aria-modal`). */
const MODAL = '[aria-modal="true"], .modal, .modal-backdrop, .carrete, dialog[open]';

function modalOpen(doc: Document): boolean {
  return !!doc.querySelector(MODAL);
}

/** Un campo de texto fuera del editor (el título, el panel de comentarios, un diálogo). */
function otherField(el: Element | null): boolean {
  return !!el && !el.closest('.bn-editor') && (!!el.closest('input, textarea, select') || (el as HTMLElement).isContentEditable);
}

/**
 * Si Ctrl/⌘+F lo toma la app (abre la barra) o se deja pasar al navegador. Se deja pasar con el foco en la
 * barra (la segunda vez sale la búsqueda del navegador), en un campo de texto fuera del editor (el título, los
 * comentarios) y con un diálogo o el carrete abiertos.
 */
export function takesFindShortcut(target: EventTarget | null, doc: Document = document): boolean {
  const el = target instanceof Element ? target : null;
  if (el?.closest('.find-bar')) return false;
  if (modalOpen(doc)) return false;
  return !otherField(el);
}

/** Si F3 o Ctrl/⌘+G van a la coincidencia siguiente: desde la barra o el editor, sin un diálogo abierto. */
export function takesStepShortcut(target: EventTarget | null, doc: Document = document): boolean {
  const el = target instanceof Element ? target : null;
  if (modalOpen(doc)) return false;
  if (el?.closest('.find-bar')) return true;
  return !otherField(el);
}
