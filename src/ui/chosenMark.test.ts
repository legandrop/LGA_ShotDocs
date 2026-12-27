import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Cómo se marca lo elegido (D860 y D861) y el lugar al que se llega (D862): con el fondo, nunca con una raya a la
// izquierda. Se leen todas las hojas de estilos, para que tampoco vuelva en una pantalla nueva.

const SRC = resolve(__dirname, '..');

interface Rule {
  file: string;
  selector: string;
  body: string;
}

function read(file: string): string {
  return readFileSync(join(SRC, file), 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Los pasos de una animación, con su nombre en el selector: una raya puesta ahí también se ve. */
function namedKeyframes(css: string): string {
  return css.replace(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, (_, name: string, steps: string) =>
    steps.replace(/([^{}]+)\{/g, (_all, step: string) => `@keyframes ${name} ${step.trim()} {`),
  );
}

function rulesOf(file: string): Rule[] {
  return [...namedKeyframes(read(file)).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
    file,
    selector: m[1].trim().replace(/\s+/g, ' '),
    body: m[2].trim().replace(/\s+/g, ' '),
  }));
}

const FILES = (readdirSync(SRC, { recursive: true }) as string[]).map((f) => f.replace(/\\/g, '/')).filter((f) => f.endsWith('.css'));

/** Un selector que habla de algo elegido: por clase o por el atributo que lo dice. */
const CHOSEN = /\.(active|selected|chosen|current|on)(?![\w-])|\[aria-(current|selected|pressed|checked)/;

/** El resaltado que marca adónde se llegó: `rel-flash`, `comment-flash` y sus animaciones. */
const ARRIVED = /flash/;

/** Una raya a la izquierda, hecha con una sombra interna o externa, con el borde o con un seudoelemento angosto. */
function leftBar({ selector, body }: Rule): boolean {
  if (/inset [1-9][\d.]*px 0(px)?( 0(px)?)* /.test(body)) return true;
  if (/(?<!inset )(?<![\w.])-[\d.]+px 0(px)? 0(px)?(?![\w.])/.test(body)) return true;
  if (/border-(left|inline-start)(-width)?: (?!0|none)/.test(body)) return true;
  return /::?(before|after)/.test(selector) && /(^|[; ])width: [1-6](\.\d+)?px/.test(body);
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const s = parseInt(hex.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

describe('lo elegido se marca con el fondo, sin raya a la izquierda (D861)', () => {
  it('reconoce la raya en todas sus formas', () => {
    const rule = (selector: string, body: string) => leftBar({ file: '', selector, body });
    expect(rule('.a.active', 'box-shadow: inset 2px 0 0 var(--accent);')).toBe(true);
    expect(rule('.a.active', 'box-shadow: -6px 0 0 -3px var(--accent);')).toBe(true);
    expect(rule('.a.active', 'border-left: 3px solid var(--accent);')).toBe(true);
    expect(rule('.a.active::before', "content: ''; width: 2px; background: var(--accent);")).toBe(true);
    expect(rule('.a.active', 'box-shadow: inset 0 0 0 1px var(--border);')).toBe(false);
    expect(rule('.a.active', 'box-shadow: inset 0 -2px 0 var(--accent);')).toBe(false);
    expect(rule('.a.active', 'box-shadow: inset -1px 0 0 var(--border);')).toBe(false);
    expect(rule('.a.active', 'box-shadow: 0 0 0 4px var(--accent);')).toBe(false);
  });

  it('ninguna regla de algo elegido, en ninguna hoja de estilos, dibuja una', () => {
    const all = FILES.flatMap(rulesOf);
    expect(FILES).toEqual(expect.arrayContaining(['styles.css', 'help/help.css', 'ui/history.css']));
    expect(all.filter((r) => CHOSEN.test(r.selector)).length).toBeGreaterThan(50);
    expect(all.filter((r) => CHOSEN.test(r.selector) && leftBar(r)).map((r) => `${r.file}: ${r.selector}`)).toEqual([]);
  });

  it.each([
    ['styles.css', '.search-option.active', '.search-option.active', 'var(--hover)'],
    ['help/help.css', '.help-chapter.chosen, .help-chapter.chosen:hover:not(:disabled)', '.help-chapter.chosen:not(:focus-visible)', 'var(--chosen)'],
    [
      'ui/history.css',
      ".history-session[aria-current='true'], .history-session[aria-current='true']:hover:not(:disabled)",
      ".history-session[aria-current='true']:not(:focus-visible)",
      'var(--chosen)',
    ],
  ])('%s: %s lleva solo el fondo, y un borde en alto contraste', (file, plain, forced, background) => {
    const rules = rulesOf(file);
    expect(rules.filter((r) => r.selector === plain).map((r) => r.body)).toContain(`background: ${background};`);
    const css = read(file).replace(/\s+/g, ' ');
    expect(css).toContain(`@media (forced-colors: active) { ${forced} { outline: 2px solid Highlight; outline-offset: -2px; } }`);
  });

  it('ningún resaltado de llegada la dibuja, tampoco en su animación (D862)', () => {
    const arrived = FILES.flatMap(rulesOf).filter((r) => ARRIVED.test(r.selector));
    const selectors = arrived.map((r) => r.selector);
    expect(selectors).toEqual(expect.arrayContaining(['.editor .rel-flash > .bn-block > .bn-block-content', '@keyframes rel-flash 0%, 55%', '@keyframes comment-flash 0%, 40%']));
    expect(arrived.filter(leftBar).map((r) => `${r.file}: ${r.selector}`)).toEqual([]);
  });

  it.each([
    ['relations/liveHeader.css', '.editor .rel-flash-first > .bn-block > .bn-block-content'],
    ['styles.css', ".editor [data-node-type='blockContainer'].comment-flash > .bn-block-content, .editor .bn-block-outer.comment-flash > .bn-block > .bn-block-content"],
  ])('%s: en alto contraste, el lugar al que se llega lleva un borde', (file, selector) => {
    const css = read(file).replace(/\s+/g, ' ');
    expect(css).toContain(`@media (forced-colors: active) { ${selector} { outline: 2px solid Highlight; outline-offset: 2px; } }`);
  });

  it('en la ayuda, el elegido gana sobre «Acá quedaste» (misma especificidad: va después)', () => {
    const order = rulesOf('help/help.css').map((r) => r.selector);
    expect(order.findIndex((s) => s.startsWith('.help-chapter.chosen,'))).toBeGreaterThan(order.indexOf('.help-chapter.here'));
  });

  it('el tono de lo elegido se distingue del panel y su texto llega a 4,5:1, en claro y en oscuro', () => {
    const css = read('styles.css');
    const light = css.slice(css.indexOf(':root {'), css.indexOf(":root[data-theme='dark'] {"));
    const dark = css.slice(css.indexOf(":root[data-theme='dark'] {"));
    for (const block of [light, dark]) {
      const token = (name: string) => new RegExp(`\\n\\s*${name}: (#[0-9a-f]{6});`).exec(block)![1];
      for (const panel of ['--surface', '--menu-bg']) expect(ratio(token('--chosen'), token(panel))).toBeGreaterThan(1.2);
      for (const ink of ['--text', '--text-2', '--muted', '--accent-text', '--warn']) expect(ratio(token('--chosen'), token(ink)), ink).toBeGreaterThanOrEqual(4.5);
    }
  });
});
