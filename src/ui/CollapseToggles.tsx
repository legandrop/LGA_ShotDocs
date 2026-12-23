import type { BlockNoteEditor } from '@blocknote/core';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useLanguage, useT, language } from '../i18n';
import '../i18n/lazy/editor';
import { blockIdOf } from './carreteModel';
import { hiddenInDom } from './collapseDom';
import { collapseState, headingCollapse, onCollapseChange, toggleCollapsed, toggleShared, type HeadingCollapse } from './collapseEditor';
import { triangleBox } from './gutterLayout';
import { IS_MAC } from './shortcuts';
import { tipRows } from './tipRows';

// El triángulo de cada título (P.11, Docs/Doc_Colapsar.md, sección 3). Una capa encima del editor, como el
// margen de comentarios: no entra al documento (no molesta al escribir) y anda igual en solo lectura. Con el
// mouse, aparece al pasar por el título o por su margen (la franja de la izquierda donde están el triángulo y
// los puntos, así se llega del título al triángulo sin que desaparezca); colapsado, o en un H1 o un H2 (D777), se ve
// siempre. En pantallas táctiles se ve siempre, tenue (H1 y H2, enteros). Gris; con el mouse encima, del color del
// título. La zona del click queda entera en el margen izquierdo, sin tapar el texto (corrección 14); las medidas, en
// gutterLayout.ts.
//
// Para todos (entrega 2, Doc_Colapsar.md §3 y §4): quien puede editar colapsa o abre para todos con Shift+click, y
// el triángulo queda visible si la vista compartida está colapsada. Si tu vista difiere, usa el acento;
// tooltip y nombre accesible explican ambos estados. En pantallas táctiles, solo para vos.

type AnyEditor = BlockNoteEditor<any, any, any>;

interface Toggle {
  id: string;
  top: number;
  left: number;
  /** El lado del dibujo y el de la zona del click (px). */
  size: number;
  box: number;
  color: string;
  collapsed: boolean;
  /** Colapsado para todos (el mapa de la página). */
  forAll: boolean;
  onlyYou: boolean;
  /** Un H1 o un H2: el triángulo se ve siempre, no solo con el mouse encima (Lega, 2026-10-25, D777). */
  always: boolean;
  title: string;
}

/** La franja de un título donde el mouse lo señala: del borde izquierdo del editor al final del título. */
interface Band {
  id: string;
  top: number;
  bottom: number;
  left: number;
  right: number;
}

function coarsePointer(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
}

type Translate = (key: Parameters<ReturnType<typeof useT>>[0], params?: Record<string, string | number>) => string;

/** Ambos estados en palabras: la vista compartida no afirma lo que ve otra persona con su ajuste local. */
export function toggleStatus(tr: Translate, t: Pick<HeadingCollapse, 'collapsed' | 'forAll'>): string {
  return tr('collapse.views', {
    local: tr(t.collapsed ? 'collapse.state.collapsed' : 'collapse.state.expanded'),
    shared: tr(t.forAll ? 'collapse.state.collapsed' : 'collapse.state.expanded'),
  });
}

/**
 * El tooltip del triángulo (Doc_Colapsar.md §3; D226, Lega 2026-10-03): un renglón por acción, «gesto o atajo: acción»
 * (tipRows.ts), con los atajos del registro (`collapse` y `collapseEveryone`, shortcuts.ts). Quien no puede compartir
 * (solo ve o comenta, o en una pantalla táctil) ve solo el primer renglón; en una pantalla táctil, sin atajos.
 */
export function toggleTip(
  tr: Translate,
  t: { collapsed: boolean; forAll: boolean },
  canShare: boolean,
  { touch = false, mac = IS_MAC, lang = language() }: { touch?: boolean; mac?: boolean; lang?: string } = {},
): string {
  const click = t.collapsed ? 'collapse.act.expandJustYou' : 'collapse.act.collapseJustYou';
  const shift = t.forAll ? 'collapse.act.expandForEveryone' : 'collapse.act.collapseForEveryone';
  return (
    tipRows(
      [
        { gesture: 'click', shortcut: 'collapse', action: tr(click) },
        canShare && !touch && { gesture: 'shiftClick', shortcut: 'collapseEveryone', action: tr(shift) },
        toggleStatus(tr, t),
      ],
      { touch, mac, lang: lang === 'es' ? 'es' : 'en' },
    ) ?? ''
  );
}

