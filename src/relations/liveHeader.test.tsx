// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as Y from 'yjs';
import { LinkContext, type LinkInfo } from '../linkMode';
import { navigate, pagePath } from '../router';
import { ServicesContext, type Services } from '../services';
import type { SupabaseRemote } from '../sync/remote';
import { FakeServer, makeDevice, type Device } from '../sync/testing';
import { settled } from '../test/settle';
import { searchSession } from '../ui/projectSearchUi';
import { revealBlock } from '../ui/commentsUi';
import { relationsSession } from '../ui/relationsUi';
import { Shell } from '../ui/Workspace';
import { legacyStorageNames, WANKA_LOCAL_KEY } from '../workspace';
import { buildProject, writeBlocks, type Built } from './fixtures/proyectoSintetico';
import { LiveHeader } from './LiveHeader';

// La cabecera viva en la app de verdad (Docs/Doc_Relaciones.md, sección 10): se dibuja con el índice, se pliega por tipo,
// arranca plegada en el teléfono, lleva al lugar exacto, se actualiza al escribir en otra página, no escribe nada en el
// documento y no aparece con un link público.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let phone = false;
beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: phone && query.includes('max-width: 760px'),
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
  Element.prototype.scrollIntoView ??= (() => undefined) as never;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as never;
});

beforeEach(() => {
  phone = false;
  localStorage.clear();
});

const roots: Root[] = [];
const devices: Device[] = [];
afterEach(() => {
  for (const r of roots.splice(0)) act(() => r.unmount());
  for (const d of devices.splice(0)) {
    d.engine.stop();
    d.db.close();
    d.mediaDb.close();
    d.commentsDb.close();
  }
  document.body.innerHTML = '';
  history.replaceState(null, '', '/');
});

const wait = (ms = 30) => act(() => settled(ms));

async function until(check: () => unknown, what: string, tries = 250): Promise<void> {
  for (let i = 0; i < tries; i++) {
    if (check()) return;
    await wait(40);
  }
  throw new Error(`no llegó: ${what}`);
}

function services(device: Device): Services {
  return {
    workspace: { config: { url: 'https://x.supabase.co', publishableKey: 'k', name: 'W', localKey: WANKA_LOCAL_KEY, storage: legacyStorageNames(WANKA_LOCAL_KEY) }, client: {} },
    client: { auth: { signOut: vi.fn() } },
    user: { id: device.remote.userId, email: 'a@test' },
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
    shutdown: async () => undefined,
  } as unknown as Services;
}

let n = 0;
/** Con servidor: las fotos falsas existen ahí, con su uso en la página donde están (una prueba que necesita usos confirmados). */
let photoServer: FakeServer | null = null;
const fakePhoto = async (_label?: string, pageId?: string) => {
  const id = `0000${String(++n).padStart(4, '0')}-aaaa-4bbb-8ccc-dddddddddddd`;
  if (photoServer && pageId) {
    photoServer.mediaFiles.set(id, {
      id, name: `${id}.jpg`, mime: 'image/jpeg', width: 1920, height: 1080, duration: null, thumb_at: null,
      drive_id: `d-${id}`, size: 2048, trashed_at: null, purged_at: null, drive_trashed_at: null, project_id: photoServer.workspaceId,
    });
    photoServer.pageFiles.add(`${pageId}:${id}`);
  }
  return id;
};

async function app(start: string, team = false): Promise<{ d: Device; built: Built; host: HTMLElement; s: Services; server: FakeServer }> {
  const server = new FakeServer();
  // Con equipo, el dueño puede leer quién ve cada página (lo mira *Bring shots into this page*), y con el portero y la
  // papelera de archivos los usos de las fotos se confirman en la base (lo espera antes de mandar la ficha a la papelera).
  if (team) {
    server.enableTeam();
    server.enableTrash();
  }
  photoServer = team ? server : null;
  const d = await makeDevice(server);
  devices.push(d);
  const built = await buildProject(d, fakePhoto, { indexPage: false });
  history.replaceState(null, '', pagePath(built.ids[start]));
  const s = services(d);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() =>
    root.render(
      <ServicesContext.Provider value={s}>
        <Shell />
      </ServicesContext.Provider>,
    ),
  );
  return { d, built, host, s, server };
}

const header = (host: HTMLElement) => host.querySelector<HTMLElement>('section.lh');
const go = async (built: Built, key: string) => {
  act(() => navigate(pagePath(built.ids[key])));
  await wait();
};
const click = (el: Element | null | undefined) => act(() => (el as HTMLElement).click());
const byText = (host: HTMLElement, selector: string, text: string) => [...host.querySelectorAll<HTMLElement>(selector)].find((e) => e.textContent?.includes(text));

