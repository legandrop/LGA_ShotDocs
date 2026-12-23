import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProjectIndex } from '../search/projectIndex';
import { Permissions } from '../sync/access';
import type { SceneLink } from '../sync/remote';
import { sceneLinksDigest } from '../sync/sceneLinks';
import { SCENE_LINK_MUTANTS, type Device, type SceneLinkMutant } from '../sync/testing';
import { PageTree, SECTION_READ_ONLY } from '../sync/tree';
import type { PageSettings } from '../sync/types';
import { sceneLinksPublisher } from '../ui/sceneLinksUi';
import { registerProject } from './register';
import { deviceOf, readRelations, VENDOR_EMAIL, VENDOR_USER, demoWorkspace, writeBlocks, type Demo } from './sceneLinksFixture';
import { changedScenes, collectSceneLinks, linkBatches, SCENE_LINKS_EVERY_MS, SCENE_LINKS_PAUSE_MS, SceneLinksPublisher, type PublisherDeps } from './sceneLinksPublisher';
import { relationsSession, relationsStamp, type RelationsSession } from '../ui/relationsUi';

// Las secciones para quien ve un proyecto en parte y lo relacionado con las escenas de un vendor (D857,
// Docs/Doc_Compartir_Escenas.md, sección 14), con un proyecto con la forma de DEMO contra el servidor en memoria, que
// copia las reglas de 20261221120000_vendor_relacionadas.sql: cada chequeo con su mutante (sin él, la prueba tiene que
// fallar), lo que ve el vendor (secciones + relacionadas y nada más), el árbol con secciones (cuelga bien, no escribe,
// se reemplaza, se guarda) y el publicador (no publica a medias, no manda sin cambios, manda solo lo que cambió).

const devices: Device[] = [];
const sessions: RelationsSession[] = [];
afterEach(async () => {
  for (const s of sessions.splice(0)) s.dispose();
  for (const d of devices.splice(0)) {
    await d.engine.stop();
    d.docs.dispose();
    d.db.close();
    d.mediaDb.close();
    d.commentsDb?.close();
  }
});

const env = () => demoWorkspace(devices);

async function failure(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return '';
  } catch (err) {
    return err instanceof Error ? err.message : String(err);
  }
}

const settings = (s: Record<string, unknown>) => s as unknown as PageSettings;
const link = (scene: string, page: string, kind: SceneLink['kind']): SceneLink => ({ scene, page, kind });
/** Publica como la dueña, a mano. */
const pub = (w: Demo, scenes: string[], links: SceneLink[]) => w.owner.remote.setSceneLinks(w.P, scenes, links);
/** El nombre que la prueba le da a una página (`s1`, `dia1`…). */
const name = (w: Demo, id: string | null) => Object.entries(w.ids).find(([, v]) => v === id)?.[0] ?? String(id);
/** Las páginas relacionadas que ve una persona por su vendor. */
const related = (w: Demo, uid = VENDOR_USER) =>
  w.server.grants
    .filter((g) => g.user_id === uid && g.related)
    .map((g) => name(w, g.page_id))
    .sort();
/** Lo que el índice de la dueña dice hoy. */
async function collected(w: Demo) {
  const { session, src } = await readRelations(w.owner, w.P);
  sessions.push(session);
  return { session, src, ...collectSceneLinks(src, w.owner.tree) };
}
/** El árbol de un dispositivo como se ve en la barra: con sangría, y `[S]` en las secciones. */
function shape(d: Device, projectId: string): string[] {
  const walk = (id: string | null, depth: number): string[] =>
    (id ? d.tree.children(id) : d.tree.roots(projectId)).flatMap((p) => [`${'  '.repeat(depth)}${p.skeleton ? '[S] ' : ''}${p.title}`, ...walk(p.id, depth + 1)]);
  return walk(null, 0);
}

type Check = { run: (w: Demo) => Promise<boolean>; also?: SceneLinkMutant[] };

