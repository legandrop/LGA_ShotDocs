// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pagePath } from '../router';
import { ServicesContext, type Services } from '../services';
import type { SupabaseRemote } from '../sync/remote';
import { MERGED_LINKS_SCHEMA_VERSION } from '../sync/remote';
import { makeDevice, type Device } from '../sync/testing';
import { settled } from '../test/settle';
import { t as tr } from '../i18n';
import { tabTitle } from '../ui/TabStrip';
import { Shell } from '../ui/Workspace';
import { legacyStorageNames, WANKA_LOCAL_KEY } from '../workspace';
import { readPointer } from './merge';
import { foldedWorkspace, readerOf, readRelations, VENDOR_EMAIL, VENDOR_USER } from './sceneLinksFixture';

// Un link a una ficha integrada en su escena (D785) para quien solo lee: la ficha está en la papelera y la base no se la
// manda. Tiene que llegar al plano adentro de la escena, igual que quien edita, si ve la escena; y si no la ve, tiene que
// ser igual a un link a una página sin acceso. Con la app de verdad (Shell) sobre el servidor en memoria.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  window.matchMedia = ((query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => undefined, removeEventListener: () => undefined,
    addListener: () => undefined, removeListener: () => undefined, dispatchEvent: () => false,
  })) as never;
  const empty = () => ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}) });
  Range.prototype.getClientRects ??= (() => []) as never;
  Range.prototype.getBoundingClientRect ??= empty as never;
  Element.prototype.scrollIntoView ??= (() => undefined) as never;
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never;
});

const roots: Root[] = [];
const devices: Device[] = [];
beforeEach(() => localStorage.clear());
afterEach(async () => {
  for (const r of roots.splice(0)) act(() => r.unmount());
  for (const d of devices.splice(0)) {
    await d.engine.stop();
    d.docs.dispose();
    d.db.close();
    d.mediaDb.close();
    d.commentsDb.close();
  }
  document.body.innerHTML = '';
  history.replaceState(null, '', '/');
});

const STORAGE = legacyStorageNames(WANKA_LOCAL_KEY);
const services = (d: Device): Services =>
  ({
    workspace: { config: { url: 'https://x.supabase.co', publishableKey: 'k', name: 'W', localKey: WANKA_LOCAL_KEY, storage: STORAGE }, client: {} },
    client: { auth: { signOut: vi.fn() } },
    user: { id: d.remote.userId, email: `${d.remote.userId}@test` },
    db: d.db, tree: d.tree, docs: d.docs, files: d.files, media: d.media, engine: d.engine, access: d.access,
    remote: d.remote as unknown as SupabaseRemote, dbName: 'test', mediaDb: d.mediaDb, comments: d.comments,
    commentsDb: d.commentsDb, sizes: d.sizes, shutdown: async () => undefined,
  }) as unknown as Services;

function mount(d: Device, start: string): HTMLElement {
  history.replaceState(null, '', start);
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<ServicesContext.Provider value={services(d)}><Shell /></ServicesContext.Provider>));
  return host;
}
const wait = (ms = 30) => act(() => settled(ms));
const until = (check: () => void) => vi.waitFor(async () => { await wait(20); check(); });
const main = (host: HTMLElement) => host.querySelector('main')?.textContent ?? '';

async function world() {
  const w = await foldedWorkspace(devices);
  const block = readPointer(w.owner.tree.get(w.ids.ficha))!.block!;
  return { ...w, block, vendor: () => readerOf(w, VENDOR_USER, VENDOR_EMAIL, devices) };
}

/** Abre la dirección de la ficha y espera el plano adentro de su escena. */
async function landsOnShot(d: Device, w: Awaited<ReturnType<typeof world>>) {
  const host = mount(d, pagePath(w.ids.ficha));
  await until(() => {
    expect(location.pathname).toBe(pagePath(w.ids.s1));
    expect(host.querySelector(`[data-id="${w.block}"]`)?.textContent).toContain('DEMO_101_001_010');
  });
  expect(main(host)).toContain('Plano del bar');
  return host;
}

describe('un link a una ficha integrada en su escena', () => {
  it('a la dueña la lleva al plano, como siempre', async () => {
    const w = await world();
    await landsOnShot(w.owner, w);
  });

  it('a un vendor que tiene la escena, también; y la ficha de la papelera no le llega', async () => {
    const w = await world();
    const reader = await w.vendor();
    expect(reader.tree.get(w.ids.bar)).toBeDefined();
    expect(reader.tree.get(w.ids.ficha)).toBeUndefined();
    await landsOnShot(reader, w);
  });

  it('con un click desde la locación', async () => {
    const w = await world();
    const reader = await w.vendor();
    const host = mount(reader, pagePath(w.ids.bar));
    await until(() => expect(host.querySelector(`main a[href*="${w.ids.ficha}"]`)).not.toBeNull());
    await act(async () => {
      host.querySelector<HTMLElement>(`main a[href*="${w.ids.ficha}"]`)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    });
    await until(() => expect(host.querySelector(`[data-id="${w.block}"]`)).not.toBeNull());
    expect(location.pathname).toBe(pagePath(w.ids.s1));
  });

  it('a un vendor que no tiene la escena no le dice nada: lo mismo que una página que no existe', async () => {
    const w = await world();
    const reader = await w.vendor();
    const seen: string[] = [];
    for (const id of [w.ids.other, crypto.randomUUID()]) {
      const host = mount(reader, pagePath(id));
      await until(() => expect(main(host)).toContain(tr('page.notFound')));
      expect(location.pathname).toBe(pagePath(id));
      seen.push(host.querySelector('main')!.innerHTML);
      act(() => roots.pop()!.unmount());
    }
    expect(seen[0]).toBe(seen[1]);
  });

  it('sin red, en una ventana nueva: con lo que guardó el dispositivo', async () => {
    const w = await world();
    const user = { id: VENDOR_USER, email: VENDOR_EMAIL };
    const name = crypto.randomUUID();
    const before = await makeDevice(w.server, name, undefined, undefined, undefined, user);
    devices.push(before);
    await before.engine.syncNow();
    await w.owner.engine.syncNow();
    await before.engine.syncNow();
    await before.engine.stop();
    w.server.online = false;
    const again = await makeDevice(w.server, name, undefined, undefined, undefined, user);
    devices.push(again);
    await again.engine.syncNow();
    expect(again.engine.getStatus().online).toBe(false);
    await landsOnShot(again, w);
    expect(again.tree.mergedLink(w.ids.other)).toBeNull();
  });
});