describe('la cabecera viva en la app', () => {
  it('escena: entre el título y el documento, fuera del editor, con lo que dice el índice y sin escribir en el documento', async () => {
    const { d, built, host } = await app('s027');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera completa');
    const lh = header(host)!;
    // Entre el título y el editor, nunca adentro del documento.
    const title = host.querySelector('.page-title')!;
    expect(title.compareDocumentPosition(lh) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(lh.closest('.bn-editor, [contenteditable]')).toBeNull();
    // El tipo y los alias, sin repetir el número de la escena ni la ruta.
    expect(lh.querySelector('.lh-id')!.textContent).toMatch(/^Scene/);
    expect(lh.querySelector('.lh-id')!.textContent).not.toContain('105_027 ');
    expect(lh.querySelector('.lh-id')!.textContent).not.toContain('Desglose');
    // Los renglones «Etapa | Tipo: links» (D784), sin *Desglose* (es esta página); la locación antes que el decorado (D818).
    expect([...lh.querySelectorAll('.ss-row')].map((r) => r.textContent)).toEqual([
      'Preproduction | LocationLa Alameda (estudio), CEMPRO',
      'Preproduction | SetFurgoneta | Ruta INT',
      'Preproduction | Open questions? ¿Todo el interior de la furgoneta se filma en estudio o solo el vuelco? · in 2 cards · +1',
      'Scouting | ReportsTech scout 06/01',
      'Planning | Day planDía 60 · 20 Feb › Plan | Día 60',
      'Shoot | ReportsDía 59 · 19 Feb › Escena 105_027b · 5 photosDía 70 · 6 Mar › Escena 105_027A + 029B · 4 photosDía 76 · 14 Mar › Escena 5-27, Escena 5-27A · 4 photos',
      'Other | Also named inNotas de dirección',
    ]);
    // Tooltips de la app, nunca `title=`.
    expect(lh.querySelectorAll('[title]').length).toBe(0);
    // Sin los paneles de etapa de antes.
    expect(lh.querySelector('.lh-panel, .lh-stage')).toBeNull();
    // Nada de esto tocó el documento de la página.
    const doc = await d.docs.open(built.ids.s027);
    // La página vacía la siembra el editor al abrirla (eso es de siempre): se compara después de eso.
    await until(() => host.querySelector('.bn-editor') && Y.encodeStateVector(doc).length > 1, 'el editor listo');
    await wait(100);
    const before = Y.encodeStateVector(doc);
    click(lh.querySelector('.lh-tools .lh-tbtn'));
    await wait();
    click(header(host)!.querySelector('.lh-line'));
    await wait();
    expect(Y.encodeStateVector(doc)).toEqual(before);
    d.docs.close(built.ids.s027);
  });

  it('«No report section» y «No VFX» (nunca «not shot»), y se actualiza solo al escribir en otra página', async () => {
    const { d, built, host } = await app('s026');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera completa');
    expect(header(host)!.textContent).toContain('No report section');
    expect(header(host)!.textContent).toContain('No VFX · not expected in VFX reports');
    expect(header(host)!.textContent?.toLowerCase()).not.toContain('not shot');
    // Alguien escribe en el día 60: la escena se entera sola.
    await writeBlocks(d, built.ids.d60, [{ h: 1, text: 'Escena 105_029a' }, { p: '105_026 queda para mañana' }]);
    await until(() => byText(host, '.ss-row[data-row="shoot"] .ss-line', 'named in the text')?.textContent?.includes('Día 60'), 'la mención nueva');
  });

  it('mientras el índice no leyó todo, dice «Reading…» en vez de afirmar ausencias', async () => {
    const d = await makeDevice(new FakeServer());
    devices.push(d);
    const built = await buildProject(d, fakePhoto, { indexPage: false });
    // El día 76 queda frenado: el índice no termina.
    const real = d.docs.indexSnapshot.bind(d.docs);
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    vi.spyOn(d.docs, 'indexSnapshot').mockImplementation(async (pageId) => {
      if (pageId === built.ids.d76) await held;
      return real(pageId);
    });
    history.replaceState(null, '', pagePath(built.ids.s026));
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    roots.push(root);
    act(() => root.render(<ServicesContext.Provider value={services(d)}><Shell /></ServicesContext.Provider>));
    await until(() => header(host)?.querySelector('.lh-livedot.reading'), 'la cabecera leyendo');
    expect(header(host)!.textContent).not.toContain('No report section');
    expect(header(host)!.textContent).not.toContain('Live');
    release();
    await until(() => header(host)?.textContent?.includes('No report section'), 'la cabecera completa');
    expect(header(host)!.querySelector('.lh-livedot.reading')).toBeNull();
  });

  it('plegado por tipo (escena / locación), recordado en el dispositivo, en un renglón', async () => {
    const { built, host } = await app('s027');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    click(header(host)!.querySelector('.lh-tbtn'));
    expect(header(host)!.classList.contains('closed')).toBe(true);
    expect(header(host)!.querySelector('.lh-line')!.textContent).toContain('Shot at CEMPRO, La Alameda (estudio) · 3 days · 2 shots · ');
    expect(JSON.parse(localStorage.getItem('shotdocs.liveHeader.open')!)).toEqual({ scene: false });
    // La locación sigue abierta: el plegado es por tipo.
    await go(built, 'cempro');
    await until(() => header(host)?.querySelector('.lh-badge')?.textContent === 'Location', 'la locación');
    expect(header(host)!.classList.contains('closed')).toBe(false);
    expect(header(host)!.textContent).toContain('No report section yet: 4008, 4009, 5025, 5026');
    // Los números van en el color de las escenas (D774): un elemento propio dentro de la frase traducida.
    const codes = header(host)!.querySelector('.lh-noreport-yet .lh-codes')!;
    expect(codes.textContent).toBe('4008, 4009, 5025, 5026');
    // Otra escena: plegada.
    await go(built, 's029');
    await until(() => header(host)?.querySelector('.lh-badge')?.textContent === 'Scene', 'otra escena');
    expect(header(host)!.classList.contains('closed')).toBe(true);
  });

  it('en el teléfono arranca plegada en un renglón; abrirla se recuerda', async () => {
    phone = true;
    const { host } = await app('s027');
    await until(() => header(host), 'la cabecera');
    expect(header(host)!.classList.contains('closed')).toBe(true);
    expect(header(host)!.querySelectorAll('.lh-line').length).toBe(1);
    click(header(host)!.querySelector('.lh-line'));
    expect(header(host)!.classList.contains('closed')).toBe(false);
    expect(JSON.parse(localStorage.getItem('shotdocs.liveHeader.open')!)).toEqual({ scene: true });
  });

  it('ir al lugar exacto: la página del día en la sección, con el pedido de la sección entera y su resaltado', async () => {
    const { built, host, s } = await app('s027');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    const link = [...header(host)!.querySelectorAll('.ss-row[data-row="shoot"] a')].find((a) => a.textContent === 'Escena 105_027b')!;
    const spy = vi.spyOn(searchSession(s), 'requestResult');
    click(link);
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ pageId: built.ids.d59, term: null, place: { endBlockId: expect.any(String) } }));
    expect(location.pathname).toBe(pagePath(built.ids.d59));
    // El editor del día toma el pedido y resalta los bloques de la sección (título, texto y 5 fotos).
    await until(() => host.querySelectorAll('.bn-block-outer.rel-flash').length > 0, 'el resaltado');
    expect(host.querySelectorAll('.bn-block-outer.rel-flash').length).toBe(7);
    // Un solo fondo detrás de todos, afuera del editor (no toca el documento), que se va con el resaltado (D864).
    expect(host.querySelectorAll('.editor-host.flashing > .place-flash.rel-flash-bg').length).toBe(1);
    expect(host.querySelector('.bn-editor .place-flash')).toBeNull();
    await until(() => !host.querySelector('.rel-flash'), 'que se vaya', 100);
    expect(host.querySelector('.place-flash, .flashing')).toBeNull();
  });
});

