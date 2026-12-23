# Buscar en el proyecto y en la página (P.12)

## Buscar en la página o en el proyecto (v0.336, D856)

Pedido de Lega: buscar en todo el proyecto es lo principal, y el campo que estaba a la vista (arriba del selector de
proyectos) solo filtraba nombres de proyecto. Cómo quedó:

- **El campo de arriba del selector busca en el proyecto abierto** («Search in <proyecto>…»). La primera letra abre el
  panel de Ctrl/⌘+K con lo escrito y cierra el selector (`SearchSession.openWith`, `takeInitialQuery`); los otros
  proyectos cuyo nombre coincide ya salen en ese panel. Vacío, las flechas y Enter siguen recorriendo la lista. En la
  pantalla de archivados el campo sigue filtrando por nombre. Con un IME se espera a que termine la composición.
- **Página | Proyecto** (`SearchScope.tsx`), a la izquierda de la barra de la página y al lado del campo del panel. El
  de la otra búsqueda se lleva lo escrito: *Project* cierra la barra (sin dos búsquedas a la vez) y abre el panel;
  *Page* cierra el panel y abre la barra con el texto y con *Aa* y palabra entera como estaban. Se puede elegir antes de
  escribir. Sin una página abierta, *Page* está apagado. En el teléfono el par va en su propio renglón.
- **Sin resultados en la página**, la línea de estado ofrece *Search the whole project* (lo mismo que *Project*).
- **Atajos:** Ctrl/⌘+K en el campo de la barra hace lo mismo que *Project*; Ctrl/⌘+F en el panel, con una página
  abierta, lo mismo que *Page*. El elegido del par sale del Tab; *Page* apagado no lleva tooltip.
- **Foco y carga:** antes de pasar al panel, el foco va al editor (o al botón del selector), así el panel vuelve ahí al
  cerrarse. El panel se precarga al abrir la barra o el selector, para no perder las letras que siguen.
- Sin hacer: una página que no se puede abrir con esta versión no dibuja la barra, y *Page* desde el panel no muestra nada.
- El documento de práctica del tutorial no tiene el par: corre con servicios en memoria, aparte del panel del proyecto.
- Pruebas: `findBar.test.tsx` («Page | Project»), `projectSearch.test.tsx` (ida y vuelta) y `projectTable.test.tsx`
  (el campo del selector abre el panel).

## Texto de anotaciones en el proyecto (P.20/E5 parcial, v0.187)

Ctrl/⌘+K también encuentra el texto completo que el lector de anotaciones acepta, aunque la caja lo recorte al dibujarlo. El fragmento **Annotation / Anotación** abre la página y esa misma foto en el Carrete, incluidas fotos en línea y en celdas. No inicia Annotate ni señala una forma individual. Funciona con las páginas y originales disponibles en el dispositivo, también sin red y con permiso de solo ver.

El índice deriva estas unidades en memoria: foto actualmente referenciada y forma válida, una vez por UUID/forma. No busca mapas huérfanos, formas retiradas, nodos desconocidos ni versiones anteriores. Respeta los límites y la compatibilidad del lector existente. Ctrl/⌘+F y Reemplazar conservan sus unidades y ordinales; no reemplazan anotaciones.

Al abrir se vuelven a comprobar página, contexto, permiso, referencia, forma y texto después de preparar la foto. Un nuevo resultado invalida al anterior. Si la foto cambió de lugar se busca su UUID actual; si desapareció la foto o la coincidencia, queda la página y un aviso para buscar otra vez, sin abrir una vecina. Buscar no escribe ni poda el documento. La comprobación física en Safari/iPhone y el historial de anotaciones siguen pendientes.

Estado: **entrega 1 hecha (v0.051): buscar y reemplazar en la página; entrega 2 hecha (v0.054): buscar en el
proyecto (Ctrl/⌘+K); ajustes de v0.057 (lo que encontró Lega probando); entrega 3 hecha (v0.094): reemplazar en
todo el proyecto**. "Correcciones de la auditoría" manda
sobre lo de arriba, y "Cómo quedó (entrega 1)", "Cómo quedó (entrega 2)" y "Ajustes de v0.057", al final, sobre
todo lo demás (el último, sobre los otros dos). "Reemplazar en el proyecto (diseño)", lo último, manda sobre la
sección 11, y su "Cómo quedó (entrega 3)", al final de todo, sobre su diseño. **"Abrir al buscar (D11, v0.130)", lo
último de todo, manda sobre lo que dice más arriba de las secciones colapsadas** (que solo se abría la de la
coincidencia actual). Lo pidió Lega (urgente, 2026-09-30): "dos lupas: una a la izquierda del
+ de páginas, que busca en todo el proyecto y te lleva al lugar; otra a la izquierda de los comentarios, que
busca en la página abierta, también adentro de las secciones colapsadas". Después sumó **reemplazar**, como en
VS Code. Sale de leer el código de `main` (v0.050) y `Doc_Colapsar.md` (rama `lega/colapsar`, en diseño).

## Qué se pide

1. **Buscar en la página** (lupa a la izquierda del ícono de comentarios, **Ctrl/⌘+F**): una barra como la
   del navegador, con "3 de 12", anterior y siguiente; encuentra también lo que está en secciones colapsadas
   (P.11) y, al ir ahí, abre la sección.
2. **Reemplazar en la página**: la barra se despliega (una flecha a su izquierda, como en VS Code) y muestra
   el campo de reemplazo, con *Reemplazar* y *Reemplazar todo*. Solo quien puede editar la página.
3. **Buscar en el proyecto** (lupa a la izquierda del "+" de la barra lateral, **Ctrl/⌘+K**): títulos y
   contenido de todas las páginas del proyecto que la persona ve; tocar un resultado abre la página, va al
   lugar y lo resalta.
4. Sin distinguir mayúsculas ni tildes ("camara" encuentra "Cámara"), con partes de palabras.

## Reglas que no se rompen

- **Nunca se muestra nada de una página que la persona no ve**: ni un resultado, ni un título, ni un
  fragmento, ni la cantidad.
- **Buscar no cambia el documento.** Los resaltados son decoraciones de ProseMirror, como las marcas de
  guion (`scriptMarksPlugin`), las filas de fotos (`imageRowsPlugin`) y las marcas de hoja.
- **Reemplazar es una edición común**: pasa por el editor, se guarda y se sube como cualquier otra, y se
  deshace con Ctrl/⌘+Z.
- Sin tipo de bloque ni propiedad nueva, sin migración y sin subir `min_app_version`.
- Anda sin red, como el resto de la app.

## 1. Dónde está el texto, y qué tiene cada dispositivo

- El contenido de una página es un Y.Doc (`src/sync/docs.ts`, `PageDocs`) con el fragmento
  `CONTENT_FRAGMENT = 'document-store'` (`src/sync/structure.ts`). En el servidor solo hay updates de Yjs
  (`page_updates`, `push_page_update`, `pull_page_updates`): **no hay texto plano**. El título de la página no
  está en el Y.Doc: es `pages.title` (el árbol, `PageTree` en `src/sync/tree.ts`).
- **Cada dispositivo baja todas las páginas que la persona ve, de todos sus proyectos, no solo las que
  abrió.** Lo verifiqué en `SyncEngine.cycle` (`src/sync/engine.ts`): `fetchProjects()`, después
  `fetchTree(todos los proyectos)` (la tabla `pages` ya filtrada por la política `pages_select` →
  `private.can_view_page_row`), y después baja (`pullPage`, de a 4) toda página cuyo `update_seq` supera el
  `cursor` guardado. Queda en IndexedDB (`docUpdates` y `docState`).
- La papelera de archivos ya recorre todas las páginas guardadas sin abrir el editor: `docs.snapshot(pageId)`
  arma un Y.Doc aparte y `mediaIdsInDoc` (`src/media/usage.ts`) recorre el fragmento; se saltea lo que no
  cambió con una marca `version:cursor` (`reconcileMedia`). La búsqueda del proyecto hace lo mismo.
- **Lo que queda en el dispositivo aunque ya no se vea:** si le sacan a alguien el permiso sobre una página,
  el árbol deja de traerla (`setSnapshot` reemplaza todo), pero sus updates siguen en `docUpdates` (no hay
  limpieza). Por eso la búsqueda **filtra siempre por el árbol**, nunca por lo que haya guardado.

Datos reales (Wanka, consulta de solo lectura, 2026-09-30): 12 páginas (2 en la papelera) en 7 proyectos, 66
updates, 40 KB en total; la página más pesada, 34 KB en 50 updates. La base entera, 15 MB. Hoy todo es chico;
las cuentas de la sección 10 suponen proyectos de cientos de páginas.

## 2. Local o en el servidor: local

**Elegido: buscar en el dispositivo**, en las dos lupas.

| | En el dispositivo | Texto derivado en el servidor (`page_text` + búsqueda de Postgres) |
|---|---|---|
| Qué encuentra | Todo lo que la persona ve (se baja todo) | Lo mismo, si el texto está al día |
| Permisos | Los del árbol, que ya pasó por RLS | Una política más con `can_view_page` por fila (recursiva hasta la raíz: cara con muchos resultados) |
| Sin red | Anda | No anda |
| Al día | Incluye lo que se acaba de escribir, sin subir | Atrasado hasta que alguien lo suba (¿quién?) |
| Costo en Supabase (plan gratis) | Ninguno | Espacio, índice, y cada subida escribe dos veces |
| Quién escribe el texto | Nadie | El cliente (un editor podría poner cualquier texto y "envenenar" la búsqueda de los demás; una versión vieja no lo escribe) o una Edge Function con Yjs en cada subida (invocaciones, otra pieza que mantener). Postgres no lee Yjs |
| Invitados | Igual que el árbol | Igual, con la política |

El servidor serviría para lo que el dispositivo no tiene: la primera sincronización de un dispositivo nuevo
(mientras baja, los resultados avisan que faltan páginas) o si algún día se deja de bajar todo. **Se revisa
solo si pasa eso.** Los comentarios sí son otra historia (sección 4).

## 3. Permisos y papelera

- **Qué páginas entran:** las que el árbol muestra (`tree.get(id)`) del proyecto elegido
  (`useCurrentProject`), que no estén en la papelera (`tree.isTrashed(id)`, que mira también los padres).
  Es exactamente lo que se puede ver en la barra lateral. Vale igual para invitados (el árbol solo trae sus
  páginas) y para páginas creadas sin red que todavía no llegaron al servidor (son de la persona).
- Un update guardado de una página que ya no está en el árbol **no se lee**.
- Sin la base local (la pantalla "You no longer have access", `RemovedScreen.tsx`), no hay búsqueda.
- **Papelera:** afuera. Más adelante, una casilla "Incluir la papelera" (a confirmar).
- **El resultado de otra persona en el mismo navegador** no aparece: la base local es por workspace y usuario.
- **Buscar en la página** lo puede usar quien ve la página (nivel 1 o más). **Reemplazar**, solo con el editor
  editable (`editable` de `BlockEditor`: con permiso **y** con la página completa, `opening.complete`).

## 4. Qué se busca y cómo se compara

**Qué entra** (lo arma `src/search/extract.ts`, nuevo, recorriendo el Y.Doc como `mediaIdsInDoc`, sin el
editor y sin depender del esquema; la barra de la página hace lo mismo sobre el documento de ProseMirror):

| Dónde | Entra | Cómo |
|---|---|---|
| Título de la página | Sí (proyecto) | `pages.title` del árbol. En la barra de la página, no (es un `textarea`; se ve arriba) |
| Párrafos, títulos, listas, citas, código, tablas (cada celda) | Sí | El texto del bloque. Script y pregunta son párrafos: entran igual |
| Tarjetas de Drive | Sí, el texto del link | El `href` no |
| Fotos y videos: pie (`caption`) | Sí | Resultado "en el pie de una foto" |
| Adjuntos y fotos: nombre (`name`) | Sí | El nombre que el bloque guardó al soltarlo (`fileDrop.ts`); la tarjeta muestra `files.name`, que casi siempre es el mismo |
| Comentarios y respuestas | **No en la primera entrega** | El dispositivo solo baja los comentarios de las páginas que se abren (`comments.watch`): buscar ahí daría resultados incompletos. Más adelante, con una función en la base |
| Links (`href`), colores, ids | No | |

Cada bloque sale con su id (`blockContainer.id`), su tipo y su texto. Un salto de línea adentro del bloque
(`hardBreak`) o cualquier cosa que no es texto cuenta como separador: una búsqueda nunca lo cruza.

**Cómo compara** (`src/search/normalize.ts`, nuevo, lo usan las dos lupas):

- Se normalizan el texto y lo buscado: minúsculas (`toLocaleLowerCase`), sin tildes ni diéresis (NFD y fuera
  las marcas combinadas), con un mapa de cada carácter normalizado a su lugar en el original (para resaltar
  justo lo que se encontró, también con una "Í" descompuesta pegada desde macOS). ~~La ñ vale como n~~: **desde la decisión D12
  (2026-10-01), la ñ es otra letra** ("ano" no encuentra "año"; ver "Cómo quedó (entrega 3)").
- **Partes de palabras:** "cam" encuentra "cámara". Los espacios de más se juntan en uno.
- **Página:** lo escrito se busca como una frase, igual que el navegador.
- **Proyecto:** cada palabra por separado; una página entra si tiene todas (en el título o en cualquier
  bloque). Primero las que lo tienen en el título, después por cantidad.
- **Opciones como VS Code** (en la barra de la página, y en el proyecto más adelante): *Aa* (mayúsculas y
  tildes exactas) y *Palabra entera*. Expresiones regulares, más adelante.

## 5. Buscar en la página

**La barra** (`src/ui/FindBar.tsx`, nuevo, en la parte del editor que se baja aparte): abajo de la barra de
arriba, alineada a la derecha, fija al hacer scroll. Campo, "3 de 12", ↑ ↓, *Aa*, *Palabra entera* y ×.
En el teléfono ocupa todo el ancho y la tecla "Buscar" del teclado va al siguiente.

- **Enter** / **Shift+Enter**: siguiente / anterior (dan la vuelta). F3 y Ctrl/⌘+G también, con la barra
  abierta.
- **Esc**: cierra, saca los resaltados y deja la selección sobre la coincidencia actual (se puede escribir
  encima), con el foco en el editor.
- Se abre con lo elegido en el editor como texto de búsqueda, si es de una sola línea.
- Busca mientras se escribe (100 ms de espera). Con el documento cambiando (uno mismo o alguien más), se
  recalcula y la actual queda en la coincidencia más cercana a la de antes. Más de 1000: "más de 1000".
- Sin resultados: el campo en rojo suave y "Sin resultados".

**Resaltar** (`src/ui/findEditor.ts`, nuevo): un plugin de ProseMirror en una extensión (`createExtension`, como
`imageRowsExtension`) con su `PluginKey`. La búsqueda y la actual llegan por un `meta` de transacción (sin
tocar el documento). Recorre los bloques de texto (`doc.descendants`), arma el texto de cada uno con su mapa a
posiciones, busca y pone `Decoration.inline` con `sd-find-hit` (y `sd-find-current` en la actual). Para un pie o
un nombre, `Decoration.node` en el bloque (`sd-find-block`): el pie se subraya por CSS y la tarjeta del adjunto
(que es una imagen SVG) lleva un contorno; la barra dice "en el pie de una foto" o "en el nombre de un archivo".
Colores en variables del tema, distintos del amarillo de `comment-flash`.

**Ir a una coincidencia:** si está escondida en una sección colapsada, primero se abren para vos los títulos
que la esconden (la función que registra P.11 con `hidersOf`, la misma que usa "Ir al bloque" de los
comentarios; ver `Doc_Colapsar.md`, sección 6). Después, `scrollIntoView({ block: 'center' })` sobre el
elemento de `sd-find-current` (no sobre el bloque: un bloque largo quedaría con la coincidencia afuera).
Ninguna sección se abre solo por contar sus coincidencias. **Sin P.11 anda igual**: el gancho está vacío. La
barra dice cuántas están en secciones colapsadas ("3 de 12 · 4 en secciones colapsadas").

**Ctrl/⌘+F** (en `window`, solo con el documento de la página abierto, sin un diálogo ni el carrete abiertos:
`[aria-modal]`, `.modal`, `.modal-backdrop`, `.carrete`, porque no todos los diálogos, como mover, compartir o
miembros, tienen `aria-modal`):

- La primera vez abre nuestra barra (o, si ya está abierta, la enfoca y elige su texto) y hace
  `preventDefault`, así el navegador no abre la suya.
- **Con el foco en nuestra barra, Ctrl/⌘+F se deja pasar al navegador**: la segunda vez sale la del
  navegador, como pidió Lega. Esa no encuentra lo colapsado (con P.11 se puede sumar `hidden="until-found"`,
  ver `Doc_Colapsar.md`).
- Adentro de un `input` o `textarea` fuera del editor (el título, el panel de comentarios) también se deja
  pasar.

## 6. Reemplazar en la página

- **La flecha** a la izquierda del campo (como VS Code) despliega el segundo renglón: campo de reemplazo,
  *Reemplazar* y *Reemplazar todo*, y la opción *Conservar mayúsculas* más adelante. Sin permiso de edición
  (o con la página incompleta) la flecha no aparece. ~~Atajo: Ctrl+H / ⌘⌥F~~: sin atajo propio (decisión 8 de
  Lega); se abre con Ctrl/⌘+F y se despliega desde la barra.