describe('lo que la base le cuenta a quien solo lee', () => {
  it('solo a dónde lleva lo que ve: ni títulos, ni nada de una escena que no ve, ni en la respuesta ni en el dispositivo', async () => {
    const w = await world();
    const reader = await w.vendor();
    const saved = JSON.stringify(await reader.db.get('meta', 'mergedLinks'));
    for (const text of [saved, JSON.stringify(reader.remote.mergedLinksAnswers)]) {
      expect(text).toContain(w.ids.ficha);
      for (const secret of [w.ids.other, w.ids.s4, 'DEMO_', 'title', 'parent']) expect(text).not.toContain(secret);
    }
    expect(reader.remote.mergedLinksAnswers[0].links).toEqual([{ id: w.ids.ficha, into: w.ids.s1, block: w.block }]);
    // Sin cambios, la segunda vez vuelve la firma sola.
    expect(reader.remote.mergedLinksAnswers.at(-1)).toEqual({ sig: reader.tree.mergedSig(w.P) });
  });

  it('quien edita el proyecto entero no pregunta; quien lo ve entero llega a los dos planos; un invitado que edita, también', async () => {
    const w = await world();
    const edu = await readerOf(w, 'edu', 'edu@test', devices);
    expect(edu.remote.mergedLinksAnswers).toEqual([]);
    expect(w.owner.remote.mergedLinksAnswers).toEqual([]);
    expect(edu.tree.get(w.ids.ficha)?.deleted_at).toBeTruthy();
    const vito = await readerOf(w, 'vito', 'vito@test', devices);
    expect([vito.tree.mergedLink(w.ids.ficha)?.into, vito.tree.mergedLink(w.ids.other)?.into]).toEqual([w.ids.s1, w.ids.s4]);
    w.server.addMember('ines', 'guest', 'ines@test');
    w.server.grant('ines', { projectId: w.P }, 'edit');
    const ines = await readerOf(w, 'ines', 'ines@test', devices);
    expect(ines.tree.get(w.ids.ficha)).toBeUndefined();
    expect(ines.tree.mergedLink(w.ids.ficha)?.into).toBe(w.ids.s1);
  });

  it('si deja de ver la escena, el link deja de llevar enseguida, aunque la lista guardada sea vieja', async () => {
    const w = await world();
    const reader = await w.vendor();
    expect(reader.tree.mergedLink(w.ids.ficha)).not.toBeNull();
    await w.owner.remote.saveSceneVendors(w.P, [{ op: 'update', id: w.norte, remove_scenes: [w.ids.s1] }]);
    // Baja el árbol, pero la lista no contesta.
    const ask = vi.spyOn(reader.remote, 'fetchMergedLinks').mockRejectedValue(new Error('no'));
    await reader.engine.syncNow();
    expect(reader.tree.get(w.ids.s1)).toBeUndefined();
    expect(reader.tree.mergedLink(w.ids.ficha)).toBeNull();
    expect(reader.tree.mergedLinksOf(w.P)).toEqual([]);
    ask.mockRestore();
    await reader.engine.syncNow();
    expect(JSON.stringify(await reader.db.get('meta', 'mergedLinks'))).not.toContain(w.ids.ficha);
  });

  it('una ficha restaurada, o que no lleva a ningún lado, no se manda', async () => {
    const w = await world();
    const reader = await w.vendor();
    await w.owner.tree.restore(w.ids.ficha);
    await w.owner.engine.syncNow();
    await reader.engine.syncNow();
    expect(reader.tree.mergedLink(w.ids.ficha)).toBeNull();
    // Vuelve a la vista como subpágina de su escena: manda ella.
    expect(reader.tree.get(w.ids.ficha)?.parent_id).toBe(w.ids.s1);
  });

  it('con una base anterior no se pregunta y queda como antes', async () => {
    const w = await world();
    w.server.settings = { ...w.server.settings!, schemaVersion: MERGED_LINKS_SCHEMA_VERSION - 1 };
    const reader = await w.vendor();
    expect(reader.remote.mergedLinksAnswers).toEqual([]);
    expect(reader.tree.mergedLink(w.ids.ficha)).toBeNull();
  });

  it('el link cuenta para su escena en las relaciones, como para quien edita, y un tab nuevo lleva el nombre de la escena; el otro, nada', async () => {
    const w = await world();
    const reader = await w.vendor();
    const { session, src } = await readRelations(reader, w.P);
    expect(src.snap.linkTargets.get(w.ids.ficha)).toEqual(src.snap.linkTargets.get(w.ids.s1));
    expect(src.snap.linkTargets.get(w.ids.ficha)?.kind).toBe('scene');
    expect(src.snap.linkTargets.has(w.ids.other)).toBe(false);
    session.dispose();
    const title = (id: string) => tabTitle({ path: pagePath(id), project: null } as never, reader.tree, tr as never);
    expect(title(w.ids.ficha)).toBe('101_001 | El bar');
    expect(title(w.ids.other)).toBe(title(crypto.randomUUID()));
  });
});