describe('ronda de corrección (auditoría de E3)', () => {
  it('B2: con el índice incompleto, el renglón plegado (teléfono) dice «Reading…» y no afirma ceros', async () => {
    phone = true;
    const d = await makeDevice(new FakeServer());
    devices.push(d);
    const built = await buildProject(d, fakePhoto, { indexPage: false });
    // Ningún documento termina de leerse: el índice no tiene nada.
    vi.spyOn(d.docs, 'indexSnapshot').mockImplementation(() => new Promise(() => undefined));
    history.replaceState(null, '', pagePath(built.ids.cempro));
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    roots.push(root);
    act(() => root.render(<ServicesContext.Provider value={services(d)}><Shell /></ServicesContext.Provider>));
    await until(() => header(host)?.querySelector('.lh-line'), 'la locación plegada');
    await wait(400);
    const line = header(host)!.querySelector('.lh-line')!;
    expect(line.querySelector('.lh-livedot.reading')).not.toBeNull();
    expect(line.textContent).not.toMatch(/(^|\D)0 /);
    act(() => navigate(pagePath(built.ids.s027)));
    await until(() => header(host)?.querySelector('.lh-badge')?.textContent === 'Scene', 'la escena plegada');
    await wait(200);
    expect(header(host)!.querySelector('.lh-line .lh-livedot.reading')).not.toBeNull();
    expect(header(host)!.querySelector('.lh-line')!.textContent).not.toMatch(/(^|\D)0 /);
  });

  it('O1: un invitado que ve solo la escena no lee «No report section» como si viera todo', async () => {
    const server = new FakeServer();
    server.enableTeam();
    const owner = await makeDevice(server);
    devices.push(owner);
    const built = await buildProject(owner, fakePhoto, { indexPage: false });
    await owner.tree.setPatch(built.ids.s026, { settings: { entity: { kind: 'scene', code: '105_026' } } });
    await owner.engine.syncNow();
    server.addMember('ana', 'member', 'ana@test');
    server.grant('ana', { pageId: built.ids.s026 }, 'view');
    const guest = await makeDevice(server, crypto.randomUUID(), '0.021', {}, undefined, { id: 'ana', email: 'ana@test' });
    devices.push(guest);
    await guest.engine.syncNow();
    await guest.engine.syncNow();
    history.replaceState(null, '', pagePath(built.ids.s026));
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    roots.push(root);
    act(() => root.render(<ServicesContext.Provider value={services(guest)}><Shell /></ServicesContext.Provider>));
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera del invitado');
    expect(header(host)!.textContent).toContain('No report section you can see');
  });

  it('los planos: cuántos tiene la escena, y las fichas que son subpáginas se ofrecen traer (D785)', async () => {
    const { host } = await app('s027');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    expect(header(host)!.querySelector('.lh-meta')!.textContent).toContain('2 shots');
    const fold = header(host)!.querySelector<HTMLElement>('.lh-fold')!;
    expect(fold.textContent).toBe('2 shots are subpagesBring them into this page…');
    // Primero confirma (dice qué va a pasar); cancelar no hace nada.
    click(byText(fold, 'button', 'Bring them into'));
    expect(header(host)!.querySelector('.lh-fold')!.textContent).toContain('Their content goes under «Shots» in this page, one heading per shot, and the 2 subpages to the trash.');
    click(byText(header(host)!.querySelector('.lh-fold')!, 'button', 'Cancel'));
    expect(header(host)!.querySelector('.lh-fold')!.textContent).toBe('2 shots are subpagesBring them into this page…');
  });

  it('O5 y O6: el foco pasa al control nuevo al plegar y desplegar, con aria-expanded; las fotos sin tooltip repetido', async () => {
    const { host } = await app('s027');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    const collapse = header(host)!.querySelector<HTMLButtonElement>('.lh-tbtn')!;
    expect(collapse.getAttribute('aria-expanded')).toBe('true');
    expect(header(host)!.querySelectorAll('.lh-fig[data-tip]').length).toBe(0);
    act(() => collapse.focus());
    click(collapse);
    await wait();
    const line = header(host)!.querySelector<HTMLButtonElement>('.lh-line')!;
    expect(document.activeElement).toBe(line);
    expect(line.getAttribute('aria-expanded')).toBe('false');
    expect(line.getAttribute('aria-label')).toBeNull();
    click(line);
    await wait();
    expect(document.activeElement).toBe(header(host)!.querySelector('.lh-tbtn'));
  });

  it('O7: una miniatura que no se pudo resolver se vuelve a pedir', async () => {
    const { d, host } = await app('s027');
    let fail = true;
    vi.spyOn(d.media, 'resolve').mockImplementation(async () => {
      if (fail) throw new Error('sin red');
      return 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';
    });
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    await wait(100);
    expect(header(host)!.querySelectorAll('.lh-strip img').length).toBe(0);
    fail = false;
    click(header(host)!.querySelector('.lh-tbtn'));
    click(header(host)!.querySelector('.lh-line'));
    await until(() => header(host)!.querySelectorAll('.lh-strip img').length > 0, 'las miniaturas otra vez');
  });
});

