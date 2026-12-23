# Atrás y adelante, tabs y pestañas (v0.259, v0.300)

Pedido de Lega (2026-10-17): botones ‹ › para volver a las páginas anteriores y, después de volver, ir otra vez a las
siguientes. En la app instalada (escritorio y iPhone) no hay botones del navegador. Decisiones D738 a D743
([Doc_Decisiones.md](Doc_Decisiones.md)).

## Qué ve el usuario

- ‹ y › en la barra de arriba, a la izquierda del breadcrumb, como en un navegador o en Notion (`src/ui/NavButtons.tsx`).
  En el teléfono van después del botón de menú. También en la página de práctica (`PracticeView.tsx`).
- Apagados (deshabilitados) cuando no hay a dónde ir **sin salir de la app**.
- Atajos (`src/ui/shortcuts.ts`, `navBack` y `navForward`): **Alt+←** y **Alt+→** en Windows y Linux; **⌘[** y **⌘]**
  en la Mac. Tooltip «**atajo**: back / forward» (D226); en táctil, sin tooltip.
- Entrada de la ayuda `navButtons` (sección *Pages*).

## Cómo sabe la app si hay atrás o adelante (`src/navHistory.ts`)

El navegador no dice si la entrada de atrás es de la app o del sitio de antes. La app lleva su registro:

- `installNavHistory()` (en `main.tsx`, antes de cualquier `replaceState`) envuelve `history.pushState` y
  `history.replaceState`. Cada entrada lleva en su `state` la marca `sdNav = { s, i }`: el tramo y la posición. Un
  `replaceState(null, …)` conserva la marca; un `state` propio (el del carrete) se conserva entero.
- **Tramo:** empieza cada vez que la app arranca en una entrada sin marca (un link de afuera, una dirección escrita).
  Atrás vale con `i > 0`: la entrada de atrás es la `i - 1` del mismo tramo. Adelante vale con `i < max`.
- `max` y la posición de ahora van a `sessionStorage` (`shotdocs.navHistory`, por pestaña). Al **recargar** se
  conservan atrás y adelante. Al volver con atrás a un documento del tramo después de salir a otro sitio, adelante
  llega solo hasta donde se salió. Un tramo viejo, o una página restaurada de la caché del navegador, deja adelante
  apagado: ante la duda, apagado.
- Un link con `#` dentro de la página suma una posición, como un `pushState`.
- **Capas:** el carrete y «Show me» de la recorrida suman una entrada con `overlayState(…)`. Atrás de la barra las
  cierra igual que el del navegador; al volver de una, lo de adelante se olvida (› no reabre un carrete cerrado).
  Durante «Show me» el bloqueador de la recorrida tapa la barra: `src/tutorial/ShowMeBack.tsx` pone una copia del ‹
  encima, en el mismo lugar, que llama a `goBack` y termina el paso al volver a la página. Solo si el ‹ de verdad se
  vería ahí: no con el cajón abierto ni si su lugar se cruza con el globito o la barra lateral. Se vuelve a medir con
  `ResizeObserver` (barra y globito), al cambiar la ventana, al terminar una transición (el cajón) y en cada dibujo
  del paso. Recorridos los 18 «Show me» de la ayuda a 375 y 1440 px: la copia nunca pisa el globito ni el cajón.
- Después de un atrás o adelante, otro no se acepta hasta que llegó su vuelta y pasaron 500 ms desde el click (D742):
  un doble click va una sola página.

## Esc vuelve a la tabla (v0.309, D822)

- Una página abierta desde una fila de una tabla (la de Escenas o Locaciones, `FolderIndex.tsx`; *Shots*,
  `ShotsView.tsx`; las tablas del *Panorama*, `PageLink` de `MapView.tsx`) vuelve a la tabla con **Esc**.
