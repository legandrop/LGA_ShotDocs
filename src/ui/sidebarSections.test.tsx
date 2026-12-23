// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { settled } from '../test/settle';
import { navigate, pagePath } from '../router';
import { collectSceneLinks } from '../relations/sceneLinksPublisher';
import { deviceOf, readRelations, VENDOR_EMAIL, VENDOR_USER, demoWorkspace } from '../relations/sceneLinksFixture';
import { ServicesContext, type Services } from '../services';
import type { SupabaseRemote } from '../sync/remote';
import type { Device } from '../sync/testing';
import { legacyStorageNames, WANKA_LOCAL_KEY } from '../workspace';
import { Shell } from './Workspace';

// La barra lateral de quien ve un proyecto en parte (D857, Docs/Doc_Compartir_Escenas.md, sección 14): un vendor con
// tres escenas de un proyecto con la forma de DEMO. Las secciones se ven con lo suyo, se pliegan y se despliegan, y no
// se abren ni ofrecen ninguna acción. Con la app de verdad (Shell) contra el servidor en memoria.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
  })) as never;
  const empty = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}) });
  Range.prototype.getClientRects ??= (() => []) as never;
  Range.prototype.getBoundingClientRect ??= empty as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});

const roots: Root[] = [];
const devices: Device[] = [];
afterEach(async () => {
  for (const r of roots.splice(0)) act(() => r.unmount());
  for (const d of devices.splice(0)) {
    await d.engine.stop();
    d.db.close();
    d.mediaDb.close();
    d.commentsDb.close();
  }
  document.body.innerHTML = '';
  localStorage.clear();
  history.replaceState(null, '', '/');
});

const wait = (ms = 30) => act(() => settled(ms));

function services(device: Device): Services {
  return {
    workspace: { config: { url: 'https://x.supabase.co', publishableKey: 'k', name: 'W', localKey: WANKA_LOCAL_KEY, storage: legacyStorageNames(WANKA_LOCAL_KEY) }, client: {} },
    client: { auth: { signOut: vi.fn() } },
    user: { id: device.remote.userId, email: VENDOR_EMAIL },
    db: device.db,
    tree: device.tree,
    docs: device.docs,
    files: device.files,
    media: device.media,
    engine: device.engine,
    access: device.access,
    remote: device.remote as unknown as SupabaseRemote,
    dbName: 'test',
    mediaDb: device.mediaDb,
    comments: device.comments,
    commentsDb: device.commentsDb,
    sizes: device.sizes,
    offline: device.offline,
    shutdown: async () => undefined,
  } as unknown as Services;
}

/** La app como Nora (vendor «Norte», tres escenas), con lo relacionado ya publicado, abierta en la escena 1. */
async function app() {
  const w = await demoWorkspace(devices);
  const { session, src } = await readRelations(w.owner, w.P);
  const { scenes, links } = collectSceneLinks(src, w.owner.tree);
  await w.owner.remote.setSceneLinks(w.P, scenes, links);
  session.dispose();
  const nora = await deviceOf(w.server, VENDOR_USER, VENDOR_EMAIL, devices);
  history.replaceState(null, '', pagePath(w.ids.s1));
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<ServicesContext.Provider value={services(nora)}><Shell /></ServicesContext.Provider>));
  await wait();
  return { w, nora };
}

const rows = () => [...document.querySelectorAll<HTMLElement>('[role="tree"] .tree-row')];
const label = (r: HTMLElement) => r.querySelector('.label')?.textContent ?? '';
const titles = () => rows().map(label);
function row(text: string): HTMLElement {
  const found = rows().find((r) => label(r).includes(text));
  if (!found) throw new Error(`no está la fila ${text}: ${titles().join(' / ')}`);
  return found;
}
const key = (el: HTMLElement, k: string) => act(() => void el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })));

