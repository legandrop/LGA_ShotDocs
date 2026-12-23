import { describe, expect, it } from 'vitest';
import { buildRegistry } from './reader';
import { findEntities, resolveSceneParam, searchLocations, searchScenes, type SearchSource } from './sceneSearch';

// Buscar una escena o una locación por cualquier forma de su número o su nombre (Docs/Doc_Relaciones.md, sección 12):
// el mismo lector que el texto, la escena exacta primero, el episodio de la página abierta antes que los otros.

const TITLES: Record<string, string> = {
  '101_074': '074 | La camioneta frena en la banquina',
  '101_069A': '069A | Puerta del hotel',
  '101_033B': '033B | Pasillo',
  '101_033C': '033C | Pasillo, contraplano',
  '102_027': '027 | El tren llega',
  '104_054A': '054A | Garita',
  '105_027': '027 | La furgoneta empieza a zigzaguear',
  '105_029': '029 | El fugitivo abre los ojos',
  '105_002': '002 | Títulos',
};

function source(codes = Object.keys(TITLES), titles = TITLES): SearchSource {
  const registry = buildRegistry({
    scenes: codes.map((code) => ({ code, pageId: `p-${code}` })),
    locations: [
      { name: 'CEMPRO', pageId: 'p-cempro' },
      { name: 'La Alameda (estudio)', aliases: ['La Alameda (estudio)', 'La Alameda'], pageId: 'p-alameda' },
      { name: 'Hotel Alvorada', pageId: 'p-alvorada' },
    ],
  });
  const pages: Record<string, string> = { 'p-cempro': 'CEMPRO', 'p-alameda': 'La Alameda (estudio)', 'p-alvorada': 'Hotel Alvorada' };
  for (const c of codes) pages[`p-${c}`] = titles[c] ?? c;
  return { snap: { registry }, title: (id) => pages[id] };
}

const codes = (list: { code: string }[]) => list.map((x) => x.code);

describe('searchScenes: cualquier forma del número, la escena exacta primero', () => {
  const src = source();
  it.each([
    ['101_074', '101_074'],
    ['101-074', '101_074'],
    ['1074', '101_074'],
    ['h1074', '101_074'],
    ['5027', '105_027'],
    ['5027b', '105_027'],
    ['105-027', '105_027'],
    ['105_27', '105_027'],
    ['105 027', '105_027'],
    ['1069A', '101_069A'],
    ['101_069a', '101_069A'],
    ['104_054A', '104_054A'],
  ])('«%s» → %s primero', (q, want) => {
    expect(searchScenes(src, q)[0]?.code).toBe(want);
    expect(searchScenes(src, q)[0]?.pageId).toBe(`p-${want}`);
  });

  it('una escena que existe solo con letra: el número sin letra la encuentra (no queda pendiente)', () => {
    expect(codes(searchScenes(src, '101_069', { loose: false }))).toEqual(['101_069A']);
    expect(codes(searchScenes(src, '1069', { loose: false }))).toEqual(['101_069A']);
    expect(findEntities(src, '104_054').map((e) => [e.kind, e.ref])).toEqual([['scene', '104_054A']]);
  });

  it('«Escena 27» y «27» dentro del episodio de la página; sin episodio, en todos (por orden)', () => {
    expect(codes(searchScenes(src, 'Escena 27', { ep: '105', loose: false }))).toEqual(['105_027']);
    expect(searchScenes(src, 'Escena 27', { ep: '105' })[0].why).toBe('episode');
    expect(codes(searchScenes(src, 'Escena 27', { loose: false }))).toEqual(['102_027', '105_027']);
    expect(codes(searchScenes(src, '27', { ep: '105', loose: false }))).toEqual(['105_027', '102_027']);
    expect(codes(searchScenes(src, 'esc 27', { ep: '102', loose: false }))).toEqual(['102_027']);
  });

  it('continuaciones del lector: 1033B+C nombra las dos', () => {
    expect(codes(searchScenes(src, '1033B+C', { loose: false }))).toEqual(['101_033B', '101_033C']);
  });

  it('con `loose`: después los dígitos y después el título; `near` y el episodio primero', () => {
    const list = searchScenes(src, '02', { ep: '105' });
    // «02» es la escena 2 del episodio de la página (exacta); después, los códigos con esos dígitos.
    expect(list[0]).toMatchObject({ code: '105_002', why: 'episode' });
    expect(list[1]).toMatchObject({ code: '105_027', why: 'digits' });
    expect(codes(searchScenes(src, '02', { near: ['102_027'] })).slice(0, 2)).toEqual(['105_002', '102_027']);
    expect(codes(searchScenes(src, 'zigza'))).toEqual(['105_027']);
    expect(searchScenes(src, 'zigza')[0].title).toBe('La furgoneta empieza a zigzaguear');
    // Sin `loose` (la lupa): solo lo exacto; el título de una escena ya sale en las páginas.
    expect(searchScenes(src, 'zigza', { loose: false })).toEqual([]);
  });

  it('lo que no es un número de escena no trae escenas exactas', () => {
    for (const q of ['camara', '3D', 'Av. Suárez 2095', '']) expect(searchScenes(src, q, { loose: false }), q).toEqual([]);
  });

  it('un largo sin episodios: «74», «Escena 69» y «074»', () => {
    const flat = source(['074', '069A', '120'], { '074': '074 | Cocina', '069A': '069A | Patio', '120': '120 | Plaza' });
    expect(codes(searchScenes(flat, '74', { loose: false }))).toEqual(['074']);
    expect(codes(searchScenes(flat, 'Escena 69', { loose: false }))).toEqual(['069A']);
    expect(codes(searchScenes(flat, '074', { loose: false }))).toEqual(['074']);
    expect(codes(searchScenes(flat, 'Sc. 120', { loose: false }))).toEqual(['120']);
  });

  it('solo lo que ve la persona: una escena del registro sin página visible va sin página ni título', () => {
    const src2 = source();
    const hidden: SearchSource = { snap: src2.snap, title: (id) => (id === 'p-105_027' ? undefined : src2.title(id)) };
    expect(searchScenes(hidden, '5027')[0]).toMatchObject({ code: '105_027', pageId: null, title: '' });
  });
});

