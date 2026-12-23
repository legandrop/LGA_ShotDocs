// El lector de escenas y locaciones de las relaciones en vivo (Docs/Doc_Relaciones.md, sección 2). Puro: sin Yjs,
// sin React y sin el árbol. Recibe qué escenas y locaciones existen (`buildRegistry`) y un texto, y devuelve dónde se
// nombra cada una. Es la gramática medida sobre todo FARO (139 de 139 secciones de reporte a su escena exacta, 0 de
// más, 83 de 83 escenas en los planning, 0 pendientes falsos):
//
// - Una escena con letra propia (`101_069A`) es su propia escena y nunca se pliega a la base; la letra queda como
//   «parte» (`1074C` → `101_074`, parte C) solo si esa escena con letra no existe.
// - Formas: nombre de plano (`FARO_105_027_010`, y el de la post `FARO_5027_010`), canónica (`105_027`, `105-027`,
//   `105_027b`), compacta (`5027b`, `H1067`, `2065A_PD`; es la de la post, la que se muestra en una serie), con cero
//   (`0116B`, solo en títulos), corta (`5-27A`), «Esc 27» dentro de su episodio; continuaciones «+ 029B», «/46», «+C»,
//   «+14» y rangos «105_70-72».
// - El dígito de la forma compacta sale de los episodios que existen en el proyecto (101…109 → 1…9, también 201…);
//   si dos episodios terminan igual, la forma compacta se apaga (salvo con el episodio de la página).
// - En un título, una forma compacta o corta cuenta solo si es lo primero del título o va después de «Escena/Sc».
//   En el texto, solo con «Escena/Sc/plano/toma» delante, con letra pegada, con H delante o con «plano» después: los
//   años, las direcciones y las cantidades de 4 cifras quedan afuera.
// - Proyectos sin episodios (un largo, escenas 1–120; D383): la escena se escribe con 3 cifras y su letra
//   (`074`, `069A`). Cuenta con «Escena/Esc./Sc/Scene» delante (en el texto o en un título) o como lo primero de un
//   título si tiene 3 cifras con ceros (`074`, `074A`), 3 cifras con «|», «-», «:», «.» o nada después (`120 |
//   Plaza`), o lo sigue INT/EXT (`12 - INT. COCINA`; D391). Nunca una letra pegada a 1–2 cifras («3D Tracking»,
//   «4K Plates»), una lista numerada («1. General») ni un número suelto.
// - Locaciones: por nombre o alias, palabra entera, sin tildes ni mayúsculas; los genéricos («Estudio», «Casa»…)
//   y los alias de menos de 4 letras que no van en mayúsculas no se reconocen solos. Donde se espera un lugar (el título
//   de un día, el valor de un campo de locación: `dayTitle`), valen además los alias de una palabra y los genéricos que
//   alguien escribió en la locación, estos solo como parte entera del valor (D529–D531, `aliases.ts`).

export type HitKind = 'scene' | 'pending' | 'loc';
export type HitForm = 'shot' | 'canonical' | 'compact' | 'zero' | 'short' | 'episode' | 'flat' | 'list' | 'range' | 'name';

export interface Hit {
  /** Dónde está, en posiciones del texto recibido. */
  s: number;
  e: number;
  kind: HitKind;
  /** La escena (`101_074`, `074`), el pendiente o el nombre de la locación. */
  ref: string;
  /** La letra que nombra una parte de la escena (`1074C` sin escena `101_074C`): `C`. */
  part: string;
  form: HitForm;
  /** Lo nombra sin dibujarse aparte (las escenas del medio de un rango, o encimadas con otra). */
  hidden?: boolean;
}

export interface ScanContext {
  /** El texto es un título (cambia la regla de los números sueltos). */
  heading?: boolean;
  /** El episodio de la página (la de una escena o lo que está adentro de una): «Esc 27» → `105_027`. */
  ep?: string | null;
  /**
   * Se espera un lugar: el título de un día de rodaje (su lugar, D398) o el valor de un campo de locación (D530). Valen
   * también los alias de lugar (D417) y los genéricos escritos, como parte entera (D531).
   */
  dayTitle?: boolean;
}

export interface SceneInput {
  /** El código como venga (`101_074`, `101-074`, `101_69a`, `74`): se pasa a la forma canónica. */
  code: string;
  pageId?: string | null;
}

