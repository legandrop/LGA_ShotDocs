// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { EditorView } from '@tiptap/pm/view';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { settled } from '../test/settle';
import { addShape } from '../media/markup';
import { PHOTO_MARKUP_CAP } from '../media/markupLimits';
import { prefs } from '../prefs';
import { ServicesContext, type Services } from '../services';
import type { SupabaseRemote } from '../sync/remote';
import { FakeServer, makeDevice, type Device } from '../sync/testing';
import { legacyStorageNames, WANKA_LOCAL_KEY } from '../workspace';
import { unmountAll } from '../ui/collabHarness';
import { IS_MAC } from '../ui/shortcuts';
import { BUILTIN_ONSET } from './builtinIds';
import { dayReportsMark, localDate } from './dayReport';
import { createDayPlan, createDayReport, planDayReport, writeNewPage } from './dayReportCreate';
// El editor de la página se carga aparte la primera vez que se muestra. Acá se arma antes de las pruebas: si no, la
// primera que monta una página pagaba ese armado (cientos de módulos) dentro de su plazo, y con la máquina cargada no
// le alcanzaba (y una prueba que se corta por tiempo deja a las que siguen en el archivo sin poder dibujar).
import '../ui/PageEditor';

// El reporte del día en la página de verdad (PageView con el editor, sobre el servidor en memoria): la tira con *On-Set
// Report* adentro de una carpeta, el botón *New day report* y su globito, "ya existe", el atajo con AltGr y `code`, los
// permisos y el menú de la página (Docs/Doc_Plantillas.md, sección 6 y entrega 2). *On-Set Report* en la raíz del
// proyecto (D82) está en dayReportRoot.test.tsx.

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
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});

const roots: Root[] = [];
const devices: Device[] = [];
afterEach(async () => {
  unmountAll();
  for (const r of roots.splice(0)) act(() => r.unmount());
  for (const d of devices.splice(0)) {
    await d.engine.stop();
    d.db.close();
    d.mediaDb.close();
    d.commentsDb.close();
  }
  document.body.innerHTML = '';
  history.replaceState(null, '', '/');
  act(() => prefs.set({ language: 'en' }));
});

// El rato pedido y, después, a que termine lo que quedó en marcha (src/test/settle.ts).
const wait = (ms = 30) => act(() => settled(ms));

function services(d: Device, userId = d.remote.userId): Services {
  const config = { url: 'https://example.test', publishableKey: 'sb_publishable_test', name: 'Wanka', localKey: WANKA_LOCAL_KEY, storage: legacyStorageNames(WANKA_LOCAL_KEY) };
  const client = { auth: { signOut: vi.fn() } } as never;
  return {
    workspace: { config, client },
    client,
    user: { id: userId, email: `${userId}@test` },
    db: d.db,
    tree: d.tree,
    docs: d.docs,
    files: d.files,
    media: d.media,
    engine: d.engine,
    access: d.access,
    remote: d.remote as unknown as SupabaseRemote,
    dbName: 'test',
    mediaDb: d.mediaDb,
    comments: d.comments,
    commentsDb: d.commentsDb,
    sizes: d.sizes,
    offline: d.offline,
    shutdown: async () => undefined,
  };
}

async function setup() {
  const server = new FakeServer();
  const device = await makeDevice(server);
  devices.push(device);
  await device.engine.syncNow();
  return { server, device };
}

/** Monta la página abierta y espera su editor. */
async function open(device: Device, pageId: string, svc = services(device)) {
  const { PageView } = await import('../ui/PageView');
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() =>
    root.render(
      <ServicesContext.Provider value={svc}>
        <main className="main">
          <PageView id={pageId} />
        </main>
      </ServicesContext.Provider>,
    ),
  );
  for (let i = 0; i < 100 && !host.querySelector('.bn-editor'); i++) await wait(50);
  await wait(100);
  expect(host.querySelector('.bn-editor')).not.toBeNull();
  return host;
}

function pageView(host: HTMLElement): EditorView {
  const dom = host.querySelector('.ProseMirror') as (HTMLElement & { editor?: { view: EditorView } }) | null;
  return dom!.editor!.view;
}

