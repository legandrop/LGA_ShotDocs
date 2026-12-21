import { Md5 } from '../media/md5';
import type { SceneLink } from './remote';

// Las relaciones publicadas (D857, Docs/Doc_Compartir_Escenas.md, sección 14): la huella que comparan la app y la base
// (`scene_links_digest`) para no mandar nada cuando no cambió nada. Puro: sin red y sin el árbol.

const bytes = new TextEncoder();

/** Orden de la base: por escena y después por página (los uuid en minúsculas se ordenan igual como texto). */
export function sortSceneLinks(links: readonly SceneLink[]): SceneLink[] {
  return [...links].sort((a, b) => (a.scene !== b.scene ? (a.scene < b.scene ? -1 : 1) : a.page < b.page ? -1 : a.page > b.page ? 1 : 0));
}

/**
 * La huella de una lista de relaciones, igual a `scene_links_digest`: el `md5` de las líneas `escena|página|tipo`, en
 * orden, unidas con un salto de línea. Sin relaciones, el `md5` del texto vacío.
 */
export function sceneLinksDigest(links: readonly SceneLink[]): string {
  const text = sortSceneLinks(links)
    .map((l) => `${l.scene}|${l.page}|${l.kind}`)
    .join('\n');
  return new Md5().update(bytes.encode(text)).digest();
}

/** La marca corta de lo que se mandó de una escena (sus líneas `página|tipo`): vacía si se mandó sin relaciones. */
export function sentMark(lines: readonly string[]): string {
  return lines.length === 0 ? '' : new Md5().update(bytes.encode(lines.join('\n'))).digest();
}

/** Las relaciones de cada escena, como texto ordenado (`página|tipo`), para saber cuáles cambiaron. */
export function linksByScene(links: readonly SceneLink[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const l of sortSceneLinks(links)) out.set(l.scene, [...(out.get(l.scene) ?? []), `${l.page}|${l.kind}`]);
  return out;
}