describe('la barra lateral de un vendor: las secciones', () => {
  it('se ven las secciones con lo suyo, desplegadas, en el orden del proyecto; ninguna vacía', async () => {
    await app();
    expect(titles().map((t) => t.replace(/\s+/g, ' '))).toEqual([
      '1 | Preproducción',
      '1.1 | Escenas',
      expect.stringContaining('El bar'),
      expect.stringContaining('La calle'),
      expect.stringContaining('El auto'),
      '1.2 | Locaciones',
      'Bar Británico',
      '1.3 | Decorados',
      'INT. BAR',
      '2 | Scouting Reports',
      expect.stringContaining('Scouting bar'),
      '4 | Rodaje',
      'Planes por locación',
      'Plan del bar',
      expect.stringContaining('Semana 01'),
      // El día, en su fila con jornada y fecha (D789): la sección de arriba le da el tipo.
      expect.stringContaining('02/03'),
    ]);
    expect(titles().join()).not.toContain('Pruebas y previs');
    expect(titles().join()).not.toContain('Referencia');
    expect(titles().join()).not.toContain('Plaza');
  });

  it('una página relacionada con algo adentro que el vendor no ve: sin triángulo y sin «+»', async () => {
    const { w, nora } = await app();
    // Un decorado ajeno adentro de la locación relacionada: el vendor ve la locación sola (un permiso relacionado no
    // vale para lo de abajo).
    await w.owner.tree.create(w.ids.bar, 'INT. COCINA', w.P);
    await w.owner.engine.syncNow();
    await act(async () => void (await nora.engine.syncNow()));
    await wait();
    expect(titles().join()).not.toContain('COCINA');
    const bar = row('Bar Británico');
    expect(bar.getAttribute('aria-expanded')).toBeNull();
    expect(bar.classList.contains('parent')).toBe(false);
    expect(bar.querySelectorAll('.row-actions button').length).toBe(1);
  });

  it('una sección no se abre ni ofrece acciones: el click la pliega y la despliega, y la página abierta no cambia', async () => {
    const { w } = await app();
    const section = row('1.2 | Locaciones');
    expect(section.classList.contains('section')).toBe(true);
    expect(section.getAttribute('draggable')).not.toBe('true');
    expect(section.querySelector('.row-actions')).toBeNull();
    expect(section.querySelectorAll('button').length).toBe(1);
    expect(section.getAttribute('aria-expanded')).toBe('true');
    // Una página de verdad sí tiene su ⋯.
    expect(row('Bar Británico').querySelector('.row-actions')).not.toBeNull();
    act(() => section.click());
    await wait();
    expect(location.pathname).toBe(pagePath(w.ids.s1));
    expect(row('1.2 | Locaciones').getAttribute('aria-expanded')).toBe('false');
    expect(titles()).not.toContain('Bar Británico');
    act(() => row('1.2 | Locaciones').click());
    await wait();
    expect(titles()).toContain('Bar Británico');
    expect(location.pathname).toBe(pagePath(w.ids.s1));
    // El triángulo y el teclado, igual: Enter la pliega, la flecha derecha la despliega; nunca navega.
    act(() => row('4 | Rodaje').querySelector<HTMLButtonElement>('.toggle')!.click());
    await wait();
    expect(titles()).not.toContain('Plan del bar');
    await key(row('4 | Rodaje'), 'ArrowRight');
    expect(titles()).toContain('Plan del bar');
    await key(row('4 | Rodaje'), 'Enter');
    expect(titles()).not.toContain('Plan del bar');
    expect(location.pathname).toBe(pagePath(w.ids.s1));
    // Lo plegado se recuerda en el dispositivo.
    expect(JSON.parse(localStorage.getItem('shotdocs-sections-closed')!)).toEqual([w.ids.rodaje]);
    // Con el click del medio o Ctrl+click tampoco se abre nada.
    act(() => void row('1.2 | Locaciones').dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true, metaKey: true })));
    await wait();
    expect(location.pathname).toBe(pagePath(w.ids.s1));
  });

  it('abrir una página de adentro deja las demás secciones como estaban, y el breadcrumb las nombra sin link', async () => {
    const { w } = await app();
    act(() => row('Bar Británico').click());
    await wait(80);
    expect(location.pathname).toBe(pagePath(w.ids.bar));
    expect(titles()).toContain('Plan del bar');
    expect(titles()).toContain('INT. BAR');
    const crumbs = [...document.querySelectorAll('.breadcrumbs .crumb')];
    expect(crumbs.map((c) => [c.textContent, c.tagName])).toEqual([
      ['1 | Preproducción', 'SPAN'],
      ['1.2 | Locaciones', 'SPAN'],
      ['Bar Británico', 'SPAN'],
    ]);
    expect(crumbs.slice(0, 2).every((c) => c.classList.contains('section'))).toBe(true);
  });

  it('la dirección de una sección no abre nada: vuelve al inicio del proyecto', async () => {
    const { w } = await app();
    act(() => navigate(pagePath(w.ids.escenas)));
    await wait(80);
    expect(location.pathname).not.toBe(pagePath(w.ids.escenas));
    expect(document.querySelector('.tree-row.active')?.classList.contains('section')).not.toBe(true);
  });
});