/** El texto del bloque donde está el cursor y el del título de sección de arriba. */
function cursorBlock(view: EditorView): { type: string; text: string; after: string } {
  const $from = view.state.selection.$from;
  let after = '';
  let pos = -1;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name === 'blockContainer') {
      pos = $from.before(d);
      break;
    }
  }
  const before = view.state.doc.resolve(pos);
  const index = before.index();
  if (index > 0) after = before.parent.child(index - 1).textContent;
  return { type: $from.parent.type.name, text: $from.parent.textContent, after };
}

const click = (el: Element | null | undefined) => act(() => (el as HTMLElement).click());
const popover = () => document.querySelector<HTMLFormElement>('.day-report-popover');
const inputs = () => [...popover()!.querySelectorAll('input')] as HTMLInputElement[];

function setInput(el: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/** Espera a que el globito haya leído la carpeta (se va *Reading the previous report…*). */
async function popoverReady() {
  const loading = () => !popover() || popover()!.textContent!.includes('Reading the previous report');
  for (let i = 0; i < 60 && loading(); i++) await wait(30);
  expect(loading()).toBe(false);
  expect(popover()!.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
}

function shortcut(init: KeyboardEventInit & { altGr?: boolean } = {}) {
  const { altGr, ...rest } = init;
  const e = new KeyboardEvent('keydown', {
    key: 'N',
    code: 'KeyN',
    altKey: true,
    shiftKey: true,
    bubbles: true,
    cancelable: true,
    ...(IS_MAC ? { metaKey: true } : { ctrlKey: true }),
    ...rest,
  });
  if (altGr) Object.defineProperty(e, 'getModifierState', { value: (k: string) => k === 'AltGraph' });
  act(() => {
    window.dispatchEvent(e);
  });
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + days, 12));
}

describe('el primero desde la tira', () => {
  it('On-Set Report en una página nueva adentro de una carpeta: Day 01 con la fecha, la carpeta marcada y el cursor en Summary', async () => {
    const { device } = await setup();
    const folder = await device.tree.create(null, 'Reportes');
    const page = await device.tree.create(folder, '');
    const host = await open(device, page);
    expect(host.querySelector('.day-report-button')).toBeNull();
    click(host.querySelector('.template-strip [data-template="onset"]'));
    for (let i = 0; i < 40 && !device.tree.get(page)?.title; i++) await wait(30);
    await wait(50);
    const today = localDate();
    expect(device.tree.get(page)?.title).toBe(`${today} | Day 01`);
    expect(device.tree.get(page)?.template_id).toBe(BUILTIN_ONSET);
    expect(dayReportsMark(device.tree.get(folder))).toBe('on');
    // La ficha trae la fecha y el día.
    expect(host.textContent).toContain(`${today} · `);
    // El cursor, con el foco, en el párrafo de Summary.
    expect(host.querySelector('.ProseMirror')!.contains(document.activeElement)).toBe(true);
    expect(cursorBlock(pageView(host))).toEqual({ type: 'paragraph', text: '', after: 'Summary' });
    // Ya es un reporte: tiene el botón.
    expect(host.querySelector('.day-report-button')).not.toBeNull();
  });
});