const CHECKS: Record<SceneLinkMutant, Check> = {
  publishGuest: {
    run: async (w) => {
      w.server.addMember('gina', 'guest', 'gina@test');
      w.server.grant('gina', { projectId: w.P }, 'edit_pages');
      return (await failure(w.as('gina').setSceneLinks(w.P, [w.ids.s1], []))) === 'forbidden';
    },
  },
  publishLevel: { run: async (w) => (await failure(w.as('vito').setSceneLinks(w.P, [w.ids.s1], []))) === 'forbidden' },
  caps: {
    run: async (w) => (await failure(pub(w, Array.from({ length: 301 }, () => crypto.randomUUID()), []))) === 'too_many',
  },
  cleanOff: {
    run: async (w) => {
      w.server.settings = { ...w.server.settings!, cleanMinVersion: null };
      return (await failure(pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.dia1, 'day')]))) === 'clean_off' && w.server.sceneLinks.length === 0;
    },
  },
  linkInScenes: {
    run: async (w) => (await failure(pub(w, [w.ids.s1], [link(w.ids.s2, w.ids.plan, 'plan')]))) === 'invalid' && w.server.sceneLinks.length === 0,
  },
  linkScene: {
    // Una página que no es escena en la lista: se acepta solo para borrar; su relación se descarta.
    run: async (w) => (await pub(w, [w.ids.bar], [link(w.ids.bar, w.ids.dia1, 'day')])).skipped === 1 && w.server.sceneLinks.length === 0,
  },
  linkProject: {
    run: async (w) => {
      const t = w.owner.tree;
      const other = await t.createProject('Otro');
      const folder = await t.create(null, 'Locaciones', other);
      await t.setPatch(folder, { settings: settings({ holds: 'location' }) });
      const far = await t.create(folder, 'Lejos', other);
      await w.owner.engine.syncNow();
      return (await pub(w, [w.ids.s1], [link(w.ids.s1, far, 'location')])).skipped === 1 && w.server.sceneLinks.length === 0;
    },
  },
  linkAlive: {
    run: async (w) => {
      await w.owner.tree.trash(w.ids.bar);
      await w.owner.engine.syncNow();
      return (await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.bar, 'location')])).skipped === 1 && w.server.sceneLinks.length === 0;
    },
  },
  // Una escena no tiene ninguno de los seis tipos: sin este chequeo la frena igual el del tipo.
  linkNotScene: { run: async (w) => (await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.s2, 'day')])).skipped === 1, also: ['linkKind'] },
  linkNotFolder: {
    run: async (w) => {
      // Una carpeta adentro de la carpeta de locaciones: por su carpeta sería una locación, pero es carpeta.
      const zona = await w.owner.tree.create(w.ids.locaciones, 'Zona sur', w.P);
      await w.owner.tree.setPatch(zona, { settings: settings({ holds: 'location' }) });
      await w.owner.engine.syncNow();
      return (await pub(w, [w.ids.s1], [link(w.ids.s1, zona, 'location')])).skipped === 1 && w.server.sceneLinks.length === 0;
    },
  },
  linkKind: { run: async (w) => (await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.bar, 'set')])).skipped === 1 && w.server.sceneLinks.length === 0 },
  replaceScoped: {
    run: async (w) => {
      await pub(w, [w.ids.s1, w.ids.s4], [link(w.ids.s1, w.ids.dia1, 'day'), link(w.ids.s4, w.ids.dia2, 'day')]);
      const r = await pub(w, [w.ids.s1], []);
      return r.removed === 1 && w.server.sceneLinks.map((l) => name(w, l.page_id)).join() === 'dia2';
    },
  },
  resync: {
    run: async (w) => {
      await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.dia1, 'day')]);
      return related(w).join() === 'dia1';
    },
  },
  relatedLevel: {
    run: async (w) => {
      await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.dia1, 'day')]);
      // El vendor tiene Comentar sobre sus escenas; lo relacionado, siempre Ver.
      const level = (id: string) => w.server.grants.find((g) => g.user_id === VENDOR_USER && g.page_id === id)?.level;
      return level(w.ids.s1) === 'comment' && level(w.ids.dia1) === 'view';
    },
  },
  relatedAlready: {
    run: async (w) => {
      // Vito ya ve el proyecto entero con Ver: entra al vendor y no recibe nada relacionado.
      await w.owner.remote.saveSceneVendors(w.P, [{ op: 'update', id: w.norte, add_emails: ['vito@test'] }]);
      await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.dia1, 'day')]);
      return related(w, 'vito').length === 0 && related(w).join() === 'dia1';
    },
  },
  relatedScenes: {
    run: async (w) => {
      // La escena 4 no es del vendor: lo suyo no se le da.
      await pub(w, [w.ids.s1, w.ids.s4], [link(w.ids.s1, w.ids.dia1, 'day'), link(w.ids.s4, w.ids.dia2, 'day'), link(w.ids.s4, w.ids.prueba, 'test')]);
      return related(w).join() === 'dia1';
    },
  },
  relatedRemove: {
    run: async (w) => {
      await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.dia1, 'day'), link(w.ids.s1, w.ids.bar, 'location')]);
      await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.bar, 'location')]);
      return related(w).join() === 'bar';
    },
  },
  relatedAccept: {
    run: async (w) => {
      await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.dia1, 'day')]);
      await w.owner.remote.saveSceneVendors(w.P, [{ op: 'update', id: w.norte, add_emails: ['nico@vendor.test'] }]);
      // Todavía no entró: nada. Al aceptar, sus escenas y lo relacionado de ese momento.
      if (w.server.grants.some((g) => g.user_id === 'nico')) return false;
      await w.as('nico', 'nico@vendor.test').acceptInvitations();
      return related(w, 'nico').join() === 'dia1' && w.server.grants.some((g) => g.user_id === 'nico' && g.page_id === w.ids.s1 && !g.related);
    },
  },
  relatedOwnPage: {
    run: async (w) => {
      await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.bar, 'location'), link(w.ids.s1, w.ids.dia1, 'day')]);
      // Un decorado ajeno adentro de la locación relacionada, y un día de nadie movido adentro del día relacionado.
      const ajeno = await w.owner.tree.create(w.ids.bar, 'INT. COCINA', w.P);
      await w.owner.tree.move(w.ids.dia2, w.ids.dia1);
      await w.owner.engine.syncNow();
      const level = (id: string) => w.server.pageLevel(VENDOR_USER, id);
      return level(w.ids.bar) === 1 && level(w.ids.dia1) === 1 && level(ajeno) === 0 && level(w.ids.dia2) === 0;
    },
  },
  relatedTrash: {
    run: async (w) => {
      await pub(w, [w.ids.s1, w.ids.s2], [link(w.ids.s1, w.ids.dia1, 'day'), link(w.ids.s2, w.ids.plan, 'plan')]);
      await w.owner.tree.trash(w.ids.s1);
      await w.owner.engine.syncNow();
      // En ese mismo cambio: el día ya no se ve, y la ventana cuenta lo que el vendor ve de verdad.
      const count = async () => (await w.owner.remote.sceneVendorsList(w.P)).vendors.find((v) => v.id === w.norte)?.related;
      if (related(w).join() !== 'plan' || (await count()) !== 1) return false;
      await w.owner.tree.restore(w.ids.s1);
      await w.owner.engine.syncNow();
      return related(w).join() === 'dia1,plan' && (await count()) === 2;
    },
  },
  sharesSkipRelated: {
    run: async (w) => {
      await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.dia1, 'day')]);
      const rows = await w.owner.remote.projectPageShares(w.P);
      return rows.some((r) => r.page_id === w.ids.s1) && !rows.some((r) => r.page_id === w.ids.dia1);
    },
  },
  skeletonAncestors: {
    // Solo lo de arriba de sus escenas: ni la carpeta de locaciones (hermana) ni las demás secciones del proyecto.
    run: async (w) =>
      (await w.as(VENDOR_USER, VENDOR_EMAIL).fetchSkeleton(w.P))
        .map((r) => name(w, r.id))
        .sort()
        .join() === 'escenas,pre',
  },
  skeletonUnseen: {
    // La ficha cuelga de la escena 1, que ella ve: la escena no es una sección.
    run: async (w) => !(await w.as(VENDOR_USER, VENDOR_EMAIL).fetchSkeleton(w.P)).some((r) => r.id === w.ids.s1),
  },
  skeletonSettings: {
    run: async (w) => {
      await w.owner.tree.setSetting(w.ids.escenas, 'split', false);
      await w.owner.tree.setSetting(w.ids.escenas, 'format', { size: 'a4' });
      await w.owner.engine.syncNow();
      const row = (await w.as(VENDOR_USER, VENDOR_EMAIL).fetchSkeleton(w.P)).find((r) => r.id === w.ids.escenas)!;
      return Object.keys(row.settings).join() === 'holds' && row.title === '1.1 | Escenas';
    },
  },
  readWho: {
    run: async (w) => {
      await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.dia1, 'day')]);
      const vito = w.as('vito');
      return (await vito.sceneLinksDigest(w.P)) === null && (await failure(vito.sceneLinksList(w.P))) === 'forbidden';
    },
  },
};

describe('secciones y relacionadas: las reglas del servidor en memoria', () => {
  it.each(SCENE_LINK_MUTANTS.map((m) => [m] as const))('el chequeo «%s» se mantiene, y sin él hay una fuga (mutante)', async (which) => {
    const check = CHECKS[which];
    expect(await check.run(await env())).toBe(true);
    const w = await env();
    for (const m of [which, ...(check.also ?? [])]) w.server.sceneLinkMutants.add(m);
    expect(await check.run(w)).toBe(false);
  });

  it('la huella es la de la base: el md5 de las líneas en orden, y el del texto vacío sin relaciones', async () => {
    const w = await env();
    expect(await w.owner.remote.sceneLinksDigest(w.P)).toBe('d41d8cd98f00b204e9800998ecf8427e');
    const links = [link(w.ids.s2, w.ids.plan, 'plan'), link(w.ids.s1, w.ids.dia1, 'day')];
    await pub(w, [w.ids.s1, w.ids.s2], links);
    expect(await w.owner.remote.sceneLinksDigest(w.P)).toBe(sceneLinksDigest(links));
    expect(sceneLinksDigest(links)).toBe(sceneLinksDigest([...links].reverse()));
    // Un texto conocido, para que la huella no dependa de esta implementación: md5('a|b|day\nc|d|set').
    expect(sceneLinksDigest([link('c', 'd', 'set'), link('a', 'b', 'day')])).toBe(createHash('md5').update('a|b|day\nc|d|set').digest('hex'));
    // Una página bajo una carpeta de reportes vale como día o como plan: se guarda el que manda la app.
    expect((await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.dia1, 'plan')])).skipped).toBe(0);
    expect(w.server.sceneLinks.find((l) => l.scene_id === w.ids.s1)?.kind).toBe('plan');
  });

  it('`scene_vendors_list` dice cuántas páginas relacionadas ve cada vendor, sin contarlas como escenas', async () => {
    const w = await env();
    const { scenes, links } = await collected(w);
    await pub(w, scenes, links);
    const list = await w.owner.remote.sceneVendorsList(w.P);
    expect(list.vendors.map((v) => [v.name, v.scenes.length, v.related])).toEqual([['Norte', 3, 5]]);
    // Lo relacionado se ve en la marca del árbol (son permisos de afuera), no entre lo que ven «sin vendor».
    expect((await w.owner.remote.pagesWithOutsideReaders(w.P)).has(w.ids.dia1)).toBe(true);
    expect(list.others.has(w.ids.dia1)).toBe(false);
  });
});

