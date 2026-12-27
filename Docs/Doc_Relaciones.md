# Relaciones en vivo: el motor (E1, v0.237)

La app reconoce sola, en el dispositivo, qué escenas y locaciones nombra cada página, y arma con eso un índice: dónde
se nombra cada escena (en un título de sección, en el texto o con un link), qué secciones abre y qué fotos hay en
cada una. Es el motor de la propuesta «D» (escribir libre, relacionar solo, preparar el día antes): la cabecera de
escena, locación y día, el subrayado pasivo, el `/` con escenas, el mapa y *Prepare tomorrow's report* (entregas E2
a E9) se dibujan con este índice. Esta entrega no muestra nada todavía, salvo el progreso de la primera lectura.

Nada de esto escribe en el documento ni sube a la base: se arma con lo que la persona ve y se recalcula al escribir.

## 1. Qué hay y dónde

| Pieza | Archivo | Qué hace |
|---|---|---|
| Lector | `src/relations/reader.ts` | Dado lo que existe (`buildRegistry`) y un texto, dónde nombra escenas, pendientes y locaciones (`scan`). Puro. |
| Lo de cada bloque | `src/search/extract.ts` (`unitsFromYDoc(doc, meta)`, `BlockMeta`) | En la misma pasada que el texto de la búsqueda: nivel de título, links a páginas (`/p/<id>`) y fotos (`sdmedia://`) de cada bloque. |
| Una página | `src/relations/pageRelations.ts` (`readPageRelations`) | Menciones (entidad → bloque, por título, texto o link) y secciones con sus fotos. Puro. |
| Qué es cada página | `src/relations/register.ts` (`registerProject`) | Con el tipo de `kind.ts` (E2): a qué escena o locación se refiere cada página, su episodio, su etapa; `graph: false` (sección 4). |
| El índice | `src/relations/relationIndex.ts` (`RelationIndex`, `entityRelations`, `pendingRelations`, `pageRelations`, `indexPages`) | Reconoce cada página con lo que ya leyó la búsqueda, de a poco y solo lo que cambió; la consulta es pura sobre una foto. |
| Lectura y caché | `src/search/projectIndex.ts`, `src/search/indexCache.ts` | El índice de la búsqueda, que ahora arranca al abrir el proyecto, se guarda en el dispositivo y relee la página abierta. |
| En la app | `src/ui/relationsUi.ts` (`RelationsSession`, `RelationsRunner`, `useIndexProgress`), `Sidebar.tsx` (`IndexProgress`), `Workspace.tsx` | Arranque, relectura a 500 ms, progreso y el objeto de depuración. |

## 2. El lector

Es la gramática de la maqueta S3/S4 (`engine.js`), portada a TypeScript y medida igual (sección 7):

- **Escenas con letra propia** (`101_069A`, `104_054A`) son su propia escena y nunca se pliegan a la base. La letra
  es una «parte» (`1074C` → `101_074`, parte C) solo si la escena con letra no existe.
- **Formas:** nombre de plano (`FARO_105_027_010`), canónica (`105_027`, `105-027`, `105_027b`), compacta (`5027b`,
  `H1067`, `2065A_PD`), con cero (`0116B`, solo en títulos), corta (`5-27A`), «Esc 27» dentro de su episodio;
  continuaciones `+ 029B`, `/46`, `+C`, `+14` y rangos `105_70-72` (las del medio, `hidden`: cuentan, no se dibujan).
- **El dígito de la forma compacta** sale de los episodios que existen (101…109 → 1…9, también 201…); si dos
  terminan igual (110 y 210), la forma compacta se apaga y queda la canónica.
- **La forma de la post (v0.319):** PipeSync y Flow escriben la escena con la última cifra del episodio y las 3 de la
  escena (`101_013` → `1013`, `102_016A` → `2016A`) y el plano como `FARO_1066_010` (también `FARO_1066_0160_VAL`).
  - **El código interno no cambia:** `settings.entity.code`, las claves del registro, las comparaciones y el orden siguen
    con la canónica (`101_013`). Una versión vieja abierta no entiende `1013` (`SCENE_CODE` en `kind.ts`) y lo volvería
    a escribir desde el título: las dos se pisarían.
  - **Entra** por `normalizeSceneCode` (`reader.ts`): la canónica y, con contexto de serie, la de la post (el registro
    con `epByDigit`, o el episodio de la página o la carpeta; sin nada, `10D`). En un largo, o con dos episodios que
    terminan igual (101 y 201), 4 cifras no dan escena (salvo con el episodio de la página). Lo usan el registro, la
    marca de una página (un `1013` guardado se lee `101_013` en vez de descartarse), crear una escena y el campo
    *Escenas*. `scan` suma el plano de la post en una serie, con el inserto (`FARO_1033A-INS_010` es de la `101_033A`),
    el número de plano obligatorio y nunca una foto de cámara (`IMG_1066_01.jpg`, `DSC_…`, `DJI_…`, `PXL_…`) ni una
    fecha (`FARO_2026_02_19`); como el plano de siempre, es una forma débil (no deja pendientes). Los títulos: `kind.ts` (sección de abajo).
  - **Sale** por `sceneLabel(code, R?)`: `101_013` → `1013` solo en los episodios 101–109 y, con el registro, si la
    cifra no es de dos episodios; si no, la canónica, igual que un largo (`074`). Se lee de vuelta con
    `normalizeSceneCode` y el mismo registro. La usan la barra (*Overview › Scenes*), el Panorama (escenas, locaciones,
    decorados, pendientes, repetidas, *Copy overview* en texto; el JSON sigue con la interna), la cabecera viva, la
    del día, el adelanto, la lupa, la tabla de planos y su copia, el índice de la carpeta, el `/e`, los avisos de crear
    y asignar, y lo que se escribe con link: *Prepare* («Escena 5029»), *Assign* (« · 5025»), el plan del día y el
    `/e` de una escena que existe o que se acaba de crear (mientras se crea queda la canónica sin link y, al crearse,
    pasa a la de la post con su link). Lo que se escribe **sin link** sigue con la canónica: *Keep … as text*, el número
    de una escena que no se pudo crear, la barra *Today* y la celda del
    plan de una escena sin página: un `1013` suelto en el texto no se lee (como un año) y dejaría de verse pendiente.
  - **El episodio de un código** interno: `episodeOfCode` (`reader.ts`), en vez de copias de `slice(0, 3)`.
- **Regla de títulos:** en un título, una forma compacta o corta cuenta solo si es lo primero o va tras
  «Escena/Sc». En el texto, solo con «Escena/Sc/plano/toma» delante, con letra pegada, con H delante o con «plano»
  después: años, direcciones, horas, cantidades e ids no cuentan.
- **Pendiente:** una escena nombrada con una forma fuerte que no existe ni con letra, de un episodio que existe.
- **Locaciones:** por nombre o alias, palabra entera, sin tildes ni mayúsculas; los genéricos (*Estudio*, *Casa*,
  *Centro*, *Europa*, *Abril* y en inglés *Studio*, *Europe*, *Center*, *Centre*, *House*) y los alias de menos de 4
  letras que no van en mayúsculas no se reconocen solos. Donde se espera un lugar (el título de un día, el valor de un
  campo de locación) valen además los nombres de una palabra y los genéricos que la gente escribió en la locación, estos
  como parte entera (sección 17).
- **Proyectos sin episodios** (un largo, D383): la escena se escribe con 3 cifras y su letra (`074`, `069A`).
  Cuenta con «Escena/Esc./Sc/Scene» delante (texto o título), como nombre de plano `ABC_074_010`, o como lo primero
  de un título si tiene 3 cifras con ceros (`074`, `074A`), 3 cifras con `|`, `-`, `:`, `.` o nada después
  (`120 | Plaza`), o lo sigue INT/EXT (`12 - INT. COCINA`) (D391). Nunca una letra pegada a 1–2 cifras («3D
  Tracking», «4K Plates», «2D»), una lista numerada («1. General»), «plano 12», «toma 74» ni un número suelto: lo
  dibujado en un título decide de quién son las fotos de la sección. Las formas compactas de 4 cifras no existen en un
  largo.
- **«Esc» sin punto** cuenta solo con un número de 2 cifras o más: «Presioná Esc 2 veces» es la tecla (D392).

## 3. El índice

- **Lo de cada bloque** se lee en la misma pasada que la búsqueda (`ProjectIndex.readPage`): abrir los documentos
  es lo caro y se hace una sola vez. `BlockMeta` va solo para los bloques con título, fotos o links; el texto es el
  de las unidades de la búsqueda (no se guarda dos veces).
- **Menciones:** por bloque, cada escena, pendiente o locación con su forma de llegar: título (`heading`), texto
  (`text`) o link a su página (`link`, la señal más fuerte: los renglones «→ Escena 101_074» de un día). Un link a
  otra página tapa su texto. Los nombres de archivo no cuentan; los pies de foto sí.
- **Secciones:** cada título abre una sección hasta el próximo título de su nivel o mayor. Si nombra escenas, la
  sección es de ellas y las fotos de adentro (también las de sus subsecciones) son suyas, no del día entero.
- **Etapa de cada página** (`PageRole.stage`): escena o lo de adentro → desglose; día o lo de adentro → rodaje; lo de
  adentro de una locación → scouting; la locación → `location`; lo demás → `other`.
- **Páginas índice:** más de 20 escenas y locaciones distintas (`INDEX_PAGE_MIN`): quedan marcadas (`indexPage`) para
  que la cabecera las pliegue. En FARO son 9 (BD Main, su Backup, Rodaje Planning, Locaciones, EP 101–105).
- **`graph: false`** en una página o carpeta la saca de las relaciones, con todo lo de adentro (por ejemplo
  `90 | Archivo`). Vive en `settings.graph` (D387) y no se hereda con `resolveSetting`: se mira acá.
- **Reconocer de nuevo** solo lo necesario: cada página se recalcula si cambió lo leído, su episodio o lo que existe en
  el proyecto (una escena nueva vuelve a reconocer todo, sin abrir documentos), cediendo el hilo cada 12 ms.
- **Permisos:** solo cuentan las páginas que la persona ve ahora (el árbol, sin la papelera), igual que la búsqueda:
  lo leído antes de perder un acceso puede seguir en el dispositivo, pero no se consulta.

### Consultas (para E3 en adelante)

Sobre la foto (`relationIndex.snapshot(projectId)`):

- `entityRelations(snap, 'scene' | 'loc', ref)`: la página de la entidad; por página, su etapa, si es índice, si es
  propia (la escena misma o sus fichas), las menciones y las secciones de esa escena (la más externa de cada tramo);
  `byStage`; las fotos de sus secciones; y `complete` (todo leído y nada por bajar: si es `false`, la cabecera no se
  muestra como completa).
- `pendingRelations(snap)`: las escenas nombradas que no existen, con dónde.
- `pageRelations(snap, pageId)`: lo que nombra una página (para el subrayado).
- `indexPages(snap)`.
- `pageFields(snap, pageId)` y `findFields(snap, nombre)`: los campos de las páginas (abajo).

### Campos: «rótulo: valor» (E3b, v0.240)

Una ficha de desglose importada de Coda es una tabla de dos columnas (`Shot Name | FARO_105_027_010`, `Locacion Guion |
Furgoneta | Ruta INT` con su link, `Fecha Rodaje | 06/03/2026`) y unos títulos con su texto (`Descripción`,
`Consultas`). `src/relations/fields.ts` los lee de lo que ya leyó la búsqueda, sin escribir nada:

- **Tabla de dos columnas:** cada fila cuya primera celda parece un rótulo (corta, con letras, no una oración) es un
  campo, con cualquier rótulo; una celda vacía da un valor vacío. Para esto `BlockMeta` suma, en las tablas, `cells`
  (fila y columna de cada unidad) y `cols`: las unidades solas no dicen dónde termina una fila. Las unidades de la
  búsqueda no cambian (prueba). `CACHE_FORMAT` pasó a 2: lo guardado antes se relee una vez.
- **Título** que dice entero un rótulo conocido («Consultas», «Open questions:»): el valor es lo de abajo hasta el
  próximo título o hasta un renglón que es otro campo.
- **Renglón** que empieza con un rótulo conocido y dos puntos («Consultas: ¿…?», «INT/EXT: INT»). Solo al principio:
  «quedó una open question: …» o «Open question about…» no son campos.
- **Rótulos conocidos** (`FIELD_LABELS`, comparados sin tildes ni mayúsculas y con la puntuación como espacio, `normLabel`):
  `openQuestion` (Consultas, Open question(s), Pregunta abierta…), `set` (Locacion Guion, Decorado(s), Set(s)), `intExt`,
  `shootDate` (Fecha Rodaje, Shoot date), `location` (Locacion Real, Location), `coords`, `description`, `shot` (Shot
  Name), `vfxCat`. Un campo nuevo se suma ahí.
- **Coordenadas:** las primeras de la página (grados con hemisferio, o un par decimal de 4 decimales o más con signo o
  hemisferio; nunca «N°3925», una dirección, un año, un formato «1.7778, 2.3900» ni una hora), en `PageFields.coords`.
  Un par decimal sin signo cuenta solo como valor de un campo de coordenadas (`coordsIn(text, true)`).

Cada `FieldValue` trae el rótulo escrito, su clave normalizada, el valor como texto (un renglón por línea), los links del
valor a páginas de la app (`{ pageId, text }`), el bloque y, en un título, dónde termina (para ir ahí con la sección
resaltada). El índice de relaciones los calcula con cada lectura de la página (memo por contenido: no dependen de lo
que existe en el proyecto) y la foto los trae en `snap.fields`, solo de las páginas que la persona ve y que tienen alguno.

**Para E5:** `cardFields(snap, 'shootDate').filter((x) => fieldDate(x.field.text) === '2026-02-20')` da las fichas de
ese día con su escena (`{ pageId, scene, field }`; `fieldDate` entiende `06/03/2026`, `6-3-2026`, `2026-03-06`).
`cardFields` es `findFields` solo con lo de adentro de una escena (`roles.get(id)?.partOf?.kind === 'scene'`): en FARO
`findFields(snap, 'shootDate')` trae además 102 copias de fichas pegadas adentro de los planes de cada día, que
contarían doble; `fieldValues(pageFields(snap, id),
'openQuestion')` da la pregunta abierta de una ficha; `emptyValue` dice si un valor es «—», «n/a» o vacío; una lista de
rótulos propia (`['Consultas Cat']`) también sirve como nombre.

## 4. El tipo de cada página (E2: D368, D369)

- **El tipo lo da `src/relations/kind.ts`** (`kindReader(tree).kindOf(id)`: `{ kind: 'scene' | 'location' | 'day';
  code }`, `{ kind: 'part'; of; ofKind; code }` o `{ kind: 'none' }`; `excluded(id)` para las plantillas).
  `registerProject(tree, projectId, kinds = kindReader(tree))` le suma, por página, a qué escena o locación se
  refiere, su episodio (el de su escena), su etapa y si está fuera de las relaciones.
- Reglas (de `kind.ts`): la marca de la página (`settings.entity`) gana y `false` la saca; si no, la carpeta con tipo
  (`settings.holds`; los días, la carpeta de reportes, D369) se lo da, salvo a los grupos (un episodio `101`,
  `EP 101`, `101 | Episodio 1`; un bloque de días); adentro de un grupo de días es día un reporte o lo que tiene fecha
  y número de día; lo de adentro de una entidad es «parte de» ella. El número de escena del título: completo al
  principio → corto con el episodio del grupo → última parte entera (`074 | … | 101-074`, la forma FARO) → sin
  episodio de contexto, uno de 3 cifras (`074`, D383), o 1–3 con «Escena» delante; nunca `3D | Tracking` (D391).
  En la carpeta de escenas de una serie (con carpetas de episodio) no hay número sin episodio: «100 | Notas» al lado de
  los episodios es una escena sin número.
- **Sin episodios (D383):** `SCENE_CODE` acepta `074`, `069A`. Un número sin episodio sacado del título no reemplaza
  uno guardado con episodio (la escena salió de la carpeta de su episodio). Un título de solo `074` en la carpeta de
  escenas sigue siendo un grupo: `074 | título` o la marca lo vuelven escena.
- **`graph: false`** (D387) es una clave de `PageSettings`; la lee `registerProject` en la página y sus carpetas (no
  `kind.ts`), y viaja al exportar e importar.
- El nombre y los alias de una locación salen de su título (D416): el título entero y las partes separadas por ` / ` o
  ` | `. Lo de adentro de un paréntesis nunca es alias. El nombre sin el paréntesis lo es solo con dos palabras o más y
  si ninguna otra locación lo comparte (`La Alameda (estudio)` → «La Alameda»; `Lümmen (Europa)` no da «Lümmen», que en
  el guion es el decorado, ni `Europa (plates)` da «plates», palabra de cualquier reporte de VFX). De una sola palabra
  y sin compartir, vale solo para el lugar de un día por su título (D417: «Día 73 | Conventillo» es
  `Conventillo (Aromos 247)`; `dayTitleAliases`, `scan(…, { dayTitle: true })` en `dayRef`). Lo arma `registerProject`
  (`locationFromTitle`, `bareLocationName`).

## 5. Arranque, caché y relectura

- **Al abrir el proyecto** (`RelationsRunner` en `Workspace.tsx`, no con un link público) se arma el índice de la
  búsqueda y se lee lo que falte, cediendo el hilo como antes; también al sincronizar y al cambiar el árbol. Antes se
  armaba la primera vez que se abría ⌘K. Las relaciones lo retienen (`ProjectIndex.retain`): cerrar el panel de buscar
  ya no corta la lectura. Cambiar de proyecto sí: la pasada del anterior se corta (lo leído queda y se guarda) y arranca
  la del nuevo; el progreso es siempre del proyecto abierto.
- **Caché:** lo leído de cada página (unidades, anotaciones y `BlockMeta`, sin el texto normalizado) se guarda en la
  base local, store `meta`, clave `searchIndex:<proyecto>:<página>` (nunca `docDirty:`), con su marca
  `version:cursor` y el formato (`CACHE_FORMAT`). Al abrir un proyecto se recupera solo lo suyo, sin abrir documentos,
  y solo se lee lo que cambió. Una fila rota se descarta sola (y se relee esa página) sin cortar la pasada. Una página
  con ediciones sin subir (marca `docDirty:`) se vuelve a leer igual (la versión se suma en otra transacción y la app
  pudo cerrarse en el medio). Lo que ya no está en el árbol se borra del caché al terminar la pasada; lo de otro
  formato, al recuperarlo. Lo de la página abierta (documento vivo) no se guarda: al cerrarla se relee de lo
  guardado. Se guarda de a tandas (cada 3 s y al terminar): si la app se cierra a mitad, no empieza de cero.
- **Relectura:** medio segundo después de la última edición local (`REREAD_MS`), la página abierta se relee de su
  documento vivo (`ProjectIndex.readOpen`) y se reconoce de nuevo solo esa página. Lo que llega de otros se lee con la
  pasada de cada sincronización.

## 6. Progreso