describe('ganchos de desarrollo (E4)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    delete (window as unknown as Record<string, unknown>).__shotdocsDev;
    delete (window as unknown as Record<string, unknown>).__shotdocsRelations;
  });

  it('en desarrollo: __shotdocsDev con el árbol, los documentos y el proyecto, y dump() con la forma del plan', async () => {
    const { d, built, host } = await app('s027');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera completa');
    const w = window as unknown as { __shotdocsDev: { tree: unknown; docs: unknown; projectId: string }; __shotdocsRelations: { dump(name?: string): Record<string, unknown> } };
    expect(w.__shotdocsDev.tree).toBe(d.tree);
    expect(w.__shotdocsDev.docs).toBe(d.docs);
    expect(w.__shotdocsDev.projectId).toBe(built.projectId);
    const dump = w.__shotdocsRelations.dump('prueba') as { name: string; projectId: string; complete: boolean; registry: { scenes: Record<string, string>; locations: Record<string, { pageId: string; aliases: string[] }> }; duplicates: unknown[]; pending: unknown[]; pages: { id: string; parent: string | null; title: string; settings: object; role: unknown; rel: unknown; units: { b: string; f: string; t: string }[] | null }[] };
    expect(Object.keys(dump)).toEqual(['name', 'projectId', 'complete', 'registry', 'duplicates', 'pending', 'pages']);
    expect(dump.name).toBe('prueba');
    expect(dump.complete).toBe(true);
    expect(dump.registry.scenes['105_027']).toBe(built.ids.s027);
    expect(dump.registry.locations.CEMPRO.pageId).toBe(built.ids.cempro);
    expect(Object.keys(dump.pages[0])).toEqual(['id', 'parent', 'title', 'settings', 'role', 'rel', 'units']);
    // En el orden del árbol: una carpeta antes de lo de adentro.
    const order = dump.pages.map((p) => p.id);
    expect(order.indexOf(built.ids.desglose)).toBeLessThan(order.indexOf(built.ids.s027));
    const d59 = dump.pages.find((p) => p.id === built.ids.d59)!;
    expect(d59.units!.some((u) => u.t === 'Escena 105_027b')).toBe(true);
    expect(d59.rel).not.toBeNull();
  });

  it('fuera de desarrollo no hay ganchos', async () => {
    vi.stubEnv('DEV', false);
    const { host } = await app('s027');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera completa');
    expect((window as unknown as Record<string, unknown>).__shotdocsDev).toBeUndefined();
    expect((window as unknown as Record<string, unknown>).__shotdocsRelations).toBeUndefined();
  });
});

describe('«Ir al bloque» de los comentarios', () => {
  it('resalta el bloque con una decoración del editor, que dura y se va sola', async () => {
    const { host } = await app('d60');
    await until(() => host.querySelectorAll('.editor .bn-block-outer').length > 2, 'el editor');
    const id = host.querySelectorAll('.editor .bn-block-outer')[1].getAttribute('data-id')!;
    let found = false;
    act(() => {
      found = revealBlock(id);
    });
    expect(found).toBe(true);
    await wait(300);
    const flashed = host.querySelector(`.editor .bn-block-outer.comment-flash[data-id="${id}"]`);
    expect(flashed).not.toBeNull();
    expect(host.querySelectorAll('.editor-host > .place-flash.comment-flash-bg').length).toBe(1);
    await until(() => !host.querySelector('.editor .comment-flash'), 'que se vaya', 100);
    expect(host.querySelector('.place-flash')).toBeNull();
  });
});