describe('el botón New day report y su globito', () => {
  async function withReport(team = false) {
    const server = new FakeServer();
    if (team) server.enableTeam();
    const device = await makeDevice(server);
    devices.push(device);
    await device.engine.syncNow();
    const folder = await device.tree.create(null, 'Reportes');
    const deps = { tree: device.tree, docs: device.docs, engine: device.engine };
    const plan = await planDayReport(deps, { parentId: folder, projectId: device.tree.workspaceId });
    const first = await createDayReport(deps, plan, { ...plan.suggestion, location: 'Estancia La Paz' }, 'en', { canMark: true });
    return { server, device, folder, first };
  }

  it('propone hoy, el día siguiente y la locación de ayer; Enter crea el reporte y lo abre', async () => {
    const { device, folder, first } = await withReport();
    const host = await open(device, first);
    const button = host.querySelector<HTMLButtonElement>('.day-report-button')!;
    expect(button.textContent).toBe('New day report');
    // El tooltip dice el atajo, en el renglón «atajo: acción» (D226).
    expect(button.dataset.tip).toBe(IS_MAC ? '**⌘⌥⇧N**: new day report' : '**Ctrl+Alt+Shift+N**: new day report');
    click(button);
    await popoverReady();
    const [date, day, place] = inputs();
    expect(date.value).toBe(localDate());
    // Hoy ya existe (el primero se creó hoy): Enter lo abriría.
    expect(popover()!.textContent).toContain(`Day 01 · ${localDate()} already exists`);
    expect(popover()!.querySelector('button[type="submit"]')!.textContent).toBe('Open');
    // Mañana: se crea.
    const tomorrow = addDays(localDate(), 1);
    setInput(date, tomorrow);
    expect(popover()!.textContent).not.toContain('already exists');
    expect(day.value).toBe('2');
    expect(place.value).toBe('Estancia La Paz');
    setInput(place, 'Galpón 2');
    expect(document.activeElement?.tagName).toBe('INPUT');
    act(() => popover()!.requestSubmit());
    for (let i = 0; i < 60 && location.pathname === '/'; i++) await wait(30);
    const made = device.tree.children(folder).at(-1)!;
    // El lugar escrito va al título: de ahí lo lee el Overview (simulación de D813). La locación de ayer que el globito
    // propone y nadie toca, no (D814: los «Create another» y los días siguientes de abajo).
    expect(made.title).toBe(`${tomorrow} | Day 02 | Galpón 2`);
    expect(location.pathname).toBe(`/p/${made.id}`);
    expect(popover()).toBeNull();
  });

  it('abierto desde un plan sin reporte: propone la fecha, el día y el lugar del plan (simulación de D813)', async () => {
    const { device, folder } = await withReport();
    const deps = { tree: device.tree, docs: device.docs, engine: device.engine };
    const later = addDays(localDate(), 3);
    const plan = await planDayReport(deps, { parentId: folder, projectId: device.tree.workspaceId });
    const planId = await createDayPlan(deps, plan, { date: later, day: 4, location: 'Casa Violeta' }, 'en');
    const host = await open(device, planId);
    click(host.querySelector('.day-report-button'));
    await popoverReady();
    const [date, day, place] = inputs();
    expect(date.value).toBe(later);
    expect(day.value).toBe('4');
    expect(place.value).toBe('Casa Violeta');
  });

  it('verificación de v0.306: cambiar la fecha vuelve a proponer el lugar; al título va solo el del plan de esa fecha', async () => {
    const { device, folder, first } = await withReport();
    const deps = { tree: device.tree, docs: device.docs, engine: device.engine };
    const planned = addDays(localDate(), 2);
    const other = addDays(localDate(), 3);
    const plan = await planDayReport(deps, { parentId: folder, projectId: device.tree.workspaceId });
    await createDayPlan(deps, plan, { date: planned, day: 3, location: 'Bar El Puerto' }, 'en');
    const host = await open(device, first);
    click(host.querySelector('.day-report-button'));
    await popoverReady();
    const [date, , place] = inputs();
    // La fecha con plan: su lugar. Otra sin plan: vuelve la de ayer (nadie tocó el campo).
    setInput(date, planned);
    expect(place.value).toBe('Bar El Puerto');
    setInput(date, other);
    expect(place.value).toBe('Estancia La Paz');
    setInput(date, planned);
    expect(place.value).toBe('Bar El Puerto');
    act(() => popover()!.requestSubmit());
    for (let i = 0; i < 60 && location.pathname === '/'; i++) await wait(30);
    expect(device.tree.get(location.pathname.slice(3))!.title).toBe(`${planned} | Day 03 | Bar El Puerto`);
  });

  it('ya existe: Enter abre el de hoy y Create another hace otro', async () => {
    const { device, folder, first } = await withReport();
    const host = await open(device, folder);
    click(host.querySelector('.day-report-button'));
    await popoverReady();
    expect(popover()!.querySelector('button[type="submit"]')!.textContent).toBe('Open');
    act(() => popover()!.requestSubmit());
    await wait(30);
    expect(location.pathname).toBe(`/p/${first}`);
    expect(device.tree.children(folder).length).toBe(1);

    click(host.querySelector('.day-report-button'));
    await popoverReady();
    click([...popover()!.querySelectorAll('button')].find((b) => b.textContent === 'Create another'));
    // Hasta que se abre el nuevo (si no, la navegación cae en la prueba siguiente).
    const opened = () => device.tree.children(folder).length === 2 && location.pathname === `/p/${device.tree.children(folder)[1].id}`;
    for (let i = 0; i < 80 && !opened(); i++) await wait(30);
    expect(opened()).toBe(true);
    // O1: otro del mismo día es el mismo día de rodaje (una segunda unidad, un día partido).
    expect(device.tree.children(folder).map((p) => p.title)).toEqual([`${localDate()} | Day 01 | Estancia La Paz`, `${localDate()} | Day 01`]);
  });

  it('O3: Enter mientras se lee la carpeta se recuerda y crea apenas llega la propuesta', async () => {
    const { device, folder } = await setup().then(async ({ device }) => {
      const folder = await device.tree.create(null, 'Reportes');
      const deps = { tree: device.tree, docs: device.docs, engine: device.engine };
      const plan = await planDayReport(deps, { parentId: folder, projectId: device.tree.workspaceId });
      await createDayReport(deps, plan, { ...plan.suggestion, date: addDays(localDate(), -1), location: 'Galpón' }, 'en', { canMark: true });
      return { device, folder };
    });
    const host = await open(device, folder);
    // La lectura de los reportes queda frenada hasta soltarla.
    const realSnapshot = device.docs.snapshot.bind(device.docs);
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    device.docs.snapshot = (async (id: string) => {
      await gate;
      return realSnapshot(id);
    }) as typeof device.docs.snapshot;
    click(host.querySelector('.day-report-button'));
    for (let i = 0; i < 40 && !popover(); i++) await wait(20);
    expect(popover()!.textContent).toContain('Reading the previous report');
    const submitButton = popover()!.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    expect(submitButton.disabled).toBe(false);
    act(() => popover()!.requestSubmit());
    await wait(50);
    expect(device.tree.children(folder).length).toBe(1);
    release();
    const opened = () => device.tree.children(folder).length === 2 && location.pathname === `/p/${device.tree.children(folder)[1].id}`;
    for (let i = 0; i < 80 && !opened(); i++) await wait(30);
    const kids = device.tree.children(folder);
    expect(kids.map((p) => p.title)).toEqual([`${addDays(localDate(), -1)} | Day 01 | Galpón`, `${localDate()} | Day 02`]);
    expect(location.pathname).toBe(`/p/${kids[1].id}`);
  });

  it('O4 en el globito: si falla escribir, el reintento (aun con otra fecha) usa la misma página', async () => {
    const { device, folder, first } = await withReport();
    const host = await open(device, folder);
    const realOpen = device.docs.open.bind(device.docs);
    let failNext = true;
    device.docs.open = (async (id: string, o?: { seed?: boolean }) => {
      if (failNext && id !== folder && id !== first) {
        failNext = false;
        throw new Error('QuotaExceededError');
      }
      return realOpen(id, o);
    }) as typeof device.docs.open;
    const notices: unknown[] = [];
    const listen = (e: Event) => notices.push((e as CustomEvent).detail);
    window.addEventListener('shotdocs:notice', listen);
    try {
      click(host.querySelector('.day-report-button'));
      await popoverReady();
      setInput(inputs()[0], addDays(localDate(), 1));
      act(() => popover()!.requestSubmit());
      for (let i = 0; i < 60 && !notices.length; i++) await wait(30);
      expect(notices).toContain("The day report couldn't be created. Nothing was lost; try again.");
      expect(device.tree.children(folder).length).toBe(2);
      // Se cambia la fecha y se reintenta: la misma página, con el título nuevo y la ficha.
      setInput(inputs()[0], addDays(localDate(), 2));
      act(() => popover()!.requestSubmit());
      const opened = () => location.pathname === `/p/${device.tree.children(folder)[1]?.id}`;
      for (let i = 0; i < 80 && !opened(); i++) await wait(30);
      const kids = device.tree.children(folder);
      expect(kids.map((p) => p.title)).toEqual([`${localDate()} | Day 01 | Estancia La Paz`, `${addDays(localDate(), 2)} | Day 02`]);
      expect(opened()).toBe(true);
    } finally {
      window.removeEventListener('shotdocs:notice', listen);
    }
  });

  it('si las anotaciones de la plantilla de la carpeta no entran, lo dice en pantalla y el reporte se crea igual', async () => {
    const { device } = await setup();
    const file = '0f8fad5b-d9cb-469f-a165-708677289502';
    const templates = await device.tree.create(null, 'Templates');
    await device.tree.setSetting(templates, 'templatesFolder', true);
    const tpl = await device.tree.create(templates, 'Con fotos');
    await writeNewPage(device.docs, tpl, [
      { type: 'image', props: { url: `sdmedia://${file}`, name: 'markers.jpg' } },
      { type: 'paragraph', content: 'Notas' },
    ] as never);
    // Una foto con más anotaciones de las que entran en una foto (hechas con otros topes, o por otra versión).
    const doc = await device.docs.open(tpl);
    addShape(doc, file, 'gigante', { type: 'text', zValue: 1, posX: 0, posY: 0, rectX: 0, rectY: 0, rectW: 100, rectH: 100, text: 'x'.repeat(PHOTO_MARKUP_CAP + 10), fontSize: 90 }, { w: 4000, h: 3000 });
    await device.docs.flush(tpl);
    device.docs.close(tpl);
    await device.tree.setSetting(tpl, 'template', { dayReport: true });
    const folder = await device.tree.create(null, 'Reportes');
    await device.tree.setSetting(folder, 'dayReports', { template: tpl });
    const host = await open(device, folder);
    const notices: unknown[] = [];
    const listen = (e: Event) => notices.push((e as CustomEvent).detail);
    window.addEventListener('shotdocs:notice', listen);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      click(host.querySelector('.day-report-button'));
      await popoverReady();
      act(() => popover()!.requestSubmit());
      const opened = () => device.tree.children(folder).length === 1 && location.pathname === `/p/${device.tree.children(folder)[0].id}`;
      for (let i = 0; i < 80 && !opened(); i++) await wait(30);
      expect(opened()).toBe(true);
      expect(notices).toEqual(['Some photos came without their annotations: this page already has too many.']);
    } finally {
      warn.mockRestore();
      window.removeEventListener('shotdocs:notice', listen);
    }
  });

  it('el atajo abre y cierra el globito (también por la posición de la tecla); con AltGr no', async () => {
    const { device, first } = await withReport();
    await open(device, first);
    shortcut({ altGr: true, key: 'Ń' });
    await wait(30);
    expect(popover()).toBeNull();
    // En la Mac, ⌥ cambia la letra: vale por `code`.
    shortcut({ key: '˜' });
    await wait(30);
    expect(popover()).not.toBeNull();
    shortcut();
    await wait(30);
    expect(popover()).toBeNull();
    // Sin Shift no (⌘⌥N es de Chrome en la Mac).
    shortcut({ shiftKey: false });
    await wait(30);
    expect(popover()).toBeNull();
  });

  it('sin red: crea el reporte igual (todo en el dispositivo)', async () => {
    const { server, device, folder, first } = await withReport();
    server.online = false;
    const host = await open(device, first);
    click(host.querySelector('.day-report-button'));
    await popoverReady();
    setInput(inputs()[0], addDays(localDate(), 1));
    act(() => popover()!.requestSubmit());
    const opened = () => device.tree.children(folder).length === 2 && location.pathname === `/p/${device.tree.children(folder)[1].id}`;
    for (let i = 0; i < 80 && !opened(); i++) await wait(30);
    expect(opened()).toBe(true);
    await device.engine.syncNow();
    expect(device.tree.pendingOps().length).toBeGreaterThan(0);
  });

  it('solo con permiso para crear en la carpeta: con Edit no hay botón, con Edit pages sí', async () => {
    const { server, device, folder, first } = await withReport(true);
    await device.engine.syncNow();
    server.addMember('ana', 'member', 'ana@test');
    server.grant('ana', { pageId: folder }, 'edit');
    const ana = await makeDevice(server, undefined, undefined, undefined, undefined, { id: 'ana', email: 'ana@test' });
    devices.push(ana);
    await ana.engine.syncNow();
    let host = await open(ana, first, services(ana, 'ana'));
    expect(host.querySelector('.day-report-button')).toBeNull();
    for (const r of roots.splice(0)) act(() => r.unmount());
    server.grant('ana', { pageId: folder }, 'edit_pages');
    await ana.engine.syncNow();
    host = await open(ana, first, services(ana, 'ana'));
    expect(host.querySelector('.day-report-button')).not.toBeNull();
  });
});