Mientras el índice lee 20 páginas o más (`PROGRESS_MIN_PAGES`: la primera vez en un dispositivo, o después de muchos
cambios), un renglón después del árbol dice **«Reading 340 of 921…»** (páginas al día de las del proyecto), en texto
chico y apagado, con un tooltip que dice para qué es. Mientras el árbol es más largo que la pantalla queda pegado al
borde de abajo de la barra lateral (el pie con la ayuda queda al final del árbol y en un proyecto grande no se ve). No
salta, no se cierra a mano y se va solo al terminar. Una lectura chica no lo muestra (sería un parpadeo). La ayuda tiene
su entrada (*Reading the project*). Visto en Chromium a 1440 y 390, claro y oscuro, con el arnés de la sección 8.

## 7. Medido

**Lector sobre FARO** (las 640 páginas originales del export, el mismo parser de la maqueta; verdad `mapa.json`):
**139 de 139** secciones de reporte a su escena exacta, **0** escenas de más, **83 de 83** pares planning-escena,
**0** pendientes en todo FARO. Contra `engine.js` unidad por unidad: **43.259 de 43.259** iguales; secciones y fotos por
sección, **6.824 de 6.824** iguales. Las 9 páginas índice son las que esperaba la auditoría.

**Rendimiento** (FARO reorganizado, 921 páginas importadas con la app a un dispositivo de prueba, Node 22 en la PC de
escritorio; fake-indexeddb no es el IndexedDB de Safari: el orden de magnitud vale, la cifra fina hay que medirla en el
iPhone):

| Qué | Medido |
|---|---|
| Primera lectura del proyecto (búsqueda + lo de cada bloque), sin caché | **4,3 s** (la búsqueda sola medía 4,9 s; lo de cada bloque suma ruido: ±10 ms sobre ~150 ms de extraer) |
| Reconocer todo el proyecto (226 escenas, 52 locaciones, 6.404 menciones, 7.543 secciones) | **274 ms**; de nuevo sin cambios, 2 ms; el registro, 2 ms |
| Caché en el dispositivo | 921 páginas, **7,1 MB** (con el texto de cada bloque); guardar todo, 67 ms |
| Abrir de nuevo con el caché | **0 documentos abiertos**; índice 0,8 s (rearmar el texto normalizado) + reconocer 0,25 s |
| Releer la página abierta al dejar de escribir: Día 58 (605 unidades) | leer 1,3 ms + reconocer 3,5 ms (peor 7,5 + 9 ms) |
| Ídem, la página más grande (*FARO \| BD Main*, 5.281 unidades, página índice) | leer 22 ms + reconocer 8 ms (peor 23 + 18 ms) |

Releer al escribir reusa lo de la lectura anterior: el texto normalizado de las unidades que no cambiaron y lo
reconocido por texto. En un teléfono (3 a 9 veces más lento, C8) la página de un día queda en 15–45 ms cada medio
segundo sin escribir; la más grande, 90–270 ms.

## 8. Pruebas

- `src/relations/reader.test.ts`: la tabla de la sección 6 de la propuesta, las formas de su sección 4, los 25 casos
  para romperlo de la auditoría técnica (con una trampa: existen todas las escenas que esos números podrían nombrar),
  episodios 201/301/110-210, proyectos sin episodios y locaciones.
- `src/relations/pageRelations.test.ts`: con el editor real, lo de cada bloque (títulos, links partidos, fotos) sin
  cambiar las unidades de la búsqueda; secciones, menciones, episodio, pies y nombres de archivo.
- `src/relations/register.test.ts`: carpetas con episodios, «parte de», marcas, `false`, `graph: false`, papelera,
  duplicados y un largo.
- `src/relations/relationIndex.test.ts`: caché (recuperar sin abrir documentos, `docDirty:`, borrar lo que salió del
  árbol, otro formato), `retain`, progreso, el índice con el árbol real (secciones con fotos, links, locaciones,
  pendientes, papelera, escena nueva sin releer, página índice) y la relectura a 500 ms del documento vivo.

- `src/ui/relationsUi.test.tsx`: la app montada; el índice arranca al abrir el proyecto (sin ⌘K), el renglón de
  progreso con su `data-tip` aparece y se va solo, y la foto de relaciones queda completa.
- `src/relations/kind.test.ts` y `kindCarry.test.ts`: proyectos sin episodios (D383) y `graph: false` al exportar e
  importar (D387).
- `src/relations/fields.test.ts` (E3b): una ficha con la estructura exacta del HTML de BD Main pasada por la
  importación de Coda de la app y escrita con el editor real (tabla con celda vacía, link al decorado, celda con un
  `div` adentro, títulos *Descripción* y *Consultas*); las unidades de la búsqueda iguales con y sin `cells`; renglones
  «Rótulo:»; lo que no es un campo («open question» en el medio, sin dos puntos, un título más largo, una tabla de tres
  columnas, una oración en la primera celda); coordenadas y sus trampas; fechas y valores vacíos. Las de la vista, en
  `liveView.test.ts` (también la caché: los campos vuelven sin abrir documentos y el formato 1 se relee) y las del
  render, en `liveHeader.test.tsx`.

**Arnés para mirarlo a mano** (solo desarrollo, no se publica): `src/dev/relaciones-motor.html` con vite
(`/src/dev/relaciones-motor.html?slow=25&theme=dark`). Arma un proyecto inventado de unas 900 páginas (desglose por
episodio con fichas, locaciones con scoutings, días por bloques con secciones, fotos, links y planning, notas y un
archivo con `graph: false`) en el servidor en memoria de las pruebas, muestra el progreso y deja
`__shotdocsRelations` en la consola: `stats()`, `registry()`, `scene('101_004')`, `location('Puerto Norte')`,
`page(id)`, `role(id)`, `pending()`, `indexPages()`, `scan('Escena 1004C', true)`. `?slow=<ms>` demora cada
página que lee el índice.

## 9. Límites

- La primera lectura en un teléfono son decenas de segundos (C8: 15–45 s para FARO), en segundo plano. Mientras tanto
  la foto dice `complete: false`.
- Las locaciones por nombre son una señal débil (~87 % coherentes fuera de las páginas índice, C8): nunca dicen
  «filmada en»; eso lo decide E3 con el título del día.
- Lo que escriben otros en la página abierta se reconoce con la sincronización, no a los 500 ms.

## 10. La cabecera viva de escena y locación (E3, v0.238)

Una página que es escena o locación (lo que dice el registro, sección 4) muestra entre el título y el documento una
cabecera armada con el índice: **interfaz**, fuera del ProseMirror (`PageView.tsx`, entre `<TitleInput>` y
`<PageBarrier>`). No se guarda en la página, no sube, no sale en el PDF (`@media print`), y con un link público no
aparece (el visitante no tiene tipos de página, D381). La del día es de E5.

| Pieza | Archivo |
|---|---|
| Qué se muestra (puro, sobre la foto del índice) | `src/relations/liveView.ts` (`sceneLive`, `locationLive`, `dayRef`) |
| La cabecera | `src/relations/LiveHeader.tsx` + `liveHeader.css` (prefijo `lh-`, un tono por tipo de entidad, claro y oscuro) |
| Plegado por tipo | `src/relations/liveFold.ts` (`shotdocs.liveHeader.open` en `localStorage`) |
| Ir al lugar exacto | `src/relations/goToPlace.ts` (pedido `ResultRequest.place`), `src/relations/placeFlash.ts` (decoración pasajera), `PageEditor.tsx` (toma el pedido; `openSection` en `CollapseControl`) |
| Textos | `src/i18n/relations.ts`; ayuda `liveHeader` (`src/help/entries.ts`, since 0.238) |
| Arnés | `src/dev/cabecera-viva.html` + `cabeceraViva.tsx`, con `src/relations/fixtures/proyectoSintetico.ts` (nombres inventados) |

**Escena.** Renglón de arriba: el tipo, el episodio y las otras formas en que el proyecto la escribe (`5027b`,
`105_027b`, `5-27`…), sacadas de las menciones; nunca el número ni la ruta (C7 O3). Dos columnas:
- *Preproduction*: *Planned at* = locaciones que nombra su propio desglose (la escena y sus fichas: «named in its
  breakdown»); *Breakdown* = sus fichas (lo de adentro); *Scouting* = las páginas de scouting que la nombran, o si
  ninguna, los scoutings de las locaciones donde tiene sección («of CEMPRO»).
- *Shoot*: un renglón por día cuyo reporte tiene una **sección** con la escena en el título (en orden de fecha), con
  la locación **del título del día** (rotulada «Location per the day title»), cada sección (`§ Escena 105_027b`, va
  ahí) y 3 fotos. Un título con dos locaciones («CEMPRO + La Alameda») cuenta para las dos. Un día que solo la nombra en el texto: «named in the text». Lo de adentro de un día que no es su
  reporte (el plan del día) la nombra como **planeada** («planned in «Plan | Día 60»», D400), nunca como filmada; la
  locación tampoco cuenta ese día. Sin sección: **«No report section»**,
  nunca «not shot» (C7 B4), y **«No VFX · not expected in VFX reports»** si la escena o **todas** sus fichas con texto
  tienen un campo o una celda que dice entero «No VFX» o «VFX…: No VFX» (una frase que lo dice de pasada no cuenta); si
  son algunas, «No VFX in 1 of 4 cards» (D395). Quien no ve el proyecto entero lee «No report section you can see»
  (D401). Un plan de un día en que la escena ya tiene sección no repite ese día como «planned».

**Campos de las fichas (E3b, v0.240; sección 3, «Campos»).** En la escena, el renglón de arriba empieza con INT/EXT
de su desglose (los valores distintos, «INT-EXT/NOCHE»); *Breakdown* suma los **decorados** (campo *Locacion Guion* /
*Sets* de la escena y sus fichas: chip sin relleno que lleva a la página del decorado si la persona la ve, o el texto
del link si no); **Open question** muestra la primera pregunta abierta del desglose, su primer renglón, con «· in 2
cards» si varias fichas la comparten o «· PRUEBA_105_027_010» (su *Shot Name*), y «· +1» si hay más; tocarla abre la
ficha con la pregunta resaltada. La etapa *Breakdown* suma «· 2 questions», y cada ficha se titula con su *Shot Name*,
muestra su *Descripción* y su «Open question: …». En la locación, **Sets** (el campo de la locación y las páginas
sueltas cuyo campo *Locacion Real* la nombra por su nombre o por un alias del registro que no comparte otra locación,
`locationOf`; ya no van a «Also named in») y **Where** (las primeras coordenadas
de la locación o de sus scoutings; lleva ahí). Las filas aparecen solo con valores: nunca dicen «ninguno», tampoco
mientras el índice lee (D402).

**Locación.** *Planned here* = escenas cuyo desglose la nombra; *Scouting* = las páginas de adentro, con sus fotos;
*Shoot* = los días que la nombran en el título, con las escenas que tienen sección ese día y las secciones de arriba
sin número que tienen fotos («§ Plates furgoneta»); «No report section yet: …» para las planeadas sin sección.

**Para las dos.** «Also named in» junta las demás páginas que la nombran; las **páginas índice** (más de 20 escenas y
locaciones, sección 3) van plegadas en un solo botón y no aportan extractos ni fotos. Las ramas con `graph: false` ya
no están en la foto. Tres **etapas** cerradas (*Breakdown*, *Scouting*, *Shoot*) con su resumen; abrir una muestra
extractos (título de la sección, unos renglones, 3 fotos) que llevan al lugar exacto. Una **tira de 6 fotos**
(desglose → scouting → días, sin repetir) con su origen; cada una lleva a su sección. Pie: de cuántas páginas sale.

**En vivo.** Se redibuja con cada foto del índice (`subscribe`/`getRevision`): al escribir acá o en otra página
(relectura a 500 ms), al sincronizar o cambiar el árbol. React reutiliza lo dibujado (sin parpadeo); las miniaturas se
piden una vez por sesión con la misma dirección que usa la página (`media.resolve`). Mientras el índice no está
completo, el renglón dice «Reading…» en vez de «Live», y todo lo que afirmaría una ausencia («None», «No report
section», «No cards») dice «Reading…».

**Ir al lugar exacto.** Un extracto, una sección o una foto piden a la búsqueda (`searchSession().requestResult`) ir a
la página con `place: { endBlockId }` y navegan. El editor de esa página, al estar listo, abre lo colapsado que la
esconde y el título mismo si está colapsado (para vos, como «Ir al bloque» de los comentarios; `openSection`), lleva
la vista ahí y resalta la sección entera 2,4 s con una decoración de ProseMirror (`placeFlash.ts`): una clase puesta
a mano en el DOM se pierde porque ProseMirror vuelve a dibujar el bloque. Los bloques llevan la clase y el
fondo es un solo rectángulo detrás de todos, con aire a los costados (`flashBackground.ts`, D862 y D864). «Ir al bloque» de los comentarios tenía ese problema (la clase
`comment-flash` duraba menos de 250 ms y no se veía): ahora usa la misma decoración con su estilo, por
`src/ui/flashControl.ts`, que el editor llena al cargarse (la primera carga no trae ProseMirror).

**Plegado.** A un renglón (~44 px) que resume (*Shot at CEMPRO, La Alameda · 3 days · 2 cards · 18 photos*). Se
recuerda por tipo en el dispositivo; mientras la persona no eligió, en el teléfono arranca plegada y en la
computadora abierta. Mientras el índice lee, el renglón muestra solo lo que ya encontró y el punto «Reading…» (D402).
Al plegar o desplegar, el foco pasa al control nuevo (el renglón o *Collapse*, los dos con `aria-expanded`); el
renglón no lleva `aria-label`, así un lector de pantalla lee su resumen.

**Permisos.** Todo sale de la foto del índice, que solo tiene lo que la persona ve: un invitado que ve solo la
escena ve sus fichas y nada de días, scoutings ni títulos de otras páginas (prueba).

### Decisiones de esta entrega

- **D393 · «Planned at» sale de las locaciones que nombra el desglose de la escena** (la escena y sus fichas), no de
  un campo «Locación real» (el motor no lee campos). Se rotula «named in its breakdown». Se revierte en
  `sceneLive` (`planned`).
- **D394 · En el teléfono la cabecera de escena y de locación arranca plegada** (B2 de C7 lo pedía para el día; el
  encargo, para todas). Lo elegido se recuerda por tipo y vale también en la computadora del mismo dispositivo. Se
  revierte en `liveFold.ts` (`liveOpen`: `?? !phone`).
- **D395 · «No VFX» solo con un campo entero** (la unidad es «No VFX» o «VFX…: No VFX»), y para la escena entera solo
  si lo dice la escena o todas sus fichas con texto; si son algunas, «No VFX in N of M cards». Se revierte en
  `liveView.ts` (`NO_VFX`, `noVfxCards`).
- **D396 · La tira de fotos muestra la cantidad, sin «All N · by source»**: la vista por fuente y el carrete de
  varias páginas son de E8. Tocar una foto va a su sección. Se revierte en `PhotoStrip`.
- **D397 · Las páginas índice no aportan extractos, días ni fotos**, solo el botón plegado «N index pages». Se
  revierte en `sceneLive`/`locationLive` (`indexPage`).
- **D398 · La locación de un día de rodaje es la que nombra su título**, para la escena y para la locación
  («per the day title», C8 §7.2). Una fila *Location* bajo la sección queda para cuando exista. Se revierte en
  `dayRef`.
- **D399 · Ir al lugar exacto deja abierta, para vos, la sección colapsada** (como «Ir al bloque»), en vez de
  abrirla solo mientras dura el resaltado como hace buscar: se va ahí a leerla. Se revierte en `openSection`
  (`PageEditor.tsx`).

- **D401** Quien no ve el proyecto entero lee las ausencias como «you can see» (`partial` en `LiveHeader.tsx`).
- **D402** Mientras el índice lee, el renglón plegado muestra solo lo encontrado y «Reading…» (`Line`).
- **D400** Lo de adentro de un día que no es su reporte dice «planeada», nunca filmada. Se revierte en `sceneLive`
  (`planMap`) y `sceneDays`.

Campos de las fichas (E3b): **D419** tres formas (tabla de dos columnas con cualquier rótulo; título o renglón solo con
rótulos conocidos); **D420** el valor de un título llega hasta el próximo título o un renglón que es otro campo;
**D421** filas y columnas de las tablas en `BlockMeta`, `CACHE_FORMAT` 2; **D422** la pregunta abierta: la primera,
agrupada por su primer renglón, y lleva a la ficha; **D423** decorados de la escena por el link del campo, con el texto
del link si la página no se ve; **D424** decorados de la locación: páginas sueltas cuyo *Locacion Real* la nombra, fuera
de «Also named in»; **D425** INT/EXT: todos los valores distintos (hasta 3); **D426** *Where*: solo las coordenadas, y
lleva a donde están escritas; **D427** el extracto de una ficha: *Shot Name* y *Descripción*; **D428** las filas solo
con valores, también mientras lee. Detalle en `Doc_Decisiones.md`.

**Ganchos de desarrollo** (solo con `import.meta.env.DEV`, en el mismo efecto que `__shotdocsRelations`;
`src/ui/devHooks.test.ts` cuida que no se pongan en otro lado y el build publicado no los trae):
`window.__shotdocsDev = { tree, docs, projectId }` y `__shotdocsRelations.dump(name)` → `{ name, projectId, complete,
registry: { scenes: {código: pageId}, locations: {nombre: {pageId, aliases}} }, duplicates, pending, pages: [{ id,
parent, title, settings, role, rel, units: [{b, f, t}] }] }`, las páginas en el orden del árbol (para el guion de FARO
a vivo, E4).

### Lo que falta (anotado)

- *Planned at* sigue saliendo de las locaciones que nombra el desglose (D393), no del campo *Locacion Real*; la
  maqueta pone abajo «breakdown: «Estudio | Autos»», el valor crudo del campo. Ahora se podría con `fieldValues`.
- Fotos por fuente y carrete de varias páginas: hecho en E8 (sección 13). La cabecera del día: sección 11 (E5).
- `kind.ts` de E2: cuando E1 lo use, la cabecera lo toma solo (lee `registration.roles`).

## 11. El día de rodaje, *Tomorrow* y *Prepare tomorrow's report* (E5, v0.241)

Un reporte del día (lo que el registro dice que es un día, sección 4) muestra la misma cabecera viva, con lo del día
(maqueta `c_dia.html`), y en el día anterior la tarjeta *Tomorrow* prepara el reporte de mañana (§5 de la propuesta,
`d_escribir.html`). Todo es interfaz salvo *Prepare*, que es lo único de las relaciones que escribe en un documento.