- **Reemplazar:** cambia la actual y va a la siguiente.
- **Reemplazar todo (12):** **una sola transacción de Yjs**, escrita directo en el Y.Doc de atrás para adelante
  (ver "Cómo quedó"); y-prosemirror la pasa al editor de una vez: **un solo Ctrl/⌘+Z la deshace**. El botón
  reemplaza todas, también las que pasan de las 1000 que se cuentan y se marcan. Al terminar, un aviso "12
  reemplazos" con *Deshacer*.
- **Formato:** el texto nuevo toma **las marcas del primer carácter** de la coincidencia (negrita, color,
  link), puesto a mano (`schema.text(nuevo, marcas)` en `replaceWith`). Con `insertText` común se perdería el
  link si la coincidencia empieza justo en él (el link de Tiptap no es "inclusive"), y una tarjeta de Drive
  mira el `href` del link (`driveLinkInNode`). Si la coincidencia cruzaba dos formatos, queda con el primero.
- **Pies y nombres de archivo:** en la primera entrega **no se reemplazan**. Con la actual en un pie,
  *Reemplazar* la saltea con el tooltip "Los pies y los nombres de archivo no se reemplazan (todavía)", y
  *Reemplazar todo* avisa "2 en pies no se tocaron". Después, con `updateBlock` sobre `caption`.
- **Secciones colapsadas:** se reemplaza también ahí; solo se abre la sección de la actual. Esto choca con la
  regla de P.11 ("si una edición local toca algo escondido, esa sección se abre", `Doc_Colapsar.md`, sección
  5): **la transacción de reemplazo lleva un `meta` (`sd-find-replace`) y el plugin de colapsar no abre por
  ella**. La barra ya dijo cuántas había escondidas. Hay que sumarlo al diseño de P.11.
- Lo demás (el menú lateral, los comentarios anclados al id del bloque, las marcas de guion que se
  recalculan) sigue igual: los bloques no cambian de id.
- Reemplazar por vacío borra lo encontrado.

## 7. Buscar en el proyecto

**La lupa** va en `.section-title` de `Sidebar.tsx`, a la izquierda del "+" (`common.newPage`). **Se ve siempre**,
también para quien no puede crear páginas (hoy el "+" sale solo con `canCreateRoot`). Tooltip "Buscar en el
proyecto (Ctrl+K)".

**El panel** (`src/ui/ProjectSearch.tsx`, nuevo, se baja aparte con `Part` como los diálogos): en la
computadora, una ventana centrada arriba (como la de Notion o Linear); en el teléfono, a pantalla completa
(la barra lateral ya es un cajón: `.shell.nav-open`, y cerrarlo al cambiar de página ya lo hace `Workspace.tsx`).

- Campo arriba con el nombre del proyecto ("Buscar en *BRISA*"). Vacío: las últimas páginas abiertas.
- **Resultados por página:** ícono y título (con lo encontrado resaltado), abajo el camino ("Brief ›
  Bolivia"), y hasta 3 fragmentos (unos 60 caracteres alrededor, con "…"), con "y 5 más en esta página". Un
  fragmento de un pie dice "Pie de foto:" antes. Hasta 50 páginas, con "Mostrar más".
- **Teclado:** ↑ ↓ entre páginas y fragmentos, Enter abre, Ctrl/⌘+Enter en otra pestaña, Esc cierra.
- **Estados:** "Sin resultados en este proyecto"; si faltan páginas por bajar (`update_seq > cursor`), una
  línea "Todavía bajando 8 páginas: puede faltar algo" (con red) o "Sin conexión: 8 páginas todavía no están
  en este dispositivo" (sin red); mientras se arma el índice, "Buscando…" con lo que ya haya.

**El índice** (`src/search/projectIndex.ts`, nuevo, sin React, como `projectSizes.ts`):

- Por página: la marca `version:cursor` de su `docState` y la lista de bloques normalizados. Se arma la
  primera vez que se abre el panel (no al abrir la app), de a tandas, cediendo el hilo entre páginas.
- Se rearma solo lo que cambió: se compara la marca (como `reconcileMedia`). Avisos: `docs.onLocalChange` y
  el fin de cada ciclo de sincronización marcan páginas como viejas; se rearman al buscar, con 300 ms de
  espera. Los títulos salen del árbol en el momento (`tree.getRevision()`).
- La página abierta sale de su documento vivo (`snapshot` ya hace `flush` antes de leer): lo recién escrito
  aparece.
- En memoria, por sesión. Guardarlo en la base local (`meta`, sin store nuevo ni cambio de versión de la base)
  solo si medir muestra que armarlo tarda.

## 8. Ir a un resultado

Hoy `/p/<uuid>` abre la página (`src/router.ts`, `pagePath`, `navigate`) y "Ir al bloque" de los comentarios
(`revealBlock` en `src/ui/commentsUi.ts`) hace scroll al bloque y lo resalta con `comment-flash`, pero solo
en la página abierta. No hay links a un bloque.

- Tocar un resultado guarda un pedido (`src/ui/findUi.ts`: página, búsqueda, id del bloque y cuál de sus
  coincidencias) y navega. Cuando el editor de esa página se monta (el mismo momento en que registra
  `setBlockSource`), toma el pedido: **abre la barra de la página con la búsqueda puesta**, elige esa
  coincidencia como actual y va ahí (sección 5, con las secciones colapsadas). Así se sigue con Enter por las
  demás de esa página, como en VS Code.
- Un resultado del título: abre la página arriba, sin barra.
- Si la página no bajó todavía, `PageView` ya espera hasta 4 s (`prefetchPage`); si el bloque no está (lo
  borraron recién), se abre la página con la barra y la búsqueda, en la primera coincidencia.
- La dirección no cambia (`/p/<id>`): el pedido vive en memoria. Un link a un bloque (`#b-<id>`) es otro tema.

## 9. Atajos y textos

- **Ctrl/⌘+F**: buscar en la página (sección 5). **Ctrl/⌘+K**: buscar en el proyecto, desde cualquier lugar
  de la app. Con texto elegido en el editor, Ctrl/⌘+K sigue creando un link (BlockNote,
  `CreateLinkButton`), la misma excepción que ya tiene hoy el selector.
- **Hoy Ctrl/⌘+K abre el selector de proyectos** (`ProjectSwitcher.tsx`, con su tooltip `project.switchTip`).
  Propuesta: Ctrl/⌘+K pasa a la búsqueda, y **el panel, con el campo vacío o con lo escrito, muestra también
  los proyectos que coinciden** ("Ir al proyecto *Wanka 2*"): cambiar de proyecto sigue a dos teclas. El
  selector se queda sin atajo propio. A confirmar.
- Textos en inglés y castellano: la lupa y su tooltip en `src/i18n/sidebar.ts` y `shell.ts`; la barra en
  `src/i18n/lazy/editor.ts`; el panel en una parte nueva (`lazy/search.ts`). "3 de 12" / "3 of 12".

## 10. Rendimiento

- **La página:** el documento de ProseMirror ya está en memoria. Recorrer unas decenas de miles de caracteres
  y normalizarlos es de pocos milisegundos; se recalcula con espera (100 ms) y solo con la barra abierta. Las
  decoraciones se limitan a 1000.
- **El proyecto:** el costo es leer de IndexedDB y armar un Y.Doc por página, una vez. Estimación (sin medir):
  un proyecto de 300 páginas de 50 KB son 15 MB de updates; armar cada Y.Doc toma del orden de milisegundos,
  así que la primera vez serían uno a pocos segundos, repartidos en tandas para no trabar la página, y después
  solo lo que cambió. Las páginas con muchos updates sin fusionar (se fusionan al abrirlas, `COMPACT_AT = 64`)
  cuestan más.
- **Web worker:** no en la primera entrega. Haría falta abrir IndexedDB y Yjs también en el worker. Se suma
  si una tanda pasa de 50 ms en un teléfono medio.
- La búsqueda sobre el índice ya armado es lineal y chica (texto en memoria): no hace falta un índice
  invertido.

## 11. Reemplazar en todo el proyecto (más adelante)

> El diseño completo está en "Reemplazar en el proyecto (diseño)", al final, y manda sobre esta sección.

Como en VS Code: buscar en el proyecto, desplegar el reemplazo, ver la lista de cambios (cada coincidencia con
su casilla, agrupadas por página) y aplicar. Solo en páginas que la persona puede editar
(`perms.canEditPage`) y completas; las demás salen en la lista sin casilla ("solo lectura").

Por qué va en una entrega aparte:

- **Hay que modificar muchos Y.Doc sin editor.** O se monta un editor sin pantalla por página (pesado) o se
  edita el `Y.XmlText` directo (`delete` + `insert` con los atributos de formato del primer carácter), con una
  prueba contra el esquema para no dejar nada que el editor no acepte. Cada página abierta con `docs.open`, se
  guarda y se sube como una edición.
- **Deshacer por página:** el Ctrl/⌘+Z de cada editor no ve estos cambios. Haría falta un "Deshacer el
  reemplazo" propio, que guarde lo reemplazado y lo vuelva a poner solo donde el texto sigue igual.
- **Sin red:** queda todo pendiente en el dispositivo y se sube después; si mientras tanto le sacan el permiso
  sobre una página, esa subida se rechaza.
- **Choques:** si otra persona está escribiendo en el mismo lugar, Yjs une las dos ediciones (no se pierde
  nada, pero puede quedar texto mezclado). La lista se recalcula justo antes de aplicar.
- Muchas páginas a la vez son muchas subidas: de a tandas, con el estado de sincronización a la vista.

## Riesgos

1. **Primera sincronización de un dispositivo nuevo:** hasta que baja todo, el proyecto da resultados
   incompletos. Se avisa (sección 7); no se esconde.
2. **Tiempo del índice en proyectos grandes y teléfonos:** sin medir. Por eso en tandas y con la opción del
   worker.
3. **Ctrl/⌘+F:** tomarlo en el momento justo (sin romper el del título, el de los comentarios, el carrete, los
   diálogos) y dejar pasar el segundo. En Safari de Mac y en Firefox, a probar a mano.
4. **Ctrl/⌘+K:** deja de abrir el selector de proyectos (decisión de Lega pendiente); con texto elegido
   sigue siendo "link".
5. **Reemplazar y el formato:** una coincidencia que cruza negrita o un link queda con el formato del primer
   carácter. Una tarjeta de Drive sigue andando porque se conserva el `href`.
6. **Reemplazar con P.11:** hace falta la excepción del `meta` en el plugin de colapsar; si no, "Reemplazar
   todo" abriría todas las secciones.
7. **Normalizar:** la ñ como n, la "ß", las ligaduras y los emojis (pares sustitutos) con el mapa de
   posiciones. Lo cubren pruebas.
8. **Lo que queda guardado de páginas que ya no se ven** en IndexedDB: la búsqueda lo ignora (filtra por el
   árbol), pero sigue en el dispositivo. Borrarlo es otra tarea.
9. **Comentarios** afuera por ahora: alguien puede buscar algo que está en una respuesta y no encontrarlo.

## Entregas y pruebas

1. **Entrega 1, la página (independiente de P.11):** `normalize.ts`, `findEditor.ts`, `FindBar.tsx`, la lupa en
   la barra de arriba, Ctrl/⌘+F con el segundo al navegador, pies y nombres, el gancho para abrir secciones
   (vacío hasta P.11), **Reemplazar y Reemplazar todo** con *Aa* y *Palabra entera*, textos y docs.
2. **Entrega 2, el proyecto:** `extract.ts`, `projectIndex.ts`, la lupa en la barra lateral, el panel,
   Ctrl/⌘+K (con los proyectos en el panel, si Lega lo confirma), ir al resultado con la barra abierta, avisos de
   páginas sin bajar y sin red.
3. **Después:** reemplazar en pies y nombres, *Conservar mayúsculas* y expresiones regulares; incluir la
   papelera; buscar en todos los proyectos (ya están en el dispositivo); comentarios (con una función en la
   base, con la puerta de `can_view_page`); **reemplazar en todo el proyecto** (sección 11).

Pruebas:

- **Unidad:** `normalize` (tildes, "Í" descompuesta, ñ, mayúsculas, "İ", emojis, el mapa de posiciones, espacios
  juntos, palabra entera); `extract` sobre un Y.Doc armado con el editor real (párrafo con negrita y link,
  lista anidada, tabla, script, pregunta, tarjeta de Drive, foto con pie, adjunto con nombre, salto de línea,
  un tipo que el esquema no conoce); el índice (solo rearma lo que cambió de marca; una página que sale del
  árbol desaparece aunque siga guardada; una en la papelera no sale; un invitado ve solo lo suyo; faltan
  páginas por bajar); el orden de los resultados.
- **Editor real en jsdom** (como `mount()` de `fileDrop.test.ts`): las decoraciones y la cuenta; buscar no
  cambia el Y.Doc (mismo vector de estado); siguiente y anterior dan la vuelta; un update de otro documento
  recalcula; reemplazar conserva el link y la tarjeta de Drive; "Reemplazar todo" se deshace con un solo
  Ctrl/⌘+Z y los ids de los bloques no cambian; sin permiso no hay reemplazo; un pie no se reemplaza; el pedido
  de un resultado del proyecto abre la barra en la coincidencia justa.
- **Atajos (jsdom):** Ctrl/⌘+F toma la primera y deja pasar la segunda; no toma en el título, en un diálogo ni
  en el carrete; Ctrl/⌘+K con texto elegido en el editor no abre la búsqueda.
- **De punta a punta** (`buscar.mjs`, en el repo de pruebas privado, sin escribir en la base de producción):
  buscar "camara" en un proyecto con "Cámara" en tres páginas, ir al segundo resultado, seguir con Enter;
  reemplazar todo y deshacer; un invitado no ve resultados de páginas sin permiso; sin red; con P.11, una
  coincidencia escondida abre su sección. A mano: Safari de Mac, iPhone (la barra y el teclado), Firefox.

## Decisiones (respondidas por Lega el 2026-09-30)

1. **Atajos:** Ctrl/⌘+F busca en la página y Ctrl/⌘+K en el proyecto.
2. **Buscar y reemplazar, como VS Code:** la barra busca por defecto y se despliega con una flecha a su
   izquierda para mostrar el reemplazo, con *Reemplazar* (la actual y pasa a la siguiente) y *Reemplazar
   todo*. Primero en la página, solo para quien puede editarla (sin permiso la flecha no aparece), como
   ediciones comunes (un solo deshacer para "Reemplazar todo"), también en lo colapsado (abre solo la sección
   de la actual), con *Aa* y *Palabra entera*. En todo el proyecto, más adelante, con la lista de cambios y
   solo en las páginas que se pueden editar (sección 11).
3. **Ctrl/⌘+K pasa a la búsqueda**, y el panel muestra también los proyectos que coinciden (entrega 2).
4. ~~**La ñ vale como n** al buscar, salvo con *Aa*~~. **Cambiado por D12 (2026-10-01): la ñ es otra letra, no una n con
   tilde**: ni buscar ni reemplazar hacen coincidir "ano" con "año", con o sin *Aa*. Las vocales con tilde siguen igual
   ("camara" encuentra "cámara").
5. **La papelera no entra** en la búsqueda del proyecto.
6. **Comentarios, no en la primera entrega.**
7. **Pies de foto y nombres de archivo:** se encuentran, pero no se reemplazan en la primera entrega.
8. **Sin atajo propio para reemplazar** (ni Ctrl+H ni ⌘⇧H): se abre con Ctrl/⌘+F y se despliega el reemplazo
   desde la barra. Esto manda sobre la sección 6 y la corrección 14.
9. **Primero la página** (entrega 1, con reemplazar), después el proyecto (entrega 2).

## Decisiones (a confirmar por Lega)

1. **Buscar en el dispositivo**, sin texto en el servidor (sección 2). Se revisa si un día se deja de bajar
   todo.
2. **El título de la página** se busca en el proyecto, no en la barra de la página (propuesto; así quedó la
   entrega 1).
3. **Esc deja elegida la coincidencia** (como VS Code), en vez de volver a donde estaba el cursor (propuesto;
   así quedó la entrega 1).

## Lo que no pude verificar

- Tiempos reales de armar el índice con muchas páginas (la base de hoy tiene 12): la sección 10 es una
  estimación.
- Que el Ctrl+F de Chrome trate la ñ como n y que Safari y Firefox permitan tomar Ctrl/⌘+F y ⌘⌥F sin
  problemas.
- Cómo guarda y-prosemirror un `hardBreak` y una tabla dentro del Y.Doc: el recorrido es genérico (todo
  `Y.XmlText` debajo del bloque), pero lo fija una prueba con el editor real.
- ~~El diseño de P.11 está en curso~~: P.11 (entrega 1a, v0.053) registra `setFindCollapseHooks` desde su plugin (`collapseEditor.ts`).

## Correcciones de la auditoría (mandan sobre lo de arriba)

Una auditoría independiente contrastó el diseño con el código (y-prosemirror, el router, `PageDocs`, la
impresión). El modelo (buscar en el dispositivo, decoraciones, reemplazar como edición común) se mantiene.
Cambios:

1. **Un solo deshacer, de verdad.** El `UndoManager` de y-prosemirror junta lo que pasa en 500 ms
   (`captureTimeout`): un "Reemplazar todo" rápido después de escribir quedaba en el mismo paso que lo escrito
   (verificado). Se llama `undoManager.stopCapturing()` justo antes y justo después de cada reemplazo. El
   *Deshacer* del aviso solo deshace mientras el último paso de la pila sea ese reemplazo.
2. ~~**Una transacción por coincidencia**~~ (la segunda auditoría la reemplazó: era lenta, ver "Cómo quedó"):
   **una sola transacción de Yjs** con un `delete` + `insert` por coincidencia (cambios mínimos, no el tramo
   entero), entre los dos `stopCapturing()`. Con una sola transacción de ProseMirror por párrafo, `updateYText`
   borraba y volvía a escribir todo lo que hay entre la primera y la última coincidencia.
3. **Deshacer y rehacer un reemplazo no abren secciones colapsadas.** El `meta` (`sd-find-replace`) solo marca
   la transacción original; al deshacer, P.11 abriría todo. Se marca también el paso de la pila (en
   `stack-item-added`, `stackItem.meta.set('sd-find-replace', true)`), y P.11 no abre secciones al deshacer o
   rehacer un paso marcado.
4. **Reemplazar se bloquea en el código**, no solo escondiendo la flecha: cada comando de reemplazo revisa
   `editor.isEditable` (permiso **y** página completa). Prueba: el reemplazo de quien solo ve deja el vector
   de estado igual.
5. **Una sola función que saca el texto de cada bloque**, alimentada por el Y.Doc (proyecto) y por el
   documento de ProseMirror (página), así los números de coincidencia son los mismos. El proyecto busca
   palabras y la página frases: el resultado del proyecto le pasa a la página el término que coincidió en
   ese bloque (o un modo "palabras").
6. **Ir a un resultado:** `navigate()` no hace nada si ya se está en esa dirección (`router.ts`), y ahí el cajón
   del teléfono no se cierra; `BlockEditor` se vuelve a montar al cambiar su `key` (`PageEditor.tsx`). El pedido
   queda en un store por instancia de servicios, que se consume cuando el editor de esa página está listo (o
   enseguida si ya lo está); el estado de la barra vive arriba del `BlockEditor` y se vuelve a aplicar al
   remontarlo.
7. **Leer páginas cuesta:** `docs.snapshot()` junta todas las filas guardadas; una página sin compactar puede
   tardar segundos. La página abierta se lee del Y.Doc vivo (un `peek` nuevo en `PageDocs`); al indexar, se
   compacta con el candado (reusando `loadInto`); desde la entrega 2 se guarda el texto sacado con su marca en
   `meta`. Si se usa un worker, se le pasan los bytes: nunca abre IndexedDB.
8. `docs.onLocalChange` es un solo lugar que ya usa la sincronización (`engine.ts`): pasa a ser un conjunto
   de escuchas.
9. **Formato al reemplazar:** `insertText` conserva el link si el rango empieza adentro, pero lo pierde si la
   coincidencia termina justo al final del link (el texto entero de una tarjeta de Drive). Reemplazar el texto
   entero de un link por nada borra el `href` y rompe la tarjeta: eso se saltea con un aviso.
10. **Normalizar:** el final de una coincidencia se extiende sobre las marcas combinadas que siguen
    (`\p{M}`); `toLowerCase()` y no `toLocaleLowerCase()`; se recorre por punto de código. NFD no descompone
    ligaduras, ø ni ł: se usa NFD y no se promete eso. "ß" no es "ss" (documentado).
11. Sin Ctrl/⌘+Enter "abrir en otra pestaña": la base local es de una pestaña a la vez.
12. Con el campo vacío, el panel del proyecto no muestra "últimas páginas": no hay de dónde sacarlas (se
    guarda solo la última por proyecto). Se saca, o se suma una lista chica más adelante.
13. **Impresión:** `STATE_CLASSES` de `printView.ts` saca también `sd-find-hit`, `sd-find-current` y
    `sd-find-block`, y la barra no entra en la copia.
14. **Atajos:** `Mod` (⌘ en Mac, Ctrl en el resto); las teclas con Alt se comparan por `e.code`. Reemplazar:
    **⌘⇧H en Mac** (como Google Docs) y **Ctrl+H** en Windows y Linux.
15. **Permisos al buscar:** el árbol (`tree.get`, `isTrashed`) se mira al momento de buscar, y los resultados se
    redibujan con `tree.getRevision()`. El índice y el pedido son de cada instancia de servicios (como
    `projectSizes.ts`), no del módulo.
16. La marca para saber si una página cambió no es la de la papelera de archivos
    (`${version}:${cursor}:${trash}`, y `reconcileMedia` saltea las páginas que no se editan o están a medio
    bajar): no se copian esos filtros.
17. **Extracción:** los hijos anidados (`blockGroup`) son bloques propios, no se suman al de arriba; las páginas
    `unreadable` entran en el aviso "puede faltar algo"; las decoraciones se mapean en cada `docChanged`.
18. **Antes de reemplazar** se revisa que el texto de la coincidencia actual siga siendo el buscado (alguien
    pudo cambiarlo).

Y: sumar los proyectos al panel de Ctrl/⌘+K esperaba la decisión de Lega (respondida: sí, en la entrega 2).

## Cómo quedó (entrega 1, v0.051)

Buscar y reemplazar en la página, con las correcciones de las dos auditorías (la del diseño, arriba, y la del
código, al final). Donde esto y lo de arriba no coinciden, vale esto.

- **`src/search/normalize.ts`:** `normalize` (texto normalizado con el mapa al original), `normalizeQuery`,
  `findIn`, `searchText` y `searchNormalized` (con el texto ya normalizado). Sin *Aa*: NFD por punto de código,
  sin marcas combinadas, `toLowerCase()` (la ñ vale como n, la "İ" como i; "ß" no es "ss"; ligaduras, ø y ł
  quedan como están). Con *Aa*: NFD sin sacar nada, y una coincidencia que corta una letra con tilde
  descompuesta no cuenta. Una coincidencia tiene que empezar y terminar en el borde de un carácter del original
  (NFD separa una sílaba coreana en letras: "하" no encuentra la mitad de "한"). Los espacios seguidos (también
  el de no separar) valen uno. El final se extiende sobre lo que va pegado al último carácter: marcas
  combinadas, el selector de variante (U+FE0F), el tono de piel y lo que une un ZWJ (👩‍💻), así no queda nada
  suelto al reemplazar.
- **`src/search/extract.ts`:** la regla de qué texto tiene cada bloque, con dos entradas que dan lo mismo en el
  mismo orden (lo fija una prueba): `unitsFromPM` (el editor abierto, con las posiciones de cada tramo y el nodo)
  y `unitsFromYDoc` (el Y.Doc guardado, para la entrega 2). Un salto de línea, y un "\n" adentro del texto (los
  renglones de un bloque de código), es `\uFFFC`: no es un espacio, nunca une ni se cruza. Los hijos anidados
  son bloques propios; pie y nombre, unidades aparte.
- **`src/ui/editorMeta.ts`:** `FIND_REPLACE_META = 'sd-find-replace'` (y `BACKGROUND_META`), el mismo archivo que
  en la rama de P.11, igual byte a byte, para que las dos ramas se unan sin choques.
- **`src/ui/findEditor.ts`:** el plugin (`findExtension`, en la lista `extensions` del editor de
  `PageEditor.tsx`) con las coincidencias (hasta 1000; "de más de 1000"), la actual y las decoraciones
  (`sd-find-hit`, `sd-find-current`, y para un pie o un nombre `sd-find-block` en el contenido del bloque).
  - **Cambios del documento:** las marcas se corren y se vuelve a buscar cuando se deja de escribir 150 ms (cada
    cambio corre la espera; nunca en medio de una composición, `view.composing`). El texto normalizado de cada
    bloque se guarda por nodo de ProseMirror (`WeakMap`): lo que no cambió no se vuelve a normalizar. **Un cambio
    de otro dispositivo** llega como "reemplazar el documento entero" (así trabaja y-prosemirror) y corrido por
    esa transacción todo resaltado se juntaba en un punto por 150 ms: se corre solo por el tramo que de verdad
    cambió (`findDiffStart`/`findDiffEnd`, un `StepMap` angosto). La actual se guarda también como posición
    relativa de Yjs, que sigue al texto aunque cambie el documento entero.
  - **Lo escondido:** una coincidencia adentro de una "Lista plegable" cerrada de BlockNote (`toggleListItem`, o
    un título plegable viejo: `data-show-children="false"` en su `.bn-toggle-wrapper`) cuenta como escondida
    ("3 escondidas"); al ir a ella se abren las listas de arriba con su propio botón (así BlockNote guarda que
    quedaron abiertas). Lo mismo con las secciones colapsadas de P.11, con el gancho
    `setFindCollapseHooks({ isHidden, reveal })` (sin registrar, no hace nada).
  - **Llevar a la vista:** `scrollIntoView` al centro (con `scroll-margin`), y si igual queda debajo de la barra
    de buscar (arriba de todo, donde no se puede desplazar más), la barra baja hasta dejarla a la vista.
  - **Reemplazar:** `replaceCurrent` y `replaceAll` revisan `editor.isEditable` (sin permiso o con la página
    incompleta no hacen nada: `blocked: 'readonly'`) y nunca escriben una coincidencia vacía. *Reemplazar*
    (una) va por ProseMirror, con las marcas del primer carácter (`replaceWith`), después de volver a buscar
    desde la posición relativa de la actual (solo si es exactamente la misma; si no, `blocked: 'changed'`).
    **"Reemplazar todo" escribe directo en el Y.Doc:** ubica cada coincidencia en su `Y.XmlText`
    (`absolutePositionToRelativePosition` desde su primer carácter y `createAbsolutePositionFromRelativePosition`),
    comprueba que ahí esté exactamente el texto encontrado, y en **una sola transacción de Yjs** con el origen
    del editor (`ySyncPluginKey`), de atrás para adelante, hace `delete` + `insert` con los atributos (las
    marcas) del primer carácter. y-prosemirror la lleva al editor de una vez, se guarda y se sube como cualquier
    edición, y queda un solo paso de deshacer (entre dos `stopCapturing()`, separado de lo escrito justo antes);
    deshacerlo deja el documento igual que antes. Si alguna no se puede ubicar o su texto no coincide, va por
    ProseMirror (una transacción por coincidencia, igual en un solo paso). **Medido en jsdom:** 1050 reemplazos
    en una página de 300 bloques, unos 110 ms (antes, una transacción de ProseMirror por coincidencia: 500 en
    unos 1,1 s, y de 3 a 10 s en un teléfono). Se saltea lo que borraría un link entero (vacío, o una
    coincidencia que empieza afuera del link y lo cubre: la tarjeta de Drive se quedaría sin `href`); pies y
    nombres se cuentan y no se tocan.
  - **Marcas para P.11:** la transacción de *Reemplazar* lleva el `meta` `FIND_REPLACE_META`; la de "Reemplazar
    todo" la arma y-prosemirror (llega como un cambio del Y.Doc) y la reconoce `isFindReplaceTransaction(tr)`. El
    paso de deshacer lleva `FIND_REPLACE_META` en `stackItem.meta` (en `stack-item-added`), y también el paso
    que sale de deshacerlo o rehacerlo, si el que se aplica estaba marcado. Mientras se deshace o se rehace un
    reemplazo, `undoManager.currStackItem.meta.get(FIND_REPLACE_META)` es `true` (`isFindReplaceUndo(state)`):
    así lo mira P.11 para no abrir secciones.
  - **Marcas de hoja:** resaltar parte y vuelve a unir los nodos de texto del DOM y `SheetBreaks` lo tomaba como
    un cambio del documento (repaginaba con cada tecla). `takeFindOnlyChanges()` dice si en el editor solo
    cambiaron los resaltados; `countsForSheets` no cuenta entonces lo de adentro del editor (los altos los
    sigue mirando el `ResizeObserver`).
- **`src/ui/findUi.ts`:** el estado de la barra (abierta, desplegada, lo buscado, el reemplazo, *Aa*, *Palabra
  entera* y el aviso del último reemplazo), afuera del editor: al volver a montarse el editor la búsqueda y el
  aviso siguen. El foco va al campo solo con un pedido nuevo (`takeFocusRequest`): al volver a montarse la barra
  no le roba el foco al panel de comentarios ni abre el teclado del teléfono. Atajos con la plataforma como
  parámetro (para probar la Mac): `isFindShortcut` (Ctrl+F; ⌘F en la Mac) e `isStepShortcut` (F3, Ctrl/⌘+G). Se
  mira la letra que escribe la tecla y la posición (`code`) solo si no es una letra latina: con Dvorak, Ctrl+U o
  Ctrl+I no son buscar. `takesFindShortcut` (se deja pasar al navegador con el foco en la barra, en un campo
  fuera del editor, como el título o los comentarios, y con un diálogo o el carrete abiertos) y
  `takesStepShortcut` (F3 y Ctrl/⌘+G desde la barra o el editor, sin diálogo; si otro ya tomó la tecla, no).
- **`src/ui/FindBar.tsx`:** la barra, en la parte del editor (textos en `src/i18n/lazy/editor.ts`). Un ancla
  pegajosa sin alto debajo de la barra de arriba; en la computadora flota a la derecha de la página, en el
  teléfono ocupa su lugar a todo el ancho. Campo, "3 de 12", *Aa*, *ab* (palabra entera), ↑ ↓ y ×; la flecha de
  reemplazar solo si se puede editar. Enter / Shift+Enter, F3 y Ctrl/⌘+G (con Shift, la anterior); Esc cierra,
  saca los resaltados y deja elegida la coincidencia. Enter y Esc a medio escribir con un IME son de la
  composición. Al abrir toma lo elegido en el editor (una línea, hasta 200 caracteres). Abajo, "en un pie", "en
  el nombre de un archivo", cuántas están escondidas y el resultado de reemplazar ("2 reemplazos · Deshacer", lo
  que no se tocó); *Deshacer* solo mientras el último paso de la pila sea ese reemplazo.