describe('el menú de la página', () => {
  async function menuFor(device: Device, pageId: string) {
    const { PageMenu } = await import('../ui/menus');
    const menuHost = document.createElement('div');
    document.body.append(menuHost);
    const root = createRoot(menuHost);
    roots.push(root);
    act(() =>
      root.render(
        <ServicesContext.Provider value={services(device)}>
          <PageMenu
            pageId={pageId}
            position={{ top: 0, left: 0 }}
            anchor={null}
            onClose={() => undefined}
            onNewChild={() => undefined}
            onRename={() => undefined}
            onMove={() => undefined}
            onFormat={() => undefined}
            onTrash={() => undefined}
          />
        </ServicesContext.Provider>,
      ),
    );
    return (label: string) => [...menuHost.querySelectorAll('button')].find((b) => b.textContent?.includes(label));
  }

  it('Use for day reports marca la página; Stop using la deja (y gana sobre lo deducido)', async () => {
    const { device } = await setup();
    const folder = await device.tree.create(null, 'Unidad 2');
    let item = await menuFor(device, folder);
    expect(item('New day report')).toBeUndefined();
    click(item('Use for day reports'));
    await wait(30);
    expect(dayReportsMark(device.tree.get(folder))).toBe('on');
    for (const r of roots.splice(0)) act(() => r.unmount());
    item = await menuFor(device, folder);
    expect(item('New day report')).toBeDefined();
    click(item('Stop using for day reports'));
    await wait(30);
    expect(device.tree.get(folder)?.settings?.dayReports).toBe(false);
  });

  it('O6: en un reporte no se ofrece Use for day reports; en la carpeta, Stop using sí', async () => {
    const { device } = await setup();
    const folder = await device.tree.create(null, 'Reportes');
    const deps = { tree: device.tree, docs: device.docs, engine: device.engine };
    const plan = await planDayReport(deps, { parentId: folder, projectId: device.tree.workspaceId });
    const report = await createDayReport(deps, plan, plan.suggestion, 'en', { canMark: true });
    let item = await menuFor(device, report);
    expect(item('New day report')).toBeDefined();
    expect(item('Use for day reports')).toBeUndefined();
    expect(item('Stop using for day reports')).toBeUndefined();
    for (const r of roots.splice(0)) act(() => r.unmount());
    item = await menuFor(device, folder);
    expect(item('Stop using for day reports')).toBeDefined();
  });

  it('New day report sobre una carpeta que no está abierta la abre y muestra el globito', async () => {
    const { device } = await setup();
    const folder = await device.tree.create(null, 'Reportes');
    await device.tree.setSetting(folder, 'dayReports', {});
    const item = await menuFor(device, folder);
    click(item('New day report'));
    expect(location.pathname).toBe(`/p/${folder}`);
    await open(device, folder);
    await popoverReady();
    expect(inputs()[1].value).toBe('1');
  });
});