| Pieza | Archivo |
|---|---|
| Qué se muestra (puro, sobre la foto del índice): filas, plan, preguntas, Tomorrow, el título que usa el proyecto | `src/relations/dayLive.ts` (`dayLive`, `planOf`, `openQuestions`, `dayList`, `tomorrowOf`, `sameDayOf`, `headingStyleFor`, `linkTargetOf`) |
| La cabecera del día y la tarjeta | `src/relations/DayHeader.tsx` (usa las piezas de `LiveHeader.tsx`), `liveHeader.css` (`lh-facts`, `lh-mrow`, `lh-tomorrow`, `lh-picker`) |
| Lo ajustado a mano en la lista de mañana (por dispositivo) | `src/relations/tomorrowPlan.ts` (`shotdocs.tomorrow` en `localStorage`) |
| Escribir: preparar, deshacer, juntar repetidos | `src/relations/prepareDay.ts` (se baja aparte, con el editor) |
| En el editor del reporte: el título de la escena y la pregunta abierta | `src/relations/dayDecorations.ts` (decoraciones; `PageEditor.tsx` las registra) |
| Textos y ayuda | `src/i18n/relations.ts` (`day.*`); ayuda `liveDay` (since 0.241) |

**La cabecera.** Renglón de arriba: *Shoot day*, la fecha larga, la locación del título («per the day title», D398) y el
día anterior y el siguiente (rótulo corto: «Día 58», o la fecha si el título no tiene número de día, con el título
entero en el tooltip; en el teléfono las herramientas bajan de renglón y *Live*/*Collapse* quedan a la vista). *Scenes of the day*: una fila por sección de escena del reporte (la más externa de cada
escena, con su parte), con el título de la escena en vivo, sus fotos y un estado: **shot** (algo escrito o fotos
debajo), **prepared** (la sección está y sigue vacía), **shot · not in plan** (hay plan y no la nombra); las secciones
de arriba sin número con fotos («Plates furgoneta», con aviso, llevan a la sección) salvo la **sección general** («Info general», o la primera de
arriba sin número), cuyas fotos son del día y van primero (lo mismo en el *Shoot* de la locación); las escenas del plan
sin sección,
**planned · no section** (D400). *Open questions* (hasta 3, de las fichas de sus escenas, con la ficha y la categoría),
*Named in the text* y *Plan* (de dónde sale). Tira de fotos por sección. Plegado por tipo `day`: en el teléfono arranca
en un renglón («CEMPRO · 2 scenes · 7 photos · 2 open questions»); mientras lee, sin ceros (D402).

**El plan de un día** (`planOf`): lo de adentro del día que no es el reporte (la página *Plan*, D400), en el orden en
que nombra las escenas → si no, las fichas con *Fecha Rodaje* igual a la fecha del título (`cardFields`, sin las copias
de fichas pegadas en los planes, más la página de la escena si tiene la fecha), por número → si no, nada.

***Tomorrow*.** Mañana es el primer día, entre los que la persona ve, con fecha **estrictamente mayor** que la de hoy
(`tomorrowOf`, D788): otro reporte de la misma fecha («2025-11-05 | Día 05 | Los Ceibos» junto a «… | Frente Este
Robles») no es mañana, va arriba de la tarjeta como «Same day: Día 05 · Los Ceibos» (links, `sameDayOf`). Si la
fecha de mañana tiene varios reportes, el que comparte una locación con hoy; si no, el primero. Las flechas ← → de la
cabecera siguen la lista entera (también los de la misma fecha). Un día sin fecha usa el siguiente de la lista, como
antes. La lista se ajusta: sacar (×) o *Add scene* (selector por número, `5027`, `105-027`, o por título); lo ajustado
se guarda en el dispositivo como diferencia con el plan, así si el plan cambia se sigue aplicando. Sin permiso de editar
mañana, la tarjeta lo dice y no tiene el botón. Si el reporte de mañana tiene títulos repetidos vacíos (dos
dispositivos), lo avisa.

La tarjeta cambia según cómo está mañana (D788), con la lista ajustada y lo que dice el reporte de mañana
(`tomorrow.withSection`, las escenas con sección en un título):

- **Completo** (todas las escenas de la lista tienen sección; al menos una y sin repetidos): un renglón sin el ámbar,
  «Tomorrow · Día 06 · Thu 6 Nov · Los Ceibos», «prepared · 3 of 3 scenes» en verde y «Open Día 06». Sin botón ni
  escenas. Sin escenas en el plan nunca es completo: queda como siempre, con *Add scene*.
- **A medias**: las escenas con sección van llenas y con ✓ (tooltip «Already has a section in tomorrow’s report»), las
  que faltan, punteadas; el botón dice «Add the 2 missing scenes» («Add the missing scene» si es una) y hace lo mismo
  que *Prepare* (solo agrega lo que falta). Al lado, «Open Día 06».
- **Vacío**: como siempre, *Prepare tomorrow’s report*, y «Open Día 06».
- **Ya pasó**: la fecha de mañana es anterior a hoy (la fecha local del dispositivo: `dayLive` la recibe como `today`,
  así las pruebas la fijan con `setTodayForTests`) **o** el reporte de mañana ya tiene una sección de escena con algo
  escrito o fotos (la general y las vacías de *Prepare* no cuentan). La tarjeta es un renglón, «Same day: … · Next: Día
  06 · Thu 6 Nov · Los Ceibos», sin escenas ni botón: mirar un día viejo ya no ofrece preparar el siguiente.

***Prepare tomorrow's report*** (`prepareReport`):

1. Si el reporte de mañana no está entero en el dispositivo, intenta bajarlo 8 s; si no, no hace nada y lo avisa. Si
   tiene contenido que esta versión no conoce, tampoco (`findUnknownContent`).
2. Lee el documento en el momento (no la foto del índice) con el mismo lector: una escena ya tiene sección si un título
   la nombra de cualquier forma («Escena 105_029a», «5-29», un link).
3. Agrega, después de la última sección de escena que ya tiene el reporte o, si no tiene, después de su primera sección
   (el *Summary* del reporte en set), antes del próximo título de ese nivel (`sectionsSpot`, v0.305; antes iba al final,
   abajo de *Data*, *Issues* y *Questions*, y lo encontró la simulación de D813; sin títulos, al final, antes del renglón
   vacío de cierre), por cada escena que no tiene: un título con la palabra
   y el nivel que usa el proyecto (`headingStyleFor`: mañana, hoy y los días de antes; si ninguno, «Escena»/«Scene» y
   el nivel de los títulos de mañana) y el número como link a la escena (`/p/<id>`, marca `link`), y un renglón vacío.
   No copia el título de la escena. Usa un editor sin pantalla sobre el documento: primero en el dispositivo, después
   sube.
4. Lleva al reporte de mañana con lo agregado resaltado y avisa «Día 60 · added 2 sections · 105_029 already had
   one» (y las escenas sin una página que la persona ve), con *Undo*. Ir a un lugar (también los extractos de E3) sigue
   el lugar unos segundos mientras la página termina de cargar las fotos de arriba, hasta que la persona toca o
   desplaza (`keepInView` en `placeFlash.ts`): en un día largo con fotos, el lugar quedaba miles de píxeles abajo.

*Undo* saca cada título agregado con su renglón si siguen iguales y vacíos; uno con algo escrito debajo (o bloques
nuevos, o el título cambiado) queda, y el aviso lo dice. Si lo agregado ya salió del dispositivo (el `syncedSV` de la
página tiene algo de este autor posterior a lo de antes de preparar, o hay una subida en camino), saca **solo los
títulos** y el aviso dice que quedan los renglones: otro dispositivo pudo recibirlo y estar escribiendo en ese renglón
sin que llegue todavía (D437). *Undo* y la limpieza de repetidos **borran directo en el Y.Doc**: exactamente el
contenedor de cada bloque, por su id, verificado en el momento (mismo id, mismo texto, vacío), en una transacción; si
la estructura no es la esperada (un título movido adentro de otro bloque), no borran nada y avisan. Con el editor
(`removeBlocks`), y-prosemirror reutilizaba contenedores y borraba el del renglón donde otro escribía, cuando la sección
no era la última (R1 y R2 de la re-verificación de la auditoría). Agregar sí va por el editor: solo inserta. Preparar de nuevo solo agrega lo que falta y nunca toca lo
escrito.

**Dos dispositivos a la vez, sin red (D436).** Probado con dos Y.Doc (`prepareDay.test.ts`): Yjs no funde dos títulos
insertados por separado, así que al juntarse queda cada escena dos veces, en el mismo orden en los dos. Solo cuenta ese
par (dos títulos con la forma de *Prepare*): una sección escrita a mano («Escena 105_029a») nunca hace sacar nada. Nada se pierde:
lo escrito debajo de cualquiera de las copias queda. La cabecera cuenta una sola fila. *Prepare* de nuevo (en
cualquiera de los dos) lo resuelve: de una escena con otra sección, saca los títulos preparados y vacíos; si todas son
preparadas y vacías, deja la primera. Saca **solo el título** (el renglón vacío queda en blanco): si alguien escribe
sin red en esa copia mientras otro la saca, su texto no se pierde con el bloque (medido); con varias escenas puede quedar
debajo de la última sección de la tanda y no de la suya. Nunca se limpia solo: solo al tocar *Prepare*.

**En el editor del reporte** (`dayDecorations.ts`). Al final de un título con un link a una escena, su título en
vivo (« · La camioneta frena en la banquina»; desde la v0.244 lo dibuja el subrayado, sección 14); debajo, la primera pregunta abierta de su desglose con la ficha y la
categoría (tocarla abre la ficha). Vale para cualquier título de un reporte cuyo link lleva a una escena (no hay marca
en el documento de «preparado»). Son decoraciones de ProseMirror: no están en el Y.Doc, no se copian, no se imprimen
(`@media print`); se vuelven a leer con cada foto del índice. Un invitado que no ve las fichas no ve la pregunta.

**Una versión vieja.** Lo escrito son títulos, párrafos y la marca `link`, de siempre: una versión vieja lo abre igual
(prueba con el esquema anterior en `prepareDay.test.ts`). No sube `min_app_version`.

**Pruebas.** `dayLive.test.ts` (filas, plan por página *Plan* y por desglose, copias de fichas en otro día, «prepared»,
repetidos, título del proyecto, *Prepare* sobre el reporte de verdad con su *Undo*, reporte sin bajar; D788: mañana es
la primera fecha mayor y prefiere la locación de hoy, el gemelo es «Same day», ya pasó por la fecha o por lo filmado);
`prepareDay.test.ts` (solo agrega, no duplica, no pisa, otras formas del número, *Undo* con y sin texto, esquema
anterior, dos dispositivos: repetidos, los dos escribieron, los dos limpian a la vez, el que escribe mientras otro
limpia); `prepareCollab.test.ts` (dos Y.Doc: título a mano, *Undo* y limpieza con una, dos y tres secciones, estructura inesperada); `prepareSync.test.ts` (dos y tres dispositivos con el servidor de prueba); `dayHeader.test.tsx` (la app montada: cabecera, quitar de la lista, *Prepare* que escribe solo en mañana y no
en hoy, aviso y *Undo*, decoraciones en el editor, teléfono plegado sin ceros, invitado sin el botón; D788: a medias con el botón que cuenta, completo sin
botón, ya pasado en un renglón, el último día pasado sin tarjeta, el gemelo como «Same day»). Arnés:
`src/dev/cabecera-viva.html?page=d59&days=1` (el proyecto sintético con fechas en las fichas y el Día 60 sin plan).

**Decisiones:** D429–D445 en `Doc_Decisiones.md`.

**El plan al lado del reporte (v0.303, D813).** Un plan de jornada puede vivir en la carpeta de días, justo arriba de su
reporte (`… | Plan`). `reportsOnDate` lo saltea (`isDayPlanRow` de `kind.ts`), así *Prepare* nunca escribe adentro de un
plan y el reporte nuevo nunca le cede el lugar a un plan de la misma fecha; el reporte nuevo va justo abajo del plan de
su fecha (`placeBefore`). La tarjeta de un día sin día siguiente suma *Plan tomorrow* (crea el plan con
`createDayPlan`, título `nextDayTitle` + « | Plan», en la misma carpeta) u *Open tomorrow's plan* si ya hay un plan de
esa fecha (`plansOfDay` con la fecha, esté donde esté, o uno de la carpeta con esa fecha en el título); con un plan, la
tarjeta dice que las escenas salen de él (`day.srcPlan`). Pruebas: `src/templates/dayPlan.test.ts`.

### Lo que falta (E5)

- ~~Sin día siguiente no hay tarjeta~~: hecho en la v0.248 (sección 18).
- *Assign* en una sección sin número (E7). La barra *Today* y la ficha del link: hechas en la v0.244 (sección 14).
- *Undo* vive en el aviso (15 s); después, se borra a mano.

## 12. El mapa del proyecto, la lupa por escenas y locaciones, y el mapa para un asistente (E9, v0.242)

El pedido de Lega incluye «un mapa que ayude a encontrar las cosas al asistente de IA y al usuario» y «buscar una
escena» como primer gesto (C7, O1). Todo sale de la foto del índice (lo que la persona ve), en el dispositivo; nada se
guarda ni se escribe en un documento.

| Pieza | Archivo |
|---|---|
| El mapa, en una pasada (puro): días, escenas, locaciones, pendientes, duplicadas, secciones sin número | `src/relations/projectMap.ts` (`projectMap`, `mapCounts`) |
| Lo que se copia: JSON y texto | `src/relations/projectMap.ts` (`mapJson`, `mapText`, `MAP_FORMAT`, `MAP_VERSION`) |
| Buscar escenas y locaciones por cualquier forma (puro; también para E7: `/`, *Tomorrow*, *Assign*) | `src/relations/sceneSearch.ts` (`searchScenes`, `searchLocations`, `findEntities`) |
| La vista | `src/relations/MapView.tsx` + `map.css` (prefijo `mp-`), ruta `/map/<pestaña>` (`src/router.ts`, `mapPath`), se baja aparte |
| *Overview* en la barra lateral (antes la fila *Map*; sección 22) | `src/relations/OverviewNav.tsx` + `mapNav.css` (en `Sidebar.tsx`, arriba de *Pages*) |
| La lupa | `src/ui/ProjectSearch.tsx` (grupo *Scenes and locations*) |
| Textos y ayuda | `src/i18n/lazy/map.ts`, `sidebar.map*`, `search.ent*`; ayuda `relationsMap` y `searchEntities` (since 0.242) |

**La fila *Map*** (desde v0.269 es el título de *Overview*, con las partes adentro: sección 22)**.** Arriba del árbol, como en la maqueta, solo en un proyecto con escenas, locaciones o días de rodaje
(lo que dice el registro de lo que la persona ve); suma «N pending» si hay alguno, nunca un cero, con el mismo número que
la pestaña *Pending* (`pendingSummary`: números que no existen + duplicadas + secciones sin número). Con un link público
no hay mapa (`/map` lleva a la página compartida). Desde v0.267 (D770) es un título de la barra como *Scenes* y
*Pages* (`nav-title` en `styles.css`: mayúsculas, oscuro, sin ícono, alineado con los otros dos) y, elegida, se ve como
una página del árbol (el fondo, sin raya: D860); no se achica en una barra larga (`flex: none`).

**Las pestañas** (mismas reglas que la cabecera viva: «filmada» = una sección de un reporte; la locación de un día, la
de su título, D398; «planeada en» = lo que nombra su desglose, D393):

- *Locations*, en el tiempo: una fila por locación con días, ordenadas por su primer día; «6 scenes · 2 days» (escenas
  que planea su desglose más las que tienen sección en uno de sus días; los días cuyo título la nombra); un punto por día
  en una línea de meses (lleno: el reporte tiene un renglón escrito que no es un título, o fotos; hueco: nada escrito),
  con el título del día en su tooltip y que lleva al día. Los días cuyos puntos se tocarían con el ancho que tiene la
  línea (13 px; `groupDots`, `dotGap`) van juntos, uno al lado del otro desde la fecha del primero: cada uno se puede
  abrir (encimados, el de arriba tapaba al otro). Las locaciones sin días van al pie. Ícono de scouting si tiene
  páginas adentro.
- *Scenes*, por episodio: número (lleva a la escena), título en vivo, locaciones «· report» / «· planned» y los días
  con sección (cada uno lleva al día); sin sección, «in a plan» si un plan la nombra o «No report section» («you can
  see» para un invitado, D401). Nunca «not shot».
- *Shoot days*, por fecha: día, locación del título (si el título no nombra una que exista, lo que dice, apagado:
  «Frente Este Robles»; `titlePlace`), «1 with a section · 2 planned», «nothing written».
- *Shots* (v0.304, D813, parte 3 de `Plan_Fichas_Cuaderno.md`): la tabla de planos que reemplaza a `BD Main` (la tabla
  que se mantenía a mano en Coda). Una fila por plano de todas las escenas, en orden de escena: los planos escritos
  adentro de la página de la escena (cada título 2 adentro del título 1 «Planos» / «Shots», D785, con los campos de su
  tabla de dos columnas; también los de la segunda página de una escena repetida, hasta que se unan) y las subpáginas
  directas de la escena que tienen campos y no son un documento (las fichas que todavía no se trajeron). Las
  columnas son los rótulos de esos campos (`fields.ts`, normalizados): primero los que se buscan siempre (descripción,
  decorado, locación, fecha de rodaje, INT/EXT, consulta abierta, categoría VFX) y después los demás por cuántos planos
  los tienen. El nombre de la fila es el título de la sección (con su « · 2» si se repite) o el de la ficha; un *Shot
  Name* que dice lo mismo no es columna, uno distinto sí. Un click en un encabezado ordena por esa columna (otro, al
  revés; otro, sin orden): las fechas como fechas y los números como números, lo vacío siempre al final; el filtro lee
  el número de escena como *Scenes* (`5029`, «Escena 29») y si no, busca en todo; mientras el índice lee, no dice
  cuántas escenas no tienen planos (D402); *Copy table* copia lo que se ve
  separado por tabulaciones, para pegar en una planilla; cada plano lleva a su sección resaltada (`goToPlace`) o a su
  ficha. Solo lee: se escribe en la escena. Sale de lo que el índice ya tiene en memoria (`shotSections`, `pageBlocks`,
  `snap.fields`), una pasada por foto guardada en un `WeakMap` (`shotsTable.ts`), con lo de cada página guardado por
  sus objetos de contenido y de campos (una foto nueva rearma solo las páginas que cambiaron); la vista es `ShotsView.tsx` +
  `shots.css` (la escena y el plano, fijos al desplazar de costado; en el teléfono solo la escena). En la barra,
  *Shots* es solo el nombre de la vista, sin lista (la barra no tiene el contenido de las páginas), como *Pending*.
- *Pending*: los números que no existen con dónde se nombran (lleva al bloque), las escenas en dos páginas
  (`registration.duplicates`) y las secciones de un reporte con fotos y sin número (sin la general, D429; *Open section*
  lleva a la sección exacta). Cada fila es un `PendingRow` con una ranura `actions`: ahí van *Create* y *Assign* con sus
  guardas (E7); en E9 queda vacía. **Quien ve una parte del proyecto** (un invitado) no puede saber si una escena existe
  en una página que no ve: el número que no está en su registro dice «105_029 isn’t in the pages you can see» (y «may
  exist in a page you can’t see»), nunca «doesn’t exist»; lo mismo la cabecera del día y la lupa (D401).

El filtro de *Scenes* y *Shoot days* lee el número con `searchScenes` (exacto, como la lupa): `5027`, `105-027`,
`105_027b`, «Escena 27»; si lo escrito no nombra escenas, filtra por el texto (título, locación, fecha de un día con
sección). El de *Locations*, por nombre, alias y fecha de sus días. Mientras el índice lee, la línea
de arriba dice «Reading 340 of 921…», los números aparecen solo si no son cero y lo vacío dice «Reading…» (D402).

**La lupa ⌘K.** Arriba de los proyectos y las páginas, el grupo *Scenes and locations* con `findEntities`: lo escrito
leído como un título por el mismo lector (`101_074`, `101-074`, `1074`, `5027b`, `H1067`, `1033B+C`); «Escena 27» o
«27», en el episodio de la página abierta y si no en todos (el de la página primero); una escena que existe solo con
letra la encuentra el número sin letra; las locaciones por nombre o alias, o por el principio del nombre o de una de sus palabras, desde 3 letras (`cempr`, `ala`;
con «la» o «de» subía media lista); un número que no
existe, solo si alguna página lo nombra (lleva a *Map › Pending*). Enter abre la primera; con una entidad no se ofrece
«New project». La búsqueda de texto, las anotaciones y reemplazar no cambian. `searchScenes` suma, para el `/` de E7,
los códigos que contienen los dígitos y el título (con `loose`), con `near` (las escenas del día) primero.

### El JSON del mapa: `shotdocs.map`, versión 1

*Copy JSON* copia un objeto compacto con esta forma fija (las claves en este orden; una versión nueva solo si cambia el
significado o se saca algo; sumar una clave opcional no cambia la versión). Las páginas se nombran por su id y van una
sola vez en `pages`; el link de cada una es `pageUrl` con `{id}` reemplazado. Solo lo que la persona ve; `scope` dice si
es todo el proyecto o una parte (un invitado), y `complete: false` si el dispositivo todavía estaba leyendo.

```text
{
  format: "shotdocs.map", version: 1,
  project: { id, name }, pageUrl: "https://…/p/{id}", builtAt: ISO, complete: bool, scope: "project" | "visible",
  counts: { scenes, locations, days, scoutings, plans, pending, duplicates, unnumbered },   // cada uno, el largo de su lista
  scenes: [{ code: "105_027", page: id | null, title, episode: "105" | null,
             plannedAt: [locación…],                       // las que nombra su desglose (D393)
             shot: [{ day: id, date, locations: [locación…], sections: [Section…] }],   // reportes con sección suya
             plannedDays: [id…], cards: [id…], mentions: [Mention…] }],
  locations: [{ name, page, aliases: [..], days: [id…], planned: [código…], shot: [código…], scouts: [id…],
                mentions: [Mention…] }],
  days: [{ page, label: "Día 59", date, locations: [..], written: bool,
           plan: { source: "plan" | "breakdown" | "none", scenes: [código…] },
           sections: [Section & { scenes: [código…], pending?: [código…] }], unnumbered?: [Section…] }],
  scoutings: [{ page, kind: "scouting" | "test", date: "2026-01-29" | null, locations: [..] }],   // v0.275, por fecha
  plannedDates: [{ date, plans: [id…], scenes: [código…] }],   // v0.277: fechas con plan y sin día todavía
  plans: [{ page, why: "conflict" | "tie" | "none", candidates: [id…] }],   // v0.277: planes sin día claro
  pending: [{ code, mentions: [{ page, blocks: [blockId…] }] }],   // con scope "visible": no está en lo que se ve
  duplicates: [{ code, pages: [id…] }],
  pages: { [id]: { title, kind: "scene" | "location" | "day" | "part" | "page", stage: "breakdown" | "scouting" | "shoot" | "location" | "other" } }
}
Section = { block: blockId, end: blockId | null, title, photos: n }     // del título hasta `end` (null: el final)
Mention = { page, stage, own?: true, index?: true, via: ["heading" | "text" | "link"], blocks: [blockId…], sections?: [Section…] }
```

`own`: la página es la entidad o parte de ella (una ficha, un scouting); `index`: una página índice (más de 20 escenas y
locaciones). `unnumbered` está en cada día (`days[].unnumbered`) y su total en `counts`. Con `scope: "visible"`, un código
en `pending` es uno nombrado que no está en las páginas que la persona ve (puede existir en otra). *Copy map* copia lo
mismo como texto legible, sin ids, para pegar en un chat (con «To resolve: …» separado por clase). Medido en FARO (921
páginas): texto 48 KB, JSON 538 KB. Abrir el mapa con el índice ya leído: menos de medio segundo en la PC de escritorio.

### Decisiones de esta entrega

D486–D501 en `Doc_Decisiones.md`: la fila *Map* y la ruta (D486), una pasada con las reglas de la cabecera (D487), lo que
cuenta *Locations* (D488), *Scenes* (D489), *Pending* con duplicadas y la ranura de E7 (D490), sin ceros mientras lee
(D491), texto y JSON sin descarga (D492), la lupa (D493), `sceneSearch.ts` para E7 (D494), sin mapa con link público
(D495), sin atajo nuevo (D496), un número suelto de 4 cifras en la lupa (D497); y de la auditoría: el invitado nunca lee
«no existe» (D498), días cercanos juntos en la línea (D499), los números de *Pending* separados (D500), locaciones en la
lupa desde 3 letras (D501).

### Comparado con la verdad (FARO, `mapa.json`)

Escenas 226/226, locaciones 52/52, días 73/73. Escena × día con sección: las 131 de la verdad están; la app suma 9 que
son subtítulos que nombran otra escena dentro de una sección («5056 plano 1» en el Día 34; C8 ya los había revisado:
son reales). Las 8 secciones sin número son las mismas. Día → locación: 60 de 73 iguales; en 13 el título usa un nombre
que el registro no tiene («Estudio Autos», «Alameda VA», «Centro Viejo», «Mansión Altamira»; D417): *La Alameda
(estudio)* muestra 2 días de 8. *Planned here* difiere en 6 de 52 locaciones porque sale de lo que nombra el desglose y
no del campo *Locacion Real* (D393; ver «Lo que falta» de la sección 10).

### Lo que falta (E9)

- *Create* y *Assign* en *Pending* (E7, en la ranura `actions`).
- Los alias de lugar de los títulos de los días que el registro no reconoce (13 días de FARO, arriba).
- Que el asistente de la app reciba el mapa sin copiar y pegar, y que el MCP (fase 5) lo sirva.

## 13. Fotos por fuente y el carrete de varias páginas (E8, v0.243)

La tira de 6 fotos al pie de la cabecera de escena, locación y día dice la fuente de cada una y trae **«All N · by
source»** (revierte D396): abre la galería con *All* y un botón por fuente con su cantidad, en una grilla de 12 (11 y
«+N»). Elegir una fuente muestra solo sus fotos y *Go to the section* (o *Go to the photos*, si la fuente es una página
entera) lleva a su lugar exacto, resaltado como los extractos. **Tocar una foto** (en la tira o en la galería) abre el
**carrete con todas las fotos de la galería**, de varias páginas, en el orden de la galería, empezando por esa: cada una
dice «From Tech scout 06/01» y *Go to place* cierra el carrete y va a **esa foto** en su página (`Doc_Carrete.md`,
«Varias páginas»).

**Ir a una foto (ronda de corrección, B1).** Las fotos de los reportes de Coda van varias en un mismo párrafo (en
línea): ir al bloque mostraba otra foto. `goToPlace(services, place, mediaId)` anota la foto pedida en
`src/relations/photoTarget.ts` (sin dependencias: va en la primera carga) y `showPlace` (`placeFlash.ts`, con el editor)
la toma: lleva la vista a esa `.sd-photo`, centrada (también si crece al cargar), y resalta solo esa foto
(`rel-flash-photo`); una foto que es un bloque propio, el bloque, como antes. Lo mismo hace *Go to the photos* de una
fuente de página entera (su primera foto). El pedido de la búsqueda (`ResultRequest`) y el editor no cambiaron.

| Pieza | Archivo |
|---|---|
| Qué fuentes y en qué orden (puro, sobre lo que armó la cabecera) | `src/relations/photoGallery.ts` (`sceneGallery`, `locationGallery`, `dayGallery`, `groupLabel`, `scoutKindOf`, `scoutDateOf`) |
| La tira y la galería | `src/relations/PhotoSources.tsx` (en `LiveHeader.tsx` y `DayHeader.tsx`) + `liveHeader.css` (`lh-seg`, `lh-grid`) |
| El carrete de varias páginas (se baja aparte) | `src/relations/GalleryCarrete.tsx`; `itemsOfEntries`/`carreteItemsOfEntries` en `src/ui/carreteModel.ts` |
| Textos y ayuda | `gallery.*` en `src/i18n/relations.ts`, `carrete.from`/`carrete.goToPlace` en `src/i18n/lazy/carrete.ts`; ayuda `livePhotos` (since 0.243) |

**Las fuentes, en el orden de la maqueta.** Escena: el desglose (la página de la escena y cada ficha con fotos; con más
de una, «Breakdown · FARO_105_027_010») → cada sección de scouting que la nombra, **técnico y creativo por separado**
(C7 O7: «Tech scout 06/01», «Creative scout 08/01»; el tipo sale del título, la fecha del campo *Date*/*Fecha* o del
principio del título: `260106`, `26.01.06`, `2026-01-06`, «06/01») → cada sección de cada reporte, en orden de fecha
(«Día 59 · Escena 105_027b»). Las fotos de una sección son las de esa sección (el índice las sabe por título; nada de
«Plates furgoneta» en la 105_027). Locación: la locación misma → sus decorados que son páginas → sus scoutings enteros →
sus días enteros («Día 59»). Día: lo general del día → cada sección («105_027b», «Plates furgoneta»). El arte de un
decorado dice «Art · Negocio de Lanas». Dos fuentes del mismo tipo con exactamente las mismas fotos (la misma imagen en
dos fichas) son una sola. En la miniatura va el rótulo corto (el día, el tipo de scouting); la sección queda para el
selector, que en el teléfono es un renglón que se desliza de costado. Sobre FARO:
105_027 da 49 fotos en 6 fuentes (1 + 3 + 15 + 14 + 3 + 13), CEMPRO 78 (7 + 52 + 19),
el Día 59 52 (15 + 37).

