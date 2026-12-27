import type { EditorView } from '@tiptap/pm/view';

// El fondo del lugar al que se llega (placeFlash.ts, D862 y D864): un solo rectángulo detrás de la sección entera, con aire
// a los costados. No lo pinta cada bloque: las fotos de una fila van una al lado de la otra y las listas anidadas llevan
// sangría, así que los fondos se encimarían o dejarían escalones. Va afuera del editor (en `.editor-host`): no toca el
// documento, no mueve nada y no sale en el PDF.

/** Lo que el fondo sobresale a cada costado del texto (px): entran los triángulos de colapsar. */
export const FLASH_AIR = 28;
/** Lo que sobresale arriba y abajo (px). */
const FLASH_AIR_Y = 2;

type Box = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

/**
 * El rectángulo que junta lo resaltado, en coordenadas de `host`. El aire es el mismo en los dos costados y nunca sale del
 * editor (`editor`, que incluye el margen de la página): en el teléfono, donde hay menos, usa el que haya. `null` si no
 * hay nada a la vista (todo colapsado).
 */
export function flashBox(blocks: Box[], editor: Box, host: Box): { left: number; top: number; width: number; height: number; full: boolean } | null {
  const seen = blocks.filter((b) => b.right > b.left && b.bottom > b.top);
  if (!seen.length) return null;
  const left = Math.min(...seen.map((b) => b.left));
  const right = Math.max(...seen.map((b) => b.right));
  const top = Math.min(...seen.map((b) => b.top)) - FLASH_AIR_Y;
  const bottom = Math.max(...seen.map((b) => b.bottom)) + FLASH_AIR_Y;
  const room = Math.max(0, Math.min(left - editor.left, editor.right - right));
  const air = Math.min(FLASH_AIR, room);
  return { left: left - air - host.left, top: top - host.top, width: right - left + 2 * air, height: bottom - top, full: room < FLASH_AIR };
}

/** Pone el fondo detrás de los bloques con la clase `cls` y lo sigue si la página cambia de alto (fotos que cargan). */
export function showFlashBackground(view: EditorView, cls: string): () => void {
  const host = view.dom.closest<HTMLElement>('.editor-host');
  if (!host) return () => undefined;
  const el = document.createElement('div');
  el.className = `place-flash ${cls}-bg`;
  el.setAttribute('aria-hidden', 'true');
  const place = () => {
    const blocks = [...view.dom.querySelectorAll(`.${cls} > .bn-block > .bn-block-content`)].map((b) => b.getBoundingClientRect());
    const box = flashBox(blocks, view.dom.getBoundingClientRect(), host.getBoundingClientRect());
    el.hidden = !box;
    if (!box) return;
    Object.assign(el.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
    el.classList.toggle('full', box.full);
  };
  place();
  host.append(el);
  // `flashing`: un contexto propio, para que el fondo quede detrás del texto y delante del papel (styles.css).
  host.classList.add('flashing');
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(place) : null;
  resize?.observe(host);
  return () => {
    resize?.disconnect();
    el.remove();
    if (!host.querySelector(':scope > .place-flash')) host.classList.remove('flashing');
  };
}