describe('el `scene=` de una dirección (resolveSceneParam, v0.319)', () => {
  it('la interna, la de la post y el nombre de un plano abren la misma escena', () => {
    const src = source();
    for (const q of ['105_027', '5027', '105-027', 'FARO_5027_010', 'FARO_105_027_010', 'FARO_5027_0160_VAL']) expect(resolveSceneParam(src, q), q).toBe('105_027');
    expect(resolveSceneParam(src, '1074')).toBe('101_074');
    expect(resolveSceneParam(src, '1069a')).toBe('101_069A');
    expect(resolveSceneParam(src, '105_999')).toBeNull();
    expect(resolveSceneParam(src, 'IMG_5027')).toBeNull();
  });

  it('101 y 201 en el mismo proyecto: la forma de la post no adivina; la interna sí abre', () => {
    const src = source(['101_013', '201_013'], { '101_013': '013 | Uno', '201_013': '013 | Otro' });
    expect(resolveSceneParam(src, '1013')).toBeNull();
    expect(resolveSceneParam(src, 'FARO_1013_010')).toBeNull();
    expect(resolveSceneParam(src, '201_013')).toBe('201_013');
    expect(codes(searchScenes(src, '1013', { loose: false }))).toEqual([]);
    // Con el episodio de la página, sí.
    expect(codes(searchScenes(src, '1013', { loose: false, ep: '201' }))).toEqual(['201_013']);
  });

  it('el título nuevo (`1013 | …`) se muestra sin el número, como el viejo', () => {
    const src = source(['101_013', '101_014'], { '101_013': '1013 | Llegan al bar', '101_014': '014 | Salen | 101_014' });
    expect(searchScenes(src, '1013', { loose: false })[0]).toMatchObject({ code: '101_013', title: 'Llegan al bar' });
    expect(searchScenes(src, '1014', { loose: false })[0]).toMatchObject({ code: '101_014', title: 'Salen' });
  });
});

describe('searchLocations', () => {
  const src = source();
  it('por nombre entero, por alias, por el principio y por una parte', () => {
    expect(searchLocations(src, 'cempro').map((l) => [l.name, l.why])).toEqual([['CEMPRO', 'name']]);
    expect(searchLocations(src, 'CEMPR').map((l) => l.name)).toEqual(['CEMPRO']);
    expect(searchLocations(src, 'alameda').map((l) => l.name)).toEqual(['La Alameda (estudio)']);
    expect(searchLocations(src, 'alv').map((l) => [l.name, l.why])).toEqual([['Hotel Alvorada', 'contains']]);
    expect(searchLocations(src, 'x')).toEqual([]);
    // Menos de 3 letras, nada (con «la» o «de» subía media lista); y solo por el principio de una palabra (O5).
    expect(searchLocations(src, 'la')).toEqual([]);
    expect(searchLocations(src, 'ena')).toEqual([]);
    expect(searchLocations(src, 'ala').map((l) => l.name)).toEqual(['La Alameda (estudio)']);
  });
});

describe('searchLocations con los otros nombres escritos (D536, B1 de la auditoría de E10)', () => {
  // Como en FARO: «Alameda» escrito (una palabra: vale donde se espera un lugar) y «Estudio» (genérico: solo como parte
  // entera). La lupa lee lo buscado como un lugar.
  const registry = buildRegistry({
    scenes: [],
    locations: [
      { name: 'La Alameda (estudio)', aliases: ['La Alameda'], dayTitleAliases: ['Alameda'], wholeAliases: ['Estudio'], pageId: 'p-alameda' },
      { name: 'Estudio UnMuelle', pageId: 'p-unmuelle' },
    ],
  });
  const pages: Record<string, string> = { 'p-alameda': 'La Alameda (estudio)', 'p-unmuelle': 'Estudio UnMuelle' };
  const src: SearchSource = { snap: { registry }, title: (id) => pages[id] };
  const names = (q: string) => searchLocations(src, q).map((l) => l.name);

  it('un nombre de una palabra dentro de la búsqueda lleva a su locación', () => {
    expect(names('Alameda VA')).toEqual(['La Alameda (estudio)']);
    expect(findEntities(src, 'Alameda VA').map((e) => [e.kind, e.ref])).toEqual([['loc', 'La Alameda (estudio)']]);
  });

  it('el genérico cuenta solo como parte entera', () => {
    expect(names('Estudio UnMuelle')).toEqual(['Estudio UnMuelle']);
    expect(names('Estudio | Autos')).toEqual(['La Alameda (estudio)']);
    expect(names('estudio de sonido')).not.toContain('La Alameda (estudio)');
  });
});

