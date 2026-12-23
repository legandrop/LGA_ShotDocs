// El teclado del árbol de páginas de la barra lateral (patrón de árbol de WAI-ARIA): qué filas se ven y en qué
// orden, y qué hace cada tecla según dónde está el foco. Funciones puras; `Sidebar.tsx` las aplica.

/** Una fila visible del árbol, en el orden en que se ve. */
export interface VisibleRow {
  id: string;
  /** La madre en el árbol que se ve (`null` en el primer nivel, también si la madre real no es visible). */
  parentId: string | null;
  depth: number;
  hasChildren: boolean;
  /** Abierta: tiene subpáginas y se ven. */
  open: boolean;
}

/**
 * Las filas que se ven, de arriba abajo: cada página y, si está abierta, sus subpáginas (las de una cerrada no).
 * `children` devuelve las subpáginas ya ordenadas y sin las de la papelera, como `PageTree.children`.
 */
export function visibleRows(
  roots: readonly { id: string }[],
  children: (id: string) => readonly { id: string }[],
  expanded: ReadonlySet<string>,
): VisibleRow[] {
  const out: VisibleRow[] = [];
  // Un ciclo en datos rotos no cuelga el recorrido.
  const seen = new Set<string>();
  const walk = (pages: readonly { id: string }[], parentId: string | null, depth: number) => {
    for (const page of pages) {
      if (seen.has(page.id)) continue;
      seen.add(page.id);
      const kids = children(page.id);
      const open = kids.length > 0 && expanded.has(page.id);
      out.push({ id: page.id, parentId, depth, hasChildren: kids.length > 0, open });
      if (open) walk(kids, page.id, depth + 1);
    }
  };
  walk(roots, null, 0);
  return out;
}

/**
 * Colapso automático: cada vez que se abre una página (click, flechas, un link, atrás y adelante, la búsqueda), el árbol
 * de *Pages* deja abiertas solo las madres de la página abierta (y la página misma, si ya estaba abierta) y su fila queda
 * centrada en la barra (`centerRow`). Lo plegado o desplegado a mano se pisa al abrir otra página. Más adelante va a ser
 * un switch en Settings; hoy queda prendido.
 */
export const AUTO_COLLAPSE = true;

/**
 * Lo desplegado después de abrir `activeId` con el colapso automático: sus madres (`branch`), la página misma si ya
 * estaba desplegada, y lo de otros proyectos (`outside`) tal cual. Si no cambia nada, devuelve `prev` (sin redibujar).
 */
export function collapseToBranch(
  prev: Set<string>,
  branch: readonly string[],
  activeId: string,
  outside: (id: string) => boolean = () => false,
): Set<string> {
  const next = new Set(branch);
  if (prev.has(activeId)) next.add(activeId);
  for (const id of prev) if (outside(id)) next.add(id);
  return next.size === prev.size && [...next].every((id) => prev.has(id)) ? prev : next;
}

/**
 * Desplegar `id` con el colapso automático: lo demás de su proyecto se pliega y quedan abiertas sus madres, `id` y lo
 * que ya estaba abierto adentro de `id`. Es el momento del colapso: llegar a una carpeta plegada con las flechas no
 * pliega nada; desplegarla, sí (pedido de Lega, D809).
 */
export function collapseForExpand(
  prev: Set<string>,
  ancestors: readonly string[],
  id: string,
  inside: (other: string) => boolean,
  outside: (other: string) => boolean = () => false,
): Set<string> {
  const next = new Set(ancestors);
  next.add(id);
  for (const other of prev) if (outside(other) || inside(other)) next.add(other);
  return next;
}

/** Las teclas que mueven el foco por el árbol: las que siguen andando si el foco se perdió después de tocarlo. */
export function isTreeMoveKey(key: string): boolean {
  return key === 'ArrowUp' || key === 'ArrowDown' || key === 'Home' || key === 'End';
}

/** Lo que hace una tecla en el árbol. */
export type TreeAction =
  | { type: 'none' }
  /** Pasar el foco a esa fila y abrir su página (navegar, como un click; ver `createOpenScheduler`). */
  | { type: 'go'; id: string }
  /** Abrir ya la página de la fila (Enter, Espacio). */
  | { type: 'open'; id: string }
  /** Desplegar sus subpáginas (sin cambiar de página). */
  | { type: 'expand'; id: string }
  /** Plegar sus subpáginas. */
  | { type: 'collapse'; id: string };

