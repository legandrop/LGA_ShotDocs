import { describe, expect, it } from 'vitest';
import { FLASH_AIR, flashBox } from './flashBackground';

// El fondo del lugar al que se llega (D864): un solo rectángulo para toda la sección, con el mismo aire a los dos lados.

const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });
const HOST = box(300, 100, 1128, 2000);
/** El editor llena la página: 54 px de margen a cada lado del texto (354 a 1074). */
const EDITOR = HOST;

describe('flashBox', () => {
  it('sobresale 28 px a cada lado del texto, en coordenadas de la página', () => {
    const r = flashBox([box(354, 200, 1074, 240)], EDITOR, HOST)!;
    expect(FLASH_AIR).toBe(28);
    expect([r.left, r.width]).toEqual([354 - 28 - 300, 720 + 56]);
    expect([r.top, r.height]).toEqual([98, 44]);
    expect(r.full).toBe(false);
  });

  it('una lista con sangría o una fila de fotos no lo escalonan: abarca del primero al último', () => {
    const list = flashBox([box(354, 200, 1074, 240), box(378, 240, 1074, 270), box(402, 270, 1074, 300)], EDITOR, HOST)!;
    expect([list.left, list.width, list.height]).toEqual([26, 776, 104]);
    const photos = flashBox([box(354, 200, 588, 360), box(596, 200, 831, 360), box(839, 200, 1074, 360)], EDITOR, HOST)!;
    expect([photos.left, photos.width]).toEqual([26, 776]);
  });

  it('donde hay menos margen usa el que haya, igual a los dos lados, y no sale de la página', () => {
    const phone = box(0, 60, 390, 3000);
    const r = flashBox([box(20, 200, 370, 240)], phone, phone)!;
    expect([r.left, r.width, r.full]).toEqual([0, 390, true]);
    // Con sangría: a la derecha hay 20, y a la izquierda también usa 20.
    const nested = flashBox([box(68, 200, 370, 240)], phone, phone)!;
    expect([nested.left, nested.width]).toEqual([48, 342]);
    // Algo más ancho que la página no lo achica.
    expect(flashBox([box(20, 200, 500, 240)], phone, phone)!.width).toBe(480);
  });

  it('lo colapsado no cuenta; con todo colapsado, no hay fondo', () => {
    expect(flashBox([box(354, 200, 1074, 240), box(0, 0, 0, 0)], EDITOR, HOST)!.top).toBe(98);
    expect(flashBox([box(0, 0, 0, 0)], EDITOR, HOST)).toBeNull();
    expect(flashBox([], EDITOR, HOST)).toBeNull();
  });
});
