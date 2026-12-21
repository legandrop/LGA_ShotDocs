import * as Y from 'yjs';
import { CONTENT_FRAGMENT } from '../sync/structure';
import { FakeRemote, FakeServer, makeDevice, type Device } from '../sync/testing';
import type { PageSettings } from '../sync/types';
import { RelationsSession } from '../ui/relationsUi';
import type { LiveSource } from './liveView';

// Un proyecto con la forma de VLLF (D857, Docs/Doc_Compartir_Escenas.md, sección 14) contra el servidor en memoria, para
// las pruebas de las secciones, lo relacionado y el publicador, y para el arnés de la barra lateral
// (`src/dev/barra-lateral.html?vendor`). Todo con el árbol, los documentos y el índice de verdad.

type Block = { text?: string; heading?: number };

function container(block: Block, i: number): Y.XmlElement {
  const el = new Y.XmlElement('blockContainer');
  el.setAttribute('id', `b${i}-${Math.random().toString(36).slice(2, 8)}`);
  const content = new Y.XmlElement(block.heading ? 'heading' : 'paragraph');
  if (block.heading) content.setAttribute('level', block.heading as never);
  const text = new Y.XmlText();
  text.insert(0, block.text ?? '');
  content.insert(0, [text]);
  el.insert(0, [content]);
  return el;
}

/** Escribe bloques al final de una página (como el editor: en su `blockGroup`). */
export async function writeBlocks(d: Pick<Device, 'docs'>, pageId: string, blocks: Block[]): Promise<void> {
  const doc = await d.docs.open(pageId);
  const fragment = doc.getXmlFragment(CONTENT_FRAGMENT);
  doc.transact(() => {
    if (fragment.length === 0) fragment.insert(0, [new Y.XmlElement('blockGroup')]);
    const group = fragment.get(0) as Y.XmlElement;
    group.insert(group.length, blocks.map(container));
  });
  d.docs.close(pageId);
  await d.docs.flush();
}

const settings = (s: Record<string, unknown>) => s as unknown as PageSettings;

/** El correo del vendor de la prueba (invitada: entra solo por su vendor). */
export const VENDOR_EMAIL = 'ceci@vendor.test';
export const VENDOR_USER = 'ceci';

/**
 * El workspace: la dueña con el proyecto VLLF entero y el vendor «Rojo» (Ceci, invitada) con tres escenas. Las cuatro
 * escenas, dos locaciones, un decorado, dos scoutings, una prueba, un plan, dos días, una página de referencia y la guía.
 * La escena 4 no es del vendor: lo que solo tiene que ver con ella (la prueba, el día 2, el scouting de la plaza, la
 * plaza) no lo tiene que ver nadie del vendor, y «3 | Pruebas y previs» no tiene que aparecer como sección.
 */