- **`PageEditor.tsx`:** Ctrl/⌘+F en `window`, solo con el documento abierto (mientras carga, la del
  navegador); la barra arriba del `BlockEditor` (que avisa su editor con `onEditor`) y también mientras el
  editor se vuelve a abrir, en el mismo lugar (no se desmonta). **`Workspace.tsx`:** la lupa a la izquierda del
  ícono de comentarios ("Buscar en la página (Ctrl+F)").
- **Impresión:** la barra no entra en la copia y las clases de lo resaltado se sacan (`printView.ts`).
- Sin atajo para reemplazar (Lega). Sin cambios en la base, en el esquema ni en `min_app_version`.

**Pruebas (752 en total):** `src/search/normalize.test.ts` (tildes, ñ, Í descompuesta, *Aa*, İ, ß, ø,
espacios, palabra entera, emojis, coreano, emojis compuestos, el separador); `src/ui/findEditor.test.ts`, con el
editor real (el Y.Doc y el editor dan las mismas unidades, también con un bloque de código; un tipo desconocido
se lee; buscar no cambia el vector de estado; siguiente y anterior dan la vuelta; cerrar deja elegida la
actual; tilde descompuesta; *Aa* y palabra entera; un cambio vuelve a buscar; el gancho de P.11; "Reemplazar
todo" un solo deshacer aunque se haya escrito justo antes; el paso marcado al deshacer y rehacer, y que
`isFindReplaceUndo` da `true` mientras se aplican; *Reemplazar* y pasar a la siguiente; quien no edita no
cambia nada; el link y la tarjeta de Drive; pies que no se tocan; un cambio de otro en la coincidencia frena, en
otra parte no; una sola actualización de Yjs con el formato conservado y el deshacer que deja el documento
igual; 300 bloques en menos de 600 ms; coreano; emoji con tono; renglones de código; los resaltados que siguen en
su lugar con un cambio de otro; la lista plegable cerrada; resaltar que no repagina y escribir que sí);
`src/ui/findBar.test.tsx` (los atajos en la Mac y en el resto, con Dvorak y con un teclado ruso; cuándo pasa al
navegador, también con un diálogo sin `aria-modal`; la cuenta, Enter y Shift+Enter, Esc, lo elegido al abrir,
sin flecha para quien no edita, reemplazar todo con *Deshacer*, el editor que se vuelve a montar, la barra que
no roba el foco y conserva el aviso, el IME; y con la página real: Ctrl+F, quien solo ve y la página a medio
bajar). De punta a punta: `find.mjs` en el repo de pruebas privado (Chromium, usuario temporal que se borra al
final): Ctrl+F abre la barra y la segunda vez pasa al navegador, "1 of 2" sin tildes, Enter y Shift+Enter, *Aa*,
reemplazar todo y un solo deshacer, Esc con la coincidencia elegida, lo reemplazado sigue después de recargar
(se subió), la barra que se corre para no tapar una coincidencia arriba de todo, la lupa de arriba y el
teléfono.

**Auditoría del código (independiente, 2026-09-30).** Nada bloqueante. Arreglado todo lo que encontró: "Reemplazar
todo" lento (ahora en una transacción de Yjs), los resaltados que se juntaban con cada cambio de otro, las
listas plegables cerradas, la barra que se desmontaba al reabrirse el editor (perdía el aviso y robaba el foco),
coreano, bloques de código y emojis compuestos, las marcas de hoja que se recalculaban con cada resaltado, la
espera al escribir (de verdad, sin IME y con lo normalizado guardado), los diálogos sin `aria-modal`, Ctrl+F
mientras carga, F3 y Ctrl/⌘+G con otro teclado o en otro campo, Enter y Esc con un IME, y la barra que podía tapar
la coincidencia.