describe('sin cabecera', () => {
  it('con un link público no aparece (y sin las relaciones arrancadas, tampoco)', async () => {
    const d = await makeDevice(new FakeServer());
    devices.push(d);
    const built = await buildProject(d, fakePhoto, { indexPage: false });
    history.replaceState(null, '', pagePath(built.ids.s027));
    const s = services(d);
    const host = document.createElement('div');
    document.body.append(host);
    const root = createRoot(host);
    roots.push(root);
    // Sin relaciones: nada.
    act(() => root.render(<ServicesContext.Provider value={s}><LiveHeader pageId={built.ids.s027} /></ServicesContext.Provider>));
    expect(host.innerHTML).toBe('');
    const session = relationsSession(s);
    session.open(built.projectId);
    await until(() => session.relations.snapshot(built.projectId)?.complete, 'el índice');
    act(() => root.render(<ServicesContext.Provider value={s}><LiveHeader pageId={built.ids.s027} /></ServicesContext.Provider>));
    await until(() => header(host), 'con cuenta, sí');
    const link = { entry: {}, domain: 'x', linkId: 'l', pageId: built.ids.s027 } as unknown as LinkInfo;
    act(() =>
      root.render(
        <ServicesContext.Provider value={s}>
          <LinkContext.Provider value={link}>
            <LiveHeader pageId={built.ids.s027} />
          </LinkContext.Provider>
        </ServicesContext.Provider>,
      ),
    );
    expect(host.innerHTML).toBe('');
    act(() => root.unmount());
    roots.splice(roots.indexOf(root), 1);
    session.dispose();
  });
});

describe('los campos de las fichas en la cabecera (E3b)', () => {
  it('escena: INT/EXT arriba, los decorados al lado de las fichas y la pregunta abierta, que lleva a la ficha', async () => {
    const { built, host } = await app('s027');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    const lh = header(host)!;
    expect(lh.querySelector('.lh-meta')!.textContent).toMatch(/^INT-EXT\/NOCHE · Episode 105 · 2 shots · also written/);
    expect(lh.querySelector('.lh-meta [data-tip="INT/EXT from its breakdown"]')).not.toBeNull();
    // Decorado: un link a su página, en el renglón «Preproduction | Set».
    const set = lh.querySelector<HTMLElement>('.ss-row[data-row="set"] a')!;
    expect(set.textContent).toBe('Furgoneta | Ruta INT');
    // La pregunta: su primer renglón, en cuántas fichas y cuántas más.
    const qRow = lh.querySelector<HTMLElement>('.ss-row[data-row="question"]')!;
    expect(qRow.querySelector('.ss-type')!.textContent).toBe('Open questions');
    expect(qRow.querySelector('.ss-val')!.textContent).toBe('? ¿Todo el interior de la furgoneta se filma en estudio o solo el vuelco? · in 2 cards · +1');
    expect(lh.querySelectorAll('[title]').length).toBe(0);
    // Tocar la pregunta: la ficha, con la sección «Consultas» resaltada.
    click(qRow.querySelector('.ss-q'));
    expect(location.pathname).toBe(pagePath(built.ids.s027_010));
    await until(() => host.querySelectorAll('.bn-block-outer.rel-flash').length > 0, 'el resaltado de la pregunta');
    expect(host.querySelector('.bn-block-outer.rel-flash')!.textContent).toContain('Consultas');
    // El decorado lleva a su página.
    await go(built, 's027');
    await until(() => header(host)?.querySelector('.ss-row[data-row="set"] a'), 'la cabecera otra vez');
    click(header(host)!.querySelector('.ss-row[data-row="set"] a'));
    expect(location.pathname).toBe(pagePath(built.ids.set_int));
  });

  it('locación: Sets con sus páginas (no en «Also named in») y Where con las coordenadas del scouting', async () => {
    const { built, host } = await app('cempro');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    const lh = header(host)!;
    const rows = [...lh.querySelectorAll('.lh-col')[0].querySelectorAll(':scope > .lh-kv > span')].map((s) => s.textContent);
    expect(rows).toEqual(['Planned here', 'Sets', 'Scouting', 'Where']);
    expect([...lh.querySelectorAll('.lh-chip.set')].map((c) => c.textContent)).toEqual(['Furgoneta | Ruta EXT', 'Camioneta | Banquina']);
    expect(lh.querySelector('.lh-also')?.textContent ?? '').not.toContain('Furgoneta');
    const where = lh.querySelector<HTMLElement>('.lh-where')!;
    expect(where.textContent).toBe(`34° 40' 12.5" S 58° 27' 03.1" W`);
    expect(where.dataset.tip).toBe('Written in «Tech scout 06/01»: opens it there');
    click(where);
    expect(location.pathname).toBe(pagePath(built.ids.scout));
  });

  it('sin campos no hay filas (nada afirma una ausencia); al escribir una pregunta en una ficha aparece sola', async () => {
    const { d, built, host } = await app('s026');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    expect(header(host)!.querySelector('.ss-row[data-row="question"]')).toBeNull();
    expect(header(host)!.querySelector('.ss-row[data-row="set"]')).toBeNull();
    await writeBlocks(d, built.ids.s026_010, [{ p: 'Locación real: CEMPRO' }, { table: [['Consultas', '¿Se ve el cartel de la ruta?'], ['Locacion Guion', 'Ruta | Cartel']] }]);
    await until(() => header(host)?.querySelector('.ss-row[data-row="question"]'), 'la pregunta nueva');
    expect(header(host)!.querySelector('.ss-row[data-row="question"] .ss-val')!.textContent).toBe('? ¿Se ve el cartel de la ruta? · PRUEBA_105_026_010');
    // Un decorado sin página: texto que no lleva a ningún lado.
    const set = header(host)!.querySelector('.ss-row[data-row="set"] .ss-txt')!;
    expect(set.textContent).toBe('Ruta | Cartel');
    expect(set.tagName).toBe('SPAN');
  });
});