describe('lo que ve un vendor: secciones, sus escenas y lo relacionado, y nada más', () => {
  it('ve cada sección con lo suyo, ninguna vacía, y no una hermana ni el contenido de una carpeta', async () => {
    const w = await env();
    const { scenes, links } = await collected(w);
    expect(links.map((l) => `${name(w, l.scene)}→${name(w, l.page)}:${l.kind}`).sort()).toEqual([
      's1→bar:location',
      's1→dia1:day',
      's1→plan:plan',
      's1→scoutBar:scouting',
      's1→setBar:set',
      's2→plan:plan',
      's4→dia1:day',
      's4→dia2:day',
      's4→plaza:location',
      's4→prueba:test',
      's4→scoutPlaza:scouting',
    ]);
    // La página de referencia nombra la escena 1, pero no es de ningún tipo: no se publica.
    expect(links.some((l) => l.page === w.ids.ref)).toBe(false);
    expect(await pub(w, scenes, links)).toEqual({ added: 11, removed: 0, skipped: 0 });

    const nora = await deviceOf(w.server, VENDOR_USER, VENDOR_EMAIL, devices);
    expect(shape(nora, w.P)).toEqual([
      '[S] 1 | Preproducción',
      '  [S] 1.1 | Escenas',
      '    101_001 | El bar',
      '      DEMO_101_001_010',
      '    101_002 | La calle',
      '    101_003 | El auto',
      '  [S] 1.2 | Locaciones',
      '    Bar Británico',
      '  [S] 1.3 | Decorados',
      '    INT. BAR',
      '[S] 2 | Scouting Reports',
      '  2026-02-10 | Scouting bar',
      '[S] 4 | Rodaje',
      '  [S] Planes por locación',
      '    Plan del bar',
      '  [S] Semana 01 | 2026-03-02',
      '    2026-03-02 | Día 1',
    ]);
    // Lo que la base le manda como páginas: sus escenas, la ficha y lo relacionado. Ninguna sección, ninguna hermana.
    const rows = (await nora.remote.fetchTree([w.P])).map((r) => name(w, r.id)).sort();
    expect(rows).toEqual(['bar', 'dia1', 'ficha', 'plan', 's1', 's2', 's3', 'scoutBar', 'setBar']);
    // El contenido de una sección sigue cerrado; el de una relacionada, no. Y ve la página entera del día (D857).
    expect(await failure(nora.remote.pullUpdates(w.ids.escenas, 0, 10))).toBe('page_not_found');
    expect(await failure(nora.remote.pullUpdates(w.ids.dia2, 0, 10))).toBe('page_not_found');
    expect(await failure(nora.remote.pullUpdates(w.ids.dia1, 0, 10))).toBe('');
    expect(w.server.pageLevel(VENDOR_USER, w.ids.s1)).toBe(2);
    expect(w.server.pageLevel(VENDOR_USER, w.ids.dia1)).toBe(1);
    expect(w.server.pageLevel(VENDOR_USER, w.ids.semana)).toBe(0);
    // La dueña ve el proyecto entero: para ella no hay secciones.
    expect(w.owner.tree.sections(w.P)).toEqual([]);
  });

  it('una página relacionada se ve sola: ni un decorado ajeno de adentro, ni lo que se crea o se mueve adentro', async () => {
    const w = await env();
    const t = w.owner.tree;
    // Como en los proyectos reales: los decorados cuelgan de su locación.
    const cocina = await t.create(w.ids.bar, 'INT. COCINA', w.P);
    await t.setPatch(cocina, { settings: settings({ entity: { kind: 'set' } }) });
    const fuente = await t.create(w.ids.plaza, 'EXT. FUENTE', w.P);
    await t.setPatch(fuente, { settings: settings({ entity: { kind: 'set' } }) });
    await w.owner.engine.syncNow();
    // La escena 1 es del bar (la locación) y de la fuente (un decorado de una locación que no es suya).
    expect(await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.bar, 'location'), link(w.ids.s1, fuente, 'set'), link(w.ids.s1, w.ids.dia1, 'day')])).toMatchObject({ added: 3, skipped: 0 });
    const nora = await deviceOf(w.server, VENDOR_USER, VENDOR_EMAIL, devices);
    const locs = () => {
      const all = shape(nora, w.P);
      const from = all.indexOf('  [S] 1.2 | Locaciones');
      const to = all.findIndex((line, i) => i > from && !line.startsWith('    '));
      return all.slice(from, to < 0 ? undefined : to);
    };
    // El bar, sin la cocina; y la plaza como sección (solo el título), con la fuente adentro.
    expect(locs()).toEqual(['  [S] 1.2 | Locaciones', '    Bar Británico', '    [S] Plaza Dorrego', '      EXT. FUENTE']);
    expect(nora.tree.children(w.ids.bar)).toEqual([]);
    expect(w.server.pageLevel(VENDOR_USER, cocina)).toBe(0);
    expect(w.server.pageLevel(VENDOR_USER, w.ids.plaza)).toBe(0);
    expect(await failure(nora.remote.pullUpdates(cocina, 0, 10))).toBe('page_not_found');
    expect(await failure(nora.remote.pullUpdates(w.ids.plaza, 0, 10))).toBe('page_not_found');
    expect(await failure(nora.remote.pullUpdates(fuente, 0, 10))).toBe('');
    // Algo creado adentro del día relacionado y algo movido adentro del bar: no se ven, ni su contenido.
    const nota = await t.create(w.ids.dia1, 'Nota interna', w.P);
    await t.move(w.ids.scoutPlaza, w.ids.bar);
    await w.owner.engine.syncNow();
    await nora.engine.syncNow();
    expect(locs()).toEqual(['  [S] 1.2 | Locaciones', '    Bar Británico', '    [S] Plaza Dorrego', '      EXT. FUENTE']);
    expect(nora.tree.get(nota)).toBeUndefined();
    expect(nora.tree.get(w.ids.scoutPlaza)).toBeUndefined();
    expect(await failure(nora.remote.pullUpdates(nota, 0, 10))).toBe('page_not_found');
    expect(await failure(nora.remote.pullUpdates(w.ids.scoutPlaza, 0, 10))).toBe('page_not_found');
    // Quien comparte una página de adentro no ve al vendor como si la heredara.
    expect((await w.owner.remote.listAccess({ pageId: cocina })).some((r) => r.user_id === VENDOR_USER)).toBe(false);
    expect((await w.owner.remote.listAccess({ pageId: w.ids.bar })).some((r) => r.user_id === VENDOR_USER)).toBe(true);
  });

  it('la base acepta como relacionada una página con una escena adentro: se ve ella sola, no la escena', async () => {
    const w = await env();
    const inside = await w.owner.tree.create(w.ids.plan, '101_009 | Adentro', w.P);
    await w.owner.tree.setPatch(inside, { settings: settings({ entity: { kind: 'scene', code: '101_009' } }) });
    await w.owner.engine.syncNow();
    expect(await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.plan, 'plan')])).toMatchObject({ added: 1, skipped: 0 });
    expect(related(w)).toEqual(['plan']);
    expect(w.server.pageLevel(VENDOR_USER, w.ids.plan)).toBe(1);
    expect(w.server.pageLevel(VENDOR_USER, inside)).toBe(0);
    // Si la relacionada pasa a ser carpeta, sigue viéndose (ella sola) hasta el próximo armado, que la saca.
    await w.owner.tree.setSetting(w.ids.plan, 'holds', 'plan');
    await w.owner.engine.syncNow();
    expect(related(w)).toEqual(['plan']);
    await w.owner.remote.saveSceneVendors(w.P, [{ op: 'update', id: w.norte, remove_scenes: [w.ids.s3] }]);
    expect(related(w)).toEqual([]);
  });

  it('la escena a la papelera se lleva lo relacionado en ese cambio, y al volver lo trae', async () => {
    const w = await env();
    await pub(w, [w.ids.s1, w.ids.s2], [link(w.ids.s1, w.ids.dia1, 'day'), link(w.ids.s1, w.ids.bar, 'location'), link(w.ids.s2, w.ids.plan, 'plan')]);
    const nora = await deviceOf(w.server, VENDOR_USER, VENDOR_EMAIL, devices);
    const count = async () => (await w.owner.remote.sceneVendorsList(w.P)).vendors.find((v) => v.id === w.norte)?.related;
    expect(related(w)).toEqual(['bar', 'dia1', 'plan']);
    await w.owner.tree.trash(w.ids.s1);
    await w.owner.engine.syncNow();
    // Sin que nadie publique de nuevo: lo que la ventana cuenta es lo que el vendor ve.
    expect(related(w)).toEqual(['plan']);
    expect(await count()).toBe(1);
    await nora.engine.syncNow();
    expect(shape(nora, w.P).some((line) => line.includes('Día 1') || line.includes('Bar Británico') || line.includes('Semana'))).toBe(false);
    await w.owner.tree.restore(w.ids.s1);
    await w.owner.engine.syncNow();
    expect(related(w)).toEqual(['bar', 'dia1', 'plan']);
    expect(await count()).toBe(3);
    // Lo mismo si la que va a la papelera es una página de arriba de la escena.
    await w.owner.tree.trash(w.ids.escenas);
    await w.owner.engine.syncNow();
    expect(related(w)).toEqual([]);
    await w.owner.tree.restore(w.ids.escenas);
    await w.owner.engine.syncNow();
    expect(related(w)).toEqual(['bar', 'dia1', 'plan']);
  });

  it('sacarle una escena (o borrar el vendor) le saca lo relacionado, y la sección que queda vacía se va', async () => {
    const w = await env();
    const { scenes, links } = await collected(w);
    await pub(w, scenes, links);
    const nora = await deviceOf(w.server, VENDOR_USER, VENDOR_EMAIL, devices);
    await w.owner.remote.saveSceneVendors(w.P, [{ op: 'update', id: w.norte, remove_scenes: [w.ids.s1] }]);
    // Queda el plan, que también es de la escena 2.
    expect(related(w)).toEqual(['plan']);
    await nora.engine.syncNow();
    expect(shape(nora, w.P)).toEqual([
      '[S] 1 | Preproducción',
      '  [S] 1.1 | Escenas',
      '    101_002 | La calle',
      '    101_003 | El auto',
      '[S] 4 | Rodaje',
      '  [S] Planes por locación',
      '    Plan del bar',
    ]);
    await w.owner.remote.saveSceneVendors(w.P, [{ op: 'delete', id: w.norte }]);
    expect(w.server.grants.filter((g) => g.user_id === VENDOR_USER)).toEqual([]);
    await nora.engine.syncNow();
    expect(shape(nora, w.P)).toEqual([]);
    expect(nora.tree.sections(w.P)).toEqual([]);
  });

  it('un artista ve lo relacionado con las escenas que le repartieron, no con las del vendor entero', async () => {
    const w = await env();
    const { scenes, links } = await collected(w);
    await pub(w, scenes, links);
    w.server.addMember('arte', 'guest', 'arte@vendor.test');
    await w.as(VENDOR_USER, VENDOR_EMAIL).saveVendorTeam(
      w.P,
      [{ op: 'create', key: 'new:a', name: 'Arte', code: '', color: '#2e5a8e', level: 'view', add_scenes: [w.ids.s2], add_emails: ['arte@vendor.test'] }],
      w.norte,
    );
    expect(related(w, 'arte')).toEqual(['plan']);
    const arte = await deviceOf(w.server, 'arte', 'arte@vendor.test', devices);
    expect(shape(arte, w.P)).toEqual(['[S] 1 | Preproducción', '  [S] 1.1 | Escenas', '    101_002 | La calle', '[S] 4 | Rodaje', '  [S] Planes por locación', '    Plan del bar']);
  });

  it('el Panorama del vendor arma días, locaciones y decorados con lo suyo: el tipo sale de la sección', async () => {
    const w = await env();
    const { scenes, links } = await collected(w);
    await pub(w, scenes, links);
    const nora = await deviceOf(w.server, VENDOR_USER, VENDOR_EMAIL, devices);
    const reg = registerProject(nora.tree, w.P);
    expect(reg.scenes.map((s) => s.code)).toEqual(['101_001', '101_002', '101_003']);
    expect(reg.locations.map((l) => l.name)).toEqual(['Bar Británico']);
    expect(reg.sets.map((s) => s.name)).toEqual(['INT. BAR']);
    expect(reg.roles.get(w.ids.dia1)?.entity?.kind).toBe('day');
    expect(reg.roles.get(w.ids.plan)?.doc).toBe('plan');
    expect(reg.roles.get(w.ids.scoutBar)?.doc).toBe('scouting');
    // Una sección no tiene papel: no es una escena, ni una carpeta que la persona pueda usar.
    for (const id of [w.ids.pre, w.ids.escenas, w.ids.semana]) expect(reg.roles.has(id)).toBe(false);
    // Tampoco se busca ni se lee: el índice termina completo sin ellas.
    // Quien edita arma las copias limpias de lo que empezó a verse, y ella las baja.
    await w.owner.engine.syncNow();
    await nora.engine.syncNow();
    const { session, src } = await readRelations(nora, w.P);
    sessions.push(session);
    expect([src.snap.unread, session.index.info(w.P).missing]).toEqual([0, 0]);
    expect(src.snap.complete).toBe(true);
    expect(session.index.pagesOf(w.P).some((p) => p.skeleton)).toBe(false);
    expect(new ProjectIndex(nora.tree, nora.docs).pagesOf(w.P).map((p) => name(w, p.id))).toEqual(['s1', 'ficha', 's2', 's3', 'bar', 'setBar', 'scoutBar', 'plan', 'dia1']);
  });
});