**Permisos y lo que falta.** Todo sale de la foto del índice, que solo tiene las páginas que la persona ve (filtrada
contra el árbol, sección 3); además, un grupo cuya página ya no se ve (`title` sin respuesta) no entra. Mientras el
índice no terminó, la galería dice «more may appear: N pages still being read» (o «… when every page is on this
device»). Sin red, el carrete muestra la miniatura o la versión grande guardada y su aviso de siempre; las carpetas no
entran (tienen su visor).

**Pruebas.** `photoGallery.test.ts` (orden, rótulos, técnico y creativo, fechas, cada foto en su bloque y cada grupo en
su sección, carpetas, varias fichas, locación, día, invitado que ve solo la escena); `liveHeader.test.tsx` (la app
montada: tira, galería, fuente con su lugar, carrete de varias páginas con *Go to place*); `src/ui/carreteMultiPage.test.tsx`.

**Decisiones:** D466–D477 en `Doc_Decisiones.md`.

### Lo que falta (E8)

- En Chromium con toque emulado, el primer toque después de deslizar en el carrete no hace click (lo mismo en el carrete
  de una página: es de antes). Probable causa: la foto grande que tocó el dedo se saca al cambiar de foto y el gesto
  queda sin terminar. Mirarlo en un iPhone real.

- Las miniaturas de los renglones de día y de los extractos siguen yendo a su lugar (no abren el carrete, D471).
- Desde el carrete de varias páginas no se anota (D470): anotar va en la página.
- Las anotaciones de una foto de otra página salen de una copia de lo guardado: una anotación nueva hecha en otro
  dispositivo mientras el carrete está abierto se ve al volver a abrirlo.

## 14. El subrayado, el adelanto, volverlo link y la barra *Today* (E6, v0.244)

En el editor de la página abierta (maqueta `d_escribir.html` y `c_dia.html`). Todo es vista salvo *Make it a link*.

| Pieza | Archivo |
|---|---|
| Subrayado, ficha de los links, título en vivo | `src/relations/relUnderline.ts` (`relUnderlineExtension`, `buildUnderlines`, `underlineInfo`) |
| Volverlo link y su atajo | `src/relations/relLink.ts` (`makeLinkAt`; atajo `relLink` en `pageEditorExtensions`) |
| El adelanto | `src/relations/RelPeek.tsx` |
| La barra *Today* | `src/relations/TodayBar.tsx` |
| Estilos | `src/relations/liveHeader.css` (prefijos `rel-` y `rp-`) |

**El subrayado.** El texto de cada bloque, como lo lee el índice (los links a páginas tapados), pasa por el mismo lector
(`scan`) con lo que existe en la foto del índice. Escena o locación reconocida: punteado sutil (el color de su tipo);
un pendiente (`105_120`): gris de rayas. La palabra pegada antes de un número de escena («Escena 59», «Sc. 74»; no
«plano») entra en el mismo tramo, en su color (`sceneWordStart` de `reader.ts`, D776): volverlo link la incluye y queda una
sola ficha «Escena 59». El lector y el índice siguen marcando solo el número. Lo que ya es link (a una página o afuera) no se subraya; tampoco la propia
escena o locación en su página, ni nada en una página con `graph: false`. Son decoraciones de ProseMirror: no están en el
Y.Doc, no viajan, no se copian, no salen en el PDF (la exportación no las tiene) ni al imprimir. Lo escrito acá corre lo
dibujado en la misma transacción, salvo lo que la edición tocó por dentro (reemplazar con buscar, escribir en el medio
de un número), que se saca hasta la relectura para no quedar con la referencia vieja (`dropTouched`, D457); medio
segundo después de la última edición (y con cada foto nueva del índice) se
vuelve a leer y solo se despacha si cambió algo: ni parpadeo ni cursor movido. Lo que llega de Yjs (otro dispositivo,
deshacer) reemplaza el documento entero en y-prosemirror: se arma de nuevo en el momento, o en una página que tarda más
de 12 ms (`SLOW_MS`) se corre por el tramo distinto (`mapThroughReplace`) y se relee al medio segundo. Con un IME
componiendo, espera. Convive con buscar (las dos decoraciones se suman), colapsar y comentarios.

**La ficha.** Un link a la página de una escena o una locación se ve como ficha (ícono y número, el color de su tipo);
en un título, la escena suma su título en vivo **al final del título**: lo escrito después del link se lee antes que el
título (O4 de la auditoría de E5). Una versión vieja ve un link común (prueba con el esquema anterior).
Un link a la página de un **decorado** (v0.314, D828; `registration.sets` en `underlineInfo`) va en su violeta con el
subrayado punteado de una locación escrita, sin caja ni ícono (en una columna angosta de una tabla una ficha se partía en
pedazos) y sin adelanto: la clase es `rel-set`, no `rel-chip`, así el mouse y los toques no lo miran. El nombre de un
decorado escrito suelto sigue sin subrayarse (D804: se nombra solo con un link o en su campo). Al imprimir, el link de
siempre.

**El adelanto.** Con el mouse, al quedarse un momento (320 ms) sobre un subrayado o una ficha, solo después de un
movimiento real del puntero (`MouseGate`: cada tecla lo desarma; un subrayado que aparece debajo del puntero quieto no
lo abre, D455) y nunca con texto elegido (ahí está la barra de formato, D456); en una pantalla táctil, al
tocar con el teclado cerrado (sin abrirlo) o al mantener apretado. Con el teclado abierto, tocar solo pone el cursor
(C7, B3); un segundo toque sobre el mismo subrayado lo cierra y pone el cursor. Muestra lo esencial de la cabecera viva
(dónde y cuándo se filmó, días, desglose, unas fotos; de una locación, sus días, escenas y scoutings), *Open* y *Make it
a link*; de un pendiente, que no existe (crearlo es de E7). Se cierra con Esc, al escribir, al tocar afuera o al
desplazar. En el teléfono es una hoja abajo, siempre por encima de la barra *Today*.

**Volverlo link.** Ctrl+Alt+K (⌘⌥K en la Mac; no Tab, que es sangría, ni Ctrl/⌘+Enter, el salto de hoja) o *Make it a
link*: la marca `link` de siempre hacia `/p/<id>` sobre el mismo texto («5029a» sigue diciendo «5029a»), en un solo paso
de deshacer (`asOneUndoStep`). Solo con la página editable, y nunca un pendiente ni un texto que ya tiene link. Con el
atajo donde no hay nada para volver link, un aviso corto dice por qué (D458). **Firefox de la Mac** usa ⌘⌥K para su
consola y no la deja tomar: ahí se usa el botón *Make it a link* del adelanto (D459).

**La barra *Today*.** En el teléfono, escribiendo en el reporte de un día de rodaje (editor con el foco, página
editable): las escenas del plan del día (si no hay plan, las que tienen sección), la locación del título, la cámara (si
el teléfono saca fotos) y el dictado. Tocar una pastilla la escribe donde está el cursor, sin sacarle el foco. Va arriba
del teclado (`visualViewport`, `--rel-today-space`): los avisos suben por encima, el adelanto también, y el botón redondo
de dictar se esconde mientras está.

**El lector.** Una letra de unidad pegada a un número de 4 cifras (`1080p`, `1080i`, `4050K`, `2030h`) ya no hace escena
en el texto, salvo que exista la escena con esa letra (auditoría de la v0.237); en FARO no cambia nada (sus dos
«5050h» van en títulos o con «plano»). El precio: una parte con esa letra sin escena propia («la 5029h» por la parte h
de 105_029) tampoco se reconoce en el texto suelto; con «Escena», «plano» o en un título, sí (D460).

**Medido** (FARO real, Chromium de escritorio, la página abierta ya leída): *FARO | BD Main* (la más grande en texto:
171.670 caracteres en tablas, 472 subrayados) arma en 19–25 ms la primera vez y 3–14 ms después; armar y dibujar, 12–36
ms. El Día 58 (1.223 bloques, casi todo fotos): 0,2–0,8 ms. El Día 59: 0,1–0,7 ms. En un teléfono, de 3 a 9 veces más.

**Pruebas.** `relUnderline.test.ts` (qué se subraya y qué no, nada en el Y.Doc, lo escrito acá y lo de otro dispositivo
con dos Y.Doc, el tramo distinto en una página enorme, Ctrl+Alt+K y deshacer en un paso, pendientes y solo lectura, la
ficha con su título y lo escrito después, el esquema anterior, tocar con el teclado abierto y cerrado, mantener
apretado, Esc y escribir, el mouse quieto bajo un subrayado nuevo, elegir texto, lo editado por dentro y el aviso del
atajo); `reader.test.ts` (unidades); `dayHeader.test.tsx` (el título en vivo en la app).

**Decisiones:** D446–D460 en `Doc_Decisiones.md`.

## 15. El `/` de escenas y locaciones, *Create* con guardas y *Assign* (E7, v0.245)

Escribir el número de una escena o el nombre de una locación como link, crear la escena que el texto nombra y no existe,
y decir de qué escena es una sección sin número (maqueta `d_escribir.html` y `c_dia.html`). Lo único que escribe en un
documento es el `/` (un link común en el cursor) y *Assign* (texto agregado o una marca); *Create* escribe en el árbol.