const NONE: TreeAction = { type: 'none' };

/** Las teclas del árbol. Cualquier otra no es del árbol. */
export function isTreeKey(key: string): boolean {
  return ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter', ' '].includes(key);
}

/**
 * La tecla sola: con Ctrl, ⌘, Alt o Shift no es del árbol (son de otros atajos, del sistema o del navegador), y
 * escribiendo con un IME tampoco.
 */
export function isPlainKey(e: { ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean; isComposing?: boolean }): boolean {
  return !e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && !e.isComposing;
}

/** Qué hace `key` con el foco en la fila `focusId`. */
export function treeKeyAction(rows: readonly VisibleRow[], focusId: string, key: string): TreeAction {
  const at = rows.findIndex((r) => r.id === focusId);
  if (at < 0) return NONE;
  const row = rows[at];
  const go = (i: number): TreeAction => (i >= 0 && i < rows.length && i !== at ? { type: 'go', id: rows[i].id } : NONE);
  switch (key) {
    case 'ArrowDown':
      return go(at + 1);
    case 'ArrowUp':
      return go(at - 1);
    case 'Home':
      return go(0);
    case 'End':
      return go(rows.length - 1);
    case 'ArrowRight':
      // Cerrada con subpáginas: la abre. Abierta: a su primera subpágina (la fila que sigue). Sin subpáginas: nada.
      if (!row.hasChildren) return NONE;
      return row.open ? go(at + 1) : { type: 'expand', id: row.id };
    case 'ArrowLeft':
      // Abierta: la cierra. Cerrada o sin subpáginas: a su madre. En el primer nivel sin nada que cerrar: nada.
      if (row.open) return { type: 'collapse', id: row.id };
      return row.parentId ? { type: 'go', id: row.parentId } : NONE;
    case 'Enter':
    case ' ':
      return { type: 'open', id: row.id };
    default:
      return NONE;
  }
}

/** La espera para abrir la página cuando las flechas vienen seguidas (tecla apretada o pulsaciones rápidas). */
export const OPEN_DELAY_MS = 150;

export interface OpenScheduler {
  /** Pide abrir `id`. `repeat`: la tecla viene apretada (`KeyboardEvent.repeat`). */
  request(id: string, repeat?: boolean): void;
  /** Olvida lo que estaba por abrirse. */
  cancel(): void;
  /** Lo que está por abrirse, si hay algo. */
  pending(): string | null;
}

/** Una tecla que esperó en cola más que esto encontró a la app ocupada (dibujando una página pesada). */
export const QUEUED_MS = 50;
// Cuánto esperó en cola la última tecla: de cuando se apretó (`timeStamp`) a cuando la app la atiende. Una medición
// fuera de rango (un navegador con otra base de tiempo, o el reloj recortado por privacidad) no cuenta: no puede
// demorar todas las pulsaciones.
let keyQueuedMs = 0;
if (typeof window !== 'undefined') {
  window.addEventListener(
    'keydown',
    (e) => {
      const q = performance.now() - e.timeStamp;
      keyQueuedMs = e.timeStamp > 0 && q > 0 && q < 5000 ? q : 0;
    },
    true,
  );
}

/**
 * Abrir páginas al moverse con las flechas sin encolar cargas: una pulsación suelta abre la página al instante;
 * con la tecla apretada o pulsaciones más seguidas que `delay`, el foco corre fila por fila y solo se abre la
 * última, `delay` ms después de la última tecla. Así nunca se arma una fila de páginas abriéndose una tras otra.
 * Mientras la app está ocupada dibujando la página recién abierta (las de rodaje pesan), lo que llega también cuenta
 * como seguido: esas teclas esperaban en cola, y medidas al llegar parecían sueltas y abrían una página pesada cada una
 * (pedido de Lega, D810). El reloj de «seguido» arranca cuando la app vuelve a estar libre, no cuando se abrió; y una
 * tecla que esperó en cola (la página se leyó y se dibujó después, sin avisar) también cuenta como seguida.
 */