- La tabla llama a `nextFromTable()` (`src/router.ts`) antes de navegar; el próximo `navigate` (en 3 s) guarda la tabla
  en un mapa por la marca `sdNav` de la entrada nueva. No va en el `state`: los `replaceState(null, …)` que limpian la
  dirección lo borrarían; la marca `sdNav`, en cambio, se conserva. Un `navigate(…, true)` (una ficha que se redirige a
  su plano, D785) la conserva; una página nueva sin tabla la borra. Vive en memoria, por pestaña: después de recargar, o
  cuando la app instalada rearma el historial (`rebuildHistory`), Esc ya no vuelve. No hace nada indebido.
- `listenBackToTable()` (`src/ui/tableReturn.ts`, montado en `PageView.tsx`) decide en la **fase de captura** de
  `window` (`escTableTarget`), antes que nadie: muchos menús y diálogos se cierran con Esc desde `document` sin frenar el
  evento y React los saca de la página en una microtarea que corre antes de la burbuja de `window`; mirado ahí, Esc
  cerraría el menú y además volvería (auditoría de v0.309). Actúa en burbuja con lo decidido. No hace nada con la
  tecla mantenida, con otra tecla además de Esc, con el Esc de un IME (`isComposing`, `keyCode 229`), con algo visible
  encima (diálogo, menú, lista, carrete, comentarios, el adelanto de un subrayado, la pregunta de salir del recorrido)
  ni con el foco en un campo de texto que no sea el título (el título se guarda igual al salir de la página). En el
  texto de la página, un solo Esc vuelve: BlockNote lo usa para soltar el foco (y lo frena), y eso no cuenta. El
  recorrido usa la misma decisión (`TourLayer.tsx`).
- Vuelve con atrás (la entrada anterior es la tabla); si no (el documento de práctica tiene una sola entrada), abre la
  tabla. Atajo `backToTable` del registro; en la ayuda, la entrada `scenesPage`.

## Atajos y el editor

- Ni BlockNote ni Tiptap usan ⌘[ / ⌘] ni Alt+← / Alt+→ (lo revisa `shortcuts.test.ts` contra el editor real). ⌘← y
  ⌘→ no se usan: en la Mac mueven el cursor al principio y al final del renglón.