describe('el árbol con secciones', () => {
  async function vendorDevice() {
    const w = await env();
    const { scenes, links } = await collected(w);
    await pub(w, scenes, links);
    const nora = await deviceOf(w.server, VENDOR_USER, VENDOR_EMAIL, devices);
    return { w, nora };
  }

  it('una sección nunca se escribe: ni renombrar, mover, borrar, cambiar ajustes, ni crear o mover adentro', async () => {
    const { w, nora } = await vendorDevice();
    const t = nora.tree;
    expect(t.isSection(w.ids.escenas)).toBe(true);
    expect(t.get(w.ids.escenas)).toMatchObject({ skeleton: true, title: '1.1 | Escenas', parent_id: w.ids.pre, settings: { holds: 'scene' } });
    await expect(t.rename(w.ids.escenas, 'Otra')).rejects.toThrow(SECTION_READ_ONLY);
    await expect(t.trash(w.ids.escenas)).rejects.toThrow(SECTION_READ_ONLY);
    await expect(t.restore(w.ids.escenas)).rejects.toThrow(SECTION_READ_ONLY);
    await expect(t.setSetting(w.ids.escenas, 'split', false)).rejects.toThrow(SECTION_READ_ONLY);
    await expect(t.setPatch(w.ids.escenas, { title: 'X' })).rejects.toThrow(SECTION_READ_ONLY);
    await expect(t.saveTitleDraft(w.ids.escenas, 'X')).rejects.toThrow(SECTION_READ_ONLY);
    await expect(t.move(w.ids.escenas, null)).rejects.toThrow(SECTION_READ_ONLY);
    await expect(t.create(w.ids.escenas, 'Nueva')).rejects.toThrow(SECTION_READ_ONLY);
    await expect(t.move(w.ids.s1, w.ids.locaciones)).rejects.toThrow(SECTION_READ_ONLY);
    await expect(t.setPatch(w.ids.s1, { parent_id: w.ids.locaciones })).rejects.toThrow(SECTION_READ_ONLY);
    // Nada entró a la cola de salida, ni a la copia de páginas del dispositivo, ni a lo rechazado.
    expect(t.pendingOps()).toEqual([]);
    expect(t.failedOps()).toEqual([]);
    expect(await nora.db.getAll('ops')).toEqual([]);
    expect((await nora.db.getAll('pages')).some((r) => r.id === w.ids.escenas || r.skeleton)).toBe(false);
    expect(t.onServer(w.ids.escenas)).toBe(false);
    expect(t.allRowsOf(w.P).some((r) => r.skeleton)).toBe(false);
    expect(t.projectStats(w.P).pages).toBe(9);
    // Los permisos: nada sobre una sección, tampoco sin datos de permisos.
    for (const access of [nora.access.get(), null]) {
      const perms = new Permissions(t, access, VENDOR_USER);
      expect(perms.pageLevel(w.ids.escenas)).toBe(0);
      expect(perms.canCreateIn(w.ids.escenas, w.P)).toBe(false);
      expect(perms.canMove(w.ids.s1, w.ids.locaciones)).toBe(false);
    }
    await nora.engine.syncNow();
    expect(w.server.pages.get(w.ids.escenas)?.title).toBe('1.1 | Escenas');
  });

  it('se guardan en el dispositivo: sin red, al abrir de nuevo el árbol sigue armado', async () => {
    const { w, nora } = await vendorDevice();
    const before = shape(nora, w.P);
    w.server.online = false;
    const again = new PageTree(nora.db, nora.tree.workspaceId);
    await again.load();
    expect(again.sections(w.P).map((p) => p.title).sort()).toEqual(nora.tree.sections(w.P).map((p) => p.title).sort());
    expect(again.children(w.ids.escenas).map((p) => p.title)).toEqual(['101_001 | El bar', '101_002 | La calle', '101_003 | El auto']);
    expect(again.ancestors(w.ids.dia1).map((p) => p.title)).toEqual(['4 | Rodaje', 'Semana 01 | 2026-03-02']);
    // Un ciclo sin red no las toca.
    await nora.engine.syncNow();
    expect(shape(nora, w.P)).toEqual(before);
  });

  it('se reemplazan enteras: la que deja de venir se va, y una que cambia de nombre llega cambiada', async () => {
    const { w, nora } = await vendorDevice();
    // La dueña renombra una sección, y deja solo el día y el plan como relacionados con la escena 1.
    await w.owner.tree.rename(w.ids.rodaje, '4 | Rodaje principal');
    await w.owner.engine.syncNow();
    await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.dia1, 'day'), link(w.ids.s1, w.ids.plan, 'plan')]);
    await nora.engine.syncNow();
    expect(shape(nora, w.P)).toEqual([
      '[S] 1 | Preproducción',
      '  [S] 1.1 | Escenas',
      '    101_001 | El bar',
      '      DEMO_101_001_010',
      '    101_002 | La calle',
      '    101_003 | El auto',
      '[S] 4 | Rodaje principal',
      '  [S] Planes por locación',
      '    Plan del bar',
      '  [S] Semana 01 | 2026-03-02',
      '    2026-03-02 | Día 1',
    ]);
    expect(nora.tree.skeletonOf(w.P).map((r) => name(w, r.id)).sort()).toEqual(['escenas', 'planes', 'pre', 'rodaje', 'semana']);
  });

  it('una sección que la persona pasa a ver gana la página real; y con el proyecto entero no queda ninguna', async () => {
    const { w, nora } = await vendorDevice();
    w.server.grant(VENDOR_USER, { pageId: w.ids.rodaje }, 'view');
    await nora.engine.syncNow();
    const row = nora.tree.get(w.ids.rodaje)!;
    expect(row.skeleton).toBeUndefined();
    expect(nora.tree.onServer(w.ids.rodaje)).toBe(true);
    expect(nora.tree.isSection(w.ids.semana)).toBe(false);
    expect(nora.tree.children(w.ids.semana).map((p) => p.title)).toEqual(['2026-03-02 | Día 1', '2026-03-03 | Día 2']);
    // Una lista vieja que todavía la trae como sección no pisa nada: la real manda.
    await nora.tree.setSkeletons(new Map([[w.P, [{ id: w.ids.rodaje, parent_id: null, title: 'Vieja', icon: null, sort_key: 'a0', settings: {} }]]]), [w.P]);
    expect(nora.tree.get(w.ids.rodaje)?.title).toBe('4 | Rodaje');
    expect(nora.tree.get(w.ids.rodaje)?.skeleton).toBeUndefined();
    w.server.grant(VENDOR_USER, { projectId: w.P }, 'view');
    await nora.engine.syncNow();
    expect(nora.tree.sections(w.P)).toEqual([]);
    expect(nora.tree.skeletonOf(w.P)).toEqual([]);
    expect(nora.tree.roots(w.P).map((p) => p.title)).toContain('3 | Pruebas y previs');
  });

  it('con una base anterior no se piden: la lista plana de siempre; y quien ve el proyecto entero nunca las pide', async () => {
    const w = await env();
    const { scenes, links } = await collected(w);
    await pub(w, scenes, links);
    w.server.settings = { ...w.server.settings!, schemaVersion: 32 };
    const asked = vi.spyOn(Object.getPrototypeOf(w.owner.remote) as { fetchSkeleton: (id: string) => Promise<unknown> }, 'fetchSkeleton');
    try {
      const nora = await deviceOf(w.server, VENDOR_USER, VENDOR_EMAIL, devices);
      expect(asked).not.toHaveBeenCalled();
      expect(nora.tree.sections(w.P)).toEqual([]);
      // Como antes de D857: todo lo que ve cuelga de la raíz.
      expect(nora.tree.roots(w.P).length).toBe(8);
      // La base se actualiza: con la próxima vuelta de listas llegan.
      w.server.settings = { ...w.server.settings!, schemaVersion: 33 };
      await nora.engine.syncNow();
      await nora.engine.syncNow();
      expect(nora.tree.roots(w.P).map((p) => p.title)).toEqual(['1 | Preproducción', '2 | Scouting Reports', '4 | Rodaje']);
      const calls = asked.mock.calls.length;
      expect(calls).toBeGreaterThan(0);
      await w.owner.engine.syncNow();
      const edu = await deviceOf(w.server, 'edu', 'edu@test', devices);
      await edu.engine.syncNow();
      expect(asked.mock.calls.length).toBe(calls);
    } finally {
      asked.mockRestore();
    }
  });
});

