import { describe, expect, it } from 'vitest';
import type { PageSettings } from '../sync/types';
import { fakeTree } from './kindTesting';
import { buildRegistry, scan } from './reader';
import { locationFromTitle, registerProject, type RegisterTree } from './register';

// Qué existe y qué es cada página para las relaciones (Docs/Doc_Relaciones.md, sección 4), con el tipo de `kind.ts`
// (E2) y un árbol inventado: a qué escena o locación se refiere cada página, su episodio, su etapa y `graph: false`.

type Spec = { id: string; parent?: string; title?: string; settings?: PageSettings; deleted?: boolean };

function tree(specs: Spec[]): RegisterTree {
  const t = fakeTree(specs);
  return { ...t, roots: () => t.children(null) };
}

const SERIES: Spec[] = [
  { id: 'bd', title: 'Breakdown', settings: { holds: 'scene' } },
  { id: 'ep101', parent: 'bd', title: '101' },
  { id: 's074', parent: 'ep101', title: '074 | La cocina' },
  { id: 'ficha', parent: 's074', title: 'FARO_101_074_010' },
  { id: 'otra', parent: 's074', title: '101_075 | parecida' },
  { id: 's069a', parent: 'ep101', title: '069A | Puerta Alden' },
  { id: 'sdup', parent: 'ep101', title: '074 | copia' },
  { id: 'ep102', parent: 'bd', title: 'EP 102' },
  { id: 's012', parent: 'ep102', title: '012 | Andén' },
  { id: 'canon', parent: 'bd', title: '105_027 | Alameda' },
  { id: 'notas', parent: 'bd', title: 'Notas del desglose' },
  { id: 'locs', title: 'Locations', settings: { holds: 'location' } },
  { id: 'cempro', parent: 'locs', title: 'CEMPRO (Centro Nacional)' },
  { id: 'scout', parent: 'cempro', title: 'Tech scout 12/09' },
  { id: 'days', title: 'Shoot days', settings: { dayReports: {} } },
  { id: 'b2', parent: 'days', title: 'Bloque 2' },
  { id: 'd59', parent: 'b2', title: '2026-02-18 | Día 59 | CEMPRO' },
  { id: 'plan', parent: 'd59', title: 'Plan' },
  { id: 'marked', title: 'Suelta', settings: { entity: { kind: 'scene', code: '103_045' } } },
  { id: 'nomark', title: '101_074 copia', settings: { entity: false } },
  { id: 'archivo', title: '90 | Archivo', settings: { graph: false } },
  { id: 'viejo', parent: 'archivo', title: 'Backup', settings: { entity: { kind: 'scene', code: '104_001' } } },
  { id: 'tacho', title: 'Escena borrada', deleted: true, settings: { entity: { kind: 'scene', code: '104_002' } } },
];

