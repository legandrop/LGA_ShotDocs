import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// En castellano se escribe «click», con CK, nunca sin la K (Lega, 2026-12-23; D859). Se miran los archivos enteros de la
// app (los textos de `i18n`, la ayuda, los recorridos, el documento de práctica, las plantillas y lo que quede escrito a
// mano en un componente) y no solo el diccionario: así un texto nuevo cae acá esté donde esté. Las pruebas no se miran.

const SRC = resolve(__dirname, '..');
const SHORT = /(?<![\p{L}\d_])(?:clics?|cliqu[eé]\p{L}*)(?![\p{L}\d_])/giu;

function files(dir = SRC, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else if (/\.(tsx?|css|html)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

const found = (text: string) => text.match(SHORT) ?? [];

describe('«click» se escribe con CK', () => {
  it('ningún texto de la app lo dice sin la K', () => {
    const all = files();
    const has = (part: string) => all.some((path) => relative(SRC, path).replaceAll('\\', '/') === part);
    for (const part of ['i18n/sidebar.ts', 'i18n/lazy/help.ts', 'i18n/lazy/tutorial.ts', 'tour/catalog.ts', 'tutorial/practice.es.ts', 'templates/builtin.es.ts']) expect(has(part), part).toBe(true);
    const wrong = all.flatMap((path) =>
      readFileSync(path, 'utf8')
        .split('\n')
        .flatMap((line, i) => (found(line).length ? [`${relative(SRC, path)}:${i + 1} ${line.trim().slice(0, 120)}`] : [])),
    );
    expect(wrong).toEqual([]);
  });

  it('reconoce las formas sin la K y deja pasar las buenas', () => {
    for (const bad of ['un clic', 'Clic', 'dos clics', 'Shift+clic', '**Doble clic**', 'cliquear', 'cliqueable']) expect(found(bad), bad).toHaveLength(1);
    for (const good of ['un click', 'Clicks', 'Shift+click', 'clickear', 'onClick', 'clickMod', 'cliente', 'clientes', 'clip', 'bicicleta']) expect(found(good), good).toHaveLength(0);
  });
});