- El atajo se escucha en `window`, en burbuja: lo que ya tomó otro (el carrete mueve de foto con ←, el anotador usa
  ⌘[ para el grosor) no llega. Con una capa abierta (`aria-modal`, el carrete, un `dialog`) no actúa.
- Sin a dónde ir dentro de la app, el atajo no se frena: el navegador hace lo suyo, como antes.
- La tecla mantenida va una sola página: las repeticiones (`repeat`) se frenan siempre y no navegan.

## Tabs (v0.300, D811)

Solo en la app instalada (`isStandalone()`) y fuera del teléfono (más de 760 px): en un navegador, Ctrl/⌘+T, W y Tab son
del navegador y la página no los recibe; ahí se usan sus pestañas (sección siguiente). En una ventana de app instalada
(Chrome, Edge) esas teclas sí llegan a la página.

- **Qué ve el usuario** (`src/ui/TabStrip.tsx`): la barra de tabs arriba de la columna de la página, afuera de lo que se
  desplaza (`.main-col`, que sin tabs es `display: contents` y no cambia nada). Aparece recién con dos tabs. Ctrl/⌘+T
  abre un tab con la página que se ve; Ctrl/⌘+click o la rueda en una fila del árbol o en un link de la app, y *Open in
  new tab* del menú de página, abren de fondo; Ctrl/⌘+W cierra el de ahora (con uno solo hace lo de siempre: cerrar la
  ventana); Ctrl+Tab / Ctrl+Shift+Tab pasan (⌘⇧] / ⌘⇧[ en la Mac). La rueda sobre un tab lo cierra. Hasta 20 tabs.
- **Un tab por vez** (`src/ui/tabs.ts`): el de ahora es la dirección de la ventana y todo lo demás de la app sigue
  leyendo la ruta como siempre. Los otros son solo `{ history, project, scroll }`.
- **Atrás y adelante por tab:** `navHistory.ts` guarda la dirección de cada posición del tramo (`paths`, también en
  `sessionStorage`; una capa queda sin dirección). Al dejar un tab se guarda `historyStack()` (hasta 20 posiciones); al
  volver, `rebuildHistory()` vuelve al principio del tramo **de este documento** (`docStart`: después de recargar, las
  entradas de antes son de la carga anterior y volver a ellas recargaría la app) y arma ahí las entradas del tab en un
  tramo nuevo, mientras `holdRoute()` del router deja la ruta quieta (las vueltas de en el medio no abren páginas). Así
  los botones, los atajos y los botones del mouse recorren solo ese tab. Con una sola entrada se empuja una copia y se
  vuelve, para cortar lo de adelante del tab anterior. Safari no acepta más de 100 cambios del historial en 30 s:
  pasados 80, el tab vuelve con su página nada más.
- **Proyecto:** el inicio, el mapa y la papelera muestran el proyecto elegido; un tab que estaba ahí lo vuelve a elegir
  (`storeProject`). **Desplazamiento:** vuelve cuando el editor ya está armado (hasta 2 s; un gesto lo corta).
- **Se recuerdan** (`shotdocs.tabs.<base local>`, por workspace y cuenta) en `sessionStorage` (los de esta ventana: con
  dos ventanas de la app, cada una vuelve con los suyos al recargar o al salir de la pausa) y en `localStorage` (los de
  la última ventana usada: los que vuelven al abrir la app). Al abrir, el tab de ahora es el que tiene la dirección de la
  ventana; si ninguno la tiene (se llegó con un link), va uno nuevo al principio.
- Un link a otro workspace o con la autoridad de un link público no se abre en un tab (`appPath`): se abre como siempre.

## El selector de proyectos (tabla en la v0.329, D850; dos líneas en la v0.333, D853)

Pedido de Lega (2026-11-08): el selector tenía «poco cariño». Auditado contra la captura (siete íconos casi iguales por
renglón, la estrella que saltaba de lugar, el dato cortado en «editad…», tres bordes izquierdos, un pie de siete renglones
iguales que mezclaba tres trabajos), se hicieron tres propuestas y Lega eligió la **C, la tabla**. Esto reemplaza lo que
dicen más abajo y en `Doc_Proyectos_Borrar.md` sobre los íconos del renglón.

- **Dos líneas, sin columnas (v0.333, D853, pedido de Lega 2026-11-09):** la tabla ocupaba mucho ancho con tres columnas
  de números. Ahora cada renglón lleva el nombre arriba (con «Open» y la marca de sin conexión) y, abajo, en letra chica,
  la línea de datos de siempre: «páginas · peso · editado …» (`.project-meta`; en los archivados, «archivado …»), igual
  que en el teléfono. Sin títulos de columnas. El peso sale solo si se ve (`canSeeFileTrash`) y nunca «0 KB». Cada renglón
  se lee entero para un lector de pantalla (`aria-label` con nombre, datos y «Open»).
- **Medidas:** la lista mide 400 px en el escritorio (`.project-list-menu`, `PROJECT_LIST_WIDTH`); la papelera y *Files by size* siguen en 520
  (`PROJECT_MENU_WIDTH`, filtro, miniatura y *Restore*), y el color y el nombre en 340. La lista se recorre sola
  (`.project-scroll`): el buscador y el pie se quedan.
- **El renglón abierto** lleva su propio fondo (`--project-current`), que el hover y las flechas no pisan.
- **Estrella y ⋯ en lugar fijo:** una columna de 28 + 28 px a la derecha de todos los renglones. La estrella de un favorito
  queda siempre a la vista y en la misma columna; los demás la muestran con el mouse encima, el foco o las flechas. El ⋯
  igual, y siempre en el teléfono. Si la persona no tiene nada para el ⋯, su lugar queda vacío (nada se corre).
- **El ⋯ abre un menú flotante con texto** (`PopMenu`, dentro del selector y fijo a la ventana, así tocarlo no cuenta como
  tocar afuera), en tres grupos (orden de Lega, v0.333): *Available offline…*, *Color…* (con la muestra a la derecha) y
  *Rename…*; *Share…*, *Share scenes…* y *Export project…*; *Archive* / *Unarchive* y *Delete…* (rojo, al final). Las
  mismas condiciones y permisos de siempre (compartir, como antes en el pie: `canShareProject`, y escenas con la base en la
  31 y `canShareScenes`; también en un archivado, como antes); lo apagado trae su motivo en el tooltip (`data-tip`). Escape
  lo cierra sin cerrar el selector y el foco vuelve al ⋯; tocar afuera, desplazar la lista, cambiar el ancho de la ventana
  o volver a tocar el ⋯ también; las flechas recorren los renglones (dan la vuelta). Los nombres accesibles de cada entrada
  llevan el proyecto («Share “X”», «Share scenes of “X”», «Archive “X”», «Color of “X”»…). En una pantalla táctil, la
  misma lista (`rowGroups`) se despliega debajo del renglón, con íconos y el motivo de lo apagado a la vista.
- **Arriba, *New*:** el botón de al lado del buscador reúne *New project*, *Import Shot Docs archive* y, para la cuenta de
  Lega, *Import from Coda* (menú flotante). Solo lo ve quien crea proyectos. Escribir un nombre que no existe ofrece
  *Create “nombre”* (o Enter), en el lugar de lo que decía el viejo renglón del pie.
- **Abajo, una barra hundida:** *Files by size* (si algún proyecto muestra un peso) y *Trash*, a la derecha. *Share* estuvo a
  la izquierda hasta la v0.332; desde la v0.333 está en el ⋯ de cada proyecto. *Archived projects (N)* y los workspaces (`WorkspaceSection`) siguen al final de la lista,
  con sus íconos en la misma columna que los puntos de los proyectos.
- **Un solo borde izquierdo:** el ícono de buscar, el punto de cada proyecto y los íconos de abajo comparten una columna
  de 16 px a 12 px del borde; los textos arrancan a 36 px.
- **Íconos que quedan** (se entienden más rápido que su texto): buscar, estrella, ⋯, +, flechas de desplegar y, en el pie,
  *Files by size* y *Trash*. Lo demás pasó a texto.
- **Pruebas:** `src/ui/projectTable.test.tsx` y los tests del selector ya existentes, que piden las acciones con
  `src/test/projectRows.ts` (abre el ⋯ o el *New* antes de buscar). Arnés visual: `src/dev/barra-lateral.html?proyectos`.

## Proyectos favoritos (v0.327; sincronizados desde la v0.328)

Pedido de Lega (2026-11-06): una estrella en cada renglón del selector de proyectos para marcarlo como favorito; los
favoritos se listan antes que los demás.

- **Dónde se ve:** la estrella (`project-star`, `src/ui/ProjectSwitcher.tsx`) va entre el nombre y el ⋯ del
  renglón (desde la v0.329, en su lugar fijo). En un favorito está llena, con el color de acento, y siempre a la vista; en
  los demás aparece vacía como el ⋯ (mouse, foco o renglón de las flechas). En el teléfono, siempre (fuera del ⋯: es un toque).
- **El orden:** `favoritesFirst` pone los favoritos primero y deja el orden de siempre dentro de cada grupo. Vale también
  con una búsqueda escrita y en la lista de archivados. Las flechas y Enter siguen el orden que se ve.
- **Dónde se guarda (v0.328, pedido de Lega del mismo día):** en la base, `project_favorites` (una fila por persona y
  proyecto; migración `20261120120000_proyectos_favoritos.sql`, versión 30 de la base). Cada persona ve, marca y
  desmarca solo las suyas, y solo marca un proyecto que ve; una sesión con contraseña y un anónimo no tocan nada. Si se
  borra la fila del proyecto o del usuario, se borran sus filas; *Delete forever* no la borra (pone `purged_at`) y las
  filas quedan sin efecto, como las de un proyecto que la persona dejó de ver. Prueba: `supabase/tests/proyectos_favoritos_permisos.sql`.
- **Cómo viaja:** llega con la lista de proyectos (`fetchProjects` pide `favorites:project_favorites(project_id)`
  embebido; la RLS deja solo las propias) como `ProjectRow.favorite`. Marcar anda sin red: `PageTree.favoriteProject`
  lo deja pendiente en una clave aparte de `meta` (`projectFavoritesPending`, no en la cola del árbol, como el color;
  siempre queda pendiente hasta que el servidor confirma, aunque vuelva al valor de antes, por si otro viaja) y
  `SyncEngine.pushProjectFavorites` lo sube después de los colores. Cuenta en los cambios sin subir. Con una base
  anterior a la 30 (o sin la tabla) espera; un rechazo para siempre (el proyecto ya no está o no se ve) lo descarta.
- **Lo de la v0.327:** esa versión los guardaba solo en el dispositivo (`localStorage`, clave
  `<proyecto elegido del workspace>-favorites`). Al abrir el selector, `adoptDeviceFavorites` los pasa a la base y borra
  la clave; quitar el workspace del dispositivo también la borra.

## Color del proyecto (v0.320, D841)

Cada proyecto tiene un punto de color (`ProjectDot`, `src/ui/ProjectSwitcher.tsx`), que reemplazó al recuadro amarillo con
dos letras: en el selector de proyectos, arriba de la barra lateral, en la búsqueda (⌘K), en la papelera de proyectos y
en cada tab. Los workspaces siguen con sus dos letras (son otra cosa).

- **Dónde se guarda:** `workspaces.color` (`#rrggbb` en minúsculas o `null`; migración
  `20261117120000_proyecto_color.sql`, versión 27 de la base). Lo cambia quien puede renombrar el proyecto (nivel 4, la
  política `workspaces_update` de siempre) y lo leen todos los que ven el proyecto. Con una base anterior a la 27 la app
  no pide la columna y no ofrece la paleta.
- **Sin elegir** (`null`): uno de los ocho colores de fábrica según el id (`defaultProjectColor`,
  `src/ui/projectColor.ts`), el mismo en todos los dispositivos. Elegir justo ese color lo deja sin elegir.
- **Cómo se cambia:** en la lista de proyectos, *Color* en el ⋯ del renglón (desde la v0.329; antes era el ícono de la paleta) abre el
  picker dentro del selector (`ProjectColorPanel`). `PageTree.colorProject` lo deja pendiente en el dispositivo (anda sin
  red) y `SyncEngine.pushProjectColors` lo sube después de los cambios del árbol; llega a los otros dispositivos con la
  lista de proyectos. **No va en la cola del árbol** (`ops`): una versión anterior de la app que encuentra en su cola un
  cambio que no conoce no arranca (`repairQueued` → `fitOp`); va en una clave aparte de `meta`
  (`projectColorsPending`), que una versión vieja ignora (el color sube cuando vuelve una nueva). Cuenta en los cambios
  sin subir. Con una base anterior a la 27 espera; un rechazo para siempre (sin permiso, el proyecto no está) lo descarta.
- **En la papelera de proyectos** el punto sale con el color de fábrica: `trashed_projects()` no trae el color.
- **El picker** (`src/ui/ColorPicker.tsx`) es el de las apps de escritorio de LGA (`LgaColorPickerDialog` de
  `LGA_Base_QT_C_Py`, `docs/Doc_ColorPicker.md`): *Presets* (los ocho de fábrica), *Recent* (los últimos ocho elegidos en
  este dispositivo, `shotdocs.colorRecents`), y *Custom* plegable con el cuadrado de saturación y brillo de 240 × 140,
  las barras de tono, saturación y brillo, el hex que se escribe (se confirma con Enter o al salir; uno roto vuelve al de
  antes) y el reset al color de fábrica. Sin transparencia. Las flechas mueven el cuadrado y las barras (con Shift, de a
  10 %). **Vista previa en vivo:** cada cambio se ve en todos los puntos de ese proyecto (`previewColor`); *OK* lo guarda,
  *Cancel*, Escape o cerrar el selector lo descartan.
- **Tabs:** cada tab lleva el punto de su proyecto (`tabProject`: el de su página o, en el inicio, el mapa y la papelera,
  el que se veía).

## El hover de un tab (v0.320)

El tab es uno solo hasta la cruz: al pasar por encima se pinta entero. Antes el nombre (un `<button>`) sumaba su propio
gris de hover (`button:hover`) al del tab y lo partía en dos; `.app-tab-label:hover` ya no se pinta. La cruz sí se marca
sola (un gris más) cuando el puntero está sobre ella.

## Abrir un proyecto en un tab (v0.320)

En la lista de proyectos, **Ctrl/⌘+click** (o la rueda) sobre un proyecto lo abre en un tab nuevo de fondo, como una
página, y el selector queda abierto para abrir otros. El tab va a la última página que se vio de ese proyecto en el
dispositivo o, si no hay, a su inicio, con ese proyecto elegido (`newTab(path, { background, project })`). En un
navegador (sin tabs) se abre en otra pestaña solo si hay una página a la que ir; si no, el click abre el proyecto acá.

## Varias pestañas del navegador (v0.300, D812)

Escribe una sola pestaña por base local (el lock `lock:<base>` de `services.ts`, de siempre). Lo nuevo es que la que se
usa lo toma sola, por el canal `shotdocs-handoff:<base>`:

1. La pestaña nueva (o la que vuelve a usarse) no consigue el lock: si no es la que se usa (de fondo, o visible sin el
   foco: una ventana al costado que reintenta sola) queda en pausa sin hacer fila; si es, manda `release`
   (`askForHandoff`).
2. La que lo tiene contesta `ack`, pasa a la pantalla de pausa (lo de adentro se desmonta primero), y el efecto de
   arranque se limpia: `shutdown` guarda lo pendiente y suelta el lock. La que pidió lo recibe y arranca.
3. Si la que lo tiene está en algo que no se corta (`blockHandoff` en `Workspace.tsx`: importar, reemplazar en el
   proyecto, subir una carpeta, un comentario a medio escribir) contesta `refuse`: aparece *Take over* como antes.
4. Sin respuesta en 3 s aparece *Take over* (puede estar ocupada, con su `refuse` todavía sin salir); sin respuesta en
   15 s está congelada o colgada y se le saca el lock (`steal`): lo suyo ya está en el dispositivo (docs.ts lo escribe
   al instante). Contestó y no soltó en 15 s: *Take over*. Cortada a mitad del arranque, suelta el lock recién cuando el
   arranque frena; sin proyectos («No projects yet») suelta el lock y deja de contestar.
5. La pestaña en pausa («Open in another tab») retoma sola con el foco, un toque o una tecla, y pide el control de vuelta.

Medido en el servidor de desarrollo (2026-10-27, DEMO): la otra copia tomó el control y mostró su página en ~0,8 s;
volver a la primera, ~0,2 s. Arreglado de paso: después de *Take over* la pestaña quedaba también en la fila del lock y,
al soltarlo, la fila se lo volvía a dar y no lo soltaba nunca (`acquireTabLock`, `inLine`).

## Pruebas

`src/navHistory.test.tsx`: registro, recarga, vuelta desde otro sitio, tramo nuevo, `replaceState`, `#`, doble
click (dos clicks a 150 ms), tecla mantenida, carrete, «Show me», atajos, capas abiertas y los botones.
`src/tutorial/showMeBack.test.tsx`: la copia del ‹ en «Show me» (aparece, cajón abierto, globito encima, vuelve). `src/ui/shortcuts.test.ts`: rótulos por plataforma,
choques por plataforma y las funciones `isNavBackShortcut` / `isNavForwardShortcut`.
`src/ui/tabs.test.tsx`: el historial de cada tab (atrás y adelante recorren solo sus páginas), abrir de fondo, cerrar el
de ahora, el proyecto de un tab que no está en una página, lo guardado que vuelve y lo guardado roto.
`src/handoff.test.ts`: el traspaso entre pestañas (suelta, dice que no, congelada, lenta, respuestas para otra).