export interface LocationInput {
  name: string;
  aliases?: string[];
  /** Alias que valen solo donde se espera un lugar (D417): «Conventillo» de `Conventillo (Aromos 247)`, «Alameda» escrito. */
  dayTitleAliases?: string[];
  /** Alias escritos genéricos o cortos: solo donde se espera un lugar y como parte entera (D531): «Estudio», «Europa». */
  wholeAliases?: string[];
  pageId?: string | null;
}

/** Un nombre escrito que no cuenta por un conflicto (D533, D534): lo comparte otra locación o es el nombre de otra. */
export interface AliasNote {
  /** La locación donde está escrito. */
  loc: string;
  /** El nombre como está escrito. */
  alias: string;
  /** `shared`: otra locación escribió el mismo; `name`: es el nombre de otra locación. */
  kind: 'shared' | 'name';
  /** Las otras locaciones. */
  others: string[];
}

export interface SceneEntry {
  code: string;
  /** El episodio (`101`), o '' en un proyecto sin episodios. */
  ep: string;
  /** El número con 3 cifras (`074`). */
  n: string;
  letter: string;
  pageId: string | null;
}

export interface LocationEntry {
  name: string;
  /**
   * Todas las formas (D536): el nombre, las partes del título, el nombre sin paréntesis y lo escrito en «Otros nombres»,
   * valgan en el texto o solo donde se espera un lugar. Es lo que muestran el Map, la lupa y la cabecera («also»).
   */
  aliases: string[];
  /** Lo mismo (el nombre que usa el plan de los alias): para comparar al crear una locación (D525). */
  forms: string[];
  pageId: string | null;
}

export interface Registry {
  scenes: Map<string, SceneEntry>;
  /** Los episodios que existen (`101`, `102`…). */
  eps: Set<string>;
  /** Las bases (sin letra) de todas las escenas, también de las que solo existen con letra. */
  bases: Set<string>;
  /** El dígito de la forma compacta → su episodio; `null` si es ambiguo (101 y 201). */
  epByDigit: Map<string, string | null>;
  /** El proyecto tiene escenas sin episodio (D383). */
  flat: boolean;
  locations: Map<string, LocationEntry>;
  /** Alias de locación ya normalizados, del más largo al más corto. */
  locAlias: { f: string; name: string }[];
  /**
   * Los alias de lugar: los mismos más los que valen solo donde se espera un lugar (D417; el título de un día o un campo
   * de locación), del más largo al más corto. `whole`: solo como parte entera del valor (D531).
   */
  locDayTitleAlias: { f: string; name: string; whole?: boolean }[];
  /** Los nombres escritos que no cuentan por un conflicto (D534), para avisarlo en la cabecera de la locación. */
  aliasNotes: AliasNote[];
  /** Cambia cuando cambia lo que se reconoce (para no volver a leer de más). */
  signature: string;
}

export const pad3 = (n: string | number): string => String(n).padStart(3, '0');