**Verificación de las correcciones (independiente, 2026-09-30).** Nada bloqueante; "Reemplazar todo" directo en
Yjs aguantó todos los intentos de romperlo. Arreglado además:

- **Contar lo escondido** (la barra lo pide en cada dibujo) buscaba en todo el DOM por cada bloque con
  coincidencias: 16 s con 1000 en jsdom. Ahora, si no hay ninguna lista plegable cerrada (y P.11 no dice que haya
  algo colapsado, `anyHidden`), no recorre nada; si hay, una sola pasada junta los ids de lo que esconden, y el
  resultado se guarda por lista de coincidencias mientras no se abra ni se cierre ninguna lista. Prueba: 1000
  coincidencias con una lista cerrada, menos de 300 ms la primera vez y casi nada la segunda.
- **La espera al escribir** tiene un tope: escribiendo sin parar, igual se vuelve a buscar cada segundo (nunca en
  medio de una composición).
- **Un cambio de otro que toca varios bloques** en una misma transacción (dos lugares lejanos) vuelve a buscar
  enseguida: corrido por un solo tramo, lo del medio se juntaba.
- **Abrir una lista plegable o una sección** para llegar a una coincidencia cuenta como cambio para las marcas de
  hoja, aunque en el mismo momento cambien los resaltados.
- **"Reemplazar todo" en Yjs** exige además que el texto ubicado sea del mismo bloque que encontró la búsqueda
  (si no, va por ProseMirror). Prueba con dos párrafos iguales.

**Queda para después:** la búsqueda del proyecto (entrega 2, con las correcciones 5 a 8, 11, 12, 15 a 17);
reemplazar en pies y nombres, *Conservar mayúsculas* y expresiones regulares; probar
a mano Safari de Mac, iPhone y Firefox (Ctrl/⌘+F, el teclado del teléfono, los IME).

**Con P.11 (v0.053):** el plugin de colapsar registra `setFindCollapseHooks(view, hooks)`, por vista (`isHidden`,
`reveal` para vos, `anyHidden`) y no abre nada por `isFindReplaceTransaction` ni por deshacer o rehacer un reemplazo (la entrada de
la pila marcada con `FIND_REPLACE_META`). Lo prueban `collapseFind.test.ts` (contar lo escondido, ir a una
coincidencia escondida abre solo esa sección, "Reemplazar todo" adentro de secciones colapsadas y su deshacer y
rehacer las dejan colapsadas) y `find.mjs`.

## Cómo quedó (entrega 2, v0.054)

Buscar en todo el proyecto, con las correcciones 5 a 8, 11, 12 y 15 a 17 y lo que pidió la auditoría del código
(al final). Donde esto y lo de arriba no coinciden, vale esto.

- **Cada dispositivo tiene todas las páginas:** verificado en `SyncEngine.cycle` (`fetchTree` de todos los
  proyectos y `pullPage` de toda página con `update_seq > cursor`), y de punta a punta: un teléfono que entra
  por primera vez encuentra el texto de una página que nunca abrió.
- **`src/sync/docs.ts`:** `onLocalChange` pasó a ser un conjunto de escuchas (`subscribeLocalChange`, corrección
  8); cada escucha va en su `try/catch` (uno que falla no deja sin aviso a los demás ni frena la suma de la
  versión; el error va a la consola), y la sincronización suelta el suyo en `engine.stop()`. `peek(pageId)` da el Y.Doc vivo de una página
  abierta (ya cargado y sin `stale`), sin abrirla. `indexSnapshot(pageId)` lee lo guardado con el candado de la
  página, **primero el estado y después el contenido** (si algo cambia en el medio, el contenido es más nuevo
  que la marca y se vuelve a leer; nunca al revés), y con más de 64 updates sueltos los fusiona (`loadInto`,
  corrección 7). No mira si esta versión puede mostrar la página: la búsqueda lee el texto sin depender del
  esquema (un tipo de bloque desconocido también se encuentra), así que no falta nada por eso.
- **`src/search/projectIndex.ts`** (`ProjectIndex`, sin React, como `projectSizes.ts`):
  - **Qué páginas:** las de la barra lateral del proyecto abierto (raíces e hijas, sin la papelera), en ese
    orden. **Al buscar** se vuelve a mirar el árbol: `tree.get`, el proyecto y `isTrashed` (corrección 15). Una
    página que salió del árbol (le sacaron el permiso) no da nada aunque siga en IndexedDB o en el índice.
  - **Por página:** las unidades de `unitsFromYDoc` (la misma regla que la barra; los hijos anidados, pies y
    nombres son unidades propias, corrección 17) con su texto normalizado (sin el mapa al original), y una
    marca: `version:cursor` del `docState` (sin los filtros de la papelera de archivos, corrección 16) más las
    páginas que avisa `subscribeLocalChange` (una edición guardada se vuelve a leer aunque la suma de la versión
    falle). La página abierta sale de `docs.peek`, con lo recién escrito aunque no esté guardado; su marca es
    `live:<número del documento>:<cambios>` (`doc.on('update')`: cuenta también los borrados, que no mueven el
    vector de estado). El índice no guarda el documento: uno cerrado y destruido no queda retenido.
  - **Cuándo lee:** la primera vez que se abre el panel (no al abrir la app), y después, con el panel abierto,
    en cada búsqueda, al terminar cada sincronización y con cada cambio del árbol; solo lo que cambió de marca.
    Cede el hilo cada ~12 ms; **avisa lo leído a lo sumo cada 250 ms** (cada aviso vuelve a buscar) y al
    terminar. `building` ("Buscando…") se prende **solo si alguna página cambió de marca**: una búsqueda o una
    sincronización sin cambios no lo prende. Antes de cada página espera si hay ediciones sin guardar (fusionar no les
    demora el guardado), con un tope de 2 s para toda la pasada y sin esperar si guardar está fallando (sin
    espacio: no se arregla solo; antes eran hasta 1 s por página, unos 17 minutos con mil páginas), y **cerrar el panel corta la pasada** (`cancel`; lo leído queda). Un
    error de la base (se está cerrando) no rompe nada: se intenta la próxima vez.
  - **Buscar:** cada palabra por separado (`parseWords`: sin repetir, sin las que quedan vacías), sin
    mayúsculas ni tildes, la ñ como n, con partes de palabras; una página entra si tiene todas, en el título o
    en cualquier bloque. **Para ordenar se cuenta con `indexOf` sobre el texto normalizado, sin mapas**; los
    mapas y los fragmentos se arman solo para las páginas que se muestran (y no se guardan). Orden: todas las
    palabras en el título, alguna en el título, el resto; después por cantidad de coincidencias y, a igualdad,
    el orden de la barra lateral. Hasta 50 páginas, con "Mostrar más". **Una sola letra busca solo en los
    títulos** (en el texto coincide con casi todo); el panel lo dice. No en chino, japonés y otras escrituras
    donde un carácter es una palabra: ahí se busca también en el texto. `total` (la cantidad de páginas) puede
    contar de más una página que queda fuera de las que se muestran y cuyas únicas coincidencias no se confirman
    con el mapa (solo con medias sílabas coreanas): se deja así.
  - **Fragmentos:** hasta 3 por página, **el mejor primero** (el bloque con más palabras distintas; a igualdad,
    el orden del documento), unos 110 caracteres desde un poco antes de la primera coincidencia, sin partir
    palabras, con "…", todo lo encontrado resaltado y "y N más en esta página". Un pie dice "Pie de foto:" y un
    nombre "Nombre del archivo:". Cada fragmento lleva **la palabra que coincidió primero en ese bloque** (como
    se escribió) y **cuál de las de esa palabra en el bloque es** (contando las unidades de antes del mismo
    bloque: pie y nombre incluidos), que es como las cuenta la barra (corrección 5). Los tramos se confirman con
    el mapa (una coincidencia que corta un carácter del original, como media sílaba coreana, no cuenta): una
    página que al final no tiene nada confirmado no se muestra.
  - **Avisos:** páginas con `update_seq > cursor` (y no creadas acá sin subir): "Todavía bajando N páginas:
    puede faltar algo" o, sin red, "Sin conexión: N páginas todavía no están en este dispositivo"; páginas con
    `unreadable`: "N páginas no se pudieron leer enteras en este dispositivo: puede faltar algo" (corrección 17).
  - **Medido** (fake-indexeddb en Node, 1000 páginas de 10 párrafos): el índice la primera vez, ~1,1 s; la
    primera búsqueda amplia ("de la", en todas), ~20 ms (antes de la auditoría, ~650 ms: armaba mapas y
    fragmentos de todas las páginas); una letra, ~2 ms; dos palabras poco comunes, ~8 ms; releer sin cambios,
    ~6 ms. La prueba tiene esos topes con `SHOTDOCS_STRICT_PERF=1` (5 s, 150 ms, 30 ms, 100 ms, 500 ms) y cinco
    veces más sin él, para no fallar por el reloj con la máquina cargada.
  - **No se guarda nada en `meta`** (desvío aceptado de la corrección 7): el índice es en memoria, por sesión.
    La contra: **en cada apertura de la app, el primer Ctrl/⌘+K vuelve a leer todas las páginas del proyecto**
    (en un teléfono, con muchas páginas, "Buscando…" un rato y resultados que van apareciendo). Se revisa si en
    un teléfono tarda de verdad.
- **`src/ui/projectSearchUi.ts`** (siempre cargado): `searchSession(services)`, una por instancia de servicios
  (se guarda por `docs`), con el índice (se arma la primera vez que se pide), si el panel está abierto y **el
  pedido de ir a un resultado** (página, palabra, bloque y cuál; vence al minuto). `Workspace.tsx` la suelta
  (`disposeSearchSession`: el índice deja de escuchar y se libera) al cerrar sesión o cambiar de workspace.
  `isSearchShortcut` (**Ctrl+K; en la Mac solo ⌘K**, con `modPressed` e `isLetter` de `findUi.ts`) y
  `takesSearchShortcut` (no con texto elegido en el editor, que es "link" de BlockNote, ni con otro diálogo o
  el carrete abiertos).
- **`src/ui/ProjectSearch.tsx`** (se baja aparte, `lazyDialogs.ts`; textos en `src/i18n/lazy/search.ts`): el
  panel, `role="dialog"` con `aria-modal`, arriba al centro en la computadora y a pantalla completa en el
  teléfono. Campo "Buscar en *BRISA*" (combobox con `aria-activedescendant`), 120 ms de espera al escribir.
  - Vacío: una línea de ayuda y **todos los proyectos**, el abierto marcado (sin "últimas páginas", corrección
    12). Con algo escrito: **los otros proyectos** cuyo nombre tiene todas las palabras (hasta 5, arriba; el
    abierto no, porque elegirlo solo cerraría el panel) y las páginas; la opción activa es siempre la primera.
    **Si ningún proyecto coincide y la persona puede crear proyectos** (las mismas reglas que el selector), al
    final de la lista "Proyecto nuevo «…»" (el nombre, hasta 200 caracteres, como la base y el selector). Como un
    proyecto no se puede borrar, se ofrece **solo con los resultados al día**: lo escrito ya se buscó (no un nombre
    a medio corregir), el índice no está leyendo y no faltan páginas por bajar. Y **Enter lo crea solo si la
    persona llegó a esa opción con las flechas** (nunca por ser la primera o la única, ni con el mouse encima); un
    click lo crea.
  - **Teclado:** ↑ ↓ por todas las opciones (dan la vuelta), Enter; Esc cierra con el foco en cualquier lado del
    panel; Tab no sale del panel. Al cerrar sin ir a ningún lado (Esc, la cruz, afuera o Ctrl/⌘+K otra vez) el
    foco vuelve adonde estaba. Sin Ctrl/⌘+Enter (corrección 11).
  - **"Buscando…"** aparece solo si la lectura sigue después de 300 ms; "Sin resultados" no aparece mientras
    se lee.
  - **Accesibilidad:** en la lista (`role="listbox"`) solo hay opciones y grupos (los proyectos; cada página
    con sus fragmentos); la ayuda y los avisos van afuera, y los rótulos de sección y "y N más" van con
    `aria-hidden`. Una región `aria-live="polite"` dice cuántas páginas se encontraron.
- **Ir a un resultado** (corrección 6): el panel guarda el pedido, cierra el cajón del teléfono (`onGo`, desde
  `Workspace.tsx`: en la misma página la dirección no cambia y el cajón no se cerraba solo) y navega.
  `PageEditor.tsx` toma el pedido de su página cuando su editor está listo, o enseguida si ya lo estaba:
  `openFindBarAt(palabra, { bloque, cuál })` abre la barra con esa palabra, sin *Aa* ni palabra entera y sin
  tomar lo elegido en el editor, y la barra elige esa coincidencia (`goToOccurrence` en `findEditor.ts`; si el
  bloque ya no está, la primera de la página) y la lleva a la vista **una sola vez** (`takeFindTarget`). **Con
  la página a medio bajar** (el editor en solo lectura) el pedido se guarda: cuando termina de bajar y el
  editor se vuelve a montar, va otra vez a esa coincidencia. El pedido lleva su página (la barra de otra página
  no lo usa) y se descarta al cambiar lo buscado, al cerrar la barra o al salir de la página. Enter sigue por las demás. El foco va al campo de
  la barra, salvo en pantallas táctiles. **La página** (su renglón): si lo encontrado está en el título, se abre
  arriba y sin barra; si no, va a su mejor fragmento. Lo escondido en una lista plegable o en una sección
  colapsada (P.11, v0.053) se abre para vos al llegar, con los ganchos de cada editor (`setFindCollapseHooks(view,
  hooks)`); lo prueba `projectSearch.test.tsx` (una página que abre con la sección colapsada: ir a la coincidencia
  escondida la abre y queda ahí).
- **Ctrl/⌘+K** (`Workspace.tsx`): abre el panel desde cualquier lugar; con el panel abierto, lo cierra. Con un
  IME escribiendo, no. Con el selector de proyectos abierto, el selector se cierra. **Esc en la barra de buscar
  deja elegida la coincidencia** (entrega 1), y con texto elegido Ctrl/⌘+K sería "link": si lo elegido es
  exactamente lo que dejó Esc (`closeFind` lo anota con `recordFindSelection` en `findUi.ts`: el editor, el
  documento y el tramo) y nadie lo tocó, un escucha en `window` en la fase de captura abre la búsqueda antes que
  BlockNote (`preventDefault` y `stopPropagation`), salvo con un diálogo abierto. **Cualquier click o tecla en el
  editor lo olvida** (menos ⌘, Ctrl, Shift o Alt solos: el principio del atajo), y también si el editor ya no
  está: si la persona vuelve a elegir lo mismo (un doble click en la palabra para hacerle un link), es "link". **El
  selector de proyectos se quedó sin atajo** (su tooltip dice ahora "⌘K busca páginas y proyectos"); crear un
  proyecto desde el teclado sigue andando desde el panel.
- **La lupa** en `Sidebar.tsx`, a la izquierda del "+" de "Páginas", también para quien no puede crear páginas
  ("Buscar en el proyecto (Ctrl+K)").
- **Regla del repo (Lega): en la Mac, siempre ⌘ y nunca Ctrl.** Además de Ctrl/⌘+F y Ctrl/⌘+K, pasaron a
  `modPressed` (con la plataforma como parámetro, para probar la Mac): mandar un comentario (⌘Enter,
  `isSendShortcut`), comentar (⌘⌥M, `isCommentShortcut`) e imprimir (⌘P, `isPrintShortcut`). Quedan como están,
  a propósito: el zoom del carrete con la rueda (`ctrlKey` ahí es el pellizco del trackpad, también en la Mac),
  el carrete que no deja pasar ninguna combinación con Ctrl o ⌘ al resto de la app, y en `PageEditor.tsx` el
  click con modificador (que no abre el carrete) y la barra espaciadora con modificador (que no lo abre): son
  exclusiones, no atajos.
- Sin cambios en la base, en el esquema ni en `min_app_version`. Los comentarios y la papelera no entran.