export function createOpenScheduler(
  open: (id: string) => void,
  {
    delay = OPEN_DELAY_MS,
    now = () => performance.now(),
    queued = () => keyQueuedMs,
  }: { delay?: number; now?: () => number; queued?: () => number } = {},
): OpenScheduler {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let target: string | null = null;
  let last = -Infinity;
  // Abierta una página, hasta la primera tarea libre (después de dibujarla).
  let busy = false;
  const openNow = (id: string) => {
    open(id);
    busy = true;
    setTimeout(() => {
      busy = false;
      last = now();
    }, 0);
  };
  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    target = null;
  };
  return {
    request(id, repeat = false) {
      const t = now();
      const burst = repeat || timer !== null || busy || queued() > QUEUED_MS || t - last < delay;
      last = t;
      cancel();
      if (!burst) {
        openNow(id);
        return;
      }
      target = id;
      timer = setTimeout(() => {
        timer = null;
        target = null;
        openNow(id);
      }, delay);
    },
    cancel,
    pending: () => target,
  };
}

/** El aire que queda entre la fila llevada a la vista y el borde del árbol. */
export const REVEAL_MARGIN = 8;
/** Cuánto tiene que estar quieto el árbol, sin que la persona lo desplace, para llevarle la fila abierta a la vista. */
export const REVEAL_QUIET_MS = 200;
/** Cuánto espera, como mucho, una fila a aparecer y a que el árbol quede quieto antes de dejar de buscarla. */
export const REVEAL_TTL_MS = 5000;

/**
 * Cuánto hay que desplazar el área del árbol (`view`, en las mismas coordenadas que `row`) para que la fila se
 * vea entera: 0 si ya se ve; si no, lo justo para dejarla pegada al borde más cercano con `margin` de aire (como
 * `scrollIntoView({ block: 'nearest' })`). Positivo, hacia abajo.
 */
export function revealDelta(
  row: { top: number; bottom: number },
  view: { top: number; bottom: number },
  margin = REVEAL_MARGIN,
): number {
  if (row.top >= view.top && row.bottom <= view.bottom) return 0;
  if (row.top < view.top) return row.top - view.top - margin;
  // Más alta que lo que se ve: manda su borde de arriba.
  if (row.bottom - row.top > view.bottom - view.top) return row.top - view.top - margin;
  return row.bottom - view.bottom + margin;
}

/**
 * Lleva `row` a la vista dentro de `container` (el elemento que se desplaza), sin tocar ningún otro desplazamiento
 * de la página: `scrollIntoView` también movería la ventana y, en el teléfono con el cajón cerrado, intentaría
 * mostrar la barra fuera de la pantalla. Con el cajón cerrado (corrido de costado con `transform`) las medidas de
 * arriba abajo valen igual: queda desplazado para cuando se abra. Devuelve cuánto desplazó.
 */
/**
 * Lo que tapa el borde de arriba para `row`: los títulos y las madres abiertas que se le pegan encima al bajar
 * (`.sticky-head`, D771). Son las que están en los bloques que contienen a la fila y van antes que ella.
 */
export function topCover(row: HTMLElement, container: HTMLElement): number {
  return stickyStack(row, container).reduce((sum, head) => sum + head.getBoundingClientRect().height, 0);
}

/** Los títulos y las madres que se le pegan encima a `row` al bajar (D771), de arriba abajo. */
function stickyStack(row: HTMLElement, container: HTMLElement): HTMLElement[] {
  const heads: HTMLElement[] = [];
  for (let node = row.parentElement; node && node !== container; node = node.parentElement) {
    const here: HTMLElement[] = [];
    for (const child of node.children) {
      if (child === row || child.contains(row) || !child.classList.contains('sticky-head')) continue;
      if (child.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) here.push(child as HTMLElement);
    }
    // Se sube de la madre más cercana a la más lejana: cada bloque va antes que los de adentro.
    heads.unshift(...here);
  }
  return heads;
}

/** Dónde arranca lo pegado, desde el borde de arriba de la barra: su margen de arriba más `--sticky-top`. */
function stickyStart(container: HTMLElement): number {
  try {
    const style = getComputedStyle(container);
    return (parseFloat(style.paddingTop) || 0) + (parseFloat(style.getPropertyValue('--sticky-top')) || 0);
  } catch {
    return 0;
  }
}

function bottomCover(container: HTMLElement): number {
  try {
    return parseFloat(getComputedStyle(container).scrollPaddingBottom) || 0;
  } catch {
    // Sin estilos (una prueba sin DOM): nada tapa el borde.
    return 0;
  }
}