| Pieza | Archivo |
|---|---|
| El `/`: lo escrito después, los ítems, insertar el link | `src/relations/slashRelations.tsx` (`parseSlashQuery`, `pendingCode`, `relationSlash`), mezclado en `slashItems` de `src/ui/PageEditor.tsx` |
| Las guardas y crear (puro, salvo crear) | `src/relations/createEntity.ts` (`createGuard`, `createEntity`, `undoCreate`, `createDepsFrom`) |
| La plantilla de lo creado (se baja al crear) | `src/relations/createWrite.ts` (`writeEntityTemplate`, `pageSignature`) |
| *Assign*, directo en el Y.Doc | `src/relations/assign.ts` (`assignHeadingInDoc`, `assignMentionInDoc`, `unlinkPageInDoc`) |
| Los botones y el selector de escenas | `src/relations/EntityActions.tsx` (`CreateEntityButton`, `AssignButton`, `ScenePicker`, `runCreate`) |
| Dónde aparecen | `RelPeek.tsx` (adelanto de un pendiente), `DayHeader.tsx` (filas «doesn't exist» y «no scene number»; *Add scene* usa `ScenePicker`), `MapView.tsx` (*Pending*, en la ranura `actions`) |
| Volver link desde el adelanto y lo creado desde el `/` | `src/relations/relLink.ts` (`makeLinkAt(view, pos, ref, to)`, `linkTextInBlock`) |

**El `/`** es el menú de BlockNote de siempre: su consulta es todo lo escrito después de `/` (con espacios). Con una
palabra de escena (`e`, `sc`, `esc`, `scene`, `escena` y sus prefijos) seguida de un espacio o pegada a cifras (`/e 027`,
`/e5027`, `/escena 105-027`, `/e cami`), la lista pasa a escenas; con una de locación y un espacio (`/l cen`), a
locaciones. La palabra sola sigue siendo el menú de siempre (`/sc`↵ da *Script*) y suma al final *Scene* y *Location*,
que vuelven a abrir el menú con `/e ` o `/l ` (`openSuggestionMenu`). El filtro es `searchScenes` de E9 (exacto por el
lector con el episodio de la página, después las cifras y el título; tope 7); `/e ` sin nada pone primero las escenas que
nombra la página (en un día, también su plan). Solo escenas con una página que la persona ve. ↵ deja en el cursor el
número canónico (`105_027`) o el nombre de la locación como link `/p/<id>`, con un espacio (y otro antes si lo de antes
era una letra), también en un título; el subrayado lo dibuja como ficha. Con un link público, en una versión del
historial o en la práctica no hay nada de esto.

**Lo que no existe.** Si lo escrito nombra un número que el lector da por pendiente (`105_120`, `5120`, `120` en una
página del episodio 105), el último ítem es *Create scene 105_120* («In «105 | Episodio 5»») si pasan las guardas; si no,
*Keep 105_120 as text* con el motivo, que deja el número escrito (queda subrayado como pendiente). *Create* escribe el
número enseguida, crea la página y, al estar, lo vuelve link (`linkTextInBlock`, por el id del bloque). En locaciones,
*Create location «…»* si no hay una con ese nombre (sin tildes, alias o el nombre sin el paréntesis), desde 3 letras.

**Las guardas** (`createGuard`, puras; se vuelven a mirar al crear):

| # | Pasa si | Si no |
|---|---|---|
| G1 | Permisos conocidos y nivel sobre el proyecto entero (`projectLevel ≥ view`, la cuenta de `private.project_level`) | «Only people who see the whole project can create it…»: un invitado a una carpeta, aunque sea *Edit & create* |
| G2 | La foto del índice está completa | «Reading the project…» |
| G3 | En línea y con una sincronización buena en esta sesión. **Al crear, además, se sincroniza en el momento** (hasta 6 s) y se vuelven a mirar las guardas con el árbol recién bajado; y apenas se crea, se sincroniza otra vez para que la fila suba ya (D546). Lo que no cubre: dos dispositivos que crean la misma escena casi a la vez (la auditoría midió 2 páginas con hasta 1,6 s de diferencia y 1 con 3 s, antes de D546; ahora la ventana es un viaje de ida y vuelta, no medido en la base) dejan dos páginas (D520) | «Connect to create it: another device may have created it already» |
| G4 | Ninguna página del proyecto (todo el árbol: papelera, lo de adentro de algo en la papelera, `graph: false`, sueltas) dice ese código por su marca o por su título, ni otro con la misma base (`105_120A` al pedir `105_120`, `105_120` al pedir `105_120B`) | `It’s in the trash («…»): restore it`, `It exists in «90 \| Archivo»`, `105_120A exists: write its letter`, `It already exists` |
| G5 | Una sola carpeta destino: la de las escenas de ese episodio (si empatan dos, no); si no hay, su grupo de episodio en la carpeta *Scenes*; si no, la única carpeta *Scenes*. Y permiso de crear ahí | «Mark a folder as Scenes first», «More than one folder could hold it», «You can’t create pages in «…»» |

**Qué crea** (`createEntity`): la página en la carpeta, título = el código (`105_120`), en orden por número si las
hermanas ya lo están, `template_id` de *Scene*, la marca `settings.entity` explícita y la plantilla de *Scene* (o la propia
del proyecto que salió de *Scene*, si hay una sola y se lee entera) con `writeNewPage`. Locación: el nombre con mayúscula
inicial, al final de la carpeta, *Location*. Todo primero en el dispositivo. Dos pedidos a la vez para lo mismo (dos ↵, o
el `/` y el adelanto) dan una sola página. No navega: el aviso dice dónde quedó, con *Open* y *Undo*; *Undo* primero sincroniza
(lo que otro dispositivo ya escribió en la página nueva tiene que llegar) y la manda a la papelera solo si nadie la tocó
(mismo título, lugar y contenido, sin páginas adentro); sin red no la deshace (D547). Si salió del `/`, le saca el link al
número escrito, que vuelve a leerse como pendiente. La plantilla *Scene* trae «Director: » y «Production design: » para
llenar: una pregunta sin nada después del rótulo no cuenta como abierta en la cabecera viva (D548, `openQuestionText`).

**Dónde está *Create*.** El `/`, el adelanto de un pendiente (botón o rótulo con el motivo, y *Assign*), la fila
«doesn't exist» de la cabecera del día y cada número de *Map › Pending*: el mismo botón (`CreateEntityButton`), que
cuando no se puede es un rótulo de borde punteado con el motivo en su tooltip; si está en la papelera, el rótulo lo dice a
la vista («In the trash · restore it») y lleva a la papelera (D549). Crear desde la cabecera, el adelanto o el
mapa no escribe en ningún documento: las menciones se reconocen solas apenas existe la escena.

***Assign*.** En una sección de un reporte con fotos y sin número (fila «no scene number» del día y de *Map ›
Pending*), con permiso de editar el día: el selector de escenas y, al elegir, se agrega « · 105_025» al final del
título, con el número como link (otra escena suma la suya). Desde la v0.248 su aviso tiene *Undo* y *Map › Pending* lo
ofrece también sobre los números que no existen (sección 18). Sobre un número que no existe (fila «doesn't exist» del día,
adelanto): la marca `link` a la escena elegida sobre el texto escrito, sin cambiarlo; desde la fila, en cada aparición
de ese número en el bloque. Las dos son solo inserciones en un bloque, directo en el Y.Doc, por su id, en una
transacción y verificando antes el bloque (si el título cambió o el número ya no está, no se escribe y se avisa). Desde
el adelanto, la marca va por el editor abierto (`makeLinkAt` con destino, con el ancla de E6: se deshace con ⌘Z), y el
selector va adentro de la tarjeta, en el lugar de la nota, con el campo arriba, la lista con su propio alto y primero las
escenas de la página y del episodio del número (la tarjeta recorta lo que sale de ella); en la cabecera y el mapa flota
debajo de su botón, corrido para no salirse de la pantalla (D550).

**Duplicadas.** Aun con las guardas, dos personas pueden crear la misma escena a la vez, o con el «+» sin red: quedan
las dos páginas, nada se borra solo, las relaciones usan la primera del árbol y cuentan las menciones de las dos, y
*Map › Pending* las muestra («in 2 pages», E9). Un link a cualquiera de las dos cuenta para la escena (D651, E16-0: el
mapa de destinos de los links, `snap.linkTargets`, las tiene a todas). Se resuelven con *Merge…* (sección 20).

**Pruebas.** `createEntity.test.ts` (cada guarda con su caso negativo: invitado con *Edit & create* en la carpeta con la
cuenta de la base, permisos desconocidos, índice leyendo, sin red, sin sincronización, papelera, adentro de algo en la
papelera, `graph: false`, con letra, la base, dos carpetas, sin carpeta, sin permiso; lo creado; dos pedidos a la vez; sin
red en el momento; la escena que otro dispositivo acaba de crear; *Undo*), `createSync.test.ts` (dos dispositivos: sin
red y con el «+», con red y a la vez, uno después del otro), `assign.test.ts` (la marca igual a la del editor, el
título, sin heredar formato, título cambiado, dos dispositivos escribiendo el mismo título, el pendiente, el esquema
anterior), `slashRelations.test.tsx` (con el editor de verdad: la consulta, ↵, el título, *Create* y *Keep as text*, sin
red, *Scene* que reabre el menú, sin relaciones, el esquema anterior), `relUnderline.test.ts` (*Assign* desde el adelanto
con el ancla), `dayHeader.test.tsx` y `mapView.test.tsx` (los botones en la app, invitados).

**Decisiones:** D506–D525 y, de la auditoría, D546–D550 en `Doc_Decisiones.md`.

## 16. Repartir un reporte por escenas: no se reparte (R6, v0.246)

El roadmap pedía «repartir por escenas» un reporte (cortar cada sección `Escena NNN` del día y llevarla a la escena).
Se cerró sin escribir (D581): el reporte no se parte y la escena muestra su parte de cada reporte en vivo. Esta sección
deja escrito por qué, qué lo cubre hoy, cómo se cuentan los números medidos en FARO y el diseño de lo único que
faltaba, «Read here» (R.6b, sin construir).

### 16.1 Qué es «repartir» y qué lo cubre hoy

| Lectura | Qué hace | Estado |
|---|---|---|
| **Mover** | Corta la sección del día, la pega en una subpágina de la escena y deja un link | Descartada (D355, ES8, D581): pierde lo que otro dispositivo escribe sin red en lo movido, rompe comentarios, fotos por página, PDF y links al lugar exacto, y no es atómica entre dos documentos |
| **Copiar** | Deja el día y pega una copia en la escena | Descartada (D581, D587): duplica, el índice cuenta la sección dos veces y la copia envejece (la lista congelada que Lega rechazó) |
| **Mostrar** | El día queda entero; la escena muestra su parte | Es lo que hace la propuesta «D» |

| Pieza | Qué ya resuelve | Dónde |
|---|---|---|
| Lector | Número pelado en un título (`0116B`, `H1067`, `2065A_PD`), formas compactas, dos escenas en un título, partes con letra | `reader.ts` |
| Secciones | Cada título abre una sección hasta el próximo de su nivel o mayor, a cualquier nivel; las fotos de adentro (y de sus subtítulos) son suyas | `pageRelations.ts`, `relationIndex.ts` |
| Cabecera de escena (sección 10) | *Shoot*: un renglón por día con cada sección suya, extracto, 3 fotos y un click al lugar exacto, abierto y resaltado | `liveView.ts`, `LiveHeader.tsx`, `goToPlace.ts` |
| Fotos (sección 13) | «Día 59 · Escena 105_027b» como fuente propia y el carrete | `photoGallery.ts`, `GalleryCarrete.tsx` |
| Día (sección 11) y mapa (sección 12) | Las escenas del día; cada día con sus secciones; las sin número a *Pending* | `dayLive.ts`, `projectMap.ts` |
| *Assign* (sección 15) | Una sección con fotos y sin número se asigna a una escena sin mover nada | `assign.ts` |

### 16.2 La prueba de conservación

`src/relations/sectionCoverage.test.ts`, sobre el Día 80 de `buildProject(..., { coverage: true })` (nombres inventados; la
opción está apagada por defecto, así los demás fixtures no cambian). No repite al lector (`reader.test.ts`) ni las fichas
(`liveView.test.ts`): agrega lo que faltaba de punta a punta.

- **Una definición de «sección externa»:** el par (sección, escena) de un título que nombra la escena y no está adentro de
  otra sección del día que nombre esa misma escena. Un subtítulo que nombra *otra* escena (`5026 plano 1` adentro de
  `Escena 105_027`) es externo para la suya.
- **(a)** cada par aparece **una vez** en la cabecera de la escena que nombra, con el mismo lugar (bloque de inicio y de
  cierre) que en el mapa; el mapa no tiene ninguno de más.
- **(b)** las fotos son un **conjunto**, no una suma: ninguna foto del día se pierde (está en la parte general, en una
  sección de escena o en una sin escena); **ninguna** de la parte general (las de arriba y las de «Info general») ni de una
  sección sin escena llega a una escena; las que llegan a dos escenas son solo las previstas (un título con dos escenas,
  un subtítulo que nombra otra escena adentro de una sección, y la misma foto repetida en dos bloques). Una tabla escrita a
  mano de 19 fotos dice a qué escenas llega cada una.
- **(c)** las secciones sin escena con fotos están en `unnumbered` (*Map › Pending*) y la general no (D429). Caso del Día
  79: un título sin escena **con fotos propias** y escenas en títulos de segundo nivel adentro va a *Pending* (sus fotos
  propias no son de ninguna escena), y las escenas de adentro siguen siendo de su escena.
- **(d)** armar la cabecera, el mapa y la lista de pendientes no cambia el documento (`encodeStateVector` y
  `encodeStateAsUpdate` iguales). Es una guarda barata: la vista lee del índice, no del documento; el valor está en (a)–(c).

**Por qué no es una suma de fotos:** `readPageRelations` anota cada foto en **todas** las secciones abiertas, así que la
de un subtítulo cuenta en el subtítulo y en la sección que lo contiene, a propósito. En FARO, sumar (fotos antes de la
primera escena) + (las de las secciones de escena) + (las de las sin escena) da 1.566 contra las 1.561 fotos de los días
(Días 34, 73 y 79: un subtítulo que nombra otra escena, fotos repetidas en el día y un título sin escena que contiene a
sus escenas de segundo nivel); no hay fotos perdidas, hay fotos que cuentan en dos partes.

### 16.3 Cómo se cuentan los números de FARO

Cuatro números parecidos que no se deben confundir (volcado de la app de FARO en vivo, 73 días, después de E4):

| Número | Qué cuenta | Dónde sale |
|---|---|---|
| **137** | **Secciones** de escena **externas por nivel**: un título que nombra una o más escenas y no está adentro de otra sección de escena de nivel menor, sin mirar qué escena nombra (46 de 73 días; por día mín 1, mediana 2, máx 9) | La medición de R6 |
| **141** | Lo mismo, por **escena** (la regla de la cabecera y del mapa): las 137 más los 4 subtítulos que nombran otra escena adentro de una sección | Esa regla, recontada para R6 |
| **138** | **Pares (escena, día)** distintos entre esas 137 secciones (un título con dos escenas cuenta en dos pares; una escena repetida en un día cuenta una vez) | La medición de R6 |
| **140** | **Pares (escena, día)** distintos por la regla de la cabecera y del mapa: los **131** de la verdad independiente (`mapa.json`) más los **9** subtítulos reales que la app suma (sección 12) | Sección 12 (E9); recontado para R6: 140 |

Además, 154 son los pares (sección, escena) con esa regla (una escena que se repite en un día cuenta cada sección). Los
«139 de 139 secciones» de la sección 2 son otra cosa: las secciones de la verdad que el lector asigna a su escena exacta.

Lo que se «movería» si se repartiera: 4.446 de 11.218 bloques de los días y 1.192 de 1.561 fotos (76 %); quedarían en el
día 302 fotos antes de la primera escena y 72 en 6 secciones sin escena. Los casos raros: 18 títulos sin «Escena» (13 %),
11 escenas en títulos de segundo nivel, 11 títulos con dos o más escenas, 7 días con la misma escena en varias secciones
(Día 06: `101_005` ×5), 4 subtítulos que nombran otra escena, 6 secciones sin escena con 72 fotos, 0 menciones de escena
fuera de una sección y 0 comentarios en reportes. Secciones por escena: mediana 1, máx 5 (`101_074`: 5 secciones en 2
días); 18 de 117 escenas tienen secciones en dos días o más. Tamaño de una sección: mediana 26 bloques y 7 fotos; máx 175
bloques y 56 fotos.

### 16.4 R.6b «Read here» (diseñado, sin construir; D584–D586)

Leer la sección entera en la cabecera de la escena sin ir al día (hoy el extracto corta a 280 caracteres). Solo lectura:

1. En cada extracto de una **sección** (*Shoot*, *Scouting* y las fichas de *Breakdown*), un renglón **Read here**
   (`aria-expanded`, sin tooltip). Despliega la sección entera: el título, el texto con su formato, las tablas, las fotos
   con sus anotaciones, Script y preguntas. En la cabeza de *Shoot*, **Read all** despliega todas en orden de fecha.
   **Edit in Día 59** (el `goToPlace` de hoy) lleva al lugar exacto para escribir: desde la escena no se edita (D586).
2. **Cómo, sin escribir:** `docs.snapshot(pageId)` → copia del día; `readPageContent(copia)` → bloques desde el del título
   hasta `endBlockId` (sin incluirlo), en el primer nivel; un `Y.Doc` en memoria con esos bloques y las anotaciones de sus
   fotos; `BlockEditor` con `preview`, `editable={false}` y `historyServices` (las fotos se ven y abren el carrete; nada
   escribe en la base local, el servidor ni el Drive). Si el título quedó adentro de otro bloque o la sección ya no
   existe: solo **Edit in …** con «This section moved: open the day».
3. **En vivo:** mientras está abierta, cada cambio del índice en esa página vuelve a armar la copia a los 500 ms.
4. **Tope:** más de 200 bloques o 60 fotos → los primeros 200 bloques y **Continue in Día 19** (FARO: máx 175 y 56).
5. **No bajado:** si el día no está entero en el dispositivo, `engine.prefetchPage` como *Prepare*; sin red: «Not on this
   device yet» + **Edit in …**. Con contenido de una versión más nueva (`findUnknownContent`): solo **Edit in …**.
6. **Comentarios:** no se muestran (anclados al día); con hilos, «2 comments · open in Día 59». **Imprimir y PDF:** no sale
   (`@media print`), como el resto de la cabecera. **Permisos:** solo extractos que la persona ya ve.
7. **Archivos:** `src/relations/SectionReader.tsx` (nuevo, se baja aparte), `LiveHeader.tsx` (`ExcerptCard`: *Read here*;
   *Shoot*: *Read all*), `liveHeader.css`, `src/i18n/relations.ts`, `src/help/entries.ts` y `sectionReader.test.tsx` (los
   bloques exactos del título al cierre, *Read all* en orden, el día sin cambios, lo escrito aparece, sección movida, sin
   red, contenido desconocido, tope, invitado que ve solo la escena). 14–20 h, riesgo medio-bajo. Medir en un teléfono
   *Read all* con 5 secciones (`101_074`: 321 bloques, 49 fotos).

### 16.5 Lo que no hace

No mueve, no copia, no borra y no reescribe nada del reporte ni de la escena. No arma secciones en un reporte escrito de
corrido (0 casos en FARO; si aparece, *Make it a section*, que solo inserta un título como *Prepare*: D588). No lleva la
sección a la escena en el PDF ni en la exportación (un «dossier de escena» exportable sería otro punto, sobre el
exportador). Si algún día se escribe, solo copiar con procedencia y nunca borrar del reporte (D587).

**Decisiones:** D581–D588 en `Doc_Decisiones.md`.

## 17. Otros nombres de una locación y *Leave out of relations* (E10, v0.247)

Cómo le dice el equipo a una locación («Alameda», «Estudio Autos», «Edif Municip Hall» en el título de un día) lo escribe
la gente en la página de la locación; la app usa eso y nada que no esté escrito (D526–D545, plan `ALIAS`).

| Pieza | Archivo |
|---|---|
| Leer los nombres, niveles y conflictos (puro) | `src/relations/aliases.ts` (`aliasesFromFields`, `resolveLocationNames`, `withBareNames`, `writtenLevel`) |
| Escribirlos en un documento (solo agrega) | `src/relations/aliasWrite.ts` (`addAliasesInDoc`, `addAliasesToPage`) |
| El rótulo del campo, las unidades de cada valor, el contexto de lugar | `src/relations/fields.ts` (`FIELD_LABELS.aliases`, `FieldValue.units`, `placeOf`, `placeUnits`) |
| El nivel «parte entera» del lector | `src/relations/reader.ts` (`wholeAliases`, `locDayTitleAlias[].whole`, `wholePart`, `aliasNotes`, `LocationEntry.forms`) |
| Antes del registro, con espera de 2 s | `src/relations/relationIndex.ts` (`writtenNow`, `WRITTEN_WAIT_MS`); `pageRelations.ts` (`ctx.place`) |
| El aviso y lo que quedó afuera | `liveView.ts` (`LocationLive.aliasNotes`), `LiveHeader.tsx` (`AliasNotes`, `LeftOutLine`), `register.ts` (`leftOutBy`) |
| La casilla y el rótulo | `src/relations/TypeMenu.tsx` (`LeaveOutItem`), `src/ui/menus.tsx`, `src/relations/HoldsTag.tsx` |
| El subrayado con el mismo contexto | `src/relations/relUnderline.ts` (`metaFromPM` + `placeUnits`) |

**El campo.** Un renglón `Otros nombres: Alameda, Estudio, Estudio Autos` (o `Also known as: …`, `AKA: …`), la fila
*Also known as* / *Otros nombres* de la plantilla *Location* (primera de su tabla, D538) o un título *Otros nombres* con una
lista abajo. Se separan por coma, punto y coma, renglón, viñeta y « · »; `|` y `/` quedan adentro del nombre (D527). Solo
cuenta en la página de la locación misma (D528): no en sus scoutings, ni en una ficha con una fila «Alias».

**Dónde vale cada uno** (D529–D531). Dos palabras o más (`Estudio Autos`, `Recodo Bar`): en todos lados. Una palabra
(`Alameda`): solo donde se espera un lugar. Una palabra genérica (`Estudio`, `Europa`, `Studio`…) o corta en minúsculas:
solo ahí y como **parte entera** del lugar (entre el borde o un separador `| , ; / + · ( ) :` « - », solo espacios o
`?!.`): «Estudio | Autos», «Europa ?» sí; «Estudio UnMuelle», «el estudio de sonido» no. **Donde se espera un lugar**: el
título de un día de rodaje y el valor de un campo de locación (*Locacion Real*, *Location*, *Locación*, *Location
(planned)*; la celda del valor, el renglón entero o lo de abajo del título) en cualquier página (D530, D556). *Locacion
Guion* no: es el decorado de la historia. Así «planned at» de una escena sale de su ficha («Locacion Real | Estudio |
Autos» → La Alameda), un decorado «Estudio» entra en *Sets* y el Día 34 «Alameda VA» es de La Alameda. La mención es de
texto como siempre; en el caché, la clave del valor de un lugar (`p`) no se mezcla con la misma frase en un párrafo (`t`).

**Conflictos** (D533, D534). El nombre de una locación nunca se le da a otra; un nombre escrito en dos locaciones no
cuenta para ninguna; un escrito tapa al derivado igual de otra (el nombre sin paréntesis, una parte del título). Lo que no
cuenta queda como nota (`Registry.aliasNotes`) y la cabecera de la locación lo dice en un renglón apagado con un toque a la
otra. Sin nada escrito, todo es exactamente como antes (D416, D417).

**Formas a la vista** (D536). `LocationEntry.aliases` (y `forms`) son todas las formas: el Map («also …»), la lupa, el `/l`
y «also written» de la cabecera las muestran. El subtítulo del `/l` dice hasta dos y «+N» (D557). *Create location*
compara con todas, también con los nombres en conflicto (D561).

**Cuándo** (D537). El índice lee los campos de cada página de locación visible y leída antes de armar el registro. Si los
nombres de una página cambiaron hace menos de 2 s, usa los anteriores y agenda otra pasada: tipear el renglón no reconoce
el proyecto entero en cada pausa. Al abrir el proyecto, o la primera vez que se lee una locación, se aplican enseguida.
Un invitado que no ve la página de la locación no recibe sus nombres (ni la locación).

**Escribirlos** (`addAliasesInDoc`, D543, D558). Si la página ya tiene el renglón o la fila, agrega al final lo que falta
(«, Estudio»), sin formato; si no, inserta `Otros nombres: a, b` como primer bloque con el editor sin pantalla. Lo que ya
está (sin tildes ni mayúsculas) no se repite; dos dispositivos que agregan a la vez dejan los dos nombres. `addAliasesToPage`
lo hace con el documento del dispositivo, como *Prepare* (espera 8 s a que baje; si no, `missing`; contenido
desconocido, `unknown`). Lo usan el guion de carga de FARO y *Link to a location…*. Lo agregado devuelve cómo deshacerlo
(`AliasUndo`): el renglón nuevo por su id y su texto, o el tramo agregado por posiciones relativas de Yjs;
`removeAddedAliasesInDoc` lo saca solo si sigue exactamente igual (si alguien lo tocó, `changed` y no toca nada).

***Link to a location…*** (D539, D563; `aliasAction.ts`, `LinkLocation.tsx`). En la cabecera de un día cuyo título no
nombra ninguna locación (abierta) y en *Map › Shoot days*, al lado de lo que dice el título («Edif Municip Hall», sin la
fecha, el rótulo del día ni lo de entre paréntesis), con permiso de editar alguna locación y nunca con un link público. Abre
un selector de las locaciones que la persona puede editar, filtrable por cualquier forma; arriba, con «similar», las que se
parecen (cada palabra del título es el comienzo de una del nombre, sin artículos ni «de»): **la regla solo ordena**
(D532). Elegir escribe el texto en «Other names» / «Otros nombres» de esa locación (rótulo en el idioma de la app) y
avisa «Added “Edif Municip Hall” to Edificio Municipal Hall» con *Open* y *Undo*; si la página no está en el dispositivo
y no baja en 8 s, «Open … once with a connection». Solo se ofrece (y se escribe) un texto que el lector leería como un
nombre (`writableName`: uno solo, sin comas, hasta 60 caracteres, D662); el nombre de la locación misma dice «already». Si el
título nombra varios lugares (una coma, un punto y coma, una viñeta o « · ») o es demasiado largo, no hay botón: el texto
queda apagado con un tooltip que dice por qué y qué hacer (`titleFragmentWhy`, D711).

***Leave out of relations*** (D540, D541, D560). Casilla en el menú ⋯ de la página, debajo de *Type*, con permiso de
cambiar la fila y nunca con un link público; aparece si el proyecto tiene escenas, locaciones o días, o si ya hay una
marca. Marcar escribe solo `settings.graph = false` (la base fusiona por clave); desmarcar saca la clave. Lo de adentro de
una página marcada la muestra marcada, deshabilitada, «By folder», con el tooltip de la carpeta. El árbol rotula `LEFT
OUT` solo la página marcada. Una escena, locación o día que quedó afuera muestra, donde iba la cabecera, «Left out of
relations» y, si es por una carpeta, «· by “90 | Archivo”» (la más alta con la marca), con un toque a esa carpeta.

**Pruebas.** `aliases.test.ts` (leer, niveles, conflictos, escribir: idempotente, solo agrega, renglón, fila vacía y con
algo, sin estirar la negrita, dos documentos a la vez), `aliasIndex.test.ts` (de dónde salen, invitado, plantilla, lo que
cambian en fichas, días, decorados y notas, los 2 s con temporizadores falsos, la locación recién leída), `reader.test.ts`
(parte entera, una palabra, inglés), `fields.test.ts` (rótulos, `units`, `placeUnits` con la ficha de BD Main),
`relUnderline.test.ts` (la celda de lugar se subraya; el párrafo y *Locacion Guion*, no), `leaveOut.test.tsx` (la casilla
escribe solo `graph`, heredada, sin tipos, invitado que ve; el rótulo; las cabeceras; *Link to a location…* de punta a
punta con *Undo*), `aliasAction.test.ts` (la parte del título, el parecido que solo ordena, el filtro y el permiso),
`builtin.test.ts` (la fila en EN y ES, escrita con `addAliasesInDoc`). Arnés `src/dev/relaciones-motor.html`: «Puerto Norte» con `Otros nombres: Muelle
Norte, Puerto` y la ficha de 101_027 con `Locacion Real: Puerto`.

**FARO.** La carga (20 nombres en 14 locaciones, D542) se hizo el 2026-10-09 con `addAliasesInDoc`, después del ensayo
en memoria y la copia de la base (D543, D544), y se verificó desde un dispositivo nuevo: la meta de D544 se cumple
entera (faltan 0 «planeada en», 69 de 70 días con lugar, decorados como la verdad, 0 relaciones sin respaldo).

**Decisiones:** D526–D545 y D556–D563 en `Doc_Decisiones.md`.

## 18. Lo que quedaba: *Undo* de *Assign*, *Assign* en *Pending*, el reporte de mañana desde el último día (E11, v0.248)

| Pieza | Archivo |
|---|---|
| *Undo* de *Assign* (anclas, verificar, deshacer) y *Assign* en varias páginas | `src/relations/assign.ts` (`AssignSpan`, `undoAssignInDoc`, `captureNewLinks`, `assignMentionEverywhere`, `undoAssignEverywhere`) |
| Los avisos con *Undo* | `EntityActions.tsx` (`assignNotice`, `undoAction`), `RelPeek.tsx` (el adelanto) |
| La consulta abierta del `/` | `src/relations/slashDraft.ts`; la anota `slashRelations.tsx`, la descuentan `projectMap.ts`, `MapView.tsx` y `OverviewNav.tsx` |
| El fondo del subrayado con el mouse movido | `src/relations/hoverGate.ts` (`data-rel-mouse` en `.editor`), `liveHeader.css` |
| La tarjeta del día sin día siguiente | `src/relations/tomorrowNew.ts` (`proposeTomorrow`, `nextDayTitle`, `createTomorrow`, `undoTomorrow`), `DayHeader.tsx` (`TomorrowNew`) |

***Undo* de *Assign*** (D566). Al asignar se guardan anclas relativas de Yjs (`Y.createRelativePositionFromTypeIndex`,
pegadas al primer y al último carácter) de lo que se agregó: « · 105_025» (se borra) o la marca sobre `105_120` (se saca).
*Undo* ubica cada tramo, verifica que diga lo mismo con el mismo link (y « · » sin link) y que su texto no esté borrado, y
recién ahí actúa, en una transacción; **todo o nada**: si algo cambió, no toca ningún tramo y el aviso lo dice. Como borra
caracteres por sus anclas y no bloques, lo que otro dispositivo escribe al lado (o, sin red, en el medio) queda: Yjs
integra lo insertado entre caracteres borrados. El adelanto linkea por el editor (D522); `captureNewLinks` compara el link
de cada carácter del bloque antes y después de esa edición y guarda los tramos nuevos, con el mismo *Undo* en su aviso
(⌘Z sigue andando).

***Assign* en *Map › Pending*** (D567): en la fila de cada número que no existe, en la ranura `actions` junto a *Create*.
Linkea cada aparición en cada página que lo nombra y la persona puede editar (las demás no se tocan), página por página
como desde el día (`inPage`: bajada entera, sin contenido desconocido); el aviso dice en cuántas páginas y en cuáles no
pudo. Su *Undo* revisa todas las páginas antes y deshace solo si en todas sigue igual. El selector pone primero las escenas
que nombran esas páginas.

**El `/`.** `/e 105_027a`: si existe `105_027A`, esa primero; si no, «105_027a · part of 105_027», que deja `105_027a`
con la letra como se escribió y el link a 105_027 (D569; `searchScenes` lleva la parte en `part`). Mientras el menú está
abierto en modo escenas, `slashDraft` anota qué números de qué bloque son la consulta y el mapa (la pestaña y el número de
la fila *Map*) no los cuenta, salvo un número que el bloque nombra también afuera de la consulta (D665); el subrayado gris
salta esa consulta (D664); al cerrarse el menú se borra (D568). Sin episodio propio (un día), el selector y el `/`
ordenan: las cercanas en su orden (el plan, también el del desglose), las de su episodio, el resto (D570).

**Ver y escribir.** El fondo de `:hover` del subrayado pide `data-rel-mouse` en el contenedor del editor, que pone
`hoverGate.ts` con su propio `MouseGate` (una tecla lo saca; un movimiento a otro lugar lo pone): un subrayado nuevo bajo
el puntero quieto ya no se pinta (D571). *Today* escribe el espacio de después solo si no sigue un espacio, puntuación o
un cierre (D572).

**La tarjeta del último día** (D573–D577). Un día con fecha y sin día siguiente, con el índice completo y para quien ve el
proyecto entero, muestra «Tomorrow · Mon 16 Mar · no report yet» (desde D788, «sin día siguiente» quiere decir sin un
día de fecha mayor: un reporte gemelo de la misma fecha no cuenta y va como «Same day» arriba de la tarjeta; si la
fecha propuesta ya pasó, `proposeTomorrow(…, today).past`, no se ofrece crear nada y solo queda ese renglón): la próxima fecha con escenas en el desglose dentro de
una semana (o el día siguiente), su plan del desglose (ajustable con × y *Add scene*, guardado en el dispositivo y pasado
al reporte al crearlo) y *Create and prepare tomorrow’s report*, con el título que va a tener y la carpeta. Al tocarlo
(`createTomorrow`, corregido en la ronda de la auditoría: D579, D580): lo local primero (`planDayReport`: la carpeta, la
plantilla, lo de ayer); una sincronización buena en el momento (sin ella no crea: «Connect to create…»; si el motor ya
sabe que no hay red, con tope de 1,5 s); si la carpeta ya tiene un reporte con esa fecha y está llegando de otro
dispositivo (la fila sí, el contenido no), no se toca («Another device just created…»); si no, se prepara ese. Si no hay,
la fila sola (título `2026-03-16 | Día 77`, la forma del de hoy, sin la locación de hoy y con la del desglose solo si todas las
páginas con esa *Fecha Rodaje* dicen la misma del registro y el título de hoy lleva una: `plannedPlace`, D709, v0.254; con
plan de mañana, el lugar que nombran todos sus títulos, aunque el de hoy no lleve uno: `planPlace`, D814, v0.306; el campo
*Location* del cuerpo dice el mismo; `template_id`; marca de día explícita;
la marca de la carpeta no se toca) y se sube enseguida; una lectura más y, si otro reporte del mismo día con id menor
apareció, esta página todavía vacía va a la papelera y queda el otro (`yielded`); si no, la plantilla de *New day report*
y las secciones de las escenas se escriben **de una vez** (`writeNewPage` con los bloques de `sectionBlocks`) y se sube.
Dos toques dan uno solo. Si quedan dos reportes del mismo día (ninguno vio al otro), el aviso lo dice y *Map › Pending*
los lista (`dayTwins`). *Prepare* en general (`prepareReport`) no escribe en un reporte creado en otro dispositivo hace
menos de 2 minutos sin contenido todavía (`isArriving`): espera hasta 10 s y, si no llega, avisa sin tocar nada. Lleva a lo agregado y avisa
con *Undo*: sincroniza y la manda a la papelera solo si nadie la tocó (`undoCreate`, D547); si ya existía, el *Undo* de
*Prepare*. Sin permiso de crear en la carpeta, la tarjeta lo dice sin el botón. Una versión vieja ve una página común con
títulos, párrafos y links: no hay tipos nuevos ni propiedades nuevas.

**Pruebas.** `assignUndo.test.ts` (dos Y.Doc: lo de B después del título queda, B en el medio → no toca nada, link sacado,
bloque borrado, todo o nada, sin red; `captureNewLinks` con el editor; varias páginas y su *Undo*), `relUnderline.test.ts`
(el *Undo* del adelanto con dos dispositivos), `dayHeader.test.tsx` (*Undo* desde la fila, y con un cambio en el medio; la
tarjeta del Día 76: crea, lleva, *Undo*; sin red; un invitado no la ve), `mapView.test.tsx` (*Assign* en *Pending* con
*Undo*; la consulta abierta no cuenta), `slashRelations.test.tsx` (la parte, la consulta abierta y el menú cerrado),
`sceneSearch.test.ts` (el orden sin episodio), `todayHover.test.ts` (*Today* y el fondo), `tomorrowNew.test.ts` (fecha,
fecha ya pasada y el gemelo de la misma fecha, D788,
título, crear, dos toques, dos dispositivos, sin red, sin permiso, *Undo* con y sin escritura de otro, el reporte que ya
existía).

**Decisiones:** D566–D577 en `Doc_Decisiones.md`.

## 19. La copia que cede y un tercer dispositivo (E15, v0.251)

Cuando dos dispositivos crean el reporte de mañana a la vez, el de id mayor cede (sección 18, D580). Un tercero que abre
esa copia en sus primeros segundos y escribe podía quedar con su texto en la papelera. Ahora (D626–D630,
`src/relations/cededCopy.ts`):

- **Antes de ceder** se mira una vez más: nada en el servidor después de la última sincronización (`update_seq`) ni en el
  dispositivo. Si ya escribieron, no cede: le agrega solo las secciones, como *Prepare*, y quedan los dos reportes.
- **Al ceder**, la fila lleva `settings.ceded` (a cuál cedió y la hora de la papelera) y va a la papelera con esa misma
  hora (`cedeCopy`). Una versión vieja ignora la clave.
- **Después**, en cada dispositivo con cuenta (no un link), un vigía (`watchCededCopies`, desde `services.ts`) mira, al
  terminar cada sincronización (nunca antes de la primera: con el árbol viejo del dispositivo pisaría una papelera puesta
  a propósito después, D632), las copias cedidas que siguen en la papelera con esa hora: si lo guardado en el dispositivo
  tiene texto o fotos (lo propio, subido o no, o lo que bajó), la restaura, le quita la marca y avisa «… came back from the
  trash». Lo hace el primero que lo ve: el que escribió, o cualquiera que baje lo escrito. Una restaurada y borrada a mano
  ya no vuelve (otra hora). Lo que se miró vacío no se vuelve a leer hasta que cambia `update_seq`, el cursor o la versión
  (se compara con `stateOf` antes de leer el contenido, D636).
- Si quien crea encuentra que ya escribieron en su página, le agrega solo las secciones y su *Undo* saca solo esas (D635).
- **Quedan dos días** con el mismo título: *Map › Pending* los lista (`dayTwins`). El aviso de «quedaron los dos» sale solo
  si, unos segundos después de crear, el otro sigue vivo (`twinsLeft`, D627) y este dispositivo no avisó ya que volvió
  (D633).
- **A la vista:** el cartel de la copia en la papelera dice por qué y tiene «Open “…”» a la que quedó (D628); la lista de la
  papelera la rotula «Copy that stepped back…» (D630; textos sin prometer de más, D634). La tarjeta dice «Creating «…»…» mientras crea (también la de siempre, que aparece apenas sube la fila, sin *Prepare*
  hasta que termina: `isCreating`) y la de siempre «Waiting for
  «…»…» mientras *Prepare* espera un reporte que llega; *Prepare* deja de esperar si ese reporte va a la papelera (D629).

**Límites.** Abrir sin escribir no se ve (no hay presencia). Un comentario en la copia no la trae de vuelta. **Un
invitado** que escribe en la copia después de que cedió no la trae de vuelta y su texto no sube: en la papelera la página
le da nivel 0 (`user_page_level`), `push_page_update` lo rechaza y lo escrito queda en su dispositivo como rechazado, sin
perderse (vuelve a subir si alguien restaura la página); ningún otro dispositivo lo ve, así que nadie la restaura (D637).
Un miembro que edita sin poder restaurar sí sube su texto, y la saca el primer dispositivo que puede. Una versión vieja
(0.249 o antes) que cede lo hace sin marca y esa copia no vuelve sola: por eso `min_app_version` sube a la 0.251 al
publicar. Si nadie con permiso de restaurar vuelve a abrir la app, el texto queda en la papelera hasta que alguien la abra; si alguien la borra
de la papelera antes, se va como cualquier página de la papelera. La locación en el título de mañana se evaluó (D631) y se hizo
en la v0.254 (D709): medido en `mapa.json` de FARO, 11 de los 12 días con plan dicen un solo lugar.

**Pruebas.** `tomorrowNew.test.ts` con tres dispositivos y el servidor en memoria (C escribe y su texto llega después de la
papelera: vuelve en C; C sube y se va: vuelve en A; C escribe antes de la última mirada: no cede y suma solo las secciones;
C solo la abre: queda; restaurada y borrada a mano: no vuelve; el aviso de «quedaron dos»; *Prepare* avisa que espera y
corta si la copia va a la papelera; de la auditoría: un miembro sin permiso de restaurar, y un dispositivo que arranca con
el árbol viejo no pisa una papelera puesta a propósito), `cededBanner.test.tsx` (el cartel), `trashUnified.test.tsx` (el rótulo),
`dayHeader.test.tsx` («Creating…»).

**Decisiones:** D626–D637 en `Doc_Decisiones.md`.

## 20. *Merge* de dos páginas de la misma escena o del mismo día (E16, v0.253)

| Pieza | Archivo |
|---|---|
| El puntero, las guardas sin red, cuál queda, lo que dice el adelanto, las filas de *Pending* (puro) | `src/relations/merge.ts` (`readPointer`, `mergedTarget`, `mergeGuard`, `audienceOk`, `defaultKeep`, `dialogHint`, `mergeRows`) |
| La copia en el Y.Doc, qué copia (`planCopy`) y su *Undo* (se baja al unir) | `src/relations/mergeWrite.ts` (`blockSignature`, `blocksToCopy`, `planCopy`, `copyIntoDoc`, `intactCopy`, `undoCopyInDoc`, `derivedId`, `separatorBlock`) |
| Los nombres de dos páginas con el mismo título | `src/relations/twinNames.ts` (`twinLabels`, `roleNames`, `sameTitle`) |
| El trabajo en orden, anotado para seguir, y el *Undo* | `src/relations/mergeJob.ts` (`runMerge`, `continueMerge`, `resumeMerges`, `undoMerge`, `mergeDepsFrom`) |
| El botón, el adelanto, los avisos, las filas de *Pending*, «Also in», seguir al volver la red | `src/relations/MergeAction.tsx`, `merge.css`; en `MapView.tsx`, `OverviewNav.tsx`, `LiveHeader.tsx`, `PageView.tsx`, `TrashView.tsx`, `Workspace.tsx` |

**Qué hace.** Con un número de escena en dos páginas (o dos reportes del día con el mismo título), *Map › Pending* y la
cabecera viva de las dos («Also in «…» · Merge…») ofrecen *Merge…*. El adelanto muestra las dos (bloques, fotos,
subpáginas, comentarios; «Used by relations» en la primera del árbol), deja elegir cuál queda y dice qué va a pasar. Lo de
la que se va (B) que A todavía no tiene se **copia** al final de la que queda (A): un título 1 separador («Merged from the
other page»; en un día, «General · merged from the other report», que el lector toma como la sección general) y una copia
exacta de cada bloque de B que falte, **con los mismos ids**, en una transacción de Yjs y solo insertando. Sus subpáginas pasan a A (`tree.move`).
B va **entera** a la papelera con el puntero `settings.merged = { into, seq, at }`. Nada se borra de ningún documento.
Si B no agrega nada, no se copia nada. Sin funciones nuevas en la base: todo va por los caminos de siempre (D677).

**Qué se copia (D707, v0.254).** Cada bloque de primer nivel tiene una **firma** (`blockSignature`: tipo, atributos menos el
`id`, texto con su formato y lo de adentro a cualquier profundidad). De B se copian los bloques cuya firma A no tiene,
**contando cuántas veces** (con dos iguales en B y uno en A, se copia el otro); los renglones en blanco del principio y del
final no se copian y los de en medio sí (el ritmo de B). Un título (`heading`) idéntico se saltea solo si **toda su sección** en B también se saltea (hasta el próximo título de su nivel o más
alto): si algo de debajo se copia, el título va con eso, porque si no lo escrito bajo «Escena 105_027» llegaría bajo el separador
«General…» y la escena dejaría de verlo (D713). Una foto cuyas formas de B no están todas en A (misma foto, anotada solo en B)
tampoco es idéntica: se copia y las formas pasan (D715). Así lo que las dos traen de la plantilla (la carrera de *Create*) y lo
que una unión anterior ya copió (unir otra vez después de *Restore*) no se duplican, y «no agrega nada» compara con las
mismas mayúsculas y formato. Nada de B se pierde: lo que no se copia está idéntico en A, o es un renglón en blanco, y B va
entera a la papelera (con *Restore*). El adelanto lo decide con los documentos (`planCopy`, `indexSnapshot` de las dos) y no con el
índice, que puede ir atrasado, y dice cuántos bloques se agregan; los ids que A ya tiene se calculan al copiar, además de los
del plan. Las fotos a confirmar son solo las de lo que se copia. **Antes de la papelera** (D714) se cuenta que A todavía tenga las firmas
de lo salteado (`job.skipped`, `missingFrom`): si otro dispositivo borró alguna mientras se unía, el trabajo se frena como con un
comentario nuevo (A con la copia, B viva y repetida) y unir otra vez copia solo lo que falta.

**Con el mismo título (D706).** En el adelanto, «· 1» y «· 2» (el orden del árbol); en las filas de repetidas de *Pending*,
lo mismo con un tooltip y cuánto tiene escrito cada una (bloques y fotos); en los avisos y las filas de después de unir,
«· la que se va» y «· la que queda» (la que se fue está en la papelera: el árbol ya no sirve); el cartel de la unida dice cuál
es la que quedó y el de la copia que cede, «(la que quedó)». Con tres o más repetidas el número sale del grupo entero y es el mismo en
*Pending* y en el adelanto (D716); el aviso de una unión hecha dice «la que se fue». Mientras une, el adelanto solo dice si la
red se cortó (D708).

**El orden (C3).** Guardas → mover las subpáginas → copiar → A subida entera (`hasOwnUnsent(A)` en falso) → los usos de
las fotos copiadas confirmados en A (`serverUses`, `link_page_file`) → una sincronización buena y volver a mirar (A viva y
sin puntero, B viva y sin puntero, las subpáginas en A, B sin comentarios) → el puntero, con el `seq` de B que se copió →
B a la papelera. Cada paso queda anotado en el dispositivo (`meta`, `mergeJob:<B>`) y se puede repetir sin duplicar
(mover lo que sigue en B, copiar solo si A no tiene el separador, cuyo id sale de B y de un id propio de la unión: unir
otra vez la misma página, restaurada y con algo nuevo, sí copia, con otros ids; D684). Si la app se cierra o se va la red,
sigue sola al volver (`MergeResumer`) o con *Finish* en *Pending* («Merging «B» into «A» didn’t finish»). Un solo candado
por página que se va, en cada dispositivo, para la unión del adelanto, el vigía y *Finish*: nunca dos corridas del mismo
trabajo, y la fila «didn’t finish» no sale mientras la unión corre; las fotos a confirmar se anotan antes de copiar (D687).
B nunca va a la
papelera antes de que A tenga todo en el servidor.

**Guardas.** M1: nivel 4 en las dos, nunca un invitado, quien recibe base limpia ni un link (quien no puede no ve el
botón). M2: con red y una sincronización buena en el momento. M3: las dos bajadas enteras y sin nada que esta versión no
conoce; B se lee sin abrirla en el editor (`indexSnapshot`: abrirla podría escribirle una reparación y avisar un cambio
falso). M4: vivas, distintas, ninguna adentro de la otra. M6: B no está llegando de otro dispositivo (D579). M8 local
(C6): el mismo padre, o dueño/admin y ninguna con permisos de página propios ni link público (lo que leen `list_access` y
`get_public_link`). M9: B sin comentarios en la base (cualquier estado) ni en la cola del dispositivo; se mira al abrir el
adelanto, al empezar y otra vez antes de la papelera: uno que aparece en el medio frena antes y A queda con la copia y B
viva (C7). Si las dos tienen, el botón queda apagado con el motivo escrito.

**Ids de bloque.** Iguales en A y B no rompen nada: todo lo que se indexa por id de bloque es por página. Dentro de A nunca
dos iguales: un id de B que A ya tenía antes de unir (también anidado) va con un id derivado de `B:idViejo`, el mismo en
todos los dispositivos (C4). La excepción documentada es C9 a.

**Links, papelera y lo que llega tarde.** Un link a B cuenta para la escena de A (el mapa de destinos sigue el puntero;
`mergedPages`); el puntero vale solo con B en la papelera y A viva, del mismo proyecto, que se ve, con cadenas de hasta 5
(C2). Una versión vieja que hace *Restore* de B lo deja sin efecto: las dos vuelven a listarse repetidas; *Restore* desde
esta versión además lo saca (D685). El adelanto va en un portal afuera de la cabecera (sus estilos no lo alcanzan). B en la papelera
dice «Merged into «A»» con *Open «A»* (banner y lista de la papelera). Si alguien escribe en B después (otro dispositivo
sin red, una versión vieja), o le agrega una página adentro, *Pending* lo lista (««B» changed after it was merged into
«A»») con *Open* y *Dismiss* (que sube `seq` y anota las subpáginas vistas): no se trae solo; queda en B. Las anotaciones
de las fotos pasan con las reglas de pegar (`carryMarkup`); las que no entran quedan en B y el aviso lo dice. Los títulos
colapsados para todos pasan con su entrada.

***Undo*** (aviso de 15 s, C5): con red, B vuelve sin el puntero, sus subpáginas vuelven a B y de A salen, por id y en una
transacción, solo los bloques copiados **intactos**: el contenedor, cada atributo y cada hijo son items de esa copia (el
mismo autor de Yjs y su rango de relojes) y nada está borrado. Uno que alguien tocó queda y el aviso lo dice. La
frontera (D689): una edición de otro dispositivo en un bloque copiado que llega a A **después** de esa mirada (sin red, o
con red en el viaje de ida y vuelta, unos cientos de ms) cae en un bloque ya sacado: queda en el historial de A
(`page_updates`), no a la vista. Después,
*Restore* de B en la papelera (la copia queda en A).

**Carreras que quedan (C9).** (a) Dos dispositivos unen lo mismo a la vez: los bloques quedan dos veces en A (mismos ids);
se prefiere duplicar a perder, como `mergeRootGroups`. (b) Uniones cruzadas a la vez: las dos en la papelera; *Pending*
lista ««B» was merged into «A», which is in the trash» con *Restore*. Las dos se prueban en `mergeSync.test.ts`.

**Versión vieja (C8).** Nada de tipos nuevos (el separador es un `heading`); `settings.merged` es una clave que la base
conserva y una versión vieja ignora; no se sube `min_app_version`. Probado con el esquema publicado.

**Pruebas.** `merge.test.ts` (puntero y cadena, guardas, audiencia, cuál queda, filas, lo que dice el adelanto),
`mergeWrite.test.ts` (copia exacta y repetible, ids derivados, otro escribiendo en A, *Undo* de lo intacto con cinco formas
de tocar, el editor abierto en A, el esquema publicado, y de la v0.254: la plantilla repetida, unir otra vez, mayúsculas y
formato, contar cuántas veces, los renglones en blanco y, con mezclas al azar, que todo bloque de B queda en A), `mergeSync.test.ts` (servidor en memoria, dos dispositivos: el orden con B viva hasta
el puntero, A sin subir o fotos sin confirmar, cortes después de cada paso, sin red a mitad, otro en B durante y después,
otro en A, M9 y C7, C9 a y b, dos reportes del mismo día, *Undo*, *Restore* desde una versión vieja, links),
`mapView.test.tsx` (el adelanto, unir y *Undo* en la app, «Also in» y el banner, *Pending* con *Dismiss*, M1; de la v0.254: las dos con el mismo título, el adelanto con los documentos y la red cortada a mitad con *Finish*).
Mutaciones que caen: sin saltear ids, sin el chequeo de intacto, sin esperar `hasOwnUnsent`, sin confirmar los usos, sin
M9 al empezar y antes de la papelera, sin validar el puntero, E16-0 sin las duplicadas.

**Lo que no hace** (roadmap, E16b): mover comentarios, traer lo tardío con un botón, cerrojo en la base, *Finish* desde
otro dispositivo, redirección automática de `/p/B#bloque` y en la exportación, *Undo* desde el banner, locaciones repetidas,
fundir fichas iguales, unir más de dos de una vez, ceder el reporte de mañana uniéndose.

**Con la copia que cede (sección 19).** Una copia cedida en la papelera lleva `settings.ceded`, no `merged`: no es una
unida (`mergedTarget` la ignora), no está en el registro ni en `dayTwins` (está en la papelera), así que no se ofrece para
*Merge* ni cambia las repetidas de *Pending*. Si el vigía la devuelve, queda viva y repetida, y ahí sí se puede unir; su
marca ya no vale (otra hora de papelera), así que una unida nunca se lee como cedida. Las dos claves conviven en `settings`
(la base fusiona por clave).

**Decisiones:** D641–D660 (ajustadas), D676–D690 y, de la v0.254, D706–D708 en `Doc_Decisiones.md`.

### 20.1 Los links a una página integrada, para quien solo lee (D858, v0.341)

**El problema.** El salto de un link a la ficha integrada (D785) lo resolvía la app con el puntero de la ficha, que está en
la papelera. Quien solo lee (Ver o Comentar, un vendor, un artista, un invitado aunque edite) no recibe la papelera
(`20261009120000_papelera_lectores.sql`): no tenía la fila ni el puntero, y el link decía «esta página no existe o no
tenés acceso» aunque viera la escena.

**La base** (`20261223120000_enlaces_integrados.sql`, versión 34). `merged_links(p_project, p_sig)` devuelve, de cada
página de la papelera que la sesión **no** ve y cuyo puntero termina en una página viva que **sí** ve, tres datos: `id`,
`into` y `block`. Sigue las cadenas como `mergedTarget` (hasta cinco). Lo que lleva a algo que la persona no ve no sale,
ni se dice que exista; tampoco sale un título, un padre o una fecha. No da ningún permiso ni manda la papelera. El puntero
lo escribe cualquiera que edita: se valida la forma y el destino se mira con los permisos de quien pregunta. A quien edita
el proyecto entero (y no es invitado) le contesta vacío: ya tiene la papelera. Lleva una firma: si la app manda la que
tiene y nada cambió, vuelve sin la lista.

**La app.** `engine.ts` (`fetchMergedLinks`) la pide con las listas, cada minuto, solo para los proyectos donde la persona
no recibe la papelera, con la base 34 o más y nunca con un link público. `tree.ts` (`setMergedLinks`) la guarda en `meta`:
anda sin red y en una ventana nueva. `tree.mergedLink(id)` contesta solo si el destino está a la vista **ahora**: si le
sacan la escena, el link deja de llevar con la primera bajada del árbol, aunque la lista guardada sea vieja. Lo usan
`PageView` (salta al plano y reemplaza la dirección, como para quien edita; una unión sin plano abre la página que
quedó), `mergedPages` (el link cuenta para su escena en las relaciones) y el nombre de un tab. Sin destino a la vista, la
pantalla es la misma que la de una página que no existe, con *Request access* igual.

**Diferencia con quien edita:** si la ficha cambió después de entrar, quien edita abre la ficha (*Pending* la lista) y
quien solo lee va al plano, lo único que puede ver.

**Lo que no hace:** un link público no salta (`plink_tree` no manda relaciones ni punteros); un link a una página del
Archivo que la persona no ve sigue cerrado.

**Sin paso en los recorridos:** hace falta un segundo usuario que solo lea y fichas ya integradas, que el documento de
práctica no tiene; lo explica la ayuda (*Bring a scene’s shots into its page*).

**Pruebas.** `mergedLinks.test.tsx` (la app entera sobre el servidor en memoria: la dueña, un vendor con la escena y sin
ella, el click, sin red en una ventana nueva, lo que viaja y lo que se guarda, quién pregunta, perder la escena, una ficha
restaurada, una base anterior) y `supabase/tests/enlaces_integrados_permisos.sql`. A mano:
`src/dev/barra-lateral.html?vendor&integradas`.

## 21. La sección automática *Scenes* y las páginas de cada escena (v0.260)

Pedido de Lega: «una sección automática de escenas, así los usuarios pueden entrar ahí y tener links a todas las páginas
que hablan de las escenas». El índice ya lo sabía (`MapScene.mentions`, sección 12), pero el Mapa mostraba días y
locaciones, no la lista de páginas, y nadie lo encontraba como «la sección de escenas». Todo es lectura del índice: no es
una página del árbol, no se guarda en ningún documento y no escribe nada.

| Pieza | Archivo |
|---|---|
| Las páginas de una escena, por grupo, con lugares y extractos (puro); quién linkea cada escena; las escenas por episodio de la barra | `src/relations/sceneMentions.ts` (`sceneMentions`, `sceneLinks`, `scenePageCount`, `sceneSnippet`, `sceneEpisodes`, `sceneMapPath`, `mapPathFrom`) |
| La lista (vista de una escena y fila desplegada de *Map › Scenes*) | `src/relations/SceneMentionsView.tsx` + `map.css` (`mp-sm*`) |
| La lista de la barra lateral (desde v0.269, *Scenes* adentro de *Overview*: sección 22) | `src/relations/OverviewNav.tsx` + `scenesNav.css` (prefijo `scene-nav`) |
| La vista de una escena | `MapView.tsx` (`SceneDetail`), `/map/scenes?scene=<código>`; con `project` y `w`, el link a una escena (`Doc_Link_Escena.md`) |
| Textos y ayuda | `sidebar.scenes*`, `map.scene*`, `map.pagesN`, `map.colPages*`; ayuda `scenesSection` (since 0.317, `SCENES_SECTION`) |

**La sección de la barra lateral** (desde v0.269, *Scenes* adentro de *Overview*, con lo plegado en `shotdocs-overview-nav`: sección 22)**.** (Desde v0.268, D771, su título y el episodio abierto quedan pegados arriba al bajar
mientras se ve algo de su lista.) Debajo de la fila *Map* y arriba de *Pages*, en todo proyecto con escenas en el
registro de lo que la persona ve (sin escenas o con un link público, no está). Un encabezado `SCENES  226` que la pliega
entera; adentro, un renglón por episodio (`Episode 101  58`) y, al abrirlo, una fila por escena: número en la columna
alineada del árbol y título en vivo (`sceneTitleOf`, el mismo de *Map › Scenes*). Con un solo grupo (un largo o un solo
episodio) las escenas van directo. De fábrica, la sección abierta y los episodios cerrados (FARO ocupa 6 renglones), y
un solo episodio abierto a la vez: abrir otro cierra el anterior, así *Pages* no queda cientos de filas más abajo. Lo
plegado se recuerda por proyecto en el dispositivo (`localStorage` `shotdocs-scenes-nav`). Abrir una escena (desde acá,
la lupa o un link) abre su episodio, marca su fila y la lleva a la vista (también al abrir el cajón del teléfono).
Cada lista dibuja 60 filas y «Show 60 more»; la escena abierta se dibuja siempre, aunque esté más abajo. Sale solo del
registro (no arma el mapa): cuesta lo mismo con 6 escenas que con 226.

**La vista de una escena** (`/map/scenes?scene=105_027`, dentro de *Map › Scenes*: las pestañas siguen arriba y
«← All scenes» vuelve a la lista). El número de la dirección se lee con el lector de la lupa (`105_055a`, `101-012` o
`5055` abren la escena exacta). Como `navigate` ignora lo de después del «?», «All scenes», la pestaña *Scenes* y la
fila *Map* van con la barra final (`mapPathFrom`) cuando la ruta es la misma. Número, título (link a la escena),
episodio y «N pages talk about it» (sin las índice). Debajo, los grupos, en este orden:

1. *The scene and its breakdown*: la escena primero (con la etiqueta SCENE, aunque su texto no se nombre), sus fichas y las
   demás páginas del desglose que la nombran o la linkean. Si otra página tiene el mismo número, también va acá con la
   etiqueta REPEATED, y arriba de los grupos un aviso («2 pages have this scene number») lleva a *Map › Pending*, donde
   se unen; las relaciones siguen usando la primera del árbol.
2. *Locations and scoutings*: la locación y lo de adentro (etapas `location` y `scouting`).
3. *Shoot days*: por fecha; un reporte con su rótulo («Día 59»), un plan con su título.
4. *Other pages*.
5. *Index pages* (`index: true`, o más de 20 escenas y locaciones contando las que linkea): aparte, al final, cerradas
   en un `<details>` con su tooltip. Una ficha nunca va acá aunque nombre mucho.

**Los links cuentan.** El índice tapa el texto de un link con su destino y una ficha no es una entidad, así que una
página que linkea la escena, otra página con su número o una ficha suya (una tabla de decorados con links a las fichas)
no tenía mención. `sceneLinks` recorre una vez por foto los links de lo leído (`BlockMeta.links`) y junta, por escena,
qué páginas la linkean y desde qué bloques; esos bloques son lugares como los que la nombran, y una página que con esos
links pasa de 20 escenas y locaciones es índice. Una página que entra solo por un link a una ficha (`FARO | Assets`, un
decorado) no está en el mapa, que anota solo las que nombran escenas o locaciones: su título sale del árbol.

Cada página es un link a la página; debajo, sus lugares: la sección de la escena («§ Escena 105_027b — Tres tomas… · 5
photos», con su primer renglón como extracto) o el bloque que la nombra fuera de esa sección («Revisar con dirección la
105_027…») o la linkea, en el orden de la página, tres y «N more». El extracto se centra donde el lector de relaciones
(`scan`) encontró la escena o su link, nunca en el número de otra escena del mismo renglón. En una tabla (una ficha), el
extracto es la fila que la nombra
como «rótulo: valor» («Shot Name: FARO_101_074_010»), no la tabla entera. Un lugar lleva al bloque exacto con la sección
resaltada (`goToPlace`, como la cabecera viva).

**Map › Scenes** suma la columna *Pages*: «N pages» (`scenePageCount`, sin leer texto, con los links de `sceneLinks`)
despliega la misma lista a lo ancho de la fila; la lista con extractos se arma solo al desplegar.

**Lo que no afirma.** Mientras el índice lee, la lista dice «Reading…» al pie y nunca «No other page names it»; la
columna muestra «Reading…» hasta tener más que la escena misma (D402). Un invitado lee «N pages you can see talk about
it», «No other page you can see names it» y, para un número que no está en su registro, «isn’t in the pages you can
see», nunca «no existe» (D401); el dueño lee «isn’t a scene of this project».

**Medido con FARO** (920 páginas, 226 escenas en 5 episodios, build local, PC de escritorio, Chromium): la sección
aparece a los 0,2 s de abrir el proyecto con el caché (1,9 s la primera vez en un perfil nuevo, con las 226); abrir el
episodio 101 (58 escenas), 30–130 ms; abrir una escena, 0,4 s la primera vez (baja la parte del mapa) y la lista
completa con el índice al día, 1,1 s; *Map › Scenes* con las 226 filas y sus «N pages», 70–130 ms; desplegar una, 50–110
ms. Las 226 escenas tienen entre 2 y 20 páginas (ninguna en 0). Sin scroll horizontal a 375 px.

**Pruebas.** `sceneMentions.test.ts` (los grupos y su orden con el proyecto sintético, lugares y extractos, la fila de
la tabla, un renglón adentro de su propia sección, la página índice aparte, `scenePageCount` igual a la lista en cada
escena, el invitado, el extracto alrededor del número, las escenas por episodio con 226, los links a la escena y a sus
fichas, la página índice por links, la escena repetida, una escena con letra y un largo sin episodios) y
`scenesSection.test.tsx` (la
app montada: la sección debajo de *Map*, plegar y recordar por proyecto, título en vivo, la vista con sus grupos, ir a la
sección exacta, *Map › Scenes* con «N pages», un número que no es escena, el invitado, sin escenas, 226 escenas de a
tandas y la escena abierta siempre visible, «Reading…» sin afirmar ceros, y que salir de la vista no rompe la app).

**Decisiones:** D744–D753 en `Doc_Decisiones.md`.

**Exportar la escena (v0.266, D769).** En la vista de una escena, *Export…* (al lado de «N pages talk about it») abre la
ventana de exportar (`openExportPages` de `ExportHost.tsx`, destino `pages` de `ExportDialog.tsx`) con las páginas de la
lista en su orden, sin las páginas índice. Cada una sale sola, como página raíz, sin las de adentro, sin repetidas ni
las de la papelera; PDF y zip como desde una página, con el título «Scene <código>». Mientras el índice lee, el botón
está apagado (la ventana se lleva la lista de ese momento). Pruebas: `exportPagesGroup.test.tsx`
(el PDF y el zip con las páginas justas) y `scenesSection.test.tsx` (el botón pide las 9 páginas de la lista).

**El link a una escena (v0.317, D837).** Al lado de *Export…*, *Copy link* copia la dirección de la escena con el
proyecto y el workspace (`/map/scenes?project=<id>&scene=<código>&w=<clave>`), que la abre en ese proyecto en cualquier
dispositivo. La misma dirección acepta el proyecto por su nombre o su primera palabra: así abre PipeSync una escena desde
la tarjeta de un plano. Si la escena no está, el aviso nombra el proyecto («105_999 isn’t a scene of FARO | Serie»).
Detalle, casos y pruebas: `Doc_Link_Escena.md`.

## 22. *Overview* en la barra lateral: el mapa con sus partes adentro (v0.269, D772)

Pedido de Lega: *Scenes* era solo un acceso a una parte del mapa, pero en la barra aparecía al mismo nivel que *Map*,
como si fueran cosas distintas; tocarla no abría nada, y *Locations* y *Shoot days* no tenían acceso. Eligió la opción A
del mockup y el nombre *Overview* (en castellano *Panorama*): el mapa del proyecto pasa a llamarse así en la barra, en la
vista del centro, en la miga de pan, en los botones de copiar y en la ayuda. La ruta sigue siendo `/map` y el JSON sigue
siendo `shotdocs.map`.

| Pieza | Archivo |
|---|---|
| El bloque y sus partes | `src/relations/OverviewNav.tsx` (`OverviewNav`, `readFold`, `OVERVIEW_PAGE`) + `mapNav.css` (prefijo `ov-`) y `scenesNav.css` |
| Los días de la lista (la misma lista liviana de la cabecera viva, sin armar el mapa) | `src/relations/dayLive.ts` (`dayList`, `dayShortLabel`) |
| Textos | `sidebar.map`, `sidebar.auto`, `sidebar.locations`, `sidebar.days`, `sidebar.pending`, `map.title`, `map.copy*` |

**El bloque.** Un título `OVERVIEW` con la marca `AUTO` (se arma solo, no se edita; lo dice su tooltip), la flecha que
lo pliega entero y, si hay, `N pending`. Adentro, las partes de la vista del centro, cada una con su número:
*Locations* (por nombre; cada fila a su resumen, D815), *Scenes* (por episodio, como la sección 21), *Shoot
days* (la etiqueta corta del día y sus locaciones; cada fila a su página), *Shots* (v0.304, D813: sin lista, solo abre
su pestaña; aparece en un proyecto con escenas) y *Pending* (sin lista: solo abre su pestaña). Desde v0.302 también
*Sets*, y *Scouting* ya no está en la barra (sigue como pestaña del centro); desde v0.307 (D815), de solo lectura. Una parte vacía no aparece; el bloque
entero, solo en un proyecto con escenas, locaciones o días.

**Cómo se toca, como una página del árbol.** Click en el nombre de una parte abre su pestaña en el centro y despliega su
lista; la flecha solo pliega o despliega, sin cambiar de vista. Click en el título abre el mapa en la parte desplegada
(o en *Locations*). **Una sola parte desplegada a la vez:** abrir una pliega las otras, así *Pages* no queda cientos de
filas más abajo. La vista del centro manda: abrir una pestaña (desde la barra, desde la vista, por la dirección) o una
escena despliega su parte (y el episodio de la escena). La fila de lo abierto (una escena, el resumen de una locación o
un decorado, un día) se marca como en el árbol. Lo plegado (el bloque, la parte y el episodio) se recuerda por proyecto en el dispositivo
(`localStorage` `shotdocs-overview-nav`; reemplaza a `shotdocs-scenes-nav`, que se ignora). De fábrica, el bloque
abierto con *Scenes* desplegada. Al bajar, el título y la parte desplegada quedan pegados arriba (D771). Cada lista
dibuja 60 filas y «Show 60 more», y la fila abierta siempre se ve.
**Un solo árbol con *Pages* (D806):** ↑/↓ recorren las partes, los episodios y las filas y siguen en *Pages* sin cortes;
una parte o una fila se abre como un click y un episodio solo recibe el foco. Con el colapso automático (D805), una
vista abierta desde acá pliega *Pages* (un día no: se ve en su semana, D815), y una página abierta por otro camino pliega
la parte desplegada: lo recordado vale hasta la próxima página.

**De solo lectura (v0.307, D815; deshace la parte 1 de `Docs/Plan_Fichas_Cuaderno.md`, que salió en v0.302).** Las
páginas viven todas en *Pages*, donde se escriben por etapa; el *Overview* no tiene páginas propias. Una escena abre su
vista del mapa (`/map/scenes?scene=…`); una locación o un decorado, su resumen (`/map/locations?page=…`,
`/map/sets?page=…`, `entityMapPath`): la cabecera viva de su página (`LiveHeader`, siempre abierta y sin *Collapse*, por
`LiveFixed`), con links a cada página que habla de eso, y su nombre arriba, que abre la página en *Pages*. Un día de
*Shoot days* abre su página, que se ve en *Pages* en su semana (el colapso automático solo pliega *Pages* para una
vista del mapa), sin plegar el *Overview*. No hay «+» ni ⋯ en el *Overview*: se crea con el «+» de la carpeta en
*Pages* o con `/e` y `/l` (`typedFolder.ts` crea la carpeta con su tipo si el proyecto no tiene). *Scouting* ya no está
en la barra (repetía `2 | Scouting Reports`; sigue como pestaña del centro). En la semana de Rodaje, donde un plan vive
arriba de su reporte, cada fila empieza con una etiqueta PLAN o REPORT (`tree-stage`, solo si en la lista hay de los
dos); un plan con nota muestra la nota en lugar del lugar, que ya dice su reporte.

## 23. Una escena: dónde está cada cosa, y sus planos adentro (v0.279, D783–D786)

Pedido de Lega: la vista de una escena en el Overview mezclaba todo lo que la nombra («La escena y su desglose», «Shot
Name: …», «§ Escena 101_061 — → Escena 101_061») sin decir qué era cada cosa, con títulos que no parecían títulos y links
de colores distintos; y la página de una escena importada de Coda tenía sus planos como subpáginas con el mismo nombre
(en Coda, `BD Main` es una fila por plano y las sub-filas repiten el nombre del plano). Eligió, de los mockups, la
opción A para el Overview y la D para la página de la escena.

| Pieza | Archivo |
|---|---|
| Los renglones (puro) | `src/relations/sceneStageRows.ts` (`sceneStageRows`, `stagePageIds`) |
| Cómo se ven | `src/relations/SceneStages.tsx` + `sceneStages.css` (prefijo `ss-`) |
| Los planos de la página y los planes de jornada | `src/relations/liveView.ts` (`shotSections`, `SHOTS_HEADINGS`, `SceneLive.shots`, `.plans`, `.testPages`) |
| Traer los planos | `src/relations/FoldShots.tsx` (`foldCards`, `foldScene`, `FoldShotsLine`, `FoldPendingRow`), `mergeJob.ts` (`runFold`), `mergeWrite.ts` (`planFold`, `foldBlocks`, `shotsId`) |
| Textos | `stages.*`, `fold.*` |

**Los renglones «Etapa | Tipo: links» (D783, D784).** Uno por etapa del árbol (`Plan_Estructura_Etapas.md`) y tipo:
*Preproduction | Breakdown* (la página de la escena y cuántos planos), *Set*, *Location* (la del desglose y la del título
de cada día filmado, sin repetir), *Open questions* (la primera, de qué plano, cuántas más), *Scouting | Reports* (los
que la nombran; si ninguno, los de la locación donde se filmó, «de …»), *Tests | Reports*, *Planning | Day plan* (cada
día con sus planes), *Shoot | Reports* (un día por renglón con sus secciones y sus fotos; un día que solo la nombra en el
texto, aparte) y *Other* (lo que la nombra fuera de las etapas; las páginas índice, plegadas). *Breakdown*, *Location*,
*Scouting*, *Planning* y *Shoot* van siempre: vacíos dicen que no hay, o *Reading…* mientras el índice lee (D402);
*Set*, *Open questions*, *Tests* y *Other*, solo con algo. Los colores de D774 y D803: escena en frambuesa, locación en
azul, decorado en violeta, día en terracota, lo demás en el acento. El Overview los muestra en la vista de la escena y en la fila desplegada de
*Scenes*; la cabecera viva de la página de la escena, los mismos sin *Breakdown* (es esa página). Una escena en dos
páginas lo dice arriba y lleva a *Pending*.

**Los planos adentro de la página (D785).** Un título 1 «Planos» o «Shots» abre la sección de los planos: cada título 2
de adentro es un plano, hasta el próximo título de nivel 1 o 2, y cuenta como una ficha (sus campos, su pregunta abierta,
su «No VFX», que ya no marca la escena entera). La cabecera los cuenta junto con las fichas que sigan siendo subpáginas.

**Traerlos (*Bring them into this page…*, D785).** La cabecera de una escena con fichas como subpáginas directas dice «N
shots are subpages» y ofrece traerlas. Cada ficha, en el orden del árbol, pasa por la maquinaria de *Merge* (sección 20)
con las mismas guardas y el mismo orden: la copia entera (sin comparar con lo que la escena ya tiene) va al final de la
sección «Shots» de la escena (que se escribe la primera vez, con un id derivado de la escena, igual en todos los
dispositivos; si ya está en otro lugar no se escribe otro), bajo un título 2 con el título entero de la ficha (o su *Shot
Name* si no tiene; los repetidos, «· 2», «· 3»), con sus títulos 1 y 2 bajados a 3 (si no, cortarían la sección); la
escena sube entera y los usos de las fotos se confirman en la base; recién ahí la ficha va a la papelera con el puntero
`merged`, que además dice el bloque del plano (`block`). Un link a la ficha abre la escena en ese plano y reemplaza la
dirección, salvo que la ficha haya cambiado después de entrar (*Pending* la lista) o se la abra desde la papelera
(`?stay`); restaurada, se abre como siempre. Solo se traen subpáginas directas que no son un documento de una etapa (un
scouting, una prueba o un plan adentro de la escena siguen en su renglón), con la lista armada al empezar: las subpáginas
de una ficha suben a la escena con ella y no se traen en la misma corrida. *Undo* saca el plano y, si era el único, el
título «Shots». Queda como subpágina una ficha con comentarios o compartida aparte (permiso o link público propio); sin
red, se corta y lo empezado sigue al volver. `runFold` no copia una ficha que ya está en la
papelera o fuera de la escena, la llame quien la llame.

**Todas a la vez (D786).** *Overview › Pending* lista «Scenes with their shots still as subpages: N (M shots)» con *Bring them all
in* (dueño o admin): escena por escena, ficha por ficha, con *Stop* entre una ficha y la siguiente, y un aviso final con
cuántas entraron y por qué quedaron las otras.