describe('fotos por fuente y el carrete de varias páginas (E8)', () => {
  const segs = (lh: HTMLElement) => [...lh.querySelectorAll('.lh-seg button')].map((b) => b.textContent);
  const caps = (lh: HTMLElement, sel: string) => [...lh.querySelectorAll(`${sel} .lh-fig .cap`)].map((c) => c.textContent);

  it('escena: la tira con su fuente, «All N · by source», un botón por fuente y cada fuente lleva a su sección', async () => {
    const { built, host, s } = await app('s027');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    const lh = header(host)!;
    expect(caps(lh, '.lh-strip')).toEqual(['Breakdown', 'Breakdown', 'Tech scout 06/01', 'Tech scout 06/01', 'Tech scout 06/01', 'Día 59']);
    const toggle = lh.querySelector<HTMLButtonElement>('.lh-gal-toggle')!;
    expect(toggle.textContent).toBe('All 18 · by source');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    click(toggle);
    expect(segs(header(host)!)).toEqual(['All18', 'Breakdown2', 'Tech scout 06/013', 'Día 59 · Escena 105_027b5', 'Día 70 · Escena 105_027A + 029B4', 'Día 76 · Escena 5-272', 'Día 76 · Escena 5-27A2']);
    // Todas: 12 lugares, 11 fotos y «+7».
    expect(header(host)!.querySelectorAll('.lh-grid .lh-fig').length).toBe(11);
    expect(header(host)!.querySelector('.lh-grid-more')!.textContent).toBe('+7');
    expect(header(host)!.querySelector('.lh-gal-go')).toBeNull();
    // Una fuente: sus fotos y cómo ir a su sección (resaltada).
    click(byText(header(host)!, '.lh-seg button', 'Día 59'));
    expect(caps(header(host)!, '.lh-grid')).toEqual(Array(5).fill('Día 59'));
    const spy = vi.spyOn(searchSession(s), 'requestResult');
    click(header(host)!.querySelector('.lh-gal-go .lh-sec'));
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ pageId: built.ids.d59, term: null, place: { endBlockId: expect.any(String) } }));
    expect(location.pathname).toBe(pagePath(built.ids.d59));
    expect(header(host)?.querySelectorAll('[title]').length ?? 0).toBe(0);
  });

  it('tocar una foto abre el carrete con todas las de la galería, de varias páginas; Go to place va a esa foto', async () => {
    const { built, host, s } = await app('s027');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    // La tercera de la tira (la primera del scouting técnico).
    click(header(host)!.querySelectorAll('.lh-strip .lh-fig')[2]);
    await until(() => document.querySelector('.carrete-count'), 'el carrete');
    expect(document.querySelector('.carrete-count')!.textContent).toBe('3 / 18');
    expect(document.querySelector('.carrete-origin-from')!.textContent).toBe('From Tech scout 06/01');
    // El título de la página dice lo mismo que el rótulo: sin tooltip que lo repita.
    expect(document.querySelector('.carrete-origin-from')!.getAttribute('data-tip')).toBeNull();
    // Siguiente: pasa del scouting al día 59 sin salir del carrete.
    const next = () => act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Next"]')!.click());
    next();
    next();
    next();
    await wait();
    expect(document.querySelector('.carrete-count')!.textContent).toBe('6 / 18');
    expect(document.querySelector('.carrete-origin-from')!.textContent).toBe('From Día 59 · Escena 105_027b');
    expect(document.querySelector('.carrete-origin-from')!.getAttribute('data-tip')).toBe('2026-02-19 | Día 59 | CEMPRO');
    // Go to place: cierra y va al bloque de esa foto en el día 59 (solo ese bloque).
    const spy = vi.spyOn(searchSession(s), 'requestResult');
    click(document.querySelector('.carrete-origin-go'));
    await until(() => !document.querySelector('.carrete'), 'el carrete cerrado');
    await until(() => spy.mock.calls.length > 0, 'el pedido de ir a la foto');
    const req = spy.mock.calls[0][0];
    expect(req.pageId).toBe(built.ids.d59);
    expect(req.place).toEqual({ endBlockId: undefined });
    expect(location.pathname).toBe(pagePath(built.ids.d59));
  });

  it('locación y día: sus fuentes, en el orden de la maqueta', async () => {
    const { built, host } = await app('cempro');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    click(header(host)!.querySelector('.lh-gal-toggle'));
    expect(segs(header(host)!)).toEqual(['All14', 'Tech scout 06/015', 'Día 597', 'Día 602']);
    await go(built, 'd59');
    await until(() => header(host)?.querySelector('.lh-badge')?.textContent === 'Shoot day', 'el día');
    await until(() => header(host)?.querySelector('.lh-gal-toggle'), 'las fotos del día');
    click(header(host)!.querySelector('.lh-gal-toggle'));
    expect(segs(header(host)!)).toEqual(['All7', '105_027b5', 'Plates furgoneta2']);
  });
});

