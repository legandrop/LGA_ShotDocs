import { describe, expect, it } from 'vitest';
import { datedTitle } from './datedTitle';

// La fila con fecha de la barra lateral (D789): las tres familias de títulos de Lega dan la misma forma.
describe('datedTitle', () => {
  it('día de rodaje: fecha ISO, jornada y lugar', () => {
    expect(datedTitle('2025-11-05 | Día 05 | Frente Este Robles')).toEqual({
      date: '05/11',
      year: 2025,
      jornada: 'D05',
      place: 'Frente Este Robles',
      note: null,
    });
  });

  it('día sin reporte: la parte del medio queda como nota', () => {
    expect(datedTitle('2025-10-30 | Sin reporte | Casa Tilos')).toMatchObject({ date: '30/10', jornada: null, place: 'Casa Tilos', note: 'Sin reporte' });
  });

  it('scouting: la locación (la tercera parte) ya no se pierde', () => {
    expect(datedTitle('260106 | Scouting técnico VFX | Sempro Eliseo')).toEqual({
      date: '06/01',
      year: 2026,
      jornada: null,
      place: 'Sempro Eliseo',
      note: 'Scouting técnico VFX',
    });
  });

  it('el plan al lado de su reporte (D813): «Plan» no es el lugar ni la nota, y de «Plan · …» queda el resto', () => {
    expect(datedTitle('2026-05-12 | Día 40 | 7 Arcos | Plan')).toEqual({ date: '12/05', year: 2026, jornada: 'D40', place: '7 Arcos', note: null, plan: true });
    expect(datedTitle('2026-05-12 | Día 40 | Plan')).toEqual({ date: '12/05', year: 2026, jornada: 'D40', place: null, note: null, plan: true });
    expect(datedTitle('2026-05-12 | Día 40 | Plan · Casa Violeta')).toMatchObject({ place: 'Casa Violeta', note: null, plan: true });
    // El segundo plan del mismo día (*Create another*): el número no es un lugar.
    expect(datedTitle('2026-05-12 | Día 40 | Plan · 2')).toMatchObject({ place: null, note: null, plan: true });
    expect(datedTitle('2026-05-12 | Día 40 | 7 Arcos | Plan · 2')).toMatchObject({ place: '7 Arcos', note: null, plan: true });
    expect(datedTitle('2026-05-12 | Día 40 | Planta Cardal')).toEqual({ date: '12/05', year: 2026, jornada: 'D40', place: 'Planta Cardal', note: null });
  });

  it('plan: jornada y fecha en la misma parte', () => {
    expect(datedTitle('D37 26.01.18 | Centro Viejo')).toMatchObject({ date: '18/01', year: 2026, jornada: 'D37', place: 'Centro Viejo', note: null });
    expect(datedTitle('D03_26.03.25 | Estudio')).toMatchObject({ date: '25/03', jornada: 'D03', place: 'Estudio' });
  });

  it('plan de DEMO con «|»: el día de la semana y la unidad van a la nota, nunca son el lugar (D792)', () => {
    expect(datedTitle('D02 | 26.03.24 | Autos Pedro de Luna | Mar')).toEqual({
      date: '24/03',
      year: 2026,
      jornada: 'D02',
      place: 'Autos Pedro de Luna',
      note: 'Mar',
    });
    expect(datedTitle('D20 | U2 | 26.04.16 | Aeropuerto | Jue')).toMatchObject({ jornada: 'D20', place: 'Aeropuerto', note: 'U2 · Jue' });
    expect(datedTitle('D05 | 26.03.27 | Vier')).toMatchObject({ jornada: 'D05', place: null, note: 'Vier' });
    // «Mar del Plata» no es un martes; y un día de la semana no es el lugar aunque la app lo reconozca como locación.
    expect(datedTitle('D09 | 26.04.03 | Mar del Plata | Vie')).toMatchObject({ place: 'Mar del Plata', note: 'Vie' });
    const isLoc = (t: string) => t === 'Mar' || t === 'Galpón';
    expect(datedTitle('D09 | 26.04.03 | Galpón | Mar', isLoc)).toMatchObject({ place: 'Galpón', note: 'Mar' });
    expect(datedTitle('D09 | 26.04.03 | Otro | Mar', isLoc)).toMatchObject({ place: 'Otro', note: 'Mar' });
    expect(datedTitle('D09 | 26.04.03 | Taller | Mi')).toMatchObject({ place: 'Taller', note: 'Mi' });
    expect(datedTitle('D09 | 26.04.03 | Taller | Mie\u0301rcoles')).toMatchObject({ place: 'Taller' });
    expect(datedTitle('D09 | 26.04.03 | Taller | Wed')).toMatchObject({ place: 'Taller', note: 'Wed' });
  });

  it('solo la fecha: sin lugar', () => {
    expect(datedTitle('2026-02-19 | Day 59')).toMatchObject({ date: '19/02', jornada: 'D59', place: null, note: null });
  });

  it('sin una fecha clara, nada: la fila se ve como siempre', () => {
    expect(datedTitle('Bloque 2')).toBeNull();
    expect(datedTitle('Scouting técnico VFX')).toBeNull();
    // Dos fechas, o una que se lee de dos formas (`05.11`: 5 nov o 11 may), no se eligen.
    expect(datedTitle('2026-01-05 | 2026-01-06 | Doble')).toBeNull();
    expect(datedTitle('D19 05.11 | Ceibos')).toBeNull();
    // La fecha metida en una parte con otras palabras no es la fecha del título.
    expect(datedTitle('Notas del 26.01.18 | Centro')).toBeNull();
  });

  it('un lugar con números no es una fecha', () => {
    expect(datedTitle('2025-11-05 | Día 05 | Robles 2200')).toMatchObject({ place: 'Robles 2200' });
  });

  it('las partes que son solo números (una escena, una hora) se quedan en la fila', () => {
    expect(datedTitle('2025-11-05 | Día 05 | 101_074')).toMatchObject({ place: '101_074' });
    expect(datedTitle('2025-11-05 | 2200')).toMatchObject({ place: '2200' });
    expect(datedTitle('2025-11-05 | 9.30 | Casa')).toMatchObject({ place: 'Casa', note: '9.30' });
  });

  it('la jornada no se lee del lugar', () => {
    expect(datedTitle('2025-11-05 | Galpón D3')).toMatchObject({ jornada: null, place: 'Galpón D3' });
    expect(datedTitle('2025-11-05 | Plató D2 | Día 05')).toMatchObject({ jornada: 'D05', place: 'Plató D2' });
  });

  it('el lugar es la parte que la app reconoce como locación', () => {
    const isLoc = (t: string) => t === 'Casa';
    expect(datedTitle('2025-11-05 | D05 | Casa | Interior | Noche', isLoc)).toMatchObject({ jornada: 'D05', place: 'Casa', note: 'Interior · Noche' });
    expect(datedTitle('2025-11-05 | D05 | Casa | Noche')).toMatchObject({ place: 'Noche', note: 'Casa' });
  });

  it('lo que sigue a «Plan ·» es la nota del plan, sea o no una locación (D815)', () => {
    const isLoc = (t: string) => t === 'ACMA' || t === 'ACMA Salon Azul';
    expect(datedTitle('2026-05-15 | Día 43 | ACMA | Plan · ACMA Salon Azul', isLoc)).toMatchObject({ plan: true, planNote: 'ACMA Salon Azul' });
    expect(datedTitle('2026-05-12 | Día 40 | 7 Arcos | Plan · Casa Violeta')).toMatchObject({ plan: true, planNote: 'Casa Violeta' });
    // Sin nada después de «Plan», o con el número de *Create another*: sin nota.
    expect(datedTitle('D02 | 26.03.24 | Autos Pedro de Luna | Mar | Plan')).not.toHaveProperty('planNote');
    expect(datedTitle('2026-05-12 | Día 40 | 7 Arcos | Plan · 2')).not.toHaveProperty('planNote');
  });

  it('títulos vacíos y con «|» repetidos', () => {
    expect(datedTitle('')).toBeNull();
    expect(datedTitle('2025-11-05 || Día 05 ||| Casa')).toMatchObject({ jornada: 'D05', place: 'Casa', note: null });
  });
});