describe('el publicador de relaciones', () => {
  async function publisher(w: Demo, over: Partial<PublisherDeps> = {}) {
    const got = await collected(w);
    let src = got.src;
    let clock = 1_000_000;
    const p = new SceneLinksPublisher({
      api: w.owner.remote,
      status: () => ({ online: true, schemaVersion: 33 }),
      canPublish: () => true,
      source: () => src,
      tree: w.owner.tree,
      now: () => clock,
      log: () => undefined,
      ...over,
    });
    return {
      p,
      /** Vuelve a leer el proyecto (después de un cambio) y deja la foto nueva a la vista del publicador. */
      reread: async () => {
        await got.session.index.refresh(w.P);
        await got.session.relations.update(w.P);
        src = { ...src, snap: got.session.relations.snapshot(w.P)! };
        return src;
      },
      setSource: (next: typeof src) => (src = next),
      src: () => src,
      pass: (ms: number) => (clock += ms),
    };
  }
  const calls = (w: Demo) => w.owner.remote.setSceneLinksCalls;

  it('con el índice a medias no publica nada, ni pregunta', async () => {
    const w = await env();
    await pub(w, [w.ids.s1], [link(w.ids.s1, w.ids.dia1, 'day')]);
    const n = calls(w).length;
    const { p, src, setSource } = await publisher(w);
    const digest = vi.spyOn(w.owner.remote, 'sceneLinksDigest');
    setSource({ ...src(), snap: { ...src().snap, complete: false, unread: 3 } });
    expect(await p.run(w.P)).toBe('incomplete');
    expect(await p.run(w.P, { force: true })).toBe('incomplete');
    expect(digest).not.toHaveBeenCalled();
    expect(calls(w).length).toBe(n);
    expect(related(w)).toEqual(['dia1']);
    // Sin ninguna escena a la vista y con relaciones en la base, tampoco borra todo.
    const empty = { ...src().snap, complete: true, registration: { ...src().snap.registration, scenes: [], duplicates: [] } };
    setSource({ ...src(), snap: empty });
    expect(await p.run(w.P, { force: true })).toBe('incomplete');
    expect(calls(w).length).toBe(n);
    expect(w.server.sceneLinks.length).toBe(1);
  });

  it('publica una vez, no manda nada sin cambios, y espera 10 minutos entre una comparación y otra', async () => {
    const w = await env();
    const { p, src, pass } = await publisher(w);
    const digest = vi.spyOn(w.owner.remote, 'sceneLinksDigest');
    expect(await p.run(w.P)).toBe('sent');
    expect(calls(w).length).toBe(1);
    expect(calls(w)[0].scenes.map((id) => name(w, id)).sort()).toEqual(['s1', 's2', 's4']);
    expect(w.server.sceneLinks.length).toBe(11);
    expect(await w.owner.remote.sceneLinksDigest(w.P)).toBe(sceneLinksDigest(collectSceneLinks(src(), w.owner.tree).links));
    expect(related(w)).toEqual(['bar', 'dia1', 'plan', 'scoutBar', 'setBar']);
    digest.mockClear();
    // Enseguida: ni pregunta.
    expect(await p.run(w.P)).toBe('wait');
    expect(digest).not.toHaveBeenCalled();
    pass(SCENE_LINKS_EVERY_MS - 1);
    expect(await p.run(w.P)).toBe('wait');
    pass(1);
    // A los 10 minutos compara la huella: igual, no manda nada (ni pide la lista).
    const list = vi.spyOn(w.owner.remote, 'sceneLinksList');
    expect(await p.run(w.P)).toBe('same');
    expect(digest).toHaveBeenCalledTimes(1);
    expect(list).not.toHaveBeenCalled();
    expect(calls(w).length).toBe(1);
    // Después de guardar en *Share scenes*: sin esperar.
    expect(await p.run(w.P, { force: true })).toBe('same');
    expect(digest).toHaveBeenCalledTimes(2);
    expect(calls(w).length).toBe(1);
  });

  it('manda solo las escenas que cambiaron', async () => {
    const w = await env();
    const { p, reread } = await publisher(w);
    expect(await p.run(w.P)).toBe('sent');
    // El día 2 pasa a nombrar también la escena 2.
    await writeBlocks(w.owner, w.ids.dia2, [{ heading: 1, text: 'Escena 101_002' }]);
    await reread();
    expect(await p.run(w.P, { force: true })).toBe('sent');
    expect(calls(w).length).toBe(2);
    expect(calls(w)[1].scenes.map((id) => name(w, id))).toEqual(['s2']);
    expect(calls(w)[1].links.map((l) => `${name(w, l.page)}:${l.kind}`).sort()).toEqual(['dia2:day', 'plan:plan']);
    expect(related(w)).toEqual(['bar', 'dia1', 'dia2', 'plan', 'scoutBar', 'setBar']);
    expect(await p.run(w.P, { force: true })).toBe('same');
    expect(calls(w).length).toBe(2);
  });

  it('lo que la base descarta tampoco se reenvía al recargar: lo ya mandado queda en el dispositivo', async () => {
    const w = await env();
    const saved = new Map<string, Record<string, string>>();
    const over: Partial<PublisherDeps> = {
      api: {
        sceneLinksDigest: (id) => w.owner.remote.sceneLinksDigest(id),
        sceneLinksList: (id) => w.owner.remote.sceneLinksList(id),
        setSceneLinks: (id, scenes, links) => w.owner.remote.setSceneLinks(id, scenes, links.filter((l) => l.page !== w.ids.plan)),
      },
      memory: { load: (id) => saved.get(id) ?? null, save: (id, marks) => void saved.set(id, marks) },
    };
    expect(await (await publisher(w, over)).p.run(w.P)).toBe('sent');
    expect(calls(w).length).toBe(1);
    expect(Object.keys(saved.get(w.P) ?? {}).length).toBeGreaterThan(0);
    // Otra sesión (la app recargada) con lo guardado: mira la lista y no manda nada.
    expect(await (await publisher(w, over)).p.run(w.P)).toBe('same');
    expect(calls(w).length).toBe(1);
    // Sin lo guardado, manda una vez más (lo de antes).
    expect(await (await publisher(w, { ...over, memory: undefined })).p.run(w.P)).toBe('sent');
    expect(calls(w).length).toBe(2);
    // Una marca guardada que ya no coincide con lo de ahora no frena el envío.
    const stale = Object.fromEntries(Object.keys(saved.get(w.P)!).map((k) => [k, 'otra']));
    expect(await (await publisher(w, { ...over, memory: { load: () => stale, save: () => undefined } })).p.run(w.P)).toBe('sent');
  });

  it('si otro dispositivo publica distinto una escena que este ya mandó, deja de mandarla por una hora', async () => {
    const w = await env();
    const { p, pass } = await publisher(w);
    expect(await p.run(w.P)).toBe('sent');
    // Otra app (con otro índice) deja la escena 2 con una relación que esta no tiene.
    const other = () => w.as('edu').setSceneLinks(w.P, [w.ids.s2], [link(w.ids.s2, w.ids.plan, 'plan'), link(w.ids.s2, w.ids.dia2, 'day')]);
    await other();
    const sentByMe = () => calls(w).length;
    expect(sentByMe()).toBe(1);
    pass(SCENE_LINKS_EVERY_MS);
    expect(await p.run(w.P)).toBe('same');
    pass(SCENE_LINKS_EVERY_MS);
    expect(await p.run(w.P)).toBe('same');
    expect(sentByMe()).toBe(1);
    expect(w.server.sceneLinks.some((l) => l.scene_id === w.ids.s2 && l.page_id === w.ids.dia2)).toBe(true);
    // Pasada la hora, la manda una vez; y si la vuelven a pisar, otra hora.
    pass(SCENE_LINKS_PAUSE_MS);
    expect(await p.run(w.P)).toBe('sent');
    expect(sentByMe()).toBe(2);
    expect(calls(w).at(-1)!.scenes.map((id) => name(w, id))).toEqual(['s2']);
    await other();
    pass(SCENE_LINKS_EVERY_MS);
    expect(await p.run(w.P)).toBe('same');
    expect(sentByMe()).toBe(2);
  });

  it('lo que la base descarta no se reenvía cada 10 minutos', async () => {
    const w = await env();
    // Una base que descarta el plan (como si decidiera su tipo de otra forma que la app).
    const { p, pass } = await publisher(w, {
      api: {
        sceneLinksDigest: (id) => w.owner.remote.sceneLinksDigest(id),
        sceneLinksList: (id) => w.owner.remote.sceneLinksList(id),
        setSceneLinks: (id, scenes, links) => w.owner.remote.setSceneLinks(id, scenes, links.filter((l) => l.page !== w.ids.plan)),
      },
    });
    expect(await p.run(w.P)).toBe('sent');
    expect(w.server.sceneLinks.some((l) => l.page_id === w.ids.plan)).toBe(false);
    const list = vi.spyOn(w.owner.remote, 'sceneLinksList');
    pass(SCENE_LINKS_EVERY_MS);
    // La huella difiere (lo descartado), se mira la lista una vez y no hay nada que mandar.
    expect(await p.run(w.P)).toBe('same');
    expect(list).toHaveBeenCalledTimes(1);
    expect(calls(w).length).toBe(1);
    pass(SCENE_LINKS_EVERY_MS);
    // La vez siguiente, con las mismas dos huellas, ni la lista.
    expect(await p.run(w.P)).toBe('same');
    expect(list).toHaveBeenCalledTimes(1);
    expect(calls(w).length).toBe(1);
  });

  it('seguridad: nunca publica una carpeta, un grupo sin tipo, una escena ni una página con una escena adentro', async () => {
    const w = await env();
    const t = w.owner.tree;
    // Un grupo sin marca adentro de la semana, con un día adentro: el día sí, el grupo y la semana nunca.
    const bloque = await t.create(w.ids.semana, 'Bloque 2', w.P);
    const dia3 = await t.create(bloque, '2026-03-04 | Día 3', w.P);
    await writeBlocks(w.owner, dia3, [{ heading: 1, text: 'Escena 101_002' }]);
    // El grupo y las carpetas también nombran una escena en su texto.
    for (const id of [bloque, w.ids.semana, w.ids.rodaje, w.ids.locaciones, w.ids.planes]) await writeBlocks(w.owner, id, [{ text: 'Ver la Escena 101_003' }]);
    // Una escena que nombra a otra, y un scouting con una escena adentro.
    await writeBlocks(w.owner, w.ids.s2, [{ text: 'Sigue en la Escena 101_003' }]);
    const inside = await t.create(w.ids.scoutBar, '101_009 | Adentro', w.P);
    await t.setPatch(inside, { settings: settings({ entity: { kind: 'scene', code: '101_009' } }) });
    await t.setSetting(w.ids.plan, 'holds', 'plan');
    await w.owner.engine.syncNow();
    const { links } = await collected(w);
    const pages = new Set(links.map((l) => l.page));
    for (const id of [bloque, w.ids.semana, w.ids.rodaje, w.ids.locaciones, w.ids.planes, w.ids.escenas, w.ids.pre, w.ids.s2, w.ids.s3, w.ids.scoutBar, w.ids.plan, inside]) {
      expect([name(w, id), pages.has(id)]).toEqual([name(w, id), false]);
    }
    expect(links.filter((l) => l.scene === w.ids.s3)).toEqual([]);
    expect(links.some((l) => l.scene === w.ids.s2 && l.page === dia3 && l.kind === 'day')).toBe(true);
    // Todo lo que sale tiene uno de los seis tipos en la app.
    const reg = registerProject(t, w.P);
    for (const l of links) {
      const role = reg.roles.get(l.page)!;
      expect(role.entity?.kind ?? role.doc).toBe(l.kind);
    }
    // Y la base no descarta nada de lo que la app propone.
    expect((await pub(w, [...new Set(links.map((l) => l.scene))], links)).skipped).toBe(0);
  });

  it('un grupo sin marca con páginas de su mismo tipo adentro no se publica como relacionado', async () => {
    const w = await env();
    const t = w.owner.tree;
    const zona = await t.create(w.ids.locaciones, 'Zona Sur', w.P);
    const cafe = await t.create(zona, 'Café del Sur', w.P);
    await writeBlocks(w.owner, w.ids.s2, [{ text: 'Se filma en Zona Sur y en Café del Sur' }]);
    await w.owner.engine.syncNow();
    const { links } = await collected(w);
    const of = (id: string) => links.filter((l) => l.page === id).map((l) => `${name(w, l.scene)}:${l.kind}`);
    // Para la app «Zona Sur» es una locación y el café, una ficha suya; para la base, dos locaciones. No sale ninguna.
    expect(registerProject(t, w.P).roles.get(zona)?.entity?.kind).toBe('location');
    expect(of(zona)).toEqual([]);
    expect(of(cafe)).toEqual([]);
    // Una locación sin subpáginas sigue saliendo.
    expect(of(w.ids.bar)).toEqual(['s1:location']);
    // Con su marca propia deja de ser un grupo dudoso: se publica (y, por A1, se ve solo esa página).
    await t.setPatch(zona, { settings: settings({ entity: { kind: 'location' } }) });
    await w.owner.engine.syncNow();
    const again = (await collected(w)).links.filter((l) => l.page === zona).map((l) => `${name(w, l.scene)}:${l.kind}`);
    expect(again).toEqual(['s2:location']);
  });

  it('una escena que dejó de serlo pierde sus relaciones en la base', async () => {
    const w = await env();
    const { p, reread } = await publisher(w);
    expect(await p.run(w.P)).toBe('sent');
    await w.owner.tree.setSetting(w.ids.s4, 'entity', false);
    await w.owner.engine.syncNow();
    await reread();
    expect(await p.run(w.P, { force: true })).toBe('sent');
    expect(calls(w)[1].scenes.map((id) => name(w, id))).toContain('s4');
    expect(calls(w)[1].links.some((l) => l.scene === w.ids.s4)).toBe(false);
    expect(w.server.sceneLinks.some((l) => l.scene_id === w.ids.s4)).toBe(false);
  });

  it('no corre sin red, con una base anterior, con la app vieja ni para quien no edita el proyecto entero', async () => {
    const w = await env();
    const digest = vi.spyOn(w.owner.remote, 'sceneLinksDigest');
    for (const over of [
      { status: () => ({ online: false, schemaVersion: 33 }) },
      { status: () => ({ online: true, schemaVersion: 32 }) },
      { status: () => ({ online: true, schemaVersion: 33, outdated: true }) },
      { canPublish: () => false },
    ] satisfies Partial<PublisherDeps>[]) {
      const { p } = await publisher(w, over);
      expect(await p.run(w.P, { force: true })).toBe('off');
    }
    expect(digest).not.toHaveBeenCalled();
    // Quien cree que puede y la base dice que no: nada, y no manda.
    const { p } = await publisher(w, { api: w.as('vito') });
    expect(await p.run(w.P)).toBe('denied');
    expect(calls(w).length).toBe(0);
    // Un error de la base no rompe nada: queda en el log.
    const broken = await publisher(w, {
      api: { sceneLinksDigest: async () => 'x', sceneLinksList: () => Promise.reject(new Error('boom')), setSceneLinks: (a, b, c) => w.owner.remote.setSceneLinks(a, b, c) },
    });
    expect(await broken.p.run(w.P)).toBe('error');
    expect(calls(w).length).toBe(0);
  });

  it('quién publica, con los permisos de verdad: un miembro con Editar sobre el proyecto; no quien solo ve, ni un invitado', async () => {
    const w = await env();
    const outcome = async (id: string, email: string) => {
      const d = await deviceOf(w.server, id, email, devices);
      const services = { remote: d.remote, engine: d.engine, access: d.access, tree: d.tree, user: { id, email }, docs: d.docs };
      return sceneLinksPublisher(services as unknown as Parameters<typeof sceneLinksPublisher>[0])!.run(w.P);
    };
    // Edu edita el proyecto entero: le toca (todavía sin índice leído, no publica).
    expect(await outcome('edu', 'edu@test')).toBe('incomplete');
    expect(await outcome('vito', 'vito@test')).toBe('off');
    expect(await outcome(VENDOR_USER, VENDOR_EMAIL)).toBe('off');
    w.server.addMember('gina', 'guest', 'gina@test');
    w.server.grant('gina', { projectId: w.P }, 'edit_pages');
    expect(await outcome('gina', 'gina@test')).toBe('off');
  });

  it('nunca publica con una foto vieja: tras sincronizar espera a que el índice relea lo que bajó', async () => {
    const w = await env();
    const a = w.owner;
    const services = { remote: a.remote, engine: a.engine, access: a.access, tree: a.tree, user: { id: a.remote.userId, email: 'owner@test' }, docs: a.docs, db: a.db };
    const session = relationsSession(services);
    sessions.push(session);
    const p = sceneLinksPublisher(services as unknown as Parameters<typeof sceneLinksPublisher>[0])!;
    const stamp = () => relationsStamp(a.engine.getStatus().lastSyncAt, a.tree.getRevision());
    /** Lo que hace `RelationsRunner` después de cada ciclo: abrir con la marca de ahora y esperar a que quede al día. */
    const catchUp = async () => {
      const mark = stamp();
      session.open(w.P, mark);
      await vi.waitFor(() => expect(session.caughtUp(w.P, mark)).toBe(true), { timeout: 5000 });
    };
    // Antes de que el índice lea, no publica; una vez al día, sí.
    expect(await p.run(w.P)).toBe('incomplete');
    await catchUp();
    expect(await p.run(w.P)).toBe('sent');
    const mine = calls(w).length;
    // Otro editor (Edu) nombra la escena 2 en el día 2 y su app publica esa relación.
    const edu = await deviceOf(w.server, 'edu', 'edu@test', devices);
    await writeBlocks(edu, w.ids.dia2, [{ heading: 1, text: 'Escena 101_002' }]);
    await edu.engine.syncNow();
    const theirs = await readRelations(edu, w.P);
    sessions.push(theirs.session);
    const got = collectSceneLinks(theirs.src, edu.tree);
    expect(got.links.some((l) => l.scene === w.ids.s2 && l.page === w.ids.dia2)).toBe(true);
    await edu.remote.setSceneLinks(w.P, got.scenes, got.links);
    const has = () => w.server.sceneLinks.some((l) => l.scene_id === w.ids.s2 && l.page_id === w.ids.dia2);
    expect(has()).toBe(true);
    // La dueña sincroniza con su publicador ya vencido. Su foto anterior dice «completa» y no tiene lo de Edu.
    const now = vi.spyOn(Date, 'now');
    const real = now.getMockImplementation();
    const base = Date.now();
    now.mockImplementation(() => base + SCENE_LINKS_EVERY_MS + 60_000);
    try {
      await a.engine.syncNow();
      expect(await p.run(w.P)).toBe('incomplete');
      expect(calls(w).length).toBe(mine);
      expect(has()).toBe(true);
      // Recién con el índice releído compara: ya tiene lo mismo que la base, y no manda nada.
      await catchUp();
      expect(await p.run(w.P)).toBe('same');
      expect(calls(w).length).toBe(mine);
      expect(has()).toBe(true);
      // Y con un cambio del árbol que la foto todavía no vio (la foto sigue diciendo «completa»): tampoco.
      const before = session.relations.snapshot(w.P);
      const renamed = a.tree.setPatch(w.ids.guia, { title: '0 | Guía nueva' });
      await renamed;
      if (session.relations.snapshot(w.P) === before) expect(before?.complete).toBe(true);
      expect(await p.run(w.P, { force: true })).toBe('incomplete');
      await catchUp();
      expect(await p.run(w.P, { force: true })).toBe('same');
    } finally {
      if (real) now.mockImplementation(real);
      else now.mockRestore();
    }
  });

  it('sin cambios, ponerse al día reconoce una sola vez y no avisa al árbol; las secciones iguales tampoco, con y sin secciones', async () => {
    const w = await env();
    const { scenes, links } = await collected(w);
    await pub(w, scenes, links);
    const nora = await deviceOf(w.server, VENDOR_USER, VENDOR_EMAIL, devices);
    expect(nora.tree.sections(w.P).length).toBeGreaterThan(0);
    const syncNotes: number[] = [];
    for (const d of [w.owner, nora]) {
      const session = relationsSession({ tree: d.tree, docs: d.docs, db: d.db });
      sessions.push(session);
      /** Abre con una marca y espera a que la sesión quede al día con ella y sin nada corriendo. */
      const catchUp = async (mark: string) => {
        session.open(w.P, mark);
        await vi.waitFor(() => expect(session.caughtUp(w.P, mark)).toBe(true), { timeout: 5000 });
      };
      await d.engine.syncNow();
      await catchUp('uno');
      let treeNotes = 0;
      const stop = d.tree.subscribe(() => treeNotes++);
      // Ponerse al día otra vez sin que nada haya cambiado: una pasada (la que dispara el índice al terminar de leer,
      // como siempre), no dos, y el árbol no se entera.
      const passes = session.relations.getRevision();
      await catchUp('dos');
      expect(session.relations.getRevision() - passes).toBe(1);
      expect(treeNotes).toBe(0);
      // Una sincronización sin cambios: el árbol avisa lo que avisa el motor al reemplazar su foto.
      await d.engine.syncNow();
      stop();
      syncNotes.push(treeNotes);
    }
    // Las secciones, que llegan iguales, no suman ningún aviso: quien ve en parte recibe los mismos que quien ve todo.
    expect(syncNotes[1]).toBe(syncNotes[0]);
  });

  it('las tandas respetan los topes, y qué cambió se decide por escena', () => {
    const scenes = Array.from({ length: 650 }, (_, i) => `s${String(i).padStart(4, '0')}`);
    const links = scenes.flatMap((scene) => Array.from({ length: 12 }, (_, j) => link(scene, `p${j}`, 'day')));
    const batches = linkBatches(scenes, links);
    expect(batches.map((b) => b.scenes.length)).toEqual([300, 300, 50]);
    expect(batches.every((b) => b.links.length <= 6000 && b.links.every((l) => b.scenes.includes(l.scene)))).toBe(true);
    const big = (scene: string) => Array.from({ length: 4000 }, (_, j) => link(scene, `p${j}`, 'day'));
    expect(linkBatches(['a', 'b'], [...big('a'), ...big('b')]).map((b) => b.scenes)).toEqual([['a'], ['b']]);
    const local = [link('a', 'p1', 'day'), link('a', 'p2', 'plan'), link('b', 'p1', 'day')];
    const mine = new Set(['a', 'b', 'c']);
    expect(changedScenes(local, mine, local, new Map())).toEqual([]);
    expect(changedScenes(local, mine, [link('a', 'p1', 'day'), link('b', 'p1', 'day')], new Map())).toEqual(['a']);
    // Cambió el tipo de una relación: también.
    expect(changedScenes(local, mine, [link('a', 'p1', 'plan'), link('a', 'p2', 'plan'), link('b', 'p1', 'day')], new Map())).toEqual(['a']);
    // Una escena que solo tiene la base (ya no es escena acá): se manda para borrar, una vez.
    expect(changedScenes(local, mine, [...local, link('z', 'p9', 'set')], new Map())).toEqual(['z']);
    expect(changedScenes(local, mine, [...local, link('z', 'p9', 'set')], new Map([['z', '']]))).toEqual([]);
    // Lo que la base tiene de más en una escena de acá se saca aunque ya se haya mandado lo mismo.
    expect(changedScenes(local, mine, [...local, link('b', 'p7', 'set')], new Map([['b', 'p1|day']]))).toEqual(['b']);
  });
});