describe('ronda de corrección (auditoría de E8)', () => {
  it('B1: Go to place lleva a ESA foto aunque comparta párrafo con otras, y la resalta sola; una foto-bloque, su bloque', async () => {
    const { d, built, host } = await app('s027');
    // El Día 70 como los reportes de Coda: ocho fotos en un mismo párrafo.
    const ocho = await Promise.all(Array.from({ length: 8 }, () => fakePhoto()));
    await writeBlocks(d, built.ids.d70, [
      { h: 1, text: 'Escena 105_027A + 029B' },
      { p: 'Interior de la furgoneta en estudio.' },
      { inline: ['Fotos de monitor: ', ...ocho.map((photo) => ({ photo }))] },
    ]);
    await until(() => header(host)?.textContent?.includes('Live') && header(host)!.querySelector('.lh-gal-toggle')?.textContent?.includes('All 22'), 'la galería con las ocho');
    const spy = vi.spyOn(Element.prototype, 'scrollIntoView');
    // La sexta del párrafo: el carrete la sigue a ella por su id.
    const target = ocho[5];
    click(header(host)!.querySelector('.lh-strip .lh-fig'));
    await until(() => document.querySelector('.carrete-count'), 'el carrete');
    const label = () => document.querySelector('.carrete-origin-from')!.textContent;
    // Fuentes: Breakdown 2, Tech scout 3, Día 59 5, y el Día 70 empieza en la 11.
    for (let i = 0; i < 10 + 5; i++) act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Next"]')!.click());
    await wait();
    expect(document.querySelector('.carrete-count')!.textContent).toBe('16 / 22');
    expect(label()).toBe('From Día 70 · Escena 105_027A + 029B');
    click(document.querySelector('.carrete-origin-go'));
    await until(() => !document.querySelector('.carrete'), 'el carrete cerrado');
    expect(location.pathname).toBe(pagePath(built.ids.d70));
    const sel = `.sd-photo[data-url="sdmedia://${target}"]`;
    await until(() => host.querySelector(`${sel}.rel-flash-photo`), 'la foto resaltada');
    // Solo esa foto: ni el párrafo ni las otras.
    expect(host.querySelectorAll('.rel-flash-photo').length).toBe(1);
    expect(host.querySelector('.place-flash')).toBeNull();
    expect(host.querySelectorAll('.bn-block-outer.rel-flash').length).toBe(0);
    // La vista fue a la foto, no al párrafo.
    expect(spy.mock.contexts.some((el) => (el as Element).matches?.(sel))).toBe(true);
    // Una foto que es un bloque propio (Día 59): su bloque, como antes.
    spy.mockClear();
    await go(built, 's027');
    await until(() => header(host)?.querySelector('.lh-strip .lh-fig'), 'la cabecera otra vez');
    click(header(host)!.querySelectorAll('.lh-strip .lh-fig')[5]);
    await until(() => document.querySelector('.carrete-count'), 'el carrete otra vez');
    expect(label()).toBe('From Día 59 · Escena 105_027b');
    click(document.querySelector('.carrete-origin-go'));
    await until(() => !document.querySelector('.carrete'), 'el carrete cerrado otra vez');
    await until(() => host.querySelectorAll('.bn-block-outer.rel-flash').length > 0, 'el bloque resaltado');
    expect(host.querySelectorAll('.bn-block-outer.rel-flash').length).toBe(1);
    expect(host.querySelector('.bn-block-outer.rel-flash img, .bn-block-outer.rel-flash [data-url]')).not.toBeNull();
    expect(host.querySelectorAll('.rel-flash-photo').length).toBe(0);
  });

  it('B1: «Go to the photos» de una fuente de página entera (un día de la locación) va a su primera foto', async () => {
    const { d, built, host } = await app('cempro');
    const fotos = await Promise.all(Array.from({ length: 6 }, () => fakePhoto()));
    await writeBlocks(d, built.ids.d60, [
      { h: 1, text: 'Escena 105_029a' },
      { p: 'Primer plano del fugitivo.' },
      { inline: ['Monitor: ', ...fotos.map((photo) => ({ photo }))] },
    ]);
    await until(() => header(host)?.querySelector('.lh-gal-toggle')?.textContent?.includes('All 18'), 'la galería nueva');
    click(header(host)!.querySelector('.lh-gal-toggle'));
    click(byText(header(host)!, '.lh-seg button', 'Día 60'));
    expect(header(host)!.querySelector('.lh-gal-go .lh-sec')!.textContent).toBe('Go to the photos');
    click(header(host)!.querySelector('.lh-gal-go .lh-sec'));
    expect(location.pathname).toBe(pagePath(built.ids.d60));
    await until(() => host.querySelector(`.sd-photo[data-url="sdmedia://${fotos[0]}"].rel-flash-photo`), 'la primera foto resaltada');
  });
});