**Pruebas (1039 en total, con lo de `main` hasta v0.053):** `src/search/projectIndex.test.ts` (las palabras; títulos y texto, cada palabra en
algún lado, la ñ; grupos, camino, 3 fragmentos y "más"; hijos anidados, pies y nombres con cuál de su bloque;
la papelera y lo de adentro sin volver a leer; una página que sale del árbol y un árbol que la esconde al buscar;
solo el proyecto abierto; solo relee lo que cambió, local o bajado de otro dispositivo; el aviso de edición
local aunque la marca no cambie; la página abierta desde su documento vivo, también un borrado; la fusión de
más de 64 updates; faltan bajar e ilegibles; ceder el hilo y avisar a lo sumo cada 250 ms; sin cambios no se
prende "leyendo"; cortar la pasada; una letra, solo títulos; `dispose` y un escucha que falla; **80 cruces al
azar de leer para buscar (fusionando más de 64 updates) con escribir, subir, bajar y otro dispositivo
escribiendo**, sin perder nada, con lo guardado igual a lo que se ve y un dispositivo nuevo que ve lo mismo;
**1000 páginas con topes de tiempo**). `src/ui/projectSearch.test.tsx`, con la app de verdad (`Shell`, el
árbol, la base local y el editor en jsdom): el atajo (Mac: Ctrl+K pasa de largo; ruso; con un diálogo); Ctrl+K
abre con el foco en el campo, resultados, pies, Esc y Ctrl+K otra vez; cada palabra y "sin resultados"; ↑ ↓;
los proyectos y cambiar de proyecto; el abierto no aparece con algo escrito, la primera opción activa, crear un
proyecto desde el panel y quien no puede no lo ve; "Buscando…" que no parpadea y que aparece con una lectura
lenta; Esc en la barra y Ctrl+K sobre eso abre la búsqueda, y Ctrl+K otra vez devuelve el foco al editor; modal
(Tab, Esc con el foco en la cruz, el foco que vuelve); la lista solo con opciones y grupos y la cantidad
anunciada; el selector que se cierra; la lupa para quien solo ve; Ctrl+K con texto elegido en el editor no abre;
ir a otra página, la coincidencia justa del bloque y que se queda ahí; una página a medio bajar que no pierde la
coincidencia al completarse; la misma página (cierra el cajón, dos veces seguidas); el título (arriba, sin
barra); el pedido por instancia de servicios. `src/ui/macShortcuts.test.ts`: los atajos con ⌘ en la Mac y Ctrl
en el resto (buscar, comentar, mandar, imprimir). De punta a punta: `search.mjs` en el repo de pruebas privado
(Chromium, usuario temporal que se borra al final, puerto 4176), y `projects.mjs` actualizado (el selector se
abre con un click; Ctrl+K con texto elegido no abre la búsqueda; a 700 px, Ctrl+K abre la búsqueda a pantalla
completa y el selector sube como hoja desde el cajón).

**Auditoría del código (independiente, 2026-09-30).** Nada bloqueante; los cambios en la sincronización se
verificaron con 80 cruces al azar. Arreglado todo lo que encontró: el proyecto abierto como primera opción
(Enter solo cerraba), la primera búsqueda amplia lenta con muchas páginas, "Buscando…" que parpadeaba, Esc y
después Ctrl/⌘+K que creaba un link, crear un proyecto desde el teclado (se había perdido con el atajo del
selector), escuchas de ediciones sin `try/catch`, el índice y la sesión que no se soltaban al cerrar sesión (y
documentos cerrados retenidos), un cálculo que no se usaba (`supported`), el foco al cerrar con Ctrl/⌘+K, Tab y
Esc en el panel, la accesibilidad de la lista, el IME en Ctrl/⌘+K, el selector que quedaba abierto abajo, la
lectura que seguía con el panel cerrado, y la coincidencia pedida que se perdía con la página a medio bajar. De paso: un ciclo de sincronización cortado por
`stop()` con la base ya cerrada dejaba un error sin atrapar al contar lo pendiente (`engine.ts`); ahora se ignora.

**Verificación de los arreglos (independiente, 2026-09-30).** Un bloqueante, arreglado: "Proyecto nuevo «…»" se
creaba con Enter aunque hubiera páginas que coincidían (con el índice leyendo, con páginas por bajar, o con lo
escrito todavía sin buscar: un nombre viejo o a medio corregir), y un proyecto no se puede borrar. Ahora se
ofrece solo con los resultados al día y Enter lo crea solo después de llegar con las flechas (pruebas: una
lectura lenta, páginas por bajar, "Bosquex" corregido a "Bosque", Enter sin flechas). Además: el nombre hasta 200
caracteres; lo que dejó Esc se olvida con un click o una tecla en el editor (lo encontró la prueba de punta a
punta: Ctrl sola no cuenta) o con un diálogo abierto; la coincidencia pedida lleva su página y se descarta al
cambiar lo buscado o cerrar la barra; esperar a que se guarde tiene un tope por pasada y no espera si guardar
falla; `onWriteError` después de `stop()`; los topes de tiempo de las pruebas, holgados; una letra en chino o
japonés busca en el texto; y el error de un escucha a la consola.

**Queda para después:** lo de la sección "Entregas" (reemplazar en el proyecto, la papelera, todos los proyectos,
comentarios); *Aa* y palabra entera en el panel; guardar el índice en `meta` si en un teléfono tarda.
**Decidido por Lega:** los proyectos que coinciden van arriba de las páginas; en la Mac, solo ⌘K (nunca Ctrl).

## Ajustes de v0.057 (lo que encontró Lega probando)

Lega probó v0.054 en Chrome, en la computadora, y encontró tres cosas. Donde esto y lo de arriba no coinciden,
vale esto.

1. **Ir a un resultado abría la página pero no la llevaba a la coincidencia.** La prueba de punta a punta pasaba
   porque sus páginas eran cortas. Con una página larga con fotos se ve la causa: la coincidencia se centraba
   **una vez**, en el cuadro siguiente, y después la página seguía cambiando de alto por encima (fotos que
   bajan o que todavía no están y dejan su recuadro "Not available yet", marcas de hoja, lo que se abre de una
   sección colapsada). Medido en Chromium, en otro dispositivo con la página A3: el alto del contenido pasó de
   2231 a 3401 px en los primeros 2 s y la coincidencia se corrió de 420 a 690 px, y con más fotos queda afuera.
   Además `scrollIntoView` mueve todos los antepasados (también la ventana) y no sabe de la barra de arriba.
   Ahora (`src/ui/findScroll.ts`, sin ProseMirror):
   - **El contenedor que se desplaza** (`scrollParent`: el primer antepasado con `overflow` auto o scroll; en la
     app, `.main`, no la ventana) y **la coincidencia centrada a mano ahí** (`centerInScroller`): de arriba
     abajo, en lo que se ve debajo de la barra de arriba (`.main` tiene `scroll-padding-top` con su alto); de
     costado, con una hoja más ancha que la ventana (A3), si queda afuera se trae con 24 px de margen. Una
     coincidencia escondida (sin tamaño) no mueve nada.
   - **Al llegar desde la búsqueda del proyecto** (`landOnOccurrence` en `findEditor.ts`, que usa `FindBar.tsx`
     cuando hay una coincidencia pedida), la coincidencia **se sigue centrando mientras la página se acomoda**
     (`keepInView`): con cada cambio de tamaño del editor o de la página (`ResizeObserver`) y con cada foto que
     termina de bajar (`load`), a lo sumo una vez por cuadro, **hasta 4 s o hasta que la persona desplaza
     (rueda o trackpad), toca, hace click o aprieta una tecla**: nunca se pelea con ella. Ir a otra coincidencia,
     cerrar la barra o borrar lo buscado corta lo anterior. Ir con Enter a la siguiente la centra una sola vez.
   - **Si el documento todavía no tiene la coincidencia** cuando se busca (se está dibujando o terminando de
     bajar), espera hasta 3 s a que aparezca y recién ahí va a la pedida; si mientras tanto se busca otra cosa,
     no salta. La espera es lo que acomoda ese editor (`holdKeeper`, uno por editor): otra llegada, cerrar la
     barra o **cualquier cosa que haga la persona la corta**, con los mismos escuchas que el centrado
     (`watchUser`: rueda o trackpad, toque, click, arrastrar o soltar algo, una tecla).
   - **Si la persona se va a otro lado** (esperando o ya acomodando), la coincidencia pedida se descarta
     (`dropFindTarget`): con la página a medio bajar, cuando termina y el editor se vuelve a montar, no se
     vuelve a ir ahí. Y cuando el editor se vuelve a montar sin nada nuevo que buscar (la misma búsqueda), se
     busca otra vez pero la página no se mueve. Al desmontarse la barra o el editor se sueltan los escuchas y el
     `ResizeObserver`.
   - No hay un escucha de `scroll` para cortar: el ajuste del navegador al crecer algo arriba (*scroll
     anchoring*) también dispara `scroll` y se confundiría con la persona; la rueda, el toque, el click en la
     barra de desplazamiento y las teclas ya cubren cómo se desplaza a mano.
   - Un resultado del título vuelve arriba **y al borde izquierdo** de la hoja.
2. **El campo enfocado tenía un marco doble y grueso**: el `:focus-visible` global (contorno de 2 px de acento),
   el anillo de `input:focus` (3 px) y su borde del color del texto (blanco en el tema oscuro). Ahora el campo
   de la barra enfocado tiene **un solo borde de 1 px** (`--find-focus`), sin contorno ni anillo: el amarillo de
   acento en el tema oscuro y un amarillo más oscuro (`#a47300`) en el claro, porque el acento sobre blanco
   tiene 1,9:1 y un indicador de foco pide 3:1 (WCAG 1.4.11). Sin resultados, el borde rojo suave; sin
   resultados y enfocado, el rojo fuerte (`--danger`), para que el foco se siga viendo. Los botones de la
   barra mantienen su contorno de teclado.
3. **Con una hoja más ancha que la ventana (A3), la barra quedaba al borde derecho de la hoja** y se cortaba.
   Ahora el ancla de la barra (`.find-anchor`, pegada arriba al desplazarse) también se pega a la izquierda de
   lo que se ve (`position: sticky; left: 0`, como la barra de arriba) y no pasa del ancho visible de `.main`
   menos 12 px (`--find-visible-width`, lo mide `FindBar.tsx` con un `ResizeObserver`: la ventana, la barra
   lateral, la barra de desplazamiento y el panel de comentarios, que con lugar ocupa el `padding-right` de
   `.main`). Así, con la hoja entera a la vista la barra sigue al borde derecho de la página, como antes; con
   la hoja más ancha, queda **alineada con los íconos de arriba** (comentarios y "⋯") y los sigue al achicar la
   ventana o al desplazarse de costado; con el panel de comentarios abierto (1180 px o más), a 12 px del borde
   izquierdo del panel. Con el panel abierto, `.main` también tiene `scroll-padding-right` con su ancho: traer
   una coincidencia de costado no la deja debajo del panel. En el teléfono, igual que antes: a todo el ancho y sin scroll de
   costado (la hoja no pasa del ancho de la pantalla).

**Auditoría (independiente, sobre b9d4bea).** Nada bloqueante; arreglado todo lo que encontró: la espera de
3 s no escuchaba a la persona y una segunda llegada dejaba viva la primera; con la página a medio bajar, al
completarse volvía a la coincidencia aunque la persona se hubiera ido; el contraste del borde en el tema claro;
el foco sin resultados; arrastrar y soltar también cortan; el panel de comentarios al traer de costado; soltar
todo al desmontarse la barra. Pruebas nuevas en `findBar.test.tsx`: cada entrada de la persona corta la espera
(y avisa), una segunda llegada y cerrar la barra la cortan, desplazar después de llegar corta y avisa, la
página a medio bajar que al completarse no vuelve si la persona se fue, y al desmontarse se sueltan escuchas y
`ResizeObserver`; en `find.mjs`, el color del borde en cada tema y el rojo sin resultados.

**Pruebas (1050 en total en esta rama antes de la auditoría, 1055 después; 1101 con v0.055 de `main`):** `src/ui/findScroll.test.ts` (el contenedor que se desplaza; centrar
debajo de la barra de arriba; de costado con una hoja ancha y sin mover si ya se ve; una escondida no mueve;
volver a centrar con cada cambio de tamaño y con el `load` de una foto; desplazar, un click o una tecla lo
cortan; se termina a los 4 s, al ir a otra o al cerrar; con Enter, una sola vez) y en `src/ui/findBar.test.tsx`
(esperar a que aparezca la coincidencia pedida y no saltar si se busca otra cosa; el ancho visible del ancla,
sin el panel de comentarios). De punta a punta, en el repo de pruebas privado: `search.mjs` (una página larga
con cuatro fotos grandes y hoja A3 en una ventana de 1000 px: ir al resultado deja la coincidencia entera a la
vista, también de costado, a los 300 ms, 1,5 s y 3 s, con la barra entera; lo mismo en otro dispositivo, donde
las fotos todavía no bajaron y la página crece después de llegar; y si la persona desplaza, no se la vuelve a
centrar) y `find.mjs` (el campo enfocado con un solo borde de 1 px de acento, sin contorno ni anillo, en claro y
oscuro; con A3 a 1000 px y a 820 px, desplazada al principio, al medio y al final, la barra entera y alineada con
los íconos; en el teléfono, entera y sin scroll de costado).

## Reemplazar en el proyecto (diseño)

Estado: **implementado en v0.094** ("Cómo quedó (entrega 3)", al final, manda sobre esto). Diseño del 2026-10-01, sobre `main` en v0.088. Manda sobre la sección 11. Sale de leer el
código de la búsqueda (`findEditor.ts`, `projectIndex.ts`, `extract.ts`, `ProjectSearch.tsx`), de `PageDocs`
(`src/sync/docs.ts`), `Doc_Sincronizacion.md`, `Doc_Colaboracion.md` y `Doc_Colapsar.md`, y de un prototipo en una
prueba de Node (no versionado) que escribe directo en el Y.Doc, guarda el registro para deshacer y deshace, con la
base local de verdad (fake-indexeddb) y dos dispositivos al azar. "Auditoría del diseño", al final, manda sobre
lo de arriba.

### En corto

- **Se despliega desde Ctrl/⌘+K** con una flecha a la izquierda del campo, como en VS Code y como la barra de la
  página. Desplegado, la búsqueda pasa a **frase** (con *Aa* y *Palabra entera*), los resultados muestran **cada
  coincidencia con la vista previa** (lo de antes tachado, lo nuevo al lado), y se reemplaza **una, las de una
  página o todas**; "todas" pide confirmación con cuántos cambios en cuántas páginas.
- **Se escribe en el Y.Doc de cada página, sin editor**, como ya lo hace "Reemplazar todo" de la página: `delete` +
  `insert` en el `Y.XmlText`, con el formato del primer carácter. La página se abre con `docs.open` (el mismo
  documento que tiene el editor si está abierta), así **se guarda y se sube como cualquier edición**.
- **Solo en páginas que la persona puede editar, completas y legibles.** Las demás salen en la lista sin botón,
  con el motivo.
- **Deshacer todo el reemplazo:** antes de escribir cada página se guarda un registro con lo de antes y dos anclas
  por cambio. *Undo* vuelve a poner lo de antes **solo donde el reemplazo sigue igual**, también después de cerrar
  la app.
- Sin tipo de bloque, sin propiedad, sin migración y sin subir `min_app_version`: es texto.
- **Medido en el prototipo:** 3000 corridas al azar con otro dispositivo escribiendo y borrando a la vez: el
  reemplazo y el deshacer **no borraron ningún carácter escrito por el otro** (0, contado por su id de Yjs) y los dos
  terminaron iguales; en las 598 corridas sin cambios del otro, deshacer dejó el documento **idéntico** al de antes.
  300 páginas en 1,1 s. Lo que el deshacer sí puede hacer con el otro a la vez (volver a poner algo que borró, sin
  perder nada) está en la sección 3 y en "Auditoría del diseño".

### 1. Lo que ve la persona

**Desplegar.** En el panel de Ctrl/⌘+K, la flecha a la izquierda del campo (la misma de la barra de la página)
despliega un segundo renglón: el campo *Replace*, *Aa*, *ab* (palabra entera) y **Replace all (37)**. La flecha
aparece solo si **se conocen los permisos** (`perms.known`: sin datos, `pageLevel` da 4 a todos) y la persona puede
editar alguna página del proyecto (`perms.canEditPage`); a quien solo ve o comenta, nunca. Sin atajo propio (decisión 8): se llega con la flecha o con Tab. Desplegado o no se recuerda en la
sesión de búsqueda (`projectSearchUi.ts`), como la barra de la página.

**Desplegado, se busca la frase** tal cual, como la barra de la página y VS Code: "cada palabra por separado" no
sirve para reemplazar. Los proyectos que coinciden no se muestran en ese modo. Plegado, vuelve a las palabras.

**La lista** (hasta 50 páginas, con "Mostrar más"):

- **Arriba, el resumen:** "37 in 12 pages · 4 won't change".
- **Cada página:** título, camino y cantidad; *Replace in this page* y × (sacarla de la lista), visibles al pasar
  el mouse y siempre en pantallas táctiles.
- **Debajo, cada coincidencia en su renglón** (hasta 20 por página; "and 12 more: they change with the page"):
  unos 60 caracteres alrededor, lo encontrado tachado en rojo suave y el reemplazo en verde a su lado, con *Replace*
  y ×. Tocar el renglón va a la coincidencia, como hoy (sección 8). × saca de la lista, no toca el documento: lo
  sacado no entra en *Replace all*.
- **Cada coincidencia de la lista se identifica por sus caracteres, no por su número:** la lista se arma con el
  mismo plan que escribe (sección 2.3), leído del documento guardado (`indexSnapshot`, o `peek` si está abierta), y
  cada coincidencia guarda el id de Yjs de su primer y su último carácter y su texto (los ids son los mismos en el
  documento guardado y en el vivo). *Replace* (una) y las sacadas con × se comparan por eso: si otro agrega una
  "cámara" antes, la número 2 pasa a ser otra, pero sus caracteres no.
- **Lo que no se cambia** sale igual, sin botones y con el motivo en gris: en un pie, en el nombre de un archivo,
  "would remove a link", "crosses a deleted photo" (sección 2.4); y por página: *View only*, *Not downloaded yet*,
  *This version can't show this page*, *The server rejected changes to this page*, *Couldn't be read entirely*. Un
  título de página que coincide: *Page titles don't change* (pregunta 1).

**Una, o las de una página:** sin confirmación (como la barra de la página) y con el aviso de *Undo*.

**Replace all:**

1. Con red, **primero sincroniza** (`engine.syncNow()`, hasta 10 s, "Checking for changes…") y vuelve a buscar: la
   cuenta es la de las páginas al día.