describe('qué existe y qué es cada página', () => {
  const reg = registerProject(tree(SERIES), 'p');
  const role = (id: string) => reg.roles.get(id)!;

  it('las escenas, con el episodio de su carpeta, sin repetir; una sin número no entra al registro', () => {
    expect(reg.scenes.map((s) => `${s.code}@${s.pageId}`)).toEqual(['101_074@s074', '101_069A@s069a', '102_012@s012', '105_027@canon', '103_045@marked']);
    expect(reg.duplicates).toEqual([{ code: '101_074', pageIds: ['s074', 'sdup'] }]);
    expect(role('ep101').entity).toBeNull();
    expect(role('notas').entity).toEqual({ kind: 'scene', ref: null });
  });

  it('«parte de»: lo de adentro de una escena no es otra escena; su episodio sirve para «Esc 27»', () => {
    expect(role('ficha')).toMatchObject({ entity: null, partOf: { kind: 'scene', ref: '101_074', pageId: 's074' }, ep: '101', stage: 'breakdown' });
    expect(role('otra').entity).toBeNull();
    expect(role('s074')).toMatchObject({ entity: { kind: 'scene', ref: '101_074' }, ep: '101', stage: 'breakdown' });
  });

  it('la forma de la post (v0.319): `1013 | …` y `013 | … | 101_013` son la misma escena; una marca `1013` se normaliza', () => {
    const r = registerProject(
      tree([
        { id: 'bd', title: 'Breakdown', settings: { holds: 'scene' } },
        { id: 'ep1', parent: 'bd', title: '101 | Episodio 1' },
        { id: 'vieja', parent: 'ep1', title: '013 | Llegan | 101_013' },
        { id: 'nueva', parent: 'ep1', title: '1013 | Llegan' },
        { id: 'ficha', parent: 'nueva', title: 'FARO_1013_010' },
        { id: 'marcada', parent: 'ep1', title: 'Salen', settings: { entity: { kind: 'scene', code: '1014' } } },
        { id: 'ep2', parent: 'bd', title: '201 | Episode 1' },
        { id: 'otra', parent: 'ep2', title: '1013 | Otra serie' },
      ]),
      'p',
    );
    expect(r.scenes.map((x) => `${x.code}@${x.pageId}`)).toEqual(['101_013@vieja', '101_014@marcada', '201_013@otra']);
    expect(r.duplicates).toEqual([{ code: '101_013', pageIds: ['vieja', 'nueva'] }]);
    expect(r.roles.get('ficha')).toMatchObject({ partOf: { kind: 'scene', ref: '101_013', pageId: 'nueva' }, ep: '101' });
    expect(r.roles.get('otra')).toMatchObject({ entity: { kind: 'scene', ref: '201_013' }, ep: '201' });
    // Con 101 y 201 la forma de la post no se adivina: el registro apaga la cifra.
    expect(buildRegistry({ scenes: r.scenes, locations: [] }).epByDigit.get('1')).toBeNull();
  });

  it('locaciones (con sus alias) y días; lo de adentro es scouting o rodaje', () => {
    // El paréntesis no da alias (D416): ni «CEMPRO» ni «Centro Nacional» solos; «CEMPRO», solo en el título de un día (D417).
    expect(reg.locations).toEqual([{ name: 'CEMPRO (Centro Nacional)', aliases: ['CEMPRO (Centro Nacional)'], dayTitleAliases: ['CEMPRO'], pageId: 'cempro' }]);
    expect(role('scout')).toMatchObject({ partOf: { kind: 'location', pageId: 'cempro' }, stage: 'scouting' });
    expect(role('cempro').stage).toBe('location');
    expect(role('d59')).toMatchObject({ entity: { kind: 'day', ref: 'd59' }, stage: 'shoot' });
    expect(role('plan')).toMatchObject({ partOf: { kind: 'day', pageId: 'd59' }, stage: 'shoot' });
    expect(role('b2').entity).toBeNull();
  });

  it('`graph: false` saca la rama (aunque adentro haya una escena marcada); la papelera no cuenta', () => {
    expect(role('marked').entity).toEqual({ kind: 'scene', ref: '103_045' });
    expect(role('nomark').entity).toBeNull();
    expect(role('archivo').excluded).toBe(true);
    expect(role('viejo').excluded).toBe(true);
    expect(reg.scenes.some((s) => s.code === '104_001' || s.code === '104_002')).toBe(false);
    expect(reg.roles.has('tacho')).toBe(false);
  });

  it('un largo sin episodios (D383): `074 | Cocina` es la escena 074', () => {
    const film = registerProject(
      tree([
        { id: 'bd', title: 'Breakdown', settings: { holds: 'scene' } },
        { id: 'a', parent: 'bd', title: '074 | Cocina' },
        { id: 'b', parent: 'bd', title: '120 | Plaza' },
      ]),
      'p',
    );
    expect(film.scenes.map((s) => s.code)).toEqual(['074', '120']);
  });

  it('el nombre y los alias de una locación salen de su título', () => {
    expect(locationFromTitle('Acua / Planta Cardal').aliases).toEqual(['Acua / Planta Cardal', 'Acua', 'Planta Cardal']);
    expect(locationFromTitle('Estudio Norte | Backlot').aliases).toEqual(['Estudio Norte | Backlot', 'Estudio Norte', 'Backlot']);
  });

  // D416, medido en FARO: un alias sacado del paréntesis relacionaba en falso 36 pares página–locación.
  describe('un paréntesis no inventa alias (D416)', () => {
    const FARO_LOCS = [
      'Europa (plates)',
      'Blankenburgo (Europa)',
      'Lümmen (Europa)',
      'Farmacia Mirasol (Europa)',
      'Plates Arsenal (Europa)',
      'Bar Dublin (Magnolia)',
      'Conventillo (Aromos 247)',
      'Mansión Barroca (rodaje D68)',
      'La Alameda (estudio)',
      'Estudio Norte (A)',
      'Estudio Norte (B)',
      'CEMPRO',
    ];
    const reg = registerProject(
      tree([{ id: 'locs', title: 'Locaciones', settings: { holds: 'location' } }, ...FARO_LOCS.map((title, i) => ({ id: `l${i}`, parent: 'locs', title }))]),
      'p',
    );
    const R = buildRegistry({ scenes: [{ code: '101_074' }, { code: '105_025' }], locations: reg.locations });
    const aliases = (name: string) => reg.locations.find((l) => l.name === name)?.aliases;
    const locs = (text: string, heading = false) => scan(R, text, { heading }).filter((h) => h.kind === 'loc').map((h) => h.ref);

    it('lo de adentro del paréntesis nunca es alias; el nombre sin él, solo con dos palabras o más y si no se comparte', () => {
      expect(locationFromTitle('Europa (plates)').aliases).toEqual(['Europa (plates)']);
      expect(aliases('Europa (plates)')).toEqual(['Europa (plates)']);
      expect(aliases('Lümmen (Europa)')).toEqual(['Lümmen (Europa)']);
      expect(aliases('Conventillo (Aromos 247)')).toEqual(['Conventillo (Aromos 247)']);
      expect(aliases('La Alameda (estudio)')).toEqual(['La Alameda (estudio)', 'La Alameda']);
      expect(aliases('Bar Dublin (Magnolia)')).toEqual(['Bar Dublin (Magnolia)', 'Bar Dublin']);
      expect(aliases('Mansión Barroca (rodaje D68)')).toEqual(['Mansión Barroca (rodaje D68)', 'Mansión Barroca']);
      expect(aliases('Estudio Norte (A)')).toEqual(['Estudio Norte (A)']);
      expect(aliases('CEMPRO')).toEqual(['CEMPRO']);
    });

    it('«plates» suelto no nombra a «Europa (plates)»', () => {
      expect(locs('2 plates de humo negro')).toEqual([]);
      expect(locs('Plates furgoneta', true)).toEqual([]);
      expect(locs('Se filma por continuidad con los plates de la estación.')).toEqual([]);
    });

    it('«Europa», que comparten seis títulos, no nombra a ninguno', () => {
      expect(locs('Plates de Europa para el tren')).toEqual([]);
    });

    it('lo del paréntesis o una sola palabra tampoco: «Lümmen» del guion, «Magnolia», «Aromos 247», «rodaje D68»', () => {
      expect(locs('A lo lejos las luces de un auto que viene de Dublín hacia Lümmen')).toEqual([]);
      expect(locs('Pasan por cartel a Lummen (sin VFX):', true)).toEqual([]);
      expect(locs('Alerces 535, CABA Magnolia Bar')).toEqual([]);
      expect(locs('Conventillo, Aromos 247')).toEqual([]);
      expect(locs('Una toma en rodaje D68')).toEqual([]);
    });

    it('el título entero o el nombre de dos palabras sí la nombran, y una locación sin paréntesis sigue igual', () => {
      expect(locs('Plates en Europa (plates), segunda unidad')).toEqual(['Europa (plates)']);
      expect(locs('2026-03-14 | Día 76 | La Alameda Furgoneta', true)).toEqual(['La Alameda (estudio)']);
      expect(locs('2026-04-01 | Día 77 | plates Arsenal', true)).toEqual(['Plates Arsenal (Europa)']);
      expect(locs('Bar Dublin, frente')).toEqual(['Bar Dublin (Magnolia)']);
      expect(locs('Scouting en CEMPRO')).toEqual(['CEMPRO']);
    });
  });

  // D417: el nombre sin paréntesis de una sola palabra vale solo para el lugar de un día por su título (D398).
  describe('un nombre de una palabra vale en el título de un día (D417)', () => {
    const LOCS = ['Conventillo (Aromos 247)', 'Lümmen (Europa)', 'Blankenburgo (Europa)', 'Sótano (A)', 'Sótano (B)', 'CEMPRO'];
    const reg = registerProject(
      tree([{ id: 'locs', title: 'Locaciones', settings: { holds: 'location' } }, ...LOCS.map((title, i) => ({ id: `l${i}`, parent: 'locs', title }))]),
      'p',
    );
    const R = buildRegistry({ scenes: [{ code: '101_032' }], locations: reg.locations });
    const dayLocs = (title: string) => scan(R, title, { heading: true, dayTitle: true }).filter((h) => h.kind === 'loc').map((h) => h.ref);
    const locs = (text: string, heading = false) => scan(R, text, { heading }).filter((h) => h.kind === 'loc').map((h) => h.ref);

    it('los tres días de FARO dan su locación', () => {
      expect(dayLocs('2026-03-11 | Día 73 | Conventillo')).toEqual(['Conventillo (Aromos 247)']);
      expect(dayLocs('2026-04-02 | Día 78 | Lummen Puente y calle')).toEqual(['Lümmen (Europa)']);
      expect(dayLocs('2026-04-03 | Día 79 | Blankenburgo')).toEqual(['Blankenburgo (Europa)']);
    });

    it('en un párrafo o en otro título no cuenta', () => {
      expect(locs('A lo lejos las luces de un auto que viene de Dublín hacia Lümmen')).toEqual([]);
      expect(locs('Pasan por cartel a Lummen (sin VFX):', true)).toEqual([]);
      expect(locs('El conventillo del fondo')).toEqual([]);
    });

    it('un nombre corto que comparten dos locaciones no da lugar, ni siquiera en un día', () => {
      expect(dayLocs('2026-01-10 | Día 12 | Sótano')).toEqual([]);
      expect(reg.locations.find((l) => l.name === 'Sótano (A)')?.dayTitleAliases).toBeUndefined();
    });

    it('el título entero y las locaciones sin paréntesis siguen igual en el día', () => {
      expect(dayLocs('2026-02-19 | Día 59 | Cempro')).toEqual(['CEMPRO']);
      expect(dayLocs('2026-01-11 | Día 13 | Sótano (B)')).toEqual(['Sótano (B)']);
    });
  });
});
