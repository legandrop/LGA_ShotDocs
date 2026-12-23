import { describe, expect, it } from 'vitest';
import { likeness, locationOptions, titleFragment, titleFragmentWhy } from './aliasAction';
import { buildRegistry } from './reader';

// *Link to a location…* (D539), lo puro: qué parte del título se ofrece y el orden de las locaciones (la regla de parecido
// solo ordena, D532).

const R = buildRegistry({
  scenes: [],
  locations: [
    { name: 'CEMPRO', pageId: 'cempro' },
    { name: 'Edificio Municipal Hall', pageId: 'edif' },
    { name: 'El Recodo Bar', pageId: 'recodo' },
    { name: 'La Alameda (estudio)', aliases: ['La Alameda (estudio)', 'La Alameda'], dayTitleAliases: ['Alameda'], pageId: 'alameda' },
    { name: 'Hotel Alvorada', pageId: 'alvorada' },
  ],
});

describe('la parte del título que se ofrece', () => {
  it('sin la fecha, el rótulo del día ni lo de entre paréntesis', () => {
    expect(titleFragment({ title: '2026-02-18 | Día 58 | Edif Municip Hall', label: 'Día 58', date: '2026-02-18' })).toBe('Edif Municip Hall');
    expect(titleFragment({ title: '2025-11-25 | Día 18 | Arsenal Altillo (sin reporte)', label: 'Día 18', date: '2025-11-25' })).toBe('Arsenal Altillo');
    expect(titleFragment({ title: '2026-02-12 | Día 56', label: 'Día 56', date: '2026-02-12' })).toBe('');
    expect(titleFragment({ title: 'Día 56', label: 'Día 56', date: null })).toBe('');
  });

  it('no se ofrece lo que el lector no leería como un nombre (D662): con comas o de más de 60 caracteres; limpio si trae comillas', () => {
    expect(titleFragment({ title: '2026-02-18 | Día 58 | Edif Municip Hall, Bar Dublin', label: 'Día 58', date: '2026-02-18' })).toBe('');
    expect(titleFragment({ title: `2026-02-18 | Día 58 | ${'Edificio '.repeat(8)}`, label: 'Día 58', date: '2026-02-18' })).toBe('');
    expect(titleFragment({ title: '2026-02-18 | Día 58 | «Edif Municip Hall»?', label: 'Día 58', date: '2026-02-18' })).toBe('Edif Municip Hall');
  });
});

describe('por qué no se ofrece (D711)', () => {
  const day = (place: string) => ({ title: `2026-02-18 | Día 58 | ${place}`, label: 'Día 58', date: '2026-02-18' });
  it('varios lugares (coma, punto y coma, viñeta, « · »), demasiado largo o sin letras suficientes; nada si se ofrece o no hay lugar', () => {
    expect(titleFragmentWhy(day('Hall, Pasillo del Ministerio'))).toBe('several');
    expect(titleFragmentWhy(day('Hall; Pasillo'))).toBe('several');
    expect(titleFragmentWhy(day('Hall · Pasillo'))).toBe('several');
    expect(titleFragmentWhy(day('Edificio '.repeat(8)))).toBe('unusable');
    expect(titleFragmentWhy(day('Edif Municip Hall'))).toBeNull();
    expect(titleFragmentWhy({ title: '2026-02-12 | Día 56', label: 'Día 56', date: '2026-02-12' })).toBeNull();
    expect(titleFragmentWhy({ title: '2026-02-12 | Día 56 | 123', label: 'Día 56', date: '2026-02-12' })).toBeNull();
  });
});

describe('el orden (D532: solo ordena)', () => {
  it('cada palabra del título es el comienzo de una del nombre, sin artículos ni «de»', () => {
    expect(likeness('Edificio Municipal Hall', 'Edif Municip Hall')).toBe(1);
    expect(likeness('El Recodo Bar', 'Recodo Bar')).toBe(1);
    expect(likeness('Hotel Alvorada', 'Edif Municip Hall')).toBe(0);
    expect(likeness('CEMPRO', 'Centro Viejo')).toBe(0);
  });

  it('las parecidas primero; después por nombre; filtra por cualquier forma; solo las que se pueden editar', () => {
    const all = () => true;
    expect(locationOptions(R, 'Edif Municip Hall', '', all).map((o) => [o.name, o.similar])).toEqual([
      ['Edificio Municipal Hall', true],
      ['CEMPRO', false],
      ['El Recodo Bar', false],
      ['Hotel Alvorada', false],
      ['La Alameda (estudio)', false],
    ]);
    expect(locationOptions(R, 'Edif Municip Hall', 'alameda', all).map((o) => o.name)).toEqual(['La Alameda (estudio)']);
    expect(locationOptions(R, 'Edif Municip Hall', '', (id) => id !== 'edif').map((o) => o.name)).not.toContain('Edificio Municipal Hall');
  });
});