2. **Confirmación** (`role="dialog"` con `aria-modal`; el botón elegido de entrada es *Cancel*): "**Replace 37
   matches in 12 pages?**", "“Cámara” → “Camera”", lo que no cambia ("4 won't change: 2 in captions, 1 would remove
   a link, 1 in a view-only page"), **cuántas están escondidas** ("6 are in collapsed sections": lo colapsado para
   todos, el `Y.Map` del documento, más lo tuyo, `collapse:<página>` en `meta`; ver pregunta 4) y "You can undo it
   from the notice or from this panel." Con el reemplazo vacío:
   "**Delete 37 matches in 12 pages?**". Sin red, una línea más: "You're offline: it's saved on this device and
   uploads when you're back online." Botones *Cancel* y *Replace 37*.
3. **Avance:** "Replacing… 5 of 12 pages" con *Stop* (termina la página en curso y para). Cerrar el panel no lo
   corta: el avance sigue en el aviso. Mientras corre, el navegador pide confirmación antes de cerrar la pestaña
   (como al guardar una foto), y cambiar de workspace o cerrar sesión espera o pide confirmar, como la importación
   de Coda (`importJob.ts` con `useLeaveGuard`).
4. **Al terminar, el aviso** con acción (`notice.ts` hoy es solo texto: suma un botón): "37 replacements in 12
   pages · Undo" (15 s; también queda en el panel). Si alguna cambió en el medio: "36 replacements in 12 pages · 1
   had changed and was left as is".

**Los últimos reemplazos:** con el renglón desplegado, debajo, "Last: “Cámara” → “Camera”, 37 in 12 pages · Undo",
y los anteriores (hasta 5 por proyecto) en *More*. Uno cortado (con *Stop* o porque se cerró la app) dice "stopped
after 5 of 12 pages".

**Accesibilidad:** hoy la lista es un `listbox` con opciones; una opción no puede tener botones adentro. Desplegado,
la lista pasa a `role="tree"` (página → coincidencias) con las acciones como botones que se alcanzan con Tab desde
el renglón activo, o los botones van afuera de la opción. Se decide al implementar, con lector de pantalla.

### 2. Cómo se aplica sin perder nada

#### 2.1 Por dónde se escribe: el Y.Doc, sin editor

| | Un editor sin pantalla por página | Una transacción de Yjs en el Y.Doc (**elegido**) |
|---|---|---|
| Costo | BlockNote y ProseMirror por página (cientos de ms, necesita DOM) | Recorrer el XML y escribir; ~4 ms por página con abrir y guardar |
| Lo que corre | Todos los plugins (colapsar, filas de fotos, la guarda) | Nada: solo los `Y.XmlText` que tienen coincidencias |
| Estructura | Lo que haga el editor | **Nunca crea ni borra elementos**: no puede dejar un bloque que el editor no acepte |
| Ya probado | No | Es lo que hace "Reemplazar todo" de la página desde v0.051 (dos auditorías) |

**Cada página:** `docs.open(pageId)` sin semilla. Si la página está abierta, `PageDocs` devuelve **el mismo Y.Doc**
que tiene el editor (lo comparte con un contador) y el editor lo muestra en el acto; si no, lo arma de lo guardado
(con la compactación de siempre si tiene más de 64 updates). La transacción lleva un origen nuevo,
**`ORIGIN_REPLACE`** (no es `ORIGIN_LOAD` ni `ORIGIN_REMOTE`), así que el escucha de `PageDocs` la guarda como
cualquier edición local: `persistLocal`, el update con su marca de "sin subir" en una transacción que no lee nada;
la sincronización la sube con confirmación e idempotencia, y cuenta en los cambios pendientes. Después
`docs.flush(pageId)` y `docs.close(pageId)`. Una página por vez, cediendo el hilo entre páginas.

Abrir una página puede escribir una reparación de estructura (`normalize` con `ORIGIN_REPAIR`), igual que abrirla en
el editor: no es nuevo.

#### 2.2 Qué páginas se tocan

Se revisa **justo antes de escribir cada una** (en el código, no solo en la pantalla, como la corrección 4). Si
falta algo, la página no se toca y queda en la lista con el motivo. **Lo que no necesita el documento (1, 2, 3 y 5)
se revisa antes de abrirla**: `docs.open` ya puede escribir (la guardia de versión y una reparación de estructura),
y una página que se va a saltear no tiene por qué recibir nada. Lo demás, con la página abierta y adentro del
candado (2.3), donde también se vuelven a mirar las otras (son baratas):

1. Está en el árbol, en el proyecto, y no en la papelera (`tree.get`, `isTrashed`: como la búsqueda, corrección 15).
2. **Puede editarla:** `perms.known` y `perms.canEditPage(pageId)` (nivel 3). Sin datos de permisos (la primera
   apertura sin red, una base sin la versión del equipo) `pageLevel` da 4 a todos: ahí no se reemplaza nada (como
   colapsar para todos, que ya pide `permsKnown`). El servidor manda igual: si rechaza la subida (le
   sacaron el permiso mientras estaba sin red), pasa lo de siempre: la página queda rechazada, el contenido sigue en
   el dispositivo, *Retry* y *Download my unsynced changes*.
3. **Completa:** `!engine.isMissingContent(pageId)` (el cursor llegó al `update_seq` del árbol), la misma regla que
   deja editable al editor (`opening.complete`). Con red, *Replace all* sincroniza antes (sección 1); una página que
   sigue sin bajar no se toca. **Nunca se reemplaza sobre un documento a medio bajar:** lo que se ve podría no ser lo
   de hoy. Sin red vale el último árbol conocido, como en el editor (sección 2.4).
4. **Legible y mostrable:** sin `unreadable` en su `docState` (llegó algo que esta versión no lee: el documento
   puede estar incompleto), `findUnknownContent(doc)` vacío (lo que el editor no abriría tampoco se cambia) y el
   documento vivo no `stale` (`docs.peek(pageId)` no es `null` después de abrirla).
5. **Sin un rechazo del servidor** pendiente (`state.rejected`): sumarle cambios a una página que el servidor está
   rechazando solo los acumula. Primero *Retry*.

#### 2.3 Escribir una página: el plan, el registro antes, la transacción

Con el candado de la página de `PageDocs` (`withLock`, el mismo de subir y bajar: lo que llega del servidor para esa
página, la reparación y la compactación esperan). Hace falta una función nueva, `docs.edit(pageId, fn)`, que abre,
toma el candado, corre `fn` y cierra. **Regla del candado:** adentro, `fn` nunca espera algo que tome el candado de la
misma página (`pushPage`, `pullPage`, `indexSnapshot`, `markUnreadable`, `resetForRestore`): `withLock` encadena
promesas y eso se traba para siempre. Solo espera la escritura del registro en `meta`, que no lo toma. Lo prueba una
prueba que corre una subida y una bajada de la misma página a la vez.

1. **El plan** (`src/search/replaceDoc.ts`, nuevo, sin React ni editor): recorre los bloques de texto con la misma
   regla de `unitsFromYDoc` (celdas de tabla, hijos anidados, separadores) y arma el texto de cada bloque **con un
   tramo por `Y.XmlText`** (los seguidos se leen como uno, como el editor con los huecos estables). Busca con
   `searchText` (frase, *Aa*, *ab*) y, por coincidencia, anota: su `Y.XmlText` y el lugar; **lo de antes por partes,
   con su formato** (`toDelta`); el formato nuevo (el del primer carácter); y **dos anclas**: `RelativePosition` de
   Yjs, guardadas como JSON, del carácter de la izquierda (`assoc -1`) y del de la derecha (`assoc 0`), o el principio
   o el final del texto. **Las coincidencias pegadas** (sin nada entre ellas: "cámaracámara") van en un solo cambio,
   con las anclas afuera: el prototipo mostró que, si no, el vecino de una es la otra, que se borra, y deshacer no
   puede ubicarlas.
2. **El registro se guarda antes de escribir** (en `meta`, sección 3) y se espera a que IndexedDB lo confirme. Si la
   app se cierra entre el registro y la escritura, el registro dice algo que no pasó: deshacer lo reconoce (entre las
   anclas no está el reemplazo) y no hace nada. Al revés, una escritura sin registro, no puede pasar.
3. **Se vuelve a planear**, en la misma tarea en que se escribe (sin ningún `await` entre planear y escribir): si el
   documento cambió mientras se guardaba el registro (una edición en el editor abierto, que no pasa por el candado),
   el plan nuevo tiene que ser igual al guardado. Se comparan **las anclas, lo de antes y lo nuevo**, no los índices
   (una tecla en otra parte del mismo texto corre los índices y no cambia nada). Si no es igual, se vuelve al paso 2
   (hasta 3 veces; después la página se saltea: "changed while replacing").
4. **Una sola transacción de Yjs** por página, con `ORIGIN_REPLACE`, de atrás para adelante en cada texto: `delete`
   + `insert` con el formato (los atributos que no se dan se sacan: Yjs los anula). **Cada página queda entera o no
   queda.** La transacción va **por `applyRendering`** de `PageDocs` (con `local = true`), la misma que usan los
   cambios del servidor: con la página abierta, el editor dibuja el cambio adentro de la transacción y, si dibujar
   tira un error, Yjs ya aplicó y ya guardó; `applyRendering` avisa (`subscribeRenderFailed`) y la página vuelve a
   dibujar el editor desde el documento antes de la próxima tecla. Sin eso, el editor quedaría con lo de antes y con
   la próxima tecla escribiría su versión vieja encima (`Doc_Colaboracion.md`, "Qué se arregló" 1 y 5). Un error
   después de aplicar cuenta como **escrito**: nunca se reintenta (con un reemplazo que contiene lo buscado,
   reintentar lo aplicaría dos veces).