describe('findEntities (la lupa ⌘K)', () => {
  const src = source();
  it('escenas, pendientes y locaciones, sin repetir, con la escena primero', () => {
    expect(findEntities(src, '101-074').map((e) => [e.kind, e.ref, e.pageId])).toEqual([['scene', '101_074', 'p-101_074']]);
    // Un número que no existe va solo si alguna página lo nombra (está en Map › Pending).
    expect(findEntities(src, '105_120', { named: new Set(['105_120']) }).map((e) => [e.kind, e.ref])).toEqual([['pending', '105_120']]);
    expect(findEntities(src, '105_120')).toEqual([]);
    expect(findEntities(src, 'cempro').map((e) => [e.kind, e.ref])).toEqual([['loc', 'CEMPRO']]);
    expect(findEntities(src, '5027 cempro').map((e) => [e.kind, e.ref])).toEqual([
      ['scene', '105_027'],
      ['loc', 'CEMPRO'],
    ]);
    expect(findEntities(src, 'camioneta')).toEqual([]);
  });

  it('un proyecto sin escenas ni locaciones no busca nada', () => {
    const empty: SearchSource = { snap: { registry: buildRegistry({ scenes: [], locations: [] }) }, title: () => undefined };
    expect(findEntities(empty, '1074')).toEqual([]);
  });
});

describe('el orden sin episodio propio (un día de rodaje: O8 de la auditoría de E7, D570)', () => {
  const R = buildRegistry({
    scenes: ['104_054A', '104_008', '105_025', '105_026', '105_027', '105_029', '106_001'].map((code, i) => ({ code, pageId: `p${i}` })),
    locations: [],
  });
  const src: SearchSource = { snap: { registry: R }, title: (id) => `${id} | Escena` };

  it('el selector vacío: el plan del día primero (en su orden), después su episodio, después el resto', async () => {
    const { pickerOptions } = await import('./EntityActions');
    const codes = pickerOptions(src, '', { near: ['105_029', '105_027'], ep: null, limit: 10 }).map((o) => o.code);
    expect(codes).toEqual(['105_029', '105_027', '105_025', '105_026', '104_008', '104_054A', '106_001']);
    // Con el episodio de la página, manda ese.
    expect(pickerOptions(src, '', { near: [], ep: '104', limit: 3 }).map((o) => o.code)).toEqual(['104_008', '104_054A', '105_025']);
    // Sin nada cerca ni episodio: por número, como antes.
    expect(pickerOptions(src, '', { limit: 2 }).map((o) => o.code)).toEqual(['104_008', '104_054A']);
  });

  it('buscando por cifras sueltas también: las del episodio del plan antes que las de otro', () => {
    expect(searchScenes(src, '0', { near: ['105_029'], loose: true, limit: 4 }).map((o) => o.code)).toEqual(['105_029', '105_025', '105_026', '105_027']);
  });
});

describe('tipeando un número en un día sin episodio propio (B1 de la auditoría de E11, D578)', () => {
  // Como FARO: 026 existe en 101, 102 y 105; 054 en 101, 102, 104 (con letra) y 105.
  const R = buildRegistry({
    scenes: ['101_026', '102_026', '105_026', '101_054', '102_054', '104_054A', '105_054', '105_025', '101_026A'].map((code, i) => ({ code, pageId: `p${i}` })),
    locations: [],
  });
  const src: SearchSource = { snap: { registry: R }, title: (id) => `${id} | Escena` };

  it('el episodio del plan del día primero, también con lo tipeado', async () => {
    const plan = ['105_025'];
    expect(searchScenes(src, '054', { near: plan, loose: true }).map((o) => o.code)).toEqual(['105_054', '101_054', '102_054', '104_054A']);
    expect(searchScenes(src, '026', { near: plan, loose: true })[0].code).toBe('105_026');
    // El selector (Assign, Add scene) usa lo mismo.
    const { pickerOptions } = await import('./EntityActions');
    expect(pickerOptions(src, '054', { near: plan, ep: null })[0].code).toBe('105_054');
    // Con el episodio de la página, manda ese; sin nada cerca, por número como antes.
    expect(searchScenes(src, '054', { ep: '102', loose: true })[0].code).toBe('102_054');
    expect(searchScenes(src, '054', { loose: true }).map((o) => o.code).slice(0, 2)).toEqual(['101_054', '102_054']);
  });
});