export function revealRow(row: HTMLElement, container: HTMLElement): number {
  const r = row.getBoundingClientRect();
  const c = container.getBoundingClientRect();
  // Sin caja (el árbol no se dibuja, `display: none`): no hay nada que medir.
  if (!r.height || !c.height) return 0;
  const top = c.top + container.clientTop;
  // Arriba, lo que queda pegado (el título de la sección y las madres abiertas): la fila tiene que quedar debajo. Lo
  // pegado arranca donde dice `--sticky-top` contado desde el margen de arriba de la barra (en el iPhone, el de la
  // cámara: `env(safe-area-inset-top)`).
  const stack = topCover(row, container);
  const covered = stack ? stack + Math.max(0, stickyStart(container)) : 0;
  // Lo que tapa el borde de abajo (el renglón «Reading…» de las relaciones lo anuncia con `scroll-padding-bottom`).
  const below = bottomCover(container);
  let delta = revealDelta(r, { top: top + covered, bottom: top + container.clientHeight - below });
  // Hacia arriba, si la fila cabe en la primera pantalla del contenido, se vuelve al principio: así reaparece también
  // lo de arriba del árbol (*Overview*) en vez de quedar la fila pegada al borde con eso escondido.
  if (delta < 0) {
    const offset = container.scrollTop + (r.top - top);
    if (offset + r.height + REVEAL_MARGIN <= container.clientHeight) delta = -container.scrollTop;
  }
  if (delta) container.scrollTop += delta;
  return delta;
}

/**
 * Cuánto desplazar `container` para que `row` quede en el centro de lo que se ve: entre lo pegado arriba que de verdad
 * queda pegado con ese desplazamiento (el título de *Pages* y las madres abiertas, D771) y lo que tapa el borde de abajo
 * (`scroll-padding-bottom`). Positivo, hacia abajo; el navegador lo frena en los extremos.
 */
export function centerDelta(row: HTMLElement, container: HTMLElement): number {
  const r = row.getBoundingClientRect();
  const c = container.getBoundingClientRect();
  if (!r.height || !c.height) return 0;
  const top = c.top + container.clientTop;
  const bottom = top + container.clientHeight - bottomCover(container);
  // Cada pegado: dónde estaría sin pegarse (el borde de arriba de su bloque, del que es el primer hijo) y el lugar
  // donde se pega, uno debajo del otro desde `--sticky-top`.
  let slot = top + Math.max(0, stickyStart(container));
  const stack = stickyStack(row, container).map((head) => {
    const height = head.getBoundingClientRect().height;
    const natural = (head.parentElement ?? head).getBoundingClientRect().top;
    const at = slot;
    slot += height;
    return { natural, at, bottom: at + height };
  });
  const mid = r.top + r.height / 2;
  const deltaFor = (zoneTop: number) => mid - (zoneTop + bottom) / 2;
  /** Hasta dónde tapa lo pegado si se desplaza `delta`. */
  const coverFor = (delta: number) => {
    let cover = top;
    for (const head of stack) if (head.natural - delta < head.at) cover = Math.max(cover, head.bottom);
    return cover;
  };
  // Lo que tapa arriba depende de cuánto se desplace (una madre cerca de la fila no llega a pegarse), y cuánto se
  // desplaza depende de lo que tapa: unas vueltas alcanzan para que se asiente.
  let zoneTop = stack.length ? stack[stack.length - 1].bottom : top;
  let delta = deltaFor(zoneTop);
  for (let i = 0; i < 4; i++) {
    const next = coverFor(delta);
    if (next === zoneTop) return Math.abs(delta) < 1 ? 0 : Math.round(delta);
    zoneTop = next;
    delta = deltaFor(zoneTop);
  }
  // No se asienta: una madre justo en el borde se pega con un desplazamiento y no con el otro. Se deja justo en su
  // lugar pegado, que queda entre los dos.
  const other = deltaFor(coverFor(delta));
  const [lo, hi] = delta < other ? [delta, other] : [other, delta];
  const edge = stack.find((head) => head.natural - lo < head.at !== head.natural - hi < head.at);
  if (edge) delta = Math.min(hi, Math.max(lo, edge.natural - edge.at));
  return Math.abs(delta) < 1 ? 0 : Math.round(delta);
}

/** Centra `row` en `container` (el navegador frena el desplazamiento arriba y abajo). Devuelve cuánto desplazó. */
export function centerRow(row: HTMLElement, container: HTMLElement): number {
  const delta = centerDelta(row, container);
  if (!delta) return 0;
  const before = container.scrollTop;
  container.scrollTop = before + delta;
  return container.scrollTop - before;
}