/** Sin tildes ni mayúsculas. */
export function fold(s: string): string {
  return (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Como `fold`, pero con el mismo largo que el original (las posiciones de lo encontrado tienen que caer en el texto
 * original). Si alguna letra cambia de largo al normalizar (el coreano se descompone), va letra por letra.
 */
export function foldSameLength(s: string): string {
  const f = fold(s);
  if (f.length === s.length) return f;
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    // Una mitad de un par sustituto queda como está.
    const g = /[\uD800-\uDFFF]/.test(c) ? c : fold(c);
    out += g.length === 1 ? g : c;
  }
  return out;
}

const CODE_EP = /^(\d{3})\s?[-_]\s?(\d{1,3})([A-Za-z])?$/;
const CODE_FLAT = /^(\d{1,3})([A-Za-z])?$/;

/** La forma canónica de un código de escena (`101-74a` → `101_074A`, `74` → `074`), o `null` si no es uno. */
export function sceneCode(raw: string | null | undefined): string | null {
  const s = (raw ?? '').trim();
  let m = CODE_EP.exec(s);
  if (m) return `${m[1]}_${pad3(m[2])}${(m[3] ?? '').toUpperCase()}`;
  m = CODE_FLAT.exec(s);
  if (m && +m[1] > 0) return `${pad3(m[1])}${(m[2] ?? '').toUpperCase()}`;
  return null;
}

/** El episodio de un código interno (`101_013` → `101`), o `null` sin episodio (`074`, un largo). */
export function episodeOfCode(code: string | null | undefined): string | null {
  return code && /^\d{3}_/.test(code) ? code.slice(0, 3) : null;
}

/**
 * De dónde sale el episodio de la forma de la post (`1013`): el registro del proyecto (`epByDigit`) y el episodio de la
 * página o de la carpeta. Sin nada, la cifra es la última de `10D` (FARO: 101…109).
 */
export interface SceneCodeContext {
  R?: Pick<Registry, 'epByDigit'> | null;
  ep?: string | null;
}

const lastDigit = (ep: string) => String(+ep.slice(1));

/**
 * El episodio de la cifra de la forma de la post (`1` de `1013`), o `null`. Como `epOf` de `scan`: primero el registro
 * (si dos episodios terminan igual, 101 y 201, no se adivina), después el episodio de contexto; sin registro, `10D`. Con
 * registro y sin ese episodio (un largo no tiene ninguno) no hay.
 */
export function episodeOfDigit(d: string, ctx: SceneCodeContext = {}): string | null {
  const e = ctx.R?.epByDigit.get(d);
  if (e) return e;
  if (ctx.ep && /^\d{3}$/.test(ctx.ep) && lastDigit(ctx.ep) === d) return ctx.ep;
  return ctx.R ? null : `10${d}`;
}

// La forma de la post (PipeSync, Flow): la última cifra del episodio y las 3 de la escena (`1013`, `2016A`, `H1067`).
// Con hasta dos letras, como el código interno (`101_013AB` se muestra `1013AB` y se lee de vuelta).
const CODE_POST = /^[hH]?([1-9])(\d{3})([A-Za-z]{1,2})?$/;

/** Solo la forma de la post (`1013` → `101_013`, `2016a` → `102_016A`), con su contexto, o `null`. */
export function postSceneCode(raw: string | null | undefined, ctx: SceneCodeContext = {}): string | null {
  const m = CODE_POST.exec((raw ?? '').trim());
  if (!m || +m[2] === 0) return null;
  const ep = episodeOfDigit(m[1], ctx);
  return ep ? `${ep}_${m[2]}${(m[3] ?? '').toUpperCase()}` : null;
}

/**
 * El código interno de lo que escribió alguien o mandó otro programa (Docs/Doc_Relaciones.md, «Códigos de escena»): la
 * forma canónica (`101_013`, `101-13a`, `074`) y, además, la de la post (`1013`, `2016A`) cuando hay contexto de serie
 * (ver `episodeOfDigit`). El código que se guarda y se compara sigue siendo el canónico: una versión vieja no entiende
 * `1013` y lo volvería a escribir desde el título.
 */
export function normalizeSceneCode(raw: string | null | undefined, ctx: SceneCodeContext = {}): string | null {
  return sceneCode(raw) ?? postSceneCode(raw, ctx);
}

/**
 * Cómo se muestra un código (la forma de la post, v0.319): `101_013` → `1013`, `101_033A` → `1033A`. Solo los episodios
 * 101–109 y, con el registro, si la cifra no es de dos episodios (101 y 201): si no, el código queda como está, igual
 * que el de un largo (`074`). Siempre se puede leer de vuelta con `normalizeSceneCode` y el mismo registro.
 */
export function sceneLabel(code: string, R?: Pick<Registry, 'epByDigit'> | null): string {
  const m = /^10([1-9])_(\d{3}[A-Z]{0,2})$/.exec(code);
  if (!m) return code;
  if (R && R.epByDigit.get(m[1]) !== `10${m[1]}`) return code;
  return m[1] + m[2];
}

function splitCode(code: string): { ep: string; n: string; letter: string } {
  const m = /^(?:(\d{3})_)?(\d{3})([A-Z]?)$/.exec(code)!;
  return { ep: m[1] ?? '', n: m[2], letter: m[3] };
}

/** Las locaciones con estos nombres no se reconocen solas: son palabras comunes. */
const GENERIC = new Set(['estudio', 'europa', 'abril', 'centro', 'casa', 'studio', 'europe', 'center', 'centre', 'house']);

/**
 * Si un nombre o alias de locación se reconoce solo en el texto: no es una palabra común (`Estudio`, `Casa`) ni tiene
 * menos de 4 letras salvo en mayúsculas (`CABA` sí, `Bar` no). Lo usa también *Create location* (D525) para avisar.
 */
export function recognizedAlone(alias: string): boolean {
  const f = fold(alias).trim();
  return !!f && !GENERIC.has(f) && !(f.length < 4 && alias !== alias.toUpperCase());
}

export function buildRegistry(input: { scenes: SceneInput[]; locations: LocationInput[]; notes?: AliasNote[] }): Registry {
  const scenes = new Map<string, SceneEntry>();
  for (const s of input.scenes) {
    const code = sceneCode(s.code);
    if (!code || scenes.has(code)) continue;
    scenes.set(code, { code, ...splitCode(code), pageId: s.pageId ?? null });
  }
  const eps = new Set<string>();
  const bases = new Set<string>();
  let flat = false;
  for (const s of scenes.values()) {
    if (s.ep) eps.add(s.ep);
    else flat = true;
    bases.add(s.ep ? `${s.ep}_${s.n}` : s.n);
  }
  const epByDigit = new Map<string, string | null>();
  for (const ep of eps) {
    const d = String(+ep.slice(1));
    if (d.length !== 1) continue;
    epByDigit.set(d, epByDigit.has(d) ? null : ep);
  }
  const locations = new Map<string, LocationEntry>();
  for (const l of input.locations) {
    const name = l.name.trim();
    if (!name || locations.has(name)) continue;
    const forms = [...new Set([name, ...(l.aliases ?? []), ...(l.dayTitleAliases ?? []), ...(l.wholeAliases ?? [])].map((a) => a.trim()).filter(Boolean))];
    locations.set(name, { name, aliases: forms, forms, pageId: l.pageId ?? null });
  }
  const usable = (a: string) => (recognizedAlone(a) ? fold(a).trim() : null);
  const longestFirst = (a: { f: string }, b: { f: string }) => b.f.length - a.f.length || (a.f < b.f ? -1 : a.f > b.f ? 1 : 0);
  const locAlias: Registry['locAlias'] = [];
  const locDayTitleAlias: Registry['locDayTitleAlias'] = [];
  // Los de texto: el nombre y los alias de la primera entrada con ese nombre (no las formas de lugar).
  const firstOf = new Map<string, LocationInput>();
  for (const l of input.locations) if (!firstOf.has(l.name.trim())) firstOf.set(l.name.trim(), l);
  for (const l of locations.values()) {
    for (const a of new Set([l.name, ...(firstOf.get(l.name)?.aliases ?? [])])) {
      const f = usable(a);
      if (f) locAlias.push({ f, name: l.name });
    }
  }
  for (const l of input.locations) {
    const name = l.name.trim();
    if (!locations.has(name)) continue;
    for (const a of l.dayTitleAliases ?? []) {
      const f = usable(a);
      if (f && !locAlias.some((x) => x.f === f) && !locDayTitleAlias.some((x) => x.f === f && x.name === name)) locDayTitleAlias.push({ f, name });
    }
    // Los genéricos escritos (D531): sin pasar por `recognizedAlone`, solo como parte entera de un lugar.
    for (const a of l.wholeAliases ?? []) {
      const f = fold(a).replace(/\s+/g, ' ').trim();
      if (f && !locAlias.some((x) => x.f === f) && !locDayTitleAlias.some((x) => x.f === f && x.name === name)) locDayTitleAlias.push({ f, name, whole: true });
    }
  }
  locAlias.sort(longestFirst);
  locDayTitleAlias.push(...locAlias);
  locDayTitleAlias.sort(longestFirst);
  const signature = [
    [...scenes.keys()].sort().join(','),
    locAlias.map((a) => `${a.f}=${a.name}`).join(','),
    locDayTitleAlias.map((a) => `${a.f}=${a.name}${a.whole ? '!' : ''}`).join(','),
  ].join('|');
  return { scenes, eps, bases, epByDigit, flat, locations, locAlias, locDayTitleAlias, aliasNotes: input.notes ?? [], signature };
}

// Lo que va antes de un número para que cuente en el texto: «Escena», «Esc.», «Sc», «Scene», «plano», «toma»…
// Palabra entera (no el final de «disc» ni de «kiosc»; D385).
const CTX_BEFORE = /(?<![\p{L}\p{N}])(escena|esc\.?|sc\.?|scene|plano|planos|shot|seq|toma)\s*[:#nº°]?\s*\(?$/iu;
// Lo mismo, solo con las palabras que dicen «escena» (proyectos sin episodios: «plano 12» no es la escena 12).
// «Esc» sin punto solo con un número de 2 cifras o más: «Presioná Esc 2 veces» es la tecla (D392).
const SCENE_WORD = '(?<![\\p{L}\\p{N}])(?:escena|esc\\.|esc(?=\\s*[:#nº°]?\\s*\\d{2})|sc\\.?|scene)\\s*[:#nº°]?\\s*';
// Lo que puede seguir al número: una letra (con un dígito o «Ins» pegados: `1016A1`, `101_033AIns`) o «Ins».
const SUF = '((?:[A-Za-z](?:\\d|Ins|ins|INS)?)|Ins|ins)?';
// Continuaciones: «+14», «+ 029B», «/46», «+C», rango «-72»; «, 23» e «y 23» solo con 2-3 cifras.
const CONT = /^(\s*(?:[+/]|,|y|-)\s*)(\d{1,4}|[A-Za-z])([A-Za-z]?)(?=\W|_|$)/;
const MASK = /https?:\/\/\S+|www\.\S+|[\w.+-]+@[\w-]+\.[\w.]+/g;

const RE_SHOT = /\b[A-Z]{2,6}_(\d{3})_(\d{1,3})([A-Za-z]?)(?=_|\b)(?:_\d{2,3})?/g;
// El plano con la forma de la post (`FARO_1066_010`, `FARO_1066_0160_VAL`, el inserto `FARO_1033A-INS_010`). El número
// de plano es obligatorio, y nunca el nombre de una foto de cámara (`IMG_1066_01.jpg`, `DSC_1066_002.NEF`) ni una fecha
// (`FARO_2026_02_19`, `PLAN_2025_10_01`): serían la escena 101_066 o 102_026. El registro no sabe el código del proyecto
// (`FARO`), así que se excluye lo que no es un plano.
const CAMERA = 'IMG|DSC|DSCF|DSCN|DJI|MVI|GOPR|GP|PXL|VID|MOV|CIMG|SAM';
const RE_POST_SHOT = new RegExp(`\\b(?!(?:${CAMERA})_)[A-Z]{2,6}_[hH]?([1-9])(\\d{3})(?!_\\d{2}_\\d{2}(?!\\d))([A-Za-z]?)(?:-[A-Za-z]+)?_\\d{2,4}(?=_|\\b)`, 'g');
const RE_CAN = new RegExp(`(?<![\\w/=.:])(\\d{3})\\s?[-_]\\s?(\\d{1,3})${SUF}(?=_|\\b)`, 'g');
// Un rango (`5070-72`, como `105_70-72`) sí; una toma (`5052-01-03`) o una fecha (`2026-11-05`) no: después del `-` y
// sus cifras viene otro `-` (o `/`, `.`) con una cifra. Antes de v0.321 se descartaba todo `-` con cifra y un rango no
// nombraba ninguna escena.
const RE_CMP = new RegExp(`(?<![\\w./:=#-])[hH]?([1-9])(\\d{3})${SUF}(?=_|\\b)(?![.,]\\d|-\\d+[-/.]\\d|-\\d{4})`, 'g');
const RE_ZERO = new RegExp(`(?<![\\w./:=#-])0([1-9])(\\d{2})${SUF}(?=_|\\b)`, 'g');
const RE_SHORT = /(?<![\w/.:=-])[hH]?([1-9])-(\d{1,3})([A-Za-z]?)\b(?![-/.]\d)/g;
const RE_EP = new RegExp(`${SCENE_WORD}(\\d{1,3})${SUF}(?=_|\\b)`, 'giu');
// Sin episodios (D383).
const RE_FLAT_WORD = new RegExp(`${SCENE_WORD}(\\d{1,3})${SUF}(?=_|\\b)`, 'giu');
const RE_FLAT_HEAD = /^([\s(\[«"'·•:–-]*)(\d{1,3})([A-Za-z]?)(?=$|[^\w])/;
const RE_FLAT_SHOT = /\b[A-Z]{2,6}_(\d{3})([A-Za-z]?)_\d{2,4}\b/g;

const RE_SCENE_WORD = new RegExp(SCENE_WORD, 'giu');

/**
 * Dónde empieza la palabra que dice «escena» pegada antes de un número reconocido que va de `s` a `e` («Escena 59»,
 * «Sc. 74A», «esc 27»), o `s` si no hay. Para dibujar la mención entera en el editor (D776): el lector y el índice siguen
 * marcando solo el número.
 */
export function sceneWordStart(text: string, s: number, e: number): number {
  // Con las URLs tapadas, como las lee `scan`: «…/escena 105_027» escrito sin link no presta su «escena».
  const masked = text.slice(0, e).replace(MASK, (u) => ' '.repeat(u.length));
  RE_SCENE_WORD.lastIndex = Math.max(0, s - 32);
  let m: RegExpExecArray | null;
  while ((m = RE_SCENE_WORD.exec(masked)) && m.index < s) if (m.index + m[0].length === s) return m.index;
  return s;
}

/** Lo que separa las partes de un lugar (D531): `|`, `,`, `;`, `/`, `+`, `·`, paréntesis, `:` y « - » / « – ». */
const PLACE_SEP = /[|,;/+·():]| [-–] /;

/**
 * Si lo que va de `i` a `j` es una parte entera del lugar (D531): entre el borde o un separador y eso, solo espacios o
 * `?!.`. «Estudio | Autos», «Europa ?», «Locacion Real: Estudio» sí; «Estudio UnMuelle», «el estudio de sonido» no.
 */
export function wholePart(text: string, i: number, j: number): boolean {
  const before = text.slice(0, i).split(PLACE_SEP).pop() ?? '';
  const after = text.slice(j).split(PLACE_SEP)[0] ?? '';
  return /^[\s?!.]*$/.test(before) && /^[\s?!.]*$/.test(after);
}

/**
 * Dónde nombra un texto escenas, pendientes (escenas que no existen) y locaciones. Sin encimarse: gana lo que empieza
 * antes y, a igual inicio, lo más largo; lo encimado que nombra otra escena queda como `hidden`.
 */
export function scan(R: Registry, text: string, ctx: ScanContext = {}): Hit[] {
  const masked = text.replace(MASK, (m) => ' '.repeat(m.length));
  const out: Hit[] = [];
  const taken: [number, number][] = [];
  const free = (s: number, e: number) => !taken.some(([a, b]) => s < b && e > a);
  const before = (i: number) => masked.slice(Math.max(0, i - 16), i);
  const firstInHeading = (i: number) => /^[\s(\[«"'·•:–-]*$/.test(masked.slice(0, i));
  const key = (ep: string, n: string) => (ep ? `${ep}_${n}` : n);
  const resolve = (ep: string, num: string, letter: string | undefined): { id: string; part: string } | null => {
    const n = pad3(+num);
    const L = (letter ?? '').charAt(0).toUpperCase();
    if (L && R.scenes.has(key(ep, n) + L)) return { id: key(ep, n) + L, part: '' };
    if (R.scenes.has(key(ep, n))) return { id: key(ep, n), part: L };
    return null;
  };
  const epOf = (d: string): string | null => episodeOfDigit(d, { R, ep: ctx.ep });
  const push = (s: number, e: number, ep: string, num: string, letter: string | undefined, form: HitForm, strong: boolean) => {
    const r = resolve(ep, num, letter);
    if (r) {
      out.push({ s, e, kind: 'scene', ref: r.id, part: r.part, form });
      return r;
    }
    // Pendiente: solo formas fuertes, con un episodio que existe (o en un proyecto sin episodios), y si no existe ni la
    // base ni una variante con letra.
    const n = pad3(+num);
    if (strong && (ep ? R.eps.has(ep) : R.flat) && !R.bases.has(key(ep, n))) {
      out.push({ s, e, kind: 'pending', ref: key(ep, n), part: (letter ?? '').charAt(0).toUpperCase(), form });
    }
    return null;
  };
  const cont = (end: number, ep: string, num: string, digit?: string) => {
    let at = end;
    let last = +num;
    for (let k = 0; k < 5; k++) {
      const c = CONT.exec(masked.slice(at));
      if (!c) break;
      const sep = c[1].trim();
      const e = at + c[0].length;
      const s = at + c[1].length;
      let ok = false;
      let value = c[2];
      if (/^[A-Za-z]$/.test(value)) {
        if (sep === '+' || sep === '/') {
          const r = resolve(ep, String(last), value);
          if (r) {
            out.push({ s, e, kind: 'scene', ref: r.id, part: r.part, form: 'list' });
            ok = true;
          }
        }
      } else {
        // «1013 + 1014», «5055+5058»: la forma compacta entera, con el mismo dígito de episodio.
        if (value.length === 4) {
          if (!digit || value[0] !== digit) break;
          value = value.slice(1);
        }
        const n = +value;
        if (sep === '-') {
          if (n > last && n - last <= 5) {
            for (let q = last + 1; q <= n; q++) {
              const r = resolve(ep, String(q), q === n ? c[3] : '');
              if (r) {
                out.push({ s, e, kind: 'scene', ref: r.id, part: r.part, form: 'range', hidden: q !== n });
                ok = true;
              }
            }
          }
        } else if (!((sep === ',' || sep === 'y') && value.length < 2)) {
          const r = resolve(ep, value, c[3]);
          if (r) {
            out.push({ s, e, kind: 'scene', ref: r.id, part: r.part, form: 'list' });
            ok = true;
          }
        }
        last = n;
      }
      if (!ok) break;
      taken.push([at, e]);
      at = e;
    }
  };
  let m: RegExpExecArray | null;
  if (R.eps.size > 0) {
    // 1) Nombre de plano: FARO_105_027_010.
    RE_SHOT.lastIndex = 0;
    while ((m = RE_SHOT.exec(masked))) {
      const s = m.index;
      const e = s + m[0].length;
      if (!R.eps.has(m[1]) || !free(s, e)) continue;
      taken.push([s, e]);
      push(s, e, m[1], m[2], m[3], 'shot', false);
    }
    // 1b) Nombre de plano de la post: FARO_1066_010 (la cifra del episodio, como la forma compacta).
    RE_POST_SHOT.lastIndex = 0;
    while ((m = RE_POST_SHOT.exec(masked))) {
      const s = m.index;
      const e = s + m[0].length;
      const ep = epOf(m[1]);
      if (!ep || !free(s, e)) continue;
      taken.push([s, e]);
      push(s, e, ep, m[2], m[3], 'shot', false);
    }
    // 2) Canónica: 105_027, 105-027, 105_027b, 103_045/46, 105_70-72.
    RE_CAN.lastIndex = 0;
    while ((m = RE_CAN.exec(masked))) {
      const s = m.index;
      const e = s + m[0].length;
      if (!R.eps.has(m[1]) || !free(s, e)) continue;
      // Una fecha (2025-11-26) o un plate (105_52-02-09).
      if (/^-\d{2}-\d/.test(masked.slice(e - 3)) || /\d{4}-\d{2}-\d{2}/.test(masked.slice(Math.max(0, s - 2), e + 3))) continue;
      taken.push([s, e]);
      const r = push(s, e, m[1], m[2], m[3], 'canonical', m[2].length === 3);
      if (r || R.bases.has(`${m[1]}_${pad3(+m[2])}`)) cont(e, m[1], m[2]);
    }
    // 3) Compacta: 5027, 5027b, H1067, 2065A_PD.
    RE_CMP.lastIndex = 0;
    while ((m = RE_CMP.exec(masked))) {
      const s = m.index;
      const e = s + m[0].length;
      if (!free(s, e)) continue;
      const ep = epOf(m[1]);
      if (!ep) continue;
      const ctxOk = CTX_BEFORE.test(before(s));
      const plano = /^\s+plano/i.test(masked.slice(e));
      // En el texto, una letra pegada alcanza, salvo las de una unidad («1080p», «1080i», «4050K», «2030h»: la auditoría
      // de la v0.237, para el subrayado) si no existe la escena con esa letra.
      const unit = !!m[3] && /^[pikh]$/i.test(m[3]) && !/^[hH]/.test(m[0]) && !R.scenes.has(key(ep, pad3(+m[2])) + m[3].toUpperCase());
      const ok = ctx.heading ? firstInHeading(s) || ctxOk : ctxOk || plano || (!!m[3] && !unit) || /^[hH]/.test(m[0]);
      if (!ok) continue;
      taken.push([s, e]);
      const r = push(s, e, ep, m[2], m[3], 'compact', ctxOk);
      if (r) cont(e, ep, m[2], m[1]);
    }
    // 4) Con cero, solo en títulos: 0116B, 0168.
    if (ctx.heading) {
      RE_ZERO.lastIndex = 0;
      while ((m = RE_ZERO.exec(masked))) {
        const s = m.index;
        const e = s + m[0].length;
        if (!free(s, e)) continue;
        const ep = epOf(m[1]);
        if (!ep || !(firstInHeading(s) || CTX_BEFORE.test(before(s)))) continue;
        taken.push([s, e]);
        push(s, e, ep, m[2], m[3], 'zero', false);
      }
    }
    // 5) Corta: 5-27, 5-27A, 4-5A (en un título como primera palabra, o con «Escena» delante).
    RE_SHORT.lastIndex = 0;
    while ((m = RE_SHORT.exec(masked))) {
      const s = m.index;
      const e = s + m[0].length;
      if (!free(s, e)) continue;
      const ep = epOf(m[1]);
      if (!ep) continue;
      if (!(CTX_BEFORE.test(before(s)) || (ctx.heading && firstInHeading(s)))) continue;
      taken.push([s, e]);
      const r = push(s, e, ep, m[2], m[3], 'short', false);
      if (r) cont(e, ep, m[2], m[1]);
    }
    // 6) Dentro de un episodio: «Esc 74» → 105_074.
    if (ctx.ep && R.eps.has(ctx.ep)) {
      RE_EP.lastIndex = 0;
      while ((m = RE_EP.exec(masked))) {
        const e = m.index + m[0].length;
        const s = e - (m[1] + (m[2] ?? '')).length;
        if (!free(s, e)) continue;
        taken.push([s, e]);
        push(s, e, ctx.ep, m[1], m[2], 'episode', true);
      }
    }
  }
  if (R.flat && R.eps.size === 0) {
    // Sin episodios (D383). Nombre de plano: ABC_074_010 (la escena y el plano).
    RE_FLAT_SHOT.lastIndex = 0;
    while ((m = RE_FLAT_SHOT.exec(masked))) {
      const s = m.index;
      const e = s + m[0].length;
      if (!free(s, e)) continue;
      taken.push([s, e]);
      push(s, e, '', m[1], m[2], 'shot', false);
    }
    // «Escena 74», «Sc. 74A», «escena 074», en el texto o en un título.
    RE_FLAT_WORD.lastIndex = 0;
    while ((m = RE_FLAT_WORD.exec(masked))) {
      const e = m.index + m[0].length;
      const s = e - (m[1] + (m[2] ?? '')).length;
      if (!free(s, e)) continue;
      taken.push([s, e]);
      const r = push(s, e, '', m[1], m[2], 'flat', true);
      if (r || R.bases.has(pad3(+m[1]))) cont(e, '', m[1]);
    }
    // Lo primero de un título (D391): con 3 cifras y ceros (`074`, `074A`), con 3 cifras y un separador o nada
    // (`120 | Plaza`), o seguido de INT/EXT/I/E (`12 - INT. COCINA`). Nunca una letra pegada a 1–2 cifras («3D
    // Tracking», «4K Plates») ni una lista numerada («1. General»).
    if (ctx.heading) {
      const h = RE_FLAT_HEAD.exec(masked);
      if (h) {
        const s = h[1].length;
        const e = s + h[2].length + h[3].length;
        const rest = masked.slice(e);
        const three = h[2].length === 3;
        const padded = three && h[2][0] === '0';
        const separated = /^\s*(?:$|\||[-–—:.]\s|[-–—:.]$)/.test(rest);
        const intExt = /^\s*(?:[-–—:.|]\s*)?(?:int|ext|i\/e)\b/i.test(rest);
        const ok = three ? padded || separated || intExt : !h[3] && intExt;
        if (ok && free(s, e)) {
          taken.push([s, e]);
          const r = push(s, e, '', h[2], h[3], 'flat', false);
          if (r) cont(e, '', h[2]);
        }
      }
    }
  }
  // 7) Locaciones por nombre o alias (palabra entera, sin tildes).
  const aliases: { f: string; name: string; whole?: boolean }[] = ctx.dayTitle ? R.locDayTitleAlias : R.locAlias;
  if (aliases.length > 0) {
    const f = foldSameLength(masked);
    for (const a of aliases) {
      let i = 0;
      while ((i = f.indexOf(a.f, i)) >= 0) {
        const j = i + a.f.length;
        const okL = i === 0 || !/[\p{L}\p{N}]/u.test(f[i - 1]);
        const okR = j >= f.length || !/[\p{L}\p{N}]/u.test(f[j]);
        const whole = !a.whole || wholePart(f, i, j);
        if (okL && okR && whole && free(i, j)) out.push({ s: i, e: j, kind: 'loc', ref: a.name, part: '', form: 'name' });
        i = j;
      }
    }
  }
  // Para dibujar sin superposiciones: gana el que empieza antes; a igual inicio, el más largo.
  out.sort((a, b) => a.s - b.s || b.e - b.s - (a.e - a.s) || Number(a.kind === 'loc') - Number(b.kind === 'loc'));
  const res: Hit[] = [];
  let end = -1;
  for (const x of out) {
    if (x.s < end || x.hidden) {
      const prev = res[res.length - 1];
      if (x.kind !== 'loc' && (!prev || x.ref !== prev.ref)) res.push({ ...x, hidden: true });
      continue;
    }
    res.push(x);
    end = x.e;
  }
  return res;
}