export function CollapseToggles({
  editor,
  host,
  editable,
  canShare = false,
}: {
  editor: AnyEditor;
  host: RefObject<HTMLDivElement | null>;
  editable: boolean;
  /** Puede colapsar o abrir para todos (Shift+click): permiso de editar, conocido. */
  canShare?: boolean;
}) {
  const tr = useT();
  const lang = useLanguage();
  const [toggles, setToggles] = useState<Toggle[]>([]);
  const [hovered, setHovered] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const [touch] = useState(coarsePointer);
  const frame = useRef<number | null>(null);
  const bands = useRef<Band[]>([]);
  const layer = useRef<HTMLDivElement>(null);

  // Para BlockNote, la capa es parte del editor: pasar el mouse por el triángulo no esconde los puntos del título.
  useEffect(() => {
    const el = layer.current;
    if (!el || typeof editor.registerPortalElement !== 'function') return;
    editor.registerPortalElement(el);
    return () => editor.unregisterPortalElement(el);
  }, [editor]);

  // Se vuelve a medir con cada cambio del documento, de lo colapsado, del tamaño o del tema, agrupado por cuadro.
  useEffect(() => {
    const view = editor.prosemirrorView;
    const bump = () => {
      if (frame.current !== null) return;
      const run = () => {
        frame.current = null;
        setTick((n) => n + 1);
      };
      frame.current = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(run) : (setTimeout(run, 16) as unknown as number);
    };
    const offDoc = editor.onChange(bump);
    const offCollapse = view ? onCollapseChange(view, bump) : undefined;
    const el = host.current;
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(bump) : null;
    if (el) resize?.observe(el);
    window.addEventListener('resize', bump);
    document.fonts?.addEventListener?.('loadingdone', bump);
    // El tema, la letra o el tamaño del texto cambian el color y las medidas del título sin tocar el documento
    // (prefs.ts los pone en `<html>`): el color del triángulo con el mouse encima no queda el del tema de antes.
    const prefsObserver = typeof MutationObserver === 'function' ? new MutationObserver(bump) : null;
    prefsObserver?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-font', 'data-text-size', 'data-page-width'] });
    bump();
    return () => {
      if (frame.current !== null) {
        if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame.current);
        else clearTimeout(frame.current);
        frame.current = null;
      }
      offDoc?.();
      offCollapse?.();
      resize?.disconnect();
      window.removeEventListener('resize', bump);
      document.fonts?.removeEventListener?.('loadingdone', bump);
      prefsObserver?.disconnect();
    };
  }, [editor, host]);

  useLayoutEffect(() => {
    const root = host.current;
    const state = collapseState(editor.prosemirrorState);
    if (!root || !state) return;
    const base = root.getBoundingClientRect();
    const editorEl = root.querySelector('.bn-editor');
    const editorLeft = editorEl ? editorEl.getBoundingClientRect().left : base.left;
    const next: Toggle[] = [];
    const nextBands: Band[] = [];
    for (const content of root.querySelectorAll<HTMLElement>('.bn-editor .bn-block-content[data-content-type="heading"]')) {
      if (hiddenInDom(content)) continue;
      const id = blockIdOf(content);
      if (!id) continue;
      const text = content.querySelector<HTMLElement>('h1, h2, h3, h4, h5, h6') ?? content;
      const r = content.getBoundingClientRect();
      const g = triangleBox(text, editorLeft);
      next.push({
        id,
        top: g.top - base.top,
        left: g.left - base.left,
        size: g.size,
        box: g.box,
        color: getComputedStyle(text).color,
        ...headingCollapse(editor.prosemirrorState, id),
        always: text.tagName === 'H1' || text.tagName === 'H2',
        title: (text.textContent ?? '').trim(),
      });
      nextBands.push({ id, top: r.top - base.top, bottom: r.bottom - base.top, left: editorLeft - base.left, right: r.right - base.left });
    }
    bands.current = nextBands;
    setToggles((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, [editor, host, tick]);

  // El título que se señala con el mouse: el triángulo mismo, el título o su franja a la izquierda (el margen,
  // con los puntos), así el triángulo sigue a la vista mientras se va del texto hacia él.
  useEffect(() => {
    const root = host.current;
    if (!root) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const el = e.target instanceof Element ? e.target : null;
      const toggle = el?.closest<HTMLElement>('.sd-collapse-toggle');
      if (toggle) return setHovered(toggle.dataset.id ?? null);
      const content = el?.closest('.bn-block-content[data-content-type="heading"]');
      if (content) return setHovered(blockIdOf(content));
      const base = root.getBoundingClientRect();
      const x = e.clientX - base.left;
      const y = e.clientY - base.top;
      const band = bands.current.find((b) => y >= b.top && y < b.bottom && x >= b.left - 8 && x <= b.right);
      setHovered(band ? band.id : null);
    };
    const onLeave = () => setHovered(null);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    return () => {
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
    };
  }, [host]);

  // Al llegar al triángulo, los puntos pasan a su título. Para BlockNote la capa es parte del editor y no mueve
  // el menú lateral con el mouse encima (se quedaba en el bloque de antes si se llegaba al triángulo sin pasar por
  // el título): se le avisa un movimiento sobre el principio del título.
  const handleFollows = (id: string) => {
    const block = host.current?.querySelector(`.bn-editor [data-node-type="blockContainer"][data-id="${CSS.escape(id)}"]`);
    const text = block?.querySelector(':scope > .bn-block-content :is(h1, h2, h3, h4, h5, h6)');
    if (!text) return;
    const r = text.getBoundingClientRect();
    text.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: r.left + 1, clientY: r.top + Math.min(r.height, 24) / 2 }));
  };

  // Shift+click, para todos (si se puede editar y no es una pantalla táctil); si no, para vos.
  const shareable = canShare && !touch;
  const toggle = (id: string, shift: boolean) => {
    const view = editor.prosemirrorView;
    if (!view) return;
    if (shift && shareable && toggleShared(view, id)) return;
    toggleCollapsed(view, id);
  };

  return (
    <div ref={layer} className={`sd-collapse-toggles${touch ? ' sd-touch' : ''}`}>
      {toggles.map((t) => {
        const action = t.collapsed ? tr('collapse.expand') : tr('collapse.collapse');
        return (
          <button
            key={t.id}
            type="button"
            className={`sd-collapse-toggle${t.collapsed ? ' collapsed' : ''}${t.forAll ? ' shared-collapsed' : ''}${t.onlyYou ? ' only-you' : ''}${t.always ? ' always' : ''}${hovered === t.id ? ' shown' : ''}`}
            data-id={t.id}
            style={{ top: t.top, left: t.left, width: t.box, height: t.box, ['--sd-heading-color' as string]: t.color }}
            aria-expanded={!t.collapsed}
            aria-label={`${tr('collapse.label', { action, title: t.title })}. ${toggleStatus(tr, t)}`}
            data-tip={toggleTip(tr, t, shareable, { touch, lang })}
            // Con el editor editable, Tab anida bloques: el triángulo no entra en el orden de Tab.
            tabIndex={editable ? -1 : 0}
            // No saca el foco del editor ni extiende la selección (Shift).
            onPointerEnter={() => handleFollows(t.id)}
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => toggle(t.id, e.shiftKey)}
          >
            <svg viewBox="0 0 10 10" width={t.size} height={t.size} aria-hidden="true">
              <path d="M2 1 L8.5 5 L2 9 Z" fill="currentColor" />
            </svg>
          </button>
        );
      })}
    </div>
  );
}