5. **Comprobar que quedó en el dispositivo:** `docs.flush(pageId)` vuelve aunque la escritura en IndexedDB haya
   fallado (sin espacio: la edición queda en memoria y se reintenta cada 3 s), así que hace falta una función nueva,
   `docs.isSaved(pageId)` (nada sin guardar de esa página y sin error de escritura). Recién ahí el registro de la página
   pasa a "aplicado". **Con un error de escritura, se corta toda la tanda** con el aviso de siempre ("no se pudo guardar
   en el dispositivo"): seguir dejaría cientos de documentos en memoria, y un teléfono que cierra la app los pierde.

*Replace* (una): el plan de ese bloque, y solo si está **la misma coincidencia** de la lista (los mismos ids de su primer
y su último carácter, sección 1) con el mismo texto (como la corrección 18); si no, "changed" y la lista se vuelve a
buscar. Las sacadas con × se filtran igual, por esos ids, **antes** de juntar las pegadas.

#### 2.4 Los casos, uno por uno

| Caso | Qué pasa |
|---|---|
| **La página está abierta** en el editor | Es el mismo Y.Doc: y-prosemirror lo dibuja como un cambio que llega (`isChangeOrigin`). No entra en la pila de Ctrl/⌘+Z de ese editor (pregunta 3); las secciones colapsadas no se abren (P.11 trata así los cambios de otros, `collapseEditor.ts`); la barra de buscar de la página vuelve a contar; el cursor queda en su lugar. |
| **No está abierta** | Se arma de lo guardado con `docs.open` y se cierra al terminar. |
| **Sin bajar o a medio bajar** | No se toca: *Not downloaded yet* (con red, después de sincronizar). |
| **Sin permiso de edición** | No se toca: *View only*. Bloqueado en el código; si igual llegara al servidor, lo rechaza (rechazados, nada se pierde). |
| **Otra persona edita la misma página a la vez** | Yjs une. **Lo que escribe el otro nunca se borra:** el reemplazo borra solo los caracteres que tenía en el plan (0 en 3000 corridas al azar). Si el otro escribió adentro de la palabra sin verlo, queda mezclado ("CamXYZera"): no se pierde nada. Si al mismo tiempo le cambió el tipo, la sangría o lo juntó con otro, y-prosemirror rehace el bloque (`Doc_Colaboracion.md`) y **el reemplazo de ese bloque se puede perder**: queda el texto de antes y la búsqueda lo vuelve a encontrar. Nunca se pierde texto de nadie. |
| **Sin red** | Se aplica en las páginas completas según el último árbol, queda guardado y pendiente ("N to upload") y sube al volver: lo mismo que editar sin red (pregunta 2). Si mientras tanto le sacaron el permiso, la subida va a los rechazados. |
| **Se cierra la app a la mitad** | Cada página es una transacción de Yjs, un update y una transacción de IndexedDB: las hechas quedan guardadas, las demás sin tocar. El registro (escrito antes) deja deshacer lo hecho. Al volver: "Last: … stopped after 5 of 12 pages · Undo". Queda la ventana de milisegundos de siempre al escribir: la última página puede no guardarse si la pestaña muere justo; entonces el registro dice algo que no pasó y deshacer lo ignora. |
| **Formato partido en varias marcas** ("Cá**mara**") | El texto nuevo toma el formato del primer carácter, como en la página. El registro guarda las partes de antes con el suyo: deshacer las vuelve a partir igual (el prototipo lo comprueba: documento idéntico). |
| **Links** | Se conserva el link si el primer carácter lo tiene. **Se saltea lo que borraría un link entero** (reemplazo vacío, o una coincidencia que empieza afuera del link y lo cubre): una tarjeta de Drive se quedaría sin `href`. La misma regla que la página. |
| **Celdas de tabla** | Cada celda es su bloque de texto: entran, cada una por su lado. |
| **Lo escondido** (secciones colapsadas, listas plegables cerradas) | No se abre nada, ni en el editor abierto (un cambio que llega por Yjs no abre secciones, `collapseEditor.ts`) ni al abrir la página después. La decisión 2 de Lega ("también en lo colapsado") es de la **página**, donde la barra dice cuántas están escondidas; en el proyecto la confirmación lo dice ("6 are in collapsed sections") y la lista las marca. **Con el reemplazo vacío** (borrar), las escondidas quedan afuera salvo que se marque *Also delete the 6 in collapsed sections*: la regla de P.11 es que nada escondido se borra sin que se vea. Pregunta 4. |
| **Fotos en línea y saltos de línea** | Son elementos entre los textos del renglón: una coincidencia nunca los cruza y nunca se tocan. **Un renglón al que le borraron una foto** queda con dos textos seguidos que el editor muestra como uno (huecos estables): una coincidencia que cruza ese borde no se escribe (tocaría dos textos y el registro se complica) y se lista *crosses a deleted photo: open the page and use Replace all there* (la barra de la página lo hace por ProseMirror). Es raro. |
| **Bloques de código** | Cada renglón por su lado (el "\n" separa). |
| **Pies y nombres de archivo** | Se encuentran y no se cambian (decisión 7), como en la página. |
| **Comentarios anclados** | Van al **id del bloque**, no al texto (`Doc_Sincronizacion.md`, "Comentarios"): reemplazar no cambia ids, así que siguen en su bloque y el panel muestra el texto nuevo. Las preguntas y sus respuestas, igual. |
| **Ya es igual** | Una coincidencia que ya es exactamente el reemplazo, con un solo formato, no se escribe. |
| **Dos pestañas** | No pasa: una sola pestaña por base (Web Locks). |

#### 2.5 Rendimiento

Medido en el prototipo (Node 22, fake-indexeddb, `PageDocs` de verdad): **300 páginas de 50 párrafos** (unos 3 MB
de texto) con 900 reemplazos: planear 343 ms, escribir 14 ms, y todo con abrir, guardar y cerrar cada página **1,1 s
(3,8 ms por página)**. El registro: unos 300 KB (unos 330 bytes por cambio). En un teléfono, varias veces más: por eso
de a una página, cediendo el hilo y con el avance a la vista. Subir es una subida por página, el ciclo de siempre: con
muchas páginas el estado dice "N to upload" un rato.

### 3. Deshacer

**Por qué no la pila de cada página.** El `UndoManager` de y-prosemirror existe solo con la página abierta, es de
esa página y vive en memoria. Y el deshacer de Yjs necesita el contenido borrado, que un documento rearmado desde lo
guardado ya no tiene (Yjs lo descarta al cargar). Hace falta un registro propio, que sobreviva a cerrar la app.

**El registro**, en la base local, en `meta` (sin store nuevo ni cambio de versión de la base; las versiones viejas
leen `meta` solo por clave, nunca recorren estas):

- `replace:<op>`: proyecto, cuándo, lo buscado, el reemplazo, las opciones, las páginas en orden, el estado
  (`running`, `done`, `stopped`, `undone`) y las cuentas. Al abrir la app, uno en `running` pasa a `stopped`.
- `replace:<op>:<página>`: por cambio, el id del bloque, las dos anclas, lo de antes por partes con su formato, lo
  nuevo por partes y cuántas coincidencias junta.
- **Los últimos 5 por proyecto**: al sumar uno nuevo se borra el más viejo; uno deshecho del todo se borra. Viven con
  la base local (se van con *Remove from this device*).
- **Solo en el dispositivo donde se hizo**: otro dispositivo de la misma persona no lo puede deshacer.

**Undo** (en el aviso y en el panel), página por página, con las revisiones de 2.2 y el mismo candado:

- Por cada cambio se ubican las anclas en el documento de hoy y se mira lo que hay **entre** ellas. Si es
  **exactamente** lo que puso el reemplazo (texto y formato), se borra y se vuelve a escribir lo de antes con su
  formato. Si no (alguien escribió adentro o pegado, lo borró, le cambió el formato, o el bloque ya no está), **no
  se toca**.
- **Un reemplazo vacío** (un borrado) además exige que los dos vecinos sigan vivos y pegados: si alguien borró
  alrededor, volver a escribir resucitaría una palabra en medio de algo que otro borró.
- Es una edición nueva (`ORIGIN_REPLACE`), por el mismo camino: se guarda y se sube.
- Al final: "Undid 35 of 37 · 2 had changed and were left as they are", con *Show*: la página y el fragmento de cada
  una, para arreglarlas a mano.
- Las páginas que hoy no se pueden tocar (sin permiso, sin bajar) no se deshacen: el registro las conserva y el panel
  ofrece *Undo the rest* más tarde.
- **"No se llegó a aplicar" no es "cambió":** una página cuyo registro no quedó "aplicado" (la app se cerró entre el
  registro y la escritura) y donde entre las anclas está lo de antes se cuenta aparte ("3 were never applied") y no
  como "had changed".
- **Lo que sí puede hacer con el otro a la vez** (medido por la auditoría, sin perder texto): si otro borró parte de la
  palabra sin haber visto el reemplazo (su borrado cae sobre caracteres que el reemplazo ya había borrado), deshacer la
  vuelve a poner entera; y si otro borró el reemplazo y escribió exactamente lo mismo, deshacer lo trata como el
  reemplazo y pone lo de antes. Las anclas no lo pueden distinguir; no se pierde nada distinto.
- Deshacer dos veces no hace nada (entre las anclas ya no está el reemplazo). Sin rehacer: se reemplaza de nuevo.
- Ctrl/⌘+Z del editor no lo deshace (pregunta 3).

**Medido en el prototipo:** formato partido en tres marcas, un link, un salto de línea y un documento rearmado desde
sus bytes (como al volver a abrir la app): documento idéntico después de deshacer, y deshacer otra vez no hace nada;
coincidencias pegadas, con reemplazo vacío y con texto: idéntico; otro dispositivo que escribió adentro de una y
pegado a otra: deshace solo las dos que quedaron igual y lo del otro queda; **3000 corridas al azar** (reemplazar,
el otro escribe y borra antes, en el medio y después, juntar en cualquier orden, rearmar y deshacer): 37.662
deshechos, 1.239 que cambiaron y no se tocaron, **0 caracteres del otro borrados** (se comprueba con lo que borró cada
transacción del reemplazo, no por el texto) y los dos documentos iguales; en las 598 sin cambios del otro, idéntico al
de antes.

### 4. Atajos, ayuda y textos

- **Sin atajos nuevos** (decisión 8). Ctrl/⌘+K abre el panel (en la Mac solo ⌘K, `isSearchShortcut` con
  `modPressed`), la flecha despliega, Tab recorre, y ↑ ↓, Enter y Esc son los de hoy. **Enter en el campo de reemplazo
  no reemplaza nada** (va al primer resultado): *Replace all* es siempre el botón, con confirmación. Si un día se suma
  un atajo, va al registro `src/ui/shortcuts.ts` como `Mod-…` (⌘ en la Mac, nunca Ctrl) y la prueba del registro lo
  exige.
- **Ayuda:** una entrada nueva, `replaceProject`, en `src/help/entries.ts`, sección `find`, con `keys: { search:
  'search' }` y sus textos en `src/i18n/lazy/help.ts` (inglés y castellano): desplegar, la vista previa, una, la
  página o todas, la confirmación, deshacer y lo que no se cambia. La de `findProject` suma una línea ("the arrow
  opens Replace").
- **Tooltips** con `data-tip`, solo lo que el control no dice: la flecha, "Replace in this project"; *Replace*, "Only
  this one"; el de la página, "All in this page"; ×, "Leave out of this replacement".
- Textos del panel en `src/i18n/lazy/search.ts`; el aviso en `src/i18n/shell.ts`.

### 5. Versiones viejas

Nada nuevo en el documento: el reemplazo escribe texto, con marcas que ya existen, en textos que ya existen. Una
versión vieja abre la página igual y no hay nada que pueda borrar. Sin tipo de bloque, sin propiedad, sin migración,
sin subir `min_app_version`. Lo fija una prueba con el esquema publicado (`ui/fixtures/editorSchemaMain.ts`).

### 6. Plan de pruebas

- **El Y.Doc** (`replaceDoc.test.ts`): formato partido, link que se conserva y link entero que se saltea, tarjeta de
  Drive, celdas de tabla, renglones de código, saltos de línea, foto en línea y el borde de una foto borrada, pies y
  nombres, coincidencias pegadas, tildes descompuestas y emojis, *Aa* y *ab*, "ya es igual", reemplazo vacío; deshacer
  idéntico (también rearmado desde los bytes y compactado), dos veces, y después de cambios del otro: adentro, pegado,
  bloque borrado, tipo cambiado, sangrado, juntado.
- **Con el editor real** (jsdom): la página abierta lo muestra en el acto, Ctrl/⌘+Z no lo deshace, las secciones
  colapsadas no se abren, la barra de la página vuelve a contar, los comentarios siguen en su bloque, y la versión
  publicada (el esquema de `main`) abre el resultado sin cambiar nada.
- **Lo que pidió la auditoría:** un error del editor al dibujar el reemplazo (cuenta como escrito, no se reintenta y
  el editor se vuelve a dibujar antes de la próxima tecla); una escritura en IndexedDB que falla (corta la tanda y no
  marca "aplicado"); sin datos de permisos no hay flecha ni reemplazo; otro agrega una coincidencia antes de la elegida
  (se reemplaza la elegida, por sus ids) y una sacada con × que no entra después de sincronizar; una subida y una bajada
  de la misma página mientras se reemplaza (sin trabarse); lo escondido contado en la confirmación y el borrado que lo
  deja afuera; las páginas salteadas no reciben ninguna escritura (ni la guardia ni una reparación).
- **Con `PageDocs` y el servidor falso:** las cinco revisiones de 2.2 (cada una saltea la página), el registro
  antes de escribir y **cortar en cada punto** (antes del registro, entre el registro y la transacción, entre la
  transacción y el guardado, a mitad de las páginas): nada se pierde y deshacer coincide con lo que quedó; sin red
  (pendiente, sube al volver); el servidor que rechaza (rechazados, *Download my unsynced changes* lo trae); el plan
  que cambia mientras se guarda el registro.
- **Al azar con dos dispositivos** (como `collabRandom.test.ts`, por el camino de la app: `PageDocs`, IndexedDB,
  servidor falso, respuestas de subida perdidas): A reemplaza en varias páginas mientras B escribe y borra en ellas;
  suben y bajan en cualquier orden; A deshace. Siempre: ningún carácter de B borrado por A (con lo que borró cada
  transacción de A), los dos iguales al servidor, y si B no hizo nada, todo idéntico a lo de antes. `REPLACE_SEEDS`
  para la grande. Una parte con editores reales (`collabHarness.ts`) y cambios de estructura de B (tipo, sangría,
  juntar), que **mide** cuántas veces se pierde el reemplazo de ese bloque (sección 2.4) y nunca texto.
- **Pantalla** (`projectSearch.test.tsx`, la app de verdad en jsdom): la flecha solo para quien edita, frase con *Aa*
  y *ab*, la vista previa, los motivos, una, la página, todas con confirmación (*Cancel* elegido de entrada), sin red,
  el avance y *Stop*, el aviso con *Undo*, los últimos reemplazos, Enter en el campo que no reemplaza, ⌘K en la Mac.
- **Rendimiento:** 300 y 1000 páginas, con topes con `SHOTDOCS_STRICT_PERF=1`.
- **De punta a punta** (`replace.mjs`, en el repo de pruebas privado, usuario temporal): reemplazar todo, recargar
  (quedó), el segundo dispositivo lo ve, deshacer, una página de solo lectura sin tocar, sin red. A mano: Safari de
  Mac, iPhone (el panel a pantalla completa y los botones a la vista), Firefox.

### 7. Riesgos

1. **Un cambio de estructura del otro en el mismo bloque, a la vez** (tipo, sangría, juntar): el reemplazo de ese
   bloque se puede perder y queda el texto de antes. Es la regla de y-prosemirror que ya documenta
   `Doc_Colaboracion.md`; nunca se pierde texto, y la búsqueda lo vuelve a mostrar.
2. **Texto mezclado** si el otro escribió adentro de la palabra sin verla. Se ve, no se pierde nada.
3. **Deshacer deja algunos sin deshacer** (cambiaron después) y solo existe en el dispositivo donde se hizo. *Show*
   los lista.
4. **Sin red, "completa" es según el último árbol:** se puede reemplazar sobre una página que otro cambió mientras
   tanto. Yjs une como con cualquier edición sin red.
5. **Muchas páginas:** tiempo en el teléfono (sin medir) y una subida por página.
6. **Ctrl/⌘+Z en la página abierta no lo deshace:** puede sorprender (pregunta 3).
7. **El registro crece** con reemplazos enormes (unos 330 bytes por cambio: 10.000 cambios son 3 MB). Hasta 5 por
   proyecto.
8. **Formato:** lo reemplazado toma el del primer carácter (como en la página).
9. **El borde de una foto borrada** no se reemplaza desde el proyecto (raro; se avisa).
10. **Deshacer con el otro a la vez** puede volver a poner algo que el otro borró sin ver el reemplazo, o tomar como
    propio un texto idéntico que el otro escribió (sección 3). Queda texto de más, nunca de menos.
11. **Importar de Coda otra vez** (v0.087): una página que tocó el reemplazo cambió su huella y quedaba como "kept" (no
    se pisaba). No perdía nada; era lo esperado para una página editada. Desde v0.211 ese estado no existe: al seguir,
    una página ya escrita no se vuelve a escribir (`Doc_Importar_Coda.md`, "Si se corta: seguir donde quedó").

### 8. Entregas

1. **El núcleo, sin pantalla:** `replaceDoc.ts` (plan, escribir, deshacer), `docs.edit` (con el candado y por
   `applyRendering`), `docs.isSaved`, el registro en `meta`, `projectReplace.ts` (sin React, como
   `projectIndex.ts`: las revisiones, de a una página, avance, *Stop*, cortes) y todas sus pruebas, también las al azar. Auditoría independiente contra la regla de no perder datos.
2. **La pantalla:** la flecha y el renglón en `ProjectSearch.tsx`, frase con *Aa* y *ab*, la vista previa, una, la
   página y todas con confirmación, el aviso con acción, los últimos reemplazos, la ayuda, los textos y las pruebas de
   pantalla y de punta a punta. Su auditoría.
3. **Después:** reemplazar en los títulos (si Lega dice que sí), en pies y nombres, *Conservar mayúsculas*, el borde
   de una foto borrada.

### 9. Preguntas para Lega (decididas el 2026-10-01, con la recomendación)

Lega delegó la decisión: quedaron las cuatro como se recomendó. Títulos, no en esta entrega; sin red, sí, con el aviso;
⌘Z (Ctrl+Z) no deshace el reemplazo del proyecto; lo escondido se reemplaza con la cuenta en la confirmación, y borrarlo
solo con la casilla.

1. **¿Los títulos de las páginas también se reemplazan?** Recomendación: **no en la primera entrega.** El título va
   por otro camino (la cola del árbol, "gana el último"), no por el documento, y no entraría en el mismo deshacer.
   Se muestran con *Page titles don't change*; se suma después con su propio deshacer si hace falta.
2. **¿Se puede reemplazar todo sin red?** Recomendación: **sí**, en las páginas completas según lo último que se
   bajó, con la línea de aviso en la confirmación. Es lo mismo que editar sin red, que la app ya deja; no se pierde
   nada (Yjs une al volver).
3. **¿Ctrl/⌘+Z en una página abierta tendría que deshacer el reemplazo del proyecto?** Recomendación: **no**: solo
   *Undo* del aviso y del panel. Un Ctrl/⌘+Z que cambia cincuenta páginas sin avisar sorprende más que uno que no lo
   hace, y mezclarlo con la pila de la página complica los dos deshacer.
4. **¿Lo escondido en secciones colapsadas también se cambia desde el proyecto?** (La decisión 2 era para la página,
   donde la barra lo cuenta.) Recomendación: **cambiar sí, con la cuenta en la confirmación** ("6 are in collapsed
   sections"); **borrar (reemplazo vacío) no, salvo que se marque** *Also delete the 6 in collapsed sections*, para no
   romper la regla de P.11 de que nada escondido se borra sin que se vea.

### Auditoría del diseño (independiente, 2026-10-01)

Un auditor que no escribió el diseño lo contrastó con el código (`docs.ts`, `engine.ts`, `findEditor.ts`,
`collapseEditor.ts`, `access.ts`, el parche de y-prosemirror) y con seis pruebas de ataque sobre el prototipo. El
enfoque se sostiene (escribir en el Y.Doc con un origen propio, el registro antes, deshacer solo lo que sigue igual).
Encontró un bloqueante y cuatro importantes; **todos quedaron incorporados arriba**:

1. **Bloqueante: la escritura no pasaba por `applyRendering`.** Con la página abierta, si el editor tira un error al
   dibujar el cambio, Yjs ya lo aplicó y lo guardó, pero el editor queda con lo de antes y con la próxima tecla lo pisa
   para todos; y quien implemente podría tomar el error como "no se escribió" y reintentar (con "cámara" → "cámara
   roja", dos veces). Probado con el editor real. Ahora la transacción va por `applyRendering`, un error después de
   aplicar cuenta como escrito y dispara `subscribeRenderFailed` (2.3, paso 4).
2. **`docs.flush` no garantiza que quedó guardado:** con la escritura en IndexedDB fallando, vuelve igual. Ahora
   `docs.isSaved(pageId)` y, con un error de escritura, se corta la tanda (2.3, paso 5).
3. **Faltaba `perms.known`:** sin datos de permisos todo da nivel 4, y quien solo ve habría podido reemplazar en todo el
   proyecto (cada página, rechazada). Ahora la flecha y las revisiones lo piden (1 y 2.2).
4. **Cada coincidencia por su número no alcanzaba:** si otro agrega una antes, la número N es otra (y una sacada con ×
   podía terminar reemplazada). Ahora se identifican por los ids de su primer y su último carácter (1 y 2.3).
5. **Lo escondido se cambiaba o se borraba sin que se vea**, y la decisión 2 de Lega era para la página. Ahora la
   confirmación lo cuenta, el borrado lo deja afuera salvo que se marque, y es la pregunta 4.

Menores, también incorporados: revisar antes de abrir lo que no necesita el documento (así una página salteada no
recibe la guardia ni una reparación); la regla del candado (nada adentro que tome el candado de la misma página;
planear y escribir sin `await` en el medio; comparar planes por anclas y no por índices); "no se llegó a aplicar"
distinto de "cambió" al deshacer; esperar o confirmar antes de cambiar de workspace mientras corre (como la importación
de Coda); y lo que deshacer puede hacer con el otro a la vez (volver a poner algo que el otro borró sin ver el
reemplazo, o tomar como propio un texto idéntico que el otro escribió: texto de más, nunca de menos), que corrige la
frase "ningún carácter del otro" (se contaba por id). La auditoría además reprodujo las mediciones del prototipo (300
corridas al azar sin pérdidas; 300 páginas en 1,4 s en su máquina) y revisó `main` hasta v0.087: el reemplazo no toca
el mapa de "colapsado para todos", y una página reemplazada quedaba "kept" al volver a importar de Coda (así hasta
v0.210; desde v0.211 ese estado no existe).

## Cómo quedó (entrega 3, v0.094): reemplazar en todo el proyecto

Implementa "Reemplazar en el proyecto (diseño)" con lo que pidió su auditoría y las cuatro decisiones del 2026-10-01.
Donde esto y el diseño no coinciden, vale esto. Va todo junto (el núcleo y la pantalla), no en dos entregas.

- **`src/search/replaceDoc.ts`** (puro, sin editor): `planReplace` recorre los bloques con la regla de `unitsFromYDoc`
  y da todas las coincidencias en orden (con su número en el bloque, los ids de su primer y último carácter, si está
  escondida y, si no se cambia, por qué: pie, nombre, link entero, borde de una foto borrada, "ya es igual",
  escondida al borrar, sacada de la lista) y los cambios (las pegadas juntas). `applyPlan` escribe `delete` + `insert`
  de atrás para adelante. `planUndo` mira cada cambio del registro entre sus anclas (`undone`, `changed` o
  `notApplied`: el registro dice algo que nunca se escribió) y lo escribe. `hiddenBlocks` calcula lo escondido como
  `analyze` de collapse.ts pero sobre el Y.Doc: lo tuyo (`collapse:<página>` en `meta`, leído sin tocarlo) y, si no,
  el mapa de "colapsado para todos".
- **`src/search/projectReplace.ts`** (`ProjectReplace`, uno por instancia de servicios): `blockOf` (lo que se revisa
  antes de abrir: árbol y proyecto, papelera, `perms.known`, edición, completa, `unreadable`, `rejected`), `prepare`
  (las cuentas de la confirmación; con red, antes sincroniza hasta 10 s), `run` (de a una página: `docs.edit` con el
  candado, la página que esta versión no puede mostrar o con el documento viejo se saltea, el registro guardado antes,
  el plan otra vez sin esperar nada y comparado por anclas, la transacción por `docs.applyLocal`, y `flush` +
  `isSaved`: si no quedó en el dispositivo se corta todo), `undo`, `list` (los últimos del proyecto; uno que quedó
  "corriendo" sale como cortado) y `stop`. El registro: `replace:<op>` y `replace:<op>:<página>` en `meta`, los últimos
  5 por proyecto; deshecho del todo, se borra.
- **`src/sync/docs.ts`:** `ORIGIN_REPLACE`, `edit(pageId, fn)` (abre, corre `fn` con el candado de la página, cierra),
  `applyLocal` (una edición local por `applyRendering`: si el editor abierto falla al dibujarla, cuenta como escrita y
  se avisa para volver a dibujarlo), `isSaved(pageId)` y `stateOf(pageId)`.
- **`src/search/projectIndex.ts`:** `phrase(proyecto, frase, opciones)`, la lista de cambios: cada coincidencia con su
  bloque, su número en el bloque (pies y nombres incluidos, como la barra) y el texto alrededor. Los títulos no.
- **La pantalla** (`src/ui/ProjectReplace.tsx`, en la parte del panel; `src/ui/replaceUi.ts`, siempre cargado, con el
  motor y lo que recuerda el panel en la sesión): la flecha a la izquierda del campo de Ctrl/⌘+K solo con
  `perms.known` y alguna página que se pueda editar; desplegada, el renglón (campo *Replace*, *Aa*, *ab*, *Replace all
  (N)*), la lista por página (título, camino, cantidad, el motivo si no se toca, *Replace in page*, ×) y cada
  coincidencia (lo de antes tachado y lo nuevo al lado; *Replace* y × al pasar el mouse o con el foco, siempre en
  pantallas táctiles; tocarla va a la coincidencia con *Aa* y *ab*). Una y la página, sin confirmación; *Replace all*
  sincroniza, muestra la confirmación (*Cancel* elegido de entrada; Esc la cierra sin cerrar el panel; cuántas en
  cuántas páginas, cuántas escondidas, lo que no cambia, sin red, y con el reemplazo vacío la casilla *Also delete the
  N in collapsed sections*), el avance con *Stop* y el aviso con *Undo* (`notify` suma un botón opcional; queda 15 s).
  Abajo del renglón, los últimos reemplazos con *Undo* (y *Undo the rest* si quedó algo). Enter en el campo del
  reemplazo no hace nada. Sacar una coincidencia de la lista la identifica por sus caracteres en el documento de ese
  momento, y una página sacada sale entera; las dos valen hasta cambiar lo buscado o las opciones.
- **Cerrar la app o cambiar de workspace con un reemplazo corriendo** pide confirmación (`beforeunload` en
  Workspace.tsx y `useLeaveGuard`, como la importación de Coda).
- **Ayuda:** la entrada `replaceProject` (sección *Find*, en los dos idiomas, con `{search}` y `{undo}` del registro:
  ⌘ en la Mac); `findProject` suma la línea de la flecha. Sin atajos nuevos (decisión 8): la confirmación usa Esc, que ya
  es `listClose` (sumado `ProjectReplace.tsx` en `shortcutSources.ts`).
- Sin tipo de bloque ni propiedad, sin migración, sin subir `min_app_version`.

**Pruebas (2154 en total con `main` hasta v0.093 y los arreglos de las auditorías, 2151 que corren):**

- `src/search/replaceDoc.test.ts` (15): formato partido, link, salto de línea, celdas de tabla, código, la cuenta igual a
  la del índice, lo que se saltea, fotos en línea, pegadas, *Aa* y *ab*, "solo esta" por sus ids aunque otro agregue una
  antes, lo escondido (lo tuyo, para todos, el corte por nivel, la casilla al borrar), deshacer con otro (adentro,
  pegado, el vecino borrado de un borrado, el bloque rehecho) y **al azar** (`REPLACE_SEEDS`, 300 por defecto; medido
  con 2000: ningún carácter del otro borrado y, sin cambios del otro, idéntico).
- `src/search/projectReplace.test.ts` (17), con `PageDocs`, IndexedDB y el servidor de prueba: reemplazar, subir y
  deshacer; el registro después de cerrar la app; lo cortado; los últimos 5; otro dispositivo que cambió una; permisos
  desconocidos (la página no recibe ninguna escritura, ni la guardia); cada motivo para saltear una página; *Stop*; el
  guardado que falla corta todo; el registro que no se puede guardar; el editor que escribe mientras se guarda el
  registro; el editor que falla al dibujar (cuenta como escrito, no se repite, se vuelve a dibujar); la pila de
  deshacer de la página que no lo ve; lo escondido; sin red; **300 páginas** (2,2 s reemplazar y 1,1 s deshacer en esta
  PC; topes en segundos con `SHOTDOCS_STRICT_PERF`, y siempre contra lo que tarda armar el plan en la misma corrida); y **al azar con dos dispositivos** (`REPLACE_RANDOM`, 8 por defecto; 40 sin
  fallas): lo que escribe el otro siempre está, los dos y un dispositivo nuevo terminan iguales, y sin cambios del otro
  todo queda como antes.
- `src/ui/projectReplace.test.tsx` (5, la app de verdad en jsdom): sin permisos conocidos no hay flecha; la vista previa,
  la confirmación con *Cancel* elegido y Esc, la página abierta que recibe el cambio con su sección colapsada cerrada,
  *Undo* en el aviso; una y dejar otra afuera; borrar con la casilla; los últimos con *Undo*.
- `src/ui/replaceCompat.test.ts`: la versión publicada (el esquema de `main`) abre la página reemplazada y la deshecha
  sin bloquearla, la muestra bien y abrirla no escribe nada.
- **Cada protección falla sin ella** (probado sacándola, una por una): `applyLocal`, `isSaved`, volver a planear,
  `perms.known`, lo desconocido, juntar las pegadas, los vecinos de un borrado, el link entero, las escondidas al
  borrar y "entre las anclas está lo que se puso".
- **Recorrido en Chromium** (un arnés local sin login: la app de verdad sobre el servidor en memoria; tres páginas, una
  abierta con una sección colapsada; en la computadora y a 390 px): 40 de 40. La flecha, la vista previa, la
  confirmación (cuántas, las escondidas, *Cancel* elegido), el aviso con *Undo*, lo escondido y el formato partido
  reemplazados, el link conservado, la sección que sigue colapsada, el editor abierto al día, Ctrl+Z que no lo deshace,
  un dispositivo nuevo que baja lo reemplazado, *Undo* desde los últimos (todo como antes, con el formato partido), sin
  red (el aviso en la confirmación, pendiente, y sube al volver), sin scroll de costado y sin errores en la consola.

**Queda para después:** reemplazar en los títulos, en pies y nombres, *Conservar mayúsculas* y el borde de una foto
borrada; la lista como `tree` para lectores de pantalla (hoy son botones); probar a mano en Safari de Mac, el iPhone y
Firefox, y con la base real.

### Lo que pidió la auditoría de la implementación (independiente, 2026-10-01)

Veredicto: "se puede publicar con cambios"; en ninguna de sus pruebas (unas 6.000 corridas al azar, mutantes, ataques y
dos recorridos en Chromium) se perdió texto de nadie. Arreglado todo lo que encontró:

1. **Las condiciones de cada página se vuelven a mirar adentro del candado**, justo antes de escribir, y también al
   deshacer (`blockOf` no toma el candado: es un `db.get`). Antes solo se miraban antes de abrir, y mientras el
   reemplazo esperaba el candado podía llegar una bajada ilegible, un rechazo del servidor o un permiso menos.
2. **El que corre no sale entre los últimos** (mostraba "Last" con las cuentas a medias): aparece al terminar. La prueba
   de pantalla que fallaba de a ratos espera el aviso antes de leer.
3. **Pruebas nuevas para la ×** (Replace all no toca lo sacado de la lista) y para la página abierta con el documento
   viejo. Cada una falla sin su protección (probado sacándola), igual que las de los puntos 1, 2, 5 y 7.
4. **Cerrar sesión** (el menú de la cuenta, la pantalla sin proyectos y la de "sacado") avisa y espera con un reemplazo
   corriendo (`replaceBlocksLeaving`), como ya hacían cerrar la pestaña y cambiar de workspace.
5. **Los últimos para deshacer:** un reemplazo que no escribió nada no se guarda; se poda al final y solo si se escribió
   algo; y se guardan los últimos 5 *Replace all* aparte de los últimos 5 sueltos (una coincidencia o una página,
   `scope: 'some'`): los sueltos no le sacan el *Undo* a un *Replace all* grande.
6. **Con el panel abierto, más rápido que antes pero no igual:** mientras corre, la lista no se vuelve a buscar ni revisa
   las páginas con cada página escrita (se congela y se recalcula al terminar). Medido por la re-verificación (203
   páginas en Chromium): con el panel abierto 6,8 s y 5,9 s, cerrado 3,8 s y 3,5 s, **1,7 veces más lento** (antes, 3
   veces); lo que queda es dibujar el avance en el panel. Con el panel cerrado, el avance con *Stop* se ve abajo,
   encima del aviso (`ReplaceProgressHost` en Workspace.tsx).
7. **D12, la ñ es otra letra:** `normalize` saca las marcas combinadas menos la tilde de la ñ (también la de una ñ
   descompuesta, n + U+0303, como pega macOS), y una coincidencia no puede terminar entre la n y su tilde ("an" no es el
   principio de "año"). Vale para las dos lupas y para reemplazar. La ayuda de reemplazar lo dice.
8. Menores: *Replace* de una sola cambia también una escondida (la eligió en la lista); si no cambió nada, el aviso dice
   por qué (un link entero, una foto borrada, ya era igual, escondida); sin el tooltip de *Replace in page*, que repetía
   el botón. Donde decía "idéntico" al deshacer, vale **igual en texto y formato**: en 5 de 750 corridas un link quedó en
   dos marcas iguales seguidas (Yjs compara los atributos de objeto por referencia), que el editor muestra igual.

**Re-verificación (2026-10-01): "se puede publicar".** Sumado después: cada coincidencia escondida en una sección
colapsada lleva en su renglón "in a collapsed section" (`engine.hiddenOf`, la misma cuenta que la confirmación) y el
aviso dice cuántas de las cambiadas estaban escondidas (también al reemplazar una sola con el reemplazo vacío); los
números del avance con `tabular-nums` (*Stop* no se corre); y la prueba de "an" contra una ñ descompuesta.

## Abrir al buscar (D11, cambiada por Lega el 2026-10-02; v0.130)

**Lo que decidió Lega.** Reemplazar texto escondido en secciones colapsadas: **A** (se reemplaza, como ya estaba) **y
además**, al buscar, **las secciones colapsadas se abren** para mostrar lo encontrado, en la barra de la página y en la
búsqueda del proyecto. Antes solo se abría la sección de la coincidencia actual, al ir a ella, y se quedaba abierta.

**Cómo quedó** (`syncSearchOpen` en `collapseEditor.ts`; lo llaman `setFind`, el recálculo de `findEditor.ts` y
`clearFind` / `closeFind` por los ganchos de `FindCollapseHooks`):

- **Al buscar**, cada vez que cambian las coincidencias (se escribe, una opción, otra persona cambia la página), se
  abren, de afuera hacia adentro, los títulos que esconden alguna; las que dejan de tener coincidencias vuelven a
  cerrarse. La barra dice cuántas abrió ("1 collapsed section opened for the search"). Con 0 secciones colapsadas no
  hace nada. Las **listas plegables** (`toggleListItem`) siguen como antes (solo se abre la de la coincidencia actual;
  la barra cuenta las cerradas: "in closed toggle lists"): no son secciones. Las escondidas en secciones que la persona
  cerró a mano durante la búsqueda (o que otro colapsó para todos) se cuentan aparte: "in collapsed sections". El aviso de
  las abiertas ("N collapsed sections opened for the search") se calcula al dibujar, así que después de *Collapse all*,
  *Expand all*, un triángulo o un Shift+click dice lo cierto (las que pasaron a ser de la persona ya no cuentan).
- **Lo que pasa a ser de la persona se guarda como suyo** (auditoría, O2 y O3): un Shift+click sobre una sección que abrió la
  búsqueda deja sin registro tuyo (como siempre), no se restaura el viejo; y una sección que queda abierta por el cursor
  se guarda abierta al cerrar la búsqueda, no vuelve colapsada al reabrir la página.
- **Solo la vista, solo en este dispositivo.** Abrir va por lo mismo que "abrir para vos" (`records` de P.11): nunca
  se escribe el mapa de "para todos" (un título colapsado para todos se abre con un registro tuyo, y al terminar vuelve a
  quedar sin él) ni el contenido (la prueba cuenta los updates del Y.Doc: 0). Lo abierto por la búsqueda **no se guarda
  en el dispositivo**: `persistable` devuelve lo guardable sin eso (si la ventana se cierra a la mitad, la página abre
  como estaba).
- **Al terminar la búsqueda** (la × o Esc, el campo vacío, cerrar la página) las secciones que abrió **se vuelven a
  colapsar**, salvo (1) lo que la persona **tocó** (el triángulo, *Collapse all*: cualquier cambio de lo colapsado desde el
  último paso es suyo) y (2) la sección donde está la **selección**: Esc deja elegida la coincidencia actual (VS Code),
  así que su sección queda abierta, ya como de la persona. Lo mismo vale mientras se busca: una sección con el cursor
  adentro no se cierra sola (se puede escribir ahí).
- **Lo que la persona cierra durante la búsqueda no se reabre solo** al cambiar lo buscado, pero **ir a una coincidencia**
  (Enter, o la actual al escribir) la muestra siempre, aunque la hubiera cerrado: nunca se salta a algo que no se ve.
- **Desde la búsqueda del proyecto** es lo mismo: abrir un resultado deja la barra de la página con ese texto, que abre
  las secciones con coincidencias (entre ellas la del resultado) y centra el resultado. Antes la sección quedaba abierta
  para siempre; ahora vuelve a colapsarse al cerrar la barra (salvo la de la coincidencia elegida).
- **Reemplazar** no cambia: las coincidencias de las secciones abiertas se reemplazan como las demás (y las de la
  búsqueda del proyecto siguen con su casilla *Also delete the N in collapsed sections*). Después de *Replace all* ya no
  hay coincidencias, y al volver a buscar (150 ms) las secciones vuelven a cerrarse. Deshacer o rehacer un reemplazo no
  abre nada por sí mismo, pero al volver las coincidencias la búsqueda vuelve a abrir las secciones que las tienen (el *Undo*
  del aviso de *Replace all* las reabre).

**Pruebas:** `collapseFind.test.ts` (12: abrir solo las que tienen coincidencias, cerrar al terminar, cambiar lo
buscado, Esc con la selección adentro y afuera, lo tocado, lo cerrado y reabierto con Enter, el cursor adentro, que no
se escribe nada —ni el Y.Doc ni "para todos" ni el dispositivo—, y que sin secciones colapsadas no pasa nada),
`projectSearch.test.tsx` (la barra avisa y lo guardado sigue colapsado) y un recorrido en Chromium (16 pasos) sobre la
app con el servidor falso. No toca el documento ni su esquema: no hace falta subir `min_app_version`.

## Escenas y locaciones primero (relaciones en vivo, E9, v0.242)

Buscar una escena es el primer gesto del pedido de las relaciones (C7, O1), y la lupa no la encontraba: `101-074` no
daba nada (el texto dice `101_074`) y `101_074` traía antes una ficha que la escena. Ahora, con algo escrito, el panel
muestra arriba de los proyectos y de las páginas el grupo **Scenes and locations** (`findEntities` de
`src/relations/sceneSearch.ts`, con la foto del índice de relaciones: solo lo que la persona ve):

- **Escenas por cualquier forma de su número**, con el mismo lector que el texto (lo escrito se lee como un título):
  `101_074`, `101-074`, `1074`, `5027b`, `H1067`, `1033B+C`; «Escena 27» o «27» en el episodio de la página abierta y,
  si no hay o no existe ahí, en todos (el de la página primero); una escena que existe solo con letra
  (`101_069A`) la encuentra el número sin letra. El título de una escena no la pone en el grupo: ya sale en *Pages*.
- **Locaciones** por nombre o alias, o por el principio del nombre o de una de sus palabras, desde 3 letras (`cempr`,
  `ala`; con «la» subía media lista de locaciones).
- **Un número que no existe**, solo si alguna página lo nombra: lleva a *Map › Pending*. Para quien ve una parte del
  proyecto dice «Not in the pages you can see», nunca que no existe (D401).
- `105 027` (con un espacio) también es `105_027`.

Cada fila muestra el número (o el nombre) en una ficha, el título de la escena y «Scene · Episode 105» / «Location».
Enter abre la primera (la entidad, si hay); con una entidad no se ofrece «New project». La búsqueda de texto, los
fragmentos, las anotaciones y reemplazar no cambian (sus pruebas siguen iguales). Un número suelto de 4 cifras se lee
como la forma compacta (`2025` es la escena `102_025` si existe, D497): las páginas que dicen «2025» siguen abajo.
Pruebas: `src/relations/sceneSearch.test.ts` (las formas, el orden, un largo, lo que no es un número) y
`src/relations/mapView.test.tsx` (la app montada: `105_027`, `105-027`, `5027`, `5027b`, «Escena 29», `cempr`, Enter, el
texto que sigue, un pendiente que lleva al mapa). Detalle y decisiones: `Doc_Relaciones.md`, sección 12.
