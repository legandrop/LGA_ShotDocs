// @vitest-environment jsdom
import { BlockNoteEditor } from '@blocknote/core';
import { withCollaboration } from '@blocknote/core/yjs';
import { afterEach, describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { unitsFromYDoc, type BlockMeta } from '../search/extract';
import { CONTENT_FRAGMENT } from '../sync/structure';
import { schema } from '../ui/editorSchema';
import { aliasesFromFields, resolveLocationNames, withBareNames, writableName, writtenLevel } from './aliases';
import { addAliasesInDoc } from './aliasWrite';
import { readPageFields, type PageFields } from './fields';
import { buildRegistry, scan } from './reader';
import { locationFromTitle } from './register';

// Los otros nombres de una locación (Docs/Doc_Relaciones.md, «Otros nombres de una locación»; D526–D537): cómo se leen
// del campo, en qué nivel vale cada uno, qué pasa con los conflictos y cómo se escriben sin borrar nada.

const editors: BlockNoteEditor[] = [];
afterEach(() => {
  for (const e of editors.splice(0)) e.unmount();
  document.body.innerHTML = '';
});

function mount(doc: Y.Doc): BlockNoteEditor {
  const editor = BlockNoteEditor.create(
    withCollaboration({ schema, collaboration: { fragment: doc.getXmlFragment(CONTENT_FRAGMENT), user: { name: 'u', color: '#000' } } }),
  ) as unknown as BlockNoteEditor;
  const el = document.createElement('div');
  document.body.appendChild(el);
  editor.mount(el);
  editors.push(editor);
  return editor;
}

function docWith(blocks: unknown[]): Y.Doc {
  const doc = new Y.Doc();
  const e = mount(doc);
  e.replaceBlocks(e.document, blocks as never);
  return doc;
}

function fieldsOf(doc: Y.Doc): PageFields | null {
  const meta: BlockMeta[] = [];
  const units = unitsFromYDoc(doc, meta);
  return readPageFields(units, meta);
}

/** Lo que dice cada bloque del primer nivel (texto plano), en orden. */
function texts(doc: Y.Doc): string[] {
  const out: string[] = [];
  const meta: BlockMeta[] = [];
  const units = unitsFromYDoc(doc, meta);
  let last = '';
  for (const u of units) {
    if (u.blockId === last) out[out.length - 1] += ` | ${u.text}`;
    else out.push(u.text);
    last = u.blockId;
  }
  return out;
}

const line = (text: string) => ({ type: 'paragraph', content: text });
const table = (rows: string[][]) => ({ type: 'table', content: { type: 'tableContent', rows: rows.map((cells) => ({ cells })) } });

describe('leer los nombres escritos (D527)', () => {
  it('renglón, fila de tabla en inglés y título con una lista abajo', () => {
    expect(aliasesFromFields(fieldsOf(docWith([line('Otros nombres: Alameda, Estudio; Estudio Autos')])))).toEqual(['Alameda', 'Estudio', 'Estudio Autos']);
    expect(aliasesFromFields(fieldsOf(docWith([table([['Also known as', 'Studio · Back lot'], ['Address', 'Ruta 8']])])))).toEqual(['Studio', 'Back lot']);
    const heading = docWith([
      { type: 'heading', props: { level: 2 }, content: 'Otros nombres' },
      { type: 'bulletListItem', content: 'Alameda' },
      { type: 'bulletListItem', content: 'Estudio | Autos' },
      { type: 'heading', props: { level: 2 }, content: 'Notas' },
      line('No es un nombre'),
    ]);
    expect(aliasesFromFields(fieldsOf(heading))).toEqual(['Alameda', 'Estudio | Autos']);
    expect(aliasesFromFields(fieldsOf(docWith([line('AKA: Recodo Bar'), line('a.k.a.: El Recodo')])))).toEqual(['Recodo Bar', 'El Recodo']);
  });

  it('comillas, «?» del final, vacíos, «—», números, largo, repetidos, el nombre propio y el tope de 40', () => {
    const doc = docWith([line(`Otros nombres: «Alameda», "Europa ?", —, , 12, x, ${'L'.repeat(61)}, ALAMEDA, La Alameda (estudio), 'Estudio'`)]);
    expect(aliasesFromFields(fieldsOf(doc), 'La Alameda (estudio)')).toEqual(['Alameda', 'Europa', 'Estudio']);
    const many = Array.from({ length: 50 }, (_, i) => `Nombre ${i}`).join(', ');
    expect(aliasesFromFields(fieldsOf(docWith([line(`Aliases: ${many}`)])))).toHaveLength(40);
    expect(aliasesFromFields(fieldsOf(docWith([table([['Otros nombres', '—']])])))).toEqual([]);
  });

  it('un renglón que no empieza con el rótulo no es el campo', () => {
    expect(aliasesFromFields(fieldsOf(docWith([line('Le dicen también otros nombres: Alameda')])))).toEqual([]);
  });
});

describe('niveles y conflictos (D529, D533)', () => {
  const loc = (title: string, written: string[] = [], pageId = title) => ({ ...locationFromTitle(title), pageId, written });

  it('dos palabras o más en el texto; una palabra por palabra donde se espera un lugar; un genérico, como parte entera', () => {
    expect(['Recodo Bar', 'Alameda', 'Estudio', 'Europa', 'bar', 'BA'].map(writtenLevel)).toEqual(['text', 'place', 'whole', 'whole', 'whole', 'place']);
    const { inputs, notes } = resolveLocationNames([loc('La Alameda (estudio)', ['Alameda', 'Estudio', 'Estudio Autos'])]);
    expect(notes).toEqual([]);
    expect(inputs).toEqual([
      { name: 'La Alameda (estudio)', aliases: ['La Alameda (estudio)', 'La Alameda', 'Estudio Autos'], dayTitleAliases: ['Alameda'], wholeAliases: ['Estudio'], pageId: 'La Alameda (estudio)' },
    ]);
  });

  it('sin nada escrito, lo mismo que antes (D416, D417)', () => {
    const locs = [loc('CEMPRO (Centro Nacional)'), loc('La Alameda (estudio)'), loc('Lümmen (Europa)')];
    expect(resolveLocationNames(locs).inputs).toEqual(withBareNames(locs.map(({ written: _w, ...l }) => l)));
  });

  it('dos escritos iguales: ninguno, con una nota en cada una; sin tildes ni mayúsculas', () => {
    const { inputs, notes } = resolveLocationNames([loc('Europa (plates)', ['Europa']), loc('Blankenburgo (Europa)', ['EUROPA'])]);
    expect(inputs.map((l) => [l.wholeAliases, l.dayTitleAliases])).toEqual([
      [undefined, undefined],
      [undefined, ['Blankenburgo']],
    ]);
    expect(notes).toEqual([
      { loc: 'Europa (plates)', alias: 'Europa', kind: 'shared', others: ['Blankenburgo (Europa)'] },
      { loc: 'Blankenburgo (Europa)', alias: 'EUROPA', kind: 'shared', others: ['Europa (plates)'] },
    ]);
  });

  it('un escrito igual al nombre de otra locación no cuenta (nota); un escrito tapa al derivado igual de otra', () => {
    const { inputs, notes } = resolveLocationNames([loc('La magdalena + Tuma', ['Tuma', 'Bar Dublin']), loc('Tuma'), loc('Bar Dublin (Magnolia)')]);
    expect(notes).toEqual([{ loc: 'La magdalena + Tuma', alias: 'Tuma', kind: 'name', others: ['Tuma'] }]);
    expect(inputs[0].aliases).toEqual(['La magdalena + Tuma', 'Bar Dublin']);
    // «Bar Dublin» (sin paréntesis) lo derivaba Bar Dublin (Magnolia); alguien lo escribió en otra: el derivado se cae.
    expect(inputs[2].aliases).toEqual(['Bar Dublin (Magnolia)']);
  });

  it('el registro: todas las formas a la vista (D536); el lector usa cada una en su nivel', () => {
    const { inputs, notes } = resolveLocationNames([loc('La Alameda (estudio)', ['Alameda', 'Estudio', 'Estudio Autos']), loc('Estudio UnMuelle')]);
    const R = buildRegistry({ scenes: [{ code: '105_027' }], locations: inputs, notes });
    expect(R.locations.get('La Alameda (estudio)')!.forms).toEqual(['La Alameda (estudio)', 'La Alameda', 'Estudio Autos', 'Alameda', 'Estudio']);
    expect(R.locations.get('La Alameda (estudio)')!.aliases).toEqual(R.locations.get('La Alameda (estudio)')!.forms);
    const refs = (text: string, place = false) => scan(R, text, { dayTitle: place }).filter((h) => h.kind === 'loc').map((h) => h.ref);
    expect(refs('Filmamos en el Estudio Autos')).toEqual(['La Alameda (estudio)']);
    expect(refs('la alameda va bien, el estudio de sonido')).toEqual(['La Alameda (estudio)']);
    expect(refs('2026-03-01 | Día 34 | Alameda VA', true)).toEqual(['La Alameda (estudio)']);
    expect(refs('Alameda VA', false)).toEqual([]);
    expect(refs('Estudio | Autos', true)).toEqual(['La Alameda (estudio)']);
    expect(refs('Estudio UnMuelle', true)).toEqual(['Estudio UnMuelle']);
  });
});

describe('escribirlos en la página (D543): solo agrega', () => {
  it('sin el campo: un renglón primero, sin tocar lo demás; de nuevo, nada', () => {
    const doc = docWith([line('Galpón grande, portón al sur.'), table([['Address', 'Ruta 8 km 40']])]);
    const before = texts(doc);
    const out = addAliasesInDoc(doc, ['Alameda', 'Estudio'], 'Otros nombres');
    expect(out.added).toEqual(['Alameda', 'Estudio']);
    expect(texts(doc)).toEqual(['Otros nombres: Alameda, Estudio', ...before]);
    expect(addAliasesInDoc(doc, ['alameda', 'ESTUDIO'], 'Otros nombres')).toEqual({ added: [], blockId: out.blockId });
    expect(texts(doc)).toEqual(['Otros nombres: Alameda, Estudio', ...before]);
  });

  it('con el renglón: agrega al final lo que falta, sin estirar la negrita ni un link', () => {
    const doc = docWith([{ type: 'paragraph', content: [{ type: 'text', text: 'Otros nombres: ', styles: {} }, { type: 'text', text: 'Alameda', styles: { bold: true } }] }, line('Notas')]);
    addAliasesInDoc(doc, ['Alameda', 'Estudio Autos'], 'Otros nombres');
    expect(texts(doc)).toEqual(['Otros nombres: Alameda, Estudio Autos', 'Notas']);
    const e = mount(doc);
    const content = e.document[0].content as { text: string; styles: Record<string, unknown> }[];
    expect(content.map((c) => [c.text, !!c.styles.bold])).toEqual([['Otros nombres: ', false], ['Alameda', true], [', Estudio Autos', false]]);
  });

  it('con la fila de la plantilla (vacía o con algo): escribe en la celda del valor', () => {
    const empty = docWith([table([['Also known as', ''], ['Address', 'Ruta 8']])]);
    addAliasesInDoc(empty, ['Back lot'], 'Other names');
    expect(aliasesFromFields(fieldsOf(empty))).toEqual(['Back lot']);
    expect(texts(empty)).toEqual(['Also known as | Back lot | Address | Ruta 8']);
    const some = docWith([table([['Otros nombres', 'Alameda'], ['Dirección', 'Ruta 8']])]);
    addAliasesInDoc(some, ['Estudio'], 'Otros nombres');
    expect(aliasesFromFields(fieldsOf(some))).toEqual(['Alameda', 'Estudio']);
  });

  it('dos dispositivos agregan a la vez sin red: al juntarse, quedan los dos nombres', () => {
    const a = docWith([line('Notas de la locación')]);
    const b = new Y.Doc();
    Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
    addAliasesInDoc(a, ['Alameda'], 'Otros nombres');
    addAliasesInDoc(b, ['Estudio'], 'Otros nombres');
    Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
    Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
    expect(aliasesFromFields(fieldsOf(a)).sort()).toEqual(['Alameda', 'Estudio']);
    expect(texts(a)).toEqual(texts(b));
    expect(texts(a)).toContain('Notas de la locación');
  });

  it('con el renglón ya escrito en los dos: los dos agregados quedan en el mismo renglón', () => {
    const a = docWith([line('Otros nombres: Alameda')]);
    const b = new Y.Doc();
    Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
    addAliasesInDoc(a, ['Estudio'], 'Otros nombres');
    addAliasesInDoc(b, ['Estudio Autos'], 'Otros nombres');
    Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
    expect(aliasesFromFields(fieldsOf(a)).sort()).toEqual(['Alameda', 'Estudio', 'Estudio Autos']);
  });
});

describe('lo que se escribe es un nombre que el lector va a leer (D662)', () => {
  it('un nombre limpio pasa; con comas, de más de 60 caracteres o de una letra, no', () => {
    expect(writableName('Edif Municip Hall')).toBe('Edif Municip Hall');
    expect(writableName(' «Edif   Municip Hall»? ')).toBe('Edif Municip Hall');
    expect(writableName('Bar Dublin, Magnolia')).toBe('');
    expect(writableName('Bar Dublin · Magnolia')).toBe('');
    expect(writableName('A'.repeat(61))).toBe('');
    expect(writableName('B')).toBe('');
  });

  it('addAliasesInDoc no escribe lo que el lector ignoraría: ni el texto con comas, ni el largo, y limpia las comillas', () => {
    const doc = docWith([line('Galpón grande.')]);
    expect(addAliasesInDoc(doc, ['Bar Dublin, Magnolia', 'x'.repeat(61), 'B'], 'Otros nombres').added).toEqual([]);
    expect(texts(doc)).toEqual(['Galpón grande.']);
    expect(addAliasesInDoc(doc, ['«Edif Municip Hall»'], 'Otros nombres').added).toEqual(['Edif Municip Hall']);
    expect(aliasesFromFields(fieldsOf(doc))).toEqual(['Edif Municip Hall']);
  });
});

describe('deshacer lo agregado (D539): solo eso y solo si sigue igual', () => {
  it('el renglón nuevo se saca; si alguien escribió adentro, queda', async () => {
    const { removeAddedAliasesInDoc } = await import('./aliasWrite');
    const doc = docWith([line('Galpón grande.')]);
    const out = addAliasesInDoc(doc, ['Edif Municip Hall'], 'Other names');
    expect(out.undo).toMatchObject({ kind: 'block', text: 'Other names: Edif Municip Hall' });
    expect(removeAddedAliasesInDoc(doc, out.undo!)).toBe('removed');
    expect(texts(doc)).toEqual(['Galpón grande.']);
    const again = addAliasesInDoc(doc, ['Recodo Bar'], 'Other names');
    const e = mount(doc);
    e.updateBlock(e.document[0], { content: 'Other names: Recodo Bar, El Recodo' } as never);
    expect(removeAddedAliasesInDoc(doc, again.undo!)).toBe('changed');
    expect(texts(doc)).toEqual(['Other names: Recodo Bar, El Recodo', 'Galpón grande.']);
  });

  it('lo agregado al final del renglón se saca aunque otro dispositivo haya escrito antes; si lo tocaron, no', async () => {
    const { removeAddedAliasesInDoc } = await import('./aliasWrite');
    const a = docWith([line('Otros nombres: Alameda')]);
    const b = new Y.Doc();
    Y.applyUpdate(b, Y.encodeStateAsUpdate(a));
    const out = addAliasesInDoc(a, ['Estudio Autos'], 'Otros nombres');
    expect(out.undo).toMatchObject({ kind: 'text', text: ', Estudio Autos' });
    // Otro dispositivo, a la vez y sin red, agrega al principio del mismo renglón.
    const t = ((b.getXmlFragment(CONTENT_FRAGMENT).get(0) as Y.XmlElement).get(0) as Y.XmlElement).get(0) as Y.XmlElement;
    (t.get(0) as Y.XmlText).insert(0, 'Nota. ');
    Y.applyUpdate(a, Y.encodeStateAsUpdate(b));
    expect(texts(a)[0]).toBe('Nota. Otros nombres: Alameda, Estudio Autos');
    expect(removeAddedAliasesInDoc(a, out.undo!)).toBe('removed');
    expect(texts(a)[0]).toBe('Nota. Otros nombres: Alameda');
    // Escrito y después cambiado adentro: no se saca nada.
    const c = docWith([line('Otros nombres: Alameda')]);
    const two = addAliasesInDoc(c, ['Estudio'], 'Otros nombres');
    const xt = ((c.getXmlFragment(CONTENT_FRAGMENT).get(0) as Y.XmlElement).get(0) as Y.XmlElement).get(0) as Y.XmlElement;
    const text = xt.toArray().find((x) => x instanceof Y.XmlText) as Y.XmlText;
    text.insert(text.length - 2, 'X');
    expect(removeAddedAliasesInDoc(c, two.undo!)).toBe('changed');
    expect(texts(c)[0]).toBe('Otros nombres: Alameda, EstudXio');
  });
});