describe('traer los planos a la página de la escena (D785)', () => {
  it('cada ficha entra como un plano debajo de «Shots», va a la papelera con su puntero, y un link a ella abre el plano', async () => {
    const { d, built, host, s } = await app('s027', true);
    // Las fichas no están compartidas aparte (sin link público propio).
    (s.client as unknown as { rpc: unknown }).rpc = vi.fn(async () => ({ data: null, error: null, status: 200 }));
    await until(() => header(host)?.querySelector('.lh-fold'), 'el renglón de las fichas');
    const cards = [built.ids.s027_010, built.ids.s027_020];
    click(byText(header(host)!.querySelector('.lh-fold')!, 'button', 'Bring them into'));
    click(byText(header(host)!.querySelector('.lh-fold')!, 'button', 'Bring them in'));
    await until(() => cards.every((id) => d.tree.isTrashed(id)), 'las fichas en la papelera', 1500);
    await until(() => !header(host)?.querySelector('.lh-fold'), 'sin el renglón de las fichas');
    // La escena: «Shots» (título 1) y un título 2 por plano, con lo de cada ficha debajo, en el orden del árbol.
    const doc = await d.docs.open(built.ids.s027);
    const units = (await import('../search/extract')).unitsFromYDoc(doc).map((u) => u.text);
    d.docs.close(built.ids.s027);
    const at = (text: string) => units.findIndex((u) => u.includes(text));
    expect(at('Shots')).toBeGreaterThanOrEqual(0);
    expect(at('PRUEBA_105_027_010')).toBeGreaterThan(at('Shots'));
    expect(at('PRUEBA_105_027_020')).toBeGreaterThan(at('PRUEBA_105_027_010'));
    expect(units.join(' ')).toContain('El fugitivo va acostado atrás');
    // Cada ficha con su puntero al plano; la cabecera sigue con 2 planos y la pregunta dice de cuál es.
    for (const id of cards) {
      const p = d.tree.get(id)!.settings!.merged!;
      expect(p.into).toBe(built.ids.s027);
      expect(typeof p.block).toBe('string');
    }
    await until(() => header(host)?.querySelector('.lh-meta')?.textContent?.includes('2 shots'), 'los planos adentro');
    await until(() => header(host)?.querySelector('.ss-row[data-row="question"]')?.textContent?.includes('in 2 cards'), 'la pregunta de los planos');
    // Un link a la ficha (de otra página, de antes) lleva a la escena, al plano.
    const spy = vi.spyOn(searchSession(s), 'requestResult');
    await go(built, 's027_020');
    await until(() => location.pathname === pagePath(built.ids.s027), 'la escena');
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ pageId: built.ids.s027, blockId: d.tree.get(built.ids.s027_020)!.settings!.merged!.block }));
    // Desde la papelera (`?stay`) se abre la ficha misma, sin ir al plano.
    act(() => navigate(`${pagePath(built.ids.s027_020)}?stay`));
    await wait();
    await wait();
    expect(location.pathname).toBe(pagePath(built.ids.s027_020));
  });
});

describe('New set en la cabecera de una locación (D818)', () => {
  it('pide el nombre y crea la página del decorado adentro de la locación, marcada; aparece en el renglón Sets', async () => {
    // Con equipo, los permisos se conocen: el dueño ve el proyecto entero (sin eso, el botón no está: G1).
    const { d, built, host } = await app('cempro', true);
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    await act(() => d.engine.syncNow());
    const button = () => header(host)!.querySelector<HTMLButtonElement>('button[data-tour="location-new-set"]');
    await until(() => button() && !button()!.disabled, 'el botón New set');
    expect(button()!.textContent).toBe('New set');
    expect(button()!.dataset.tip).toBe("Creates the set's page inside this location");
    click(button());
    const input = header(host)!.querySelector<HTMLInputElement>('form[data-tour="location-new-set"] input')!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    act(() => {
      setter.call(input, 'Banquina | Noche');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    act(() => input.form!.requestSubmit());
    const created = () => d.tree.children(built.ids.cempro).find((r) => r.title === 'Banquina | Noche');
    await until(created, 'la página del decorado');
    expect(created()!.settings?.entity).toEqual({ kind: 'set' });
    await until(() => byText(header(host)!, '.lh-chip.set', 'Banquina | Noche'), 'el decorado en Sets');
    // Se cierra el campo y vuelve el botón.
    await until(() => button(), 'el botón otra vez');
  });

  it('sin saber si la persona ve el proyecto entero (permisos desconocidos), no se ofrece', async () => {
    const { host } = await app('cempro');
    await until(() => header(host)?.textContent?.includes('Live'), 'la cabecera');
    await wait(100);
    expect(header(host)!.querySelector('[data-tour="location-new-set"]')).toBeNull();
  });
});