export async function vllfWorkspace(devices: Device[] = []) {
  const server = new FakeServer();
  server.enableTeam();
  server.enableClean();
  server.enableSceneLinks();
  const owner = await makeDevice(server);
  devices.push(owner);
  await owner.engine.syncNow();
  const t = owner.tree;
  const P = await t.createProject('VLLF');
  const page = async (parent: string | null, title: string, set?: Record<string, unknown>, blocks: Block[] = []) => {
    const id = await t.create(parent, title, P);
    if (set) await t.setPatch(id, { settings: settings(set) });
    if (blocks.length) await writeBlocks(owner, id, blocks);
    return id;
  };
  const scene = (parent: string, code: string, name: string, blocks: Block[] = []) =>
    page(parent, `${code} | ${name}`, { entity: { kind: 'scene', code } }, blocks);

  const guia = await page(null, '0 | Guía para vendors', undefined, [{ text: 'Cómo entregar' }]);
  const pre = await page(null, '1 | Preproducción');
  const escenas = await page(pre, '1.1 | Escenas', { holds: 'scene' });
  const s1 = await scene(escenas, '101_001', 'El bar', [{ text: 'Se filma en Bar Británico' }, { text: 'Decorado: INT. BAR' }]);
  const s2 = await scene(escenas, '101_002', 'La calle', [{ text: 'Exterior de noche' }]);
  const s3 = await scene(escenas, '101_003', 'El auto', [{ text: 'Plates del auto' }]);
  const s4 = await scene(escenas, '101_004', 'La plaza', [{ text: 'Se filma en Plaza Dorrego' }]);
  const ficha = await page(s1, 'VLLF_101_001_010', undefined, [{ text: 'Plano del bar' }]);
  const locaciones = await page(pre, '1.2 | Locaciones', { holds: 'location' });
  const bar = await page(locaciones, 'Bar Británico', undefined, [{ text: 'Esquina de Brasil y Defensa' }]);
  const plaza = await page(locaciones, 'Plaza Dorrego', undefined, [{ text: 'Plaza seca' }]);
  const decorados = await page(pre, '1.3 | Decorados', { holds: 'set' });
  const setBar = await page(decorados, 'INT. BAR', undefined, [{ text: 'El salón del bar' }]);
  const scouting = await page(null, '2 | Scouting Reports', { holds: 'scouting' });
  const scoutBar = await page(scouting, '2026-02-10 | Scouting bar', undefined, [{ text: 'Para la Escena 101_001: ojo con los espejos' }]);
  const scoutPlaza = await page(scouting, '2026-02-11 | Scouting plaza', undefined, [{ text: 'Para la Escena 101_004' }]);
  const pruebas = await page(null, '3 | Pruebas y previs', { holds: 'test' });
  const prueba = await page(pruebas, 'Prueba de humo', undefined, [{ text: 'Humo de la Escena 101_004' }]);
  const rodaje = await page(null, '4 | Rodaje');
  const planes = await page(rodaje, 'Planes por locación', { holds: 'plan' });
  const plan = await page(planes, 'Plan del bar', undefined, [{ text: 'Escena 101_001 y Escena 101_002 en el mismo día' }]);
  const semana = await page(rodaje, 'Semana 01 | 2026-03-02', { dayReports: {} });
  const dia1 = await page(semana, '2026-03-02 | Día 1', undefined, [
    { heading: 1, text: 'Escena 101_001' },
    { text: 'Se hicieron seis tomas' },
    { heading: 1, text: 'Escena 101_004' },
    { text: 'Quedó pendiente un plate' },
  ]);
  const dia2 = await page(semana, '2026-03-03 | Día 2', undefined, [{ heading: 1, text: 'Escena 101_004' }]);
  const referencia = await page(null, '5 | Referencia');
  const ref = await page(referencia, 'Referencias de color', undefined, [{ text: 'Paleta de la Escena 101_001' }]);
  await owner.engine.syncNow();

  server.addMember(VENDOR_USER, 'guest', VENDOR_EMAIL);
  server.addMember('edu', 'member', 'edu@test');
  server.grant('edu', { projectId: P }, 'edit');
  server.addMember('vito', 'member', 'vito@test');
  server.grant('vito', { projectId: P }, 'view');
  const saved = await owner.remote.saveSceneVendors(P, [
    { op: 'create', key: 'new:rojo', name: 'Rojo', code: 'RJ', color: '#b0392e', level: 'comment', add_scenes: [s1, s2, s3], add_emails: [VENDOR_EMAIL] },
  ]);
  const as = (uid: string, email?: string) => new FakeRemote(server, '0.021', uid, email);
  return {
    server,
    owner,
    as,
    P,
    rojo: saved.keys['new:rojo'],
    ids: { guia, pre, escenas, s1, s2, s3, s4, ficha, locaciones, bar, plaza, decorados, setBar, scouting, scoutBar, scoutPlaza, pruebas, prueba, rodaje, planes, plan, semana, dia1, dia2, referencia, ref },
  };
}
export type Vllf = Awaited<ReturnType<typeof vllfWorkspace>>;

/** El índice de relaciones de un dispositivo, leído entero (la foto completa). */
export async function readRelations(d: Pick<Device, 'tree' | 'docs' | 'db'>, projectId: string): Promise<{ session: RelationsSession; src: LiveSource }> {
  const session = new RelationsSession({ tree: d.tree, docs: d.docs, db: d.db });
  session.open(projectId);
  await session.index.refresh(projectId);
  await session.relations.update(projectId);
  const snap = session.relations.snapshot(projectId)!;
  return { session, src: { snap, title: (id) => d.tree.get(id)?.title, content: (id) => session.index.content(id) } };
}

/** Un dispositivo de otra persona del mismo workspace, ya sincronizado. */
export async function deviceOf(server: FakeServer, id: string, email: string, devices: Device[] = []): Promise<Device> {
  const d = await makeDevice(server, undefined, undefined, undefined, undefined, { id, email });
  devices.push(d);
  await d.engine.syncNow();
  return d;
}
