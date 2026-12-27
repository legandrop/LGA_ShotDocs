// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useThinScroll } from '../help/thinScroll';

// El margen derecho de lo que se desplaza con la barra fina (D863): igual que el izquierdo, ocupe la barra lugar o no.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const read = (file: string) => readFileSync(resolve(__dirname, '..', file), 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
/** El cuerpo de todas las reglas con ese selector exacto, en orden. */
const bodies = (css: string, selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1].trim() === selector).map((m) => m[2]);

/** El ancho que ocupa la barra en la prueba (jsdom no hace diseño). */
let bar = 8;
let width = 40;
const space = () => document.documentElement.style.getPropertyValue('--scrollbar-space');

function mount() {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => width);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => width - bar);
  function Part() {
    return <div {...useThinScroll()} />;
  }
  const root = createRoot(document.createElement('div'));
  act(() => root.render(<Part />));
  return () => act(() => root.unmount());
}

afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.removeAttribute('style');
  bar = 8;
  width = 40;
});

describe('cuánto ocupa la barra', () => {
  it.each([8, 0])('la mide (%i px) antes de dibujar y no deja nada en la página', (px) => {
    bar = px;
    const off = mount();
    expect(space()).toBe(`${px}px`);
    expect(document.querySelector('.scrollbar-probe')).toBeNull();
    off();
  });

  it('la vuelve a medir si cambia la ventana, y deja de escuchar al cerrarse', () => {
    const off = mount();
    bar = 0;
    window.dispatchEvent(new Event('resize'));
    expect(space()).toBe('0px');
    off();
    bar = 8;
    window.dispatchEvent(new Event('resize'));
    expect(space()).toBe('0px');
  });

  it('sin diseño no toca lo de styles.css', () => {
    width = 0;
    bar = 0;
    mount()();
    expect(space()).toBe('');
  });
});

describe('los márgenes la descuentan', () => {
  const styles = read('styles.css');
  const help = read('help/help.css');
  /** Izquierda y derecha de `padding`, con la derecha como el margen que se busca. */
  const right = (body: string) => /calc\((\d+)px - var\(--scrollbar-space\)\)/.exec(body)?.[1];

  it('la barra lateral: 12 px de cada lado', () => {
    const [body] = bodies(styles, '.sidebar-scroll');
    expect(body).toContain('padding: 0 max(0px, calc(12px - var(--scrollbar-space))) 8px 12px;');
    expect(body).toContain('overflow-y: scroll;');
  });

  it('la ayuda: lo mismo a cada lado, también en el teléfono', () => {
    const [list] = bodies(help, '.help-tour-list');
    expect([right(list), /12px 8px;/.test(list)]).toEqual(['8', true]);
    const [detail] = bodies(help, '.help-tour-detail');
    expect([right(detail), /28px 24px;/.test(detail)]).toEqual(['24', true]);
    const [content, phone] = bodies(help, '.help-content');
    expect([right(content), /40px 24px;/.test(content)]).toEqual(['24', true]);
    expect([right(phone), /32px 16px;/.test(phone)]).toEqual(['16', true]);
    for (const body of [list, detail, content]) expect(body).toContain('overflow-y: scroll;');
  });

  it('lo que se mide tiene el mismo ancho de barra, y sin medir valen los 8 px', () => {
    expect(bodies(styles, '.sidebar-scroll::-webkit-scrollbar,\n.scrollbar-probe::-webkit-scrollbar')[0]).toContain('width: 8px;');
    expect(bodies(help, '.help-scroll::-webkit-scrollbar')[0]).toContain('width: 8px;');
    expect(styles).toMatch(/:root \{[^}]*--scrollbar-space: 8px;/);
    expect(styles + help).not.toContain('scrollbar-gutter');
  });
});
