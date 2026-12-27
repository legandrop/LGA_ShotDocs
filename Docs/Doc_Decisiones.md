# Decisiones

Lo que solo Lega decide. Las abiertas siguen con la opción indicada en `Plan_ShotDocs.md` hasta que Lega
diga otra cosa.

## Estado técnico de D-13 y D-18 (v0.206, LF21 parcial)

Dentro de la autorización vigente para que cada workspace conserve su identidad, se implementó el tramo de editor y arranque: anchor propio con clave local sin cambiar el documento, selección normal explícita antes del cliente y guardado local antes de un click del editor hacia otra cuenta. Es un avance técnico parcial de LF21 A; conserva el registro histórico de B y no añade una decisión de Lega ni completa O1/Request access. Clipboard rico, drag, hashes públicos antiguos, importación/exportación completa y aceptación con cuentas/RLS reales y dispositivos físicos siguen en el roadmap.

## Tomadas

- **D-01 · Nombre: LGA Shot Docs** (2026-09-29). Repo `legandrop/LGA_ShotDocs`; se llamaba
  `LGA_VFX_Docs` y se renombró antes del primer commit.
- **D-02 · Backend: Supabase, frontend en Cloudflare (antes Vercel)** (2026-09-29). Lega ya tiene
  cuentas de Aiven y de Neon, pero las dos son solo base de datos: con cualquiera de ellas habría que
  sumar un servicio de login, uno de archivos (los reportes de rodaje llevan muchas fotos) y uno de tiempo
  real. Supabase trae todo junto, aplica los permisos dentro de la base y le pide una sola cuenta a quien
  la autohostee. El frontend arrancó en Vercel y pasó a Cloudflare (D-05).
- **D-03 · Editor visual por bloques** (2026-09-29). Nadie ve Markdown: se usa solo para importar,
  exportar y hacer backups.
- **D-04 · Tiempo real al final** (2026-09-29). El modelo de datos lo contempla desde el principio, pero
  se implementa en la última fase.
- **D-05 · Hosting: Cloudflare** (2026-09-29). El plan Hobby de Vercel es solo para uso no comercial, y
  para usar la app en shows pagos hacía falta Vercel Pro u otro hosting. Lega eligió Cloudflare (Workers
  con archivos estáticos): gratis, con uso comercial y con la misma dirección propia
  (`Plan_Workspaces.md`, sección 9). Hecho en v0.020; Vercel quedó dado de baja.

- **D-10 · Ajustes por rama y por cuenta** (2026-09-29). Lo que depende del contenido se guarda en la
  página y lo heredan las de adentro, salvo que alguna defina lo suyo: el encabezado con los contenedores
  (cuántos niveles, o oculto) y la división de títulos por "|". Lo que depende de la persona se guarda en
  su cuenta y la sigue en todos sus dispositivos: tema (sistema, claro, oscuro), fuente (Default con
  Inter, Editorial con Instrument Serif en títulos), tamaño del texto y ancho de página. Los títulos de
  una lista se dividen solo si ninguno tiene un código (la parte antes del primer "|") de más de 7
  caracteres, para que la columna del código quede alineada; si no, la lista se ve con los títulos
  enteros. El encabezado muestra 2 niveles si nadie lo configuró.

- **D-09 · Registro cerrado, solo por invitación** (2026-09-29). Con el correo propio configurado,
  cualquiera con la dirección de la app podría crearse una cuenta y usar el almacenamiento del proyecto.
  Se cierra el registro: entran solo las cuentas que el dueño invita (desde el panel de Supabase hasta que
  la fase 2 lo haga desde la app). Con equipo e invitados (D-18) el control pasa a la base: el registro se
  abre en Supabase, pero un control previo rechaza todo correo que no esté en la lista de invitaciones del
  workspace. Sigue siendo solo por invitación.
- **D-11 · Correo con Resend y el dominio propio** (2026-09-29). Los mails de login salen por Resend desde
  una dirección del dominio de Lega, con el código de 8 dígitos y el link. Se descartó el SMTP de Gmail
  porque exige verificación en 2 pasos en la cuenta que manda.

- **D-12 · Proyectos** (2026-09-29). Lo que en Coda es un *doc* acá es un **proyecto**: un árbol de
  páginas propio. Son las filas de `workspaces` (cada usuario tiene los que quiera; el primero arranca
  como "My project" y se renombra; el de Lega es "BRISA"). Se cambia de proyecto sin salir de la página,
  con un selector arriba de la barra lateral (la opción A de las que se diseñaron): un click o Ctrl+K (desde
  v0.054, Ctrl/⌘+K abre la búsqueda del proyecto, que también lista los proyectos; ver `Doc_Buscar.md`),
  buscar, flechas y Enter; en el teléfono sube como hoja desde abajo. Crear y renombrar proyectos entra en
  la misma cola que las páginas, así que funciona sin red y un proyecto nuevo sube antes que sus páginas.
  Cada proyecto recuerda su última página abierta. Una página no se mueve entre proyectos. Con equipo
  (D-18) cambia quién los crea: solo el dueño y los admins del workspace, y un usuario nuevo ya no recibe
  "My project".
- **D-13 · Links legibles** (2026-09-29, para la fase 2). Las direcciones de página llevan el título y un
  pedazo del id (`/p/064-platos-apilados-3f9c2a`); el id es lo que cuenta, así que renombrar no rompe
  un link compartido. Con varios workspaces (D-18), el link también tiene que decir de qué workspace es.

- **D-14 · Texto Script (Guion)** (2026-09-29). Un tipo de texto para pegar y escribir guiones: tipografía
  de guion (Courier Prime) y, en mayúsculas, marcas de color de fondo para el lugar (INT, EXT, INT/EXT,
  I/E), el día (DÍA, DAY: amarillo), la noche (NOCHE, NIGHT: azul) y las luces de transición (AMANECER,
  ATARDECER, ANOCHECER, DAWN, DUSK, SUNRISE, SUNSET: naranja). Se elige en el menú "/", en el selector de
  tipo de la barra de formato o con Ctrl+Alt+S; Enter sigue en Script y Enter en una línea vacía sale. En
  la interfaz en inglés se llama "Script" y en castellano va a ser "Guion" (D-16). **No es un tipo de
  bloque nuevo sino un párrafo con `script: true`**: una versión de la app que no lo conoce lo ve como
  párrafo común; si alguien edita esa línea en la versión vieja, la línea vuelve a ser párrafo para todos
  (el texto queda, se pierde solo el estilo). Un tipo de bloque desconocido se borraría del documento
  compartido al abrir la página en esa versión (lo encontró la auditoría) y el borrado llegaría a todos
  los dispositivos.
- **D-15 · Tooltips propios** (2026-09-29). Mismo estilo que las apps LGA en Qt (fondo `#242424`, borde
  `#3a3a3a`, flecha de 16×11 que apunta al control y se da vuelta si no entra, rótulos en negrita
  `#E8E8E8`, 600 ms de espera) y la misma regla: un tooltip nunca repite lo que el control ya dice; va solo
  cuando suma algo (un atajo, una segunda interacción, un título cortado). Nada de tooltips del navegador.
- **D-16 · App en castellano e inglés** (2026-09-29; implementado 2026-09-30, roadmap B.8). La interfaz
  está en los dos idiomas, y también las plantillas (cuando existan) y los tipos de texto (Script/Guion,
  Question/Pregunta). Cómo quedó:
  - **El idioma es una preferencia de la cuenta** (`language: 'en' | 'es'`, en `user_settings`), se elige en
    el menú de la cuenta junto al tema y la fuente y sigue a la persona en todos sus dispositivos. De
    fábrica, castellano si el navegador está en castellano (`es`, `es-AR`…); si no, inglés. Antes de entrar
    (login, bienvenida) se usa el último elegido en el dispositivo o el del navegador.
  - **Versiones viejas de la app:** no conocen la clave y la descartan al leer. Si una versión vieja cambia
    una preferencia, sube el objeto entero sin `language` y la clave se borra de la cuenta; no es grave: los
    dispositivos con la versión nueva siguen con el idioma que tenían (lo que la cuenta no trae no vuelve a
    lo de fábrica, también si la clave falta en la copia local que escribió una pestaña vieja) y uno nuevo
    arranca con el del navegador.
  - **Nada se sube antes de leer la cuenta** en cada sesión: se lee, se fusiona (solo ganan las claves
    cambiadas en el dispositivo y todavía sin subir, `dirtyKeys`) y recién ahí se escribe. Así un cambio
    hecho sin red, o mientras se leía, no pisa la cuenta con lo de fábrica.
  - **Nada de lo guardado cambia:** Script y pregunta siguen siendo párrafos con `script: true` y
    `question: true`; "Guion" y "Pregunta" son solo etiquetas del menú "/" y del selector de tipo. Los
    nombres por defecto que la app crea (un proyecto nuevo) salen en el idioma del momento.
  - **Castellano rioplatense y claro, con vos.** Términos fijos: página, proyecto, workspace (queda así),
    papelera, compartir, miembro, invitado, dueño, admin. Los permisos: Ver, Comentar, Editar, Editar y crear
    páginas.
  - **Quedan en inglés:** las páginas legales (`/privacy`, `/terms`: es el texto que revisa Google y el que
    vale; con la app en castellano muestran una nota que lo dice), la guía para crear un workspace y los
    mensajes que manda el portero (el informe técnico de *Media test* también, hasta que salió en v0.042). Los avisos que la app guarda en el
    dispositivo (el motivo de una subida detenida, de un comentario rechazado) se guardan en inglés y se
    traducen al mostrarlos (`localize`), así una versión vieja los sigue mostrando bien.
  - **Los textos de lo que se baja aparte viajan con esas partes** (`src/i18n/lazy/`: editor, carrete,
    panel de comentarios, miembros y compartir, Drive); la primera carga trae el
    resto, con los dos idiomas (unos 16 KB comprimidos).
- **D-17 · Archivos grandes en el Drive del dueño** (2026-09-29). El plan gratis de Supabase trae 1 GB
  de archivos: unas 300 fotos de teléfono o un video de rodaje. Detalle en la sección 5 de
  `Plan_Workspaces.md`. Hoy el portero está publicado y probado con *Media test* (v0.022 a v0.028); el
  uso en las páginas llega con los pasos 6 a 8 de ese plan:
  - Los originales van al **Drive del dueño del workspace**, también lo que suben miembros e invitados.
  - Una carpeta por proyecto y adentro por día de calendario. Renombrar el proyecto renombra su carpeta;
    las páginas apuntan al id del archivo, así que nada se rompe.
  - **El dueño elige dónde va la carpeta de la app** (la raíz de su Drive u otra carpeta suya); la app no
    decide por él. **Ningún nombre de carpeta que crea la app lleva espacios:** guiones bajos, y la de la app
    se llama `LGA_ShotDocs`, igual que el repo (pedido de Lega, 2026-09-30). **Tampoco las que suelta el
    usuario en una página** («Día 2 - Puerto» queda `Día_2_-_Puerto`, y sus subcarpetas): D3 → B, 2026-10-02.
    El 2026-10-01 Lega había delegado y quedó respetar el nombre (v0.089 a v0.127); lo cambió: ninguna carpeta
    que la app crea en el Drive lleva espacios, nunca (`Doc_Carpetas.md`).
  - **Los videos se reproducen adentro de la app** (teléfono, web y app instalada), y hay un **carrete**
    de fotos y videos de la página. Lo que el navegador no pueda reproducir muestra la miniatura y se baja.
  - Pegar un link de Drive ofrece mostrarlo como link, texto o tarjeta reproducible, como en Coda.
  - Papelera de archivos por proyecto, con miniaturas y peso. El dueño y los admins pueden vaciarla.
  - Un portero de archivos por workspace (en Cloudflare) chequea permisos y pasa los archivos de Drive;
    nadie más recibe la conexión con el Drive del dueño.
  - Carpeta por el día en que se subió. Cada archivo de la papelera se borra solo a los 30 días de haber
    entrado (se construye apagado hasta que Lega lo confirme: `Plan_Workspaces.md`, sección 11).
- **D-18 · Cada workspace es una isla** (2026-09-29). Detalle en `Plan_Workspaces.md`:
  - Un workspace es de un dueño, con varios proyectos y su equipo; usa el Supabase, el Drive, el Resend y
    el portero del dueño. El de Lega se llama **Wanka** (el Supabase de hoy).
  - La misma persona puede estar en varios workspaces y tener el suyo. Una sola app para todos.
  - Al abrir la app por primera vez: unirse a un workspace (con invitación) o crear uno con una guía paso
    a paso. Crear uno exige un dominio propio para el correo (Resend).
  - Roles: dueño, admin, miembro, invitado. Solo el dueño y los admins crean proyectos. Permisos por
    proyecto o página: ver, comentar, editar, editar y crear páginas.
  - Compartir con un cliente: por correo, con login, desde el navegador sin instalar, solo las páginas
    elegidas con sus subpáginas; comenta, responde preguntas y sube archivos según el permiso.
  - Copia de seguridad automática, antes que todo lo demás: repo privado de GitHub `z_shotdocs_backup`,
    cuatro veces por día, cifrada.
  - Sacar a alguien borra lo de ese workspace en su dispositivo la próxima vez que se conecta (solo con
    una señal explícita de la base, nunca por un error); lo que
    tuviera sin subir, mejor que no se pierda. Sus proyectos compartidos pasan a otro admin; los privados
    se van con él. Nadie ve los proyectos privados de otro, tampoco el dueño.
  - Los clientes pueden recibir un proyecto entero o páginas, y ven los nombres del equipo. Ver incluye
    bajar. La invitación, al principio, es un link que se copia.
  - Queda por diseñar al implementarlo: cómo no perder lo que tuviera sin subir alguien a quien se saca.
    Propuesta, a confirmar por Lega (`Plan_Workspaces.md`, paso 9 de la sección 11): antes de borrar lo
    del workspace en el dispositivo, si hay cambios sin subir, la app ofrece bajarlos como archivo.

- **D-19 · Las fotos van en línea, como un carácter del renglón** (2026-10-01). Lega: "como en Coda o en
  cualquier lado". El cursor se pone al lado de una foto, se escribe o se pega otra ahí, las fotos fluyen y
  bajan de renglón cuando no entran, Backspace sube una foto al renglón de arriba, y varias fotos seguidas se
  eligen como letras y se acomodan de una. Reemplaza el modelo de la foto como bloque (`Doc_Imagenes.md`). Sin
  esto no se importa ningún doc de Coda de forma definitiva. Diseño: `Doc_Fotos_En_Linea.md` (roadmap P.15).
- **D-20 · La app muestra las fotos HEIC** (2026-10-01). Las que se sueltan en el editor, además de las que
  convierte el comando de Coda (v0.072). Hecho en v0.075: se guardan tal cual al agregarlas y se pasan a JPEG en
  el dispositivo antes de registrarlas (`Doc_Imagenes.md`, "Fotos HEIC"). Lo que falta, en el roadmap B.13.
- **D-21 · Licencias de terceros: libheif (LGPL-3.0)** (2026-10-01). Lega: la app "nunca será comercial, será
  open source, aunque yo la use para mi trabajo". La app es MIT y, para convertir las fotos HEIC, usa
  `libheif-js` (libheif con el decodificador libde265, las dos LGPL-3.0). Se usa sin modificar, cargada como
  archivos aparte (el `.wasm` y su cargador, fuera del paquete de la app) y reemplazable: cualquiera instala
  otra versión y vuelve a armar la app. El aviso de licencia va en `THIRD_PARTY_NOTICES.md` (raíz del repo, en
  inglés), con link desde la sección *License* del README; la app publicada lo sirve igual, con los textos de la
  LGPL-3.0 y la GPL-3.0, en `/licenses/` (`public/licenses/`), y los archivos que llevan libheif empiezan con un
  comentario que apunta ahí. Ese archivo lista también lo demás que pide aviso:
  BlockNote (MPL-2.0) y las tipografías (SIL OFL 1.1); el resto de las dependencias de producción es MIT, ISC,
  BSD, Apache-2.0, 0BSD o CC0. Una dependencia nueva con otra licencia se suma ahí en la misma tanda.
  Patentes de HEVC: riesgo bajo para un proyecto open source no comercial; se vuelve a mirar solo si cambia
  el carácter del proyecto.
- **D-22 · Fotos en línea: cuatro detalles de la entrega 1b** (2026-10-01, Lega: "sí" a las propuestas). Espacio
  con una foto en línea elegida abre el carrete, como con la foto-bloque; la barra propia de la foto (ver,
  tamaños, acomodar) llega con la entrega 2 y hasta entonces sale la de texto; el texto plano al copiar a otro
  programa (`![nombre](sdmedia://…)`) se resuelve con la exportación de la entrega 3; el panel de comentarios
  muestra cada foto en línea como `[Image]`. `Doc_Fotos_En_Linea.md`, "Cómo quedó (entrega 1b)".
- **D-24 · Fotos en línea: paridad con la foto-bloque, sin leyenda, la barra por sectores** (2026-10-01, Lega, al
  probar la entrega 2 y rechazarla como estaba). (1) La foto en línea hace **todo** lo que hace la foto-bloque
  (tiradores que imantan a 1/1, 1/2, 1/3 y 1/4; la barra entera: ver, bajar, tamaños, alinear, que en la foto en
  línea alinea su renglón, *Arrange in rows*, comentar, *Replace image*, *Rename image*, *Delete image*; el carrete;
  primer click elige y segundo abre; videos y adjuntos como hoy) más lo propio de en línea. El inventario, con lo
  hecho y lo que falta, en `Doc_Fotos_En_Linea.md`, "Paridad con la foto-bloque". (2) **Sin leyenda:** se saca
  *Edit caption* de la barra, también de la foto-bloque; una leyenda que ya existe se sigue mostrando (no se borra
  ni se esconde), solo no hay botón para crearla. (3) **La barra, por sectores con separador**, igual en las dos:
  [ver, bajar] | [tamaños y *Arrange in rows*] | [alinear izquierda, centro, derecha] | [comentar] y, a la derecha,
  [*Replace*, *Rename*, *Delete*]; todos los botones del mismo tamaño y el mismo relleno. (4) **Sin *Toggle preview*** en
  ninguna de las dos (Lega: "afuera, el nombre del archivo no importa").
- **D-26 · Convertir las fotos-bloque: función escondida, sin entrada en la interfaz** (2026-10-01, Lega). La app no
  tiene usuarios, las únicas fotos-bloque son de proyectos de prueba (que Lega va a borrar) y FARO se reimporta con
  las fotos en línea (entrega 4): nunca va a haber fotos viejas para convertir. *Convert photos to inline* sale del
  menú de la página (con sus textos y su entrada de ayuda); el código (`convertPhotos.ts`) y sus pruebas quedan,
  sin nada que lo llame, por si alguna vez entra algo con fotos sueltas. `Doc_Fotos_En_Linea.md`, "Cómo quedó
  (entrega 3)".

- **D-23 · Archivar y borrar proyectos** (2026-10-01, Lega: "sí a todo" a las once propuestas del diseño,
  `Doc_Proyectos_Borrar.md`, sección "Decisiones de Lega"). (1) Archivan, borran y restauran quienes pueden
  compartir el proyecto entero; la casilla de Drive y el borrado definitivo, solo dueño y admins. (2) Un archivado
  se edita, con la marca a la vista. (3) Drive: la carpeta entera del proyecto, avisando que se lleva lo puesto a
  mano. (4) La casilla de Drive arranca destildada. (5) 30 días para restaurar; al vencer no pasa nada solo.
  (6) *Delete forever* existe (entrega 3), solo dueño y admins, después de los 30 días, como marca (ninguna fila se
  borra). (7) Íconos al pasar el mouse y con el foco; "⋯" en el teléfono; renombrar es el lápiz del renglón.
  (8) La palabra es la del idioma de la app (`delete` / `borrar`). (9) En *Deleted projects* lo ven todos los que lo
  veían; quién lo borró, dueño, admins y quien lo maneja; los números, solo quien lo maneja. (10) El último
  proyecto activo no se archiva ni se borra. (11) Se sube `min_app_version` antes del primer borrado.
- **D-25 · Espacio en el dispositivo y "Available offline"** (2026-10-01, P.10). Reemplaza la propuesta anterior
  de liberar solo a mano. (1) **Tope automático de 2 GB por dispositivo:** pasado eso, la app borra las copias
  ya confirmadas en el Drive que hace más que no se abren; la miniatura queda siempre; nunca se borra algo no
  confirmado en el Drive. (2) **Available offline** para una página (con sus subpáginas) o un proyecto entero:
  baja lo que falta para usarlo sin red y lo mantiene al día mientras haya red; lo marcado no cuenta para el tope
  y nunca se libera solo. (3) **Una ventana al marcar** con casillas y su peso: fotos en grande (2048 px) tildada,
  fotos originales destildada, adjuntos de hasta 50 MB tildada, videos destildada, carpetas del Drive destildada
  (P.9); pesos de todo, también de lo destildado, y el total de lo elegido, con un indicador circular mientras
  calcula; el espacio libre del dispositivo y no arranca si no entra; barra de progreso y aviso de listo.
  (4) **A mano**, "Espacio en este dispositivo" en el menú de la cuenta: cuánto ocupa, lo marcado, *Free up
  space* y desmarcar. Diseño: `Doc_Copias_Locales.md`.
  **Respuestas de Lega a las propuestas del diseño (2026-10-01), que ajustan lo anterior:** (a) **el tope lo pone la
  persona**: la ventana de "Available offline" y "Espacio en este dispositivo" muestran el tope y cuánto se está
  ocupando, "para decidir antes de activar"; se puede cambiar; de fábrica, **2 GB por workspace**. (b) **Esperar y
  avisar antes de liberar**: nunca se libera solo sin aviso previo ("this is taking X, free up space?"); lo marcado
  offline no se libera nunca solo; lo no marcado sí, con ese aviso. (c) "Lo marcado offline se mantiene siempre en la
  versión tildada" (de fábrica, fotos en 2048); los originales propios ya confirmados en el Drive son liberables,
  **siempre con aviso previo**; lo no subido nunca se toca, con o sin red. (d) Sin "Keep on this device" por archivo:
  offline es por página, página con subpáginas, o proyecto. (e) Se muestra cuánto se baja por la red. (f) Los
  comentarios de la rama marcada se bajan siempre; desmarcar borra las copias bajadas (con una casilla para dejarlas).
  (g) Con permiso quitado se borran las copias; al restaurar un proyecto o devolver el permiso "vuelve como online":
  no se vuelve a bajar solo, se vuelve a marcar si se quiere. (h) Sin internet la app dice claramente "Offline" junto
  con lo pendiente ("Offline · 700 to upload").
- **D226 · Tooltips con gesto o atajo** (2026-10-03, Lega). Todo tooltip que nombra un gesto (click, Shift+click,
  ⌥/Alt+click, doble click, arrastrar) o un atajo de teclado va en renglones, uno por acción: «**gesto o atajo**:
  acción» (*Click or ⌘⌥↩: collapse just for you*). Solo el gesto y el atajo en negrita (blancos); la acción en el gris
  del tooltip. Los atajos salen del registro (`src/ui/shortcuts.ts`) con la forma de cada plataforma (⌘ en la Mac,
  Ctrl en el resto), nunca escritos a mano. En una pantalla táctil, sin atajos de teclado ni gestos de mouse; quien
  no puede hacer una acción no ve su renglón (táctil se decide por el tipo de puntero, no por el ancho). **Ningún
  otro texto de un tooltip va en negrita** (los nombres de los botones, como *Download image*, van en el gris). Los
  arma `src/ui/tipRows.ts` y lo controla `src/ui/tipFormat.test.ts`; *Comment* y *Assistant* de la barra de formato
  también, y desde v0.163 los botones propios de BlockNote en esa barra (*Bold*, *Italic*, alinear…; `src/ui/toolbarTips.tsx`):
  con atajo, su renglón; sin atajo, el nombre (son íconos). Desde v0.165 también la barra de los links (*Open in new tab*,
  *Remove link*: el nombre; *Edit link*, sin globo porque es un botón con texto).
  Todo globo queda adentro de la ventana: abajo, arriba, a un costado o corrido (`Tooltip.tsx`).
- **D303 · Exportar espera solo lo que falta guardar en el dispositivo** (2026-10-06; tomada al arreglarlo, Lega la puede cambiar). Antes de armar el PDF o el
  zip, *Export* espera lo que todavía no llegó al dispositivo: el contenido, el título abierto y su sobrante, los cambios
  del árbol, un archivo a medio guardar y los comentarios. Una carpeta que se está subiendo no lo frena (vuelve a ser
  como antes de la espera de guardado local): lo de adentro va al Drive y no forma parte del PDF ni del zip, donde solo
  está la tarjeta de la carpeta con su link; si se exporta durante la subida, la tarjeta salía con la nota de avance de
  ese momento (*Uploading 3 of 10*) y desde v0.213 sale como va a quedar, con *Google Drive folder* y su peso. Una
  importación o un reemplazo en curso en el proyecto sí lo siguen frenando, porque se exportaría un proyecto a medio
  escribir; desde v0.213 se avisa con su causa y sin esperar.
  Cerrar la pestaña, recargar y cambiar de workspace no cambian: siguen contando también la subida (v0.210;
  `Doc_Exportar.md`, "Guardado local antes del PDF").
- **D304 · Un registro de importación de una versión anterior no bloquea** (2026-10-06; tomada al repararlo, Lega la puede cambiar). Una
  importación de Coda o de un archivo de Shot Docs que quedó sin terminar con v0.210 o anterior no se puede seguir:
  al elegir la carpeta o el zip no se ofrece *Resume*, se ofrece *Import*, que entra a un proyecto nuevo. El proyecto
  que había quedado a medias no se toca, y el registro viejo no se convierte ni se borra: pasa entero a una clave de
  archivo del dispositivo. **Por qué:** la app está en desarrollo, y seguir sobre el formato anterior exigía
  rediseñar (v0.211; `Doc_Importar_Coda.md`, "Si se corta: seguir donde quedó").
- **D305 · La importación es todo o nada por página, ante fallos que se pueden reintentar** (2026-10-06; tomada al repararlo, Lega la puede cambiar). Una
  página con un archivo que no se pudo guardar por algo que puede cambiar al probar de nuevo queda sin escribir hasta
  *Resume*, y ahí entra entera; antes entraba con el texto y las demás fotos y *Resume* la reescribía. Se pueden
  reintentar: el dispositivo sin dónde guardar archivos, un adjunto sin el Drive conectado, no entrar en la cuota,
  quedarse sin espacio al guardar, el tope de lo que se descomprime de una vez, un error al leer el archivo del disco
  y el registro de la importación que no se pudo guardar. **No aplica a lo definitivo** (sin cambios frente a lo
  publicado): un archivo vacío, uno que pasa el tope por archivo, uno dañado o que falta en el zip, o que no está en
  la carpeta, se anotan y la página entra con su texto y lo demás (en el zip, el nombre del archivo queda en su
  lugar). Si la persona escribió en una página que quedó para seguir, su texto queda arriba y lo importado va debajo;
  ya no existe «queda como la dejaste». **Por qué:** no se pierde nada (el texto y los archivos ya guardados esperan
  a *Resume*), y la paridad exacta con el estado intermedio anterior complicaba el guardado atómico de cada página
  para un caso raro (v0.211; mismo doc).
- **D306 · Una página que la carpeta de Coda ya no trae no impide terminar la importación** (2026-10-06; tomada al repararlo, Lega la puede cambiar). Si
  la carpeta se volvió a exportar sin una página entre el corte y *Resume*, la importación termina cuando están
  terminadas las páginas que la carpeta trae ahora. La que ya no está queda en el proyecto como estaba, anotada en
  el registro y nombrada en la lista del final; no se borra ni se manda a la papelera. **Por qué:** antes no cerraba
  nunca, y borrar algo ya importado por un cambio en la fuente es justo lo que la importación no hace (v0.213;
  `Doc_Importar_Coda.md`, "Si se corta: seguir donde quedó").
- **D307 · Del registro de importaciones se conserva el detalle de las tres terminadas más recientes** (2026-10-06; tomada al repararlo, Lega la puede cambiar). Por
  cada carpeta o zip, el dispositivo guarda una generación por importación. De las terminadas más viejas que las
  tres últimas queda solo la identidad (generación, proyecto, operación y nombre); sus páginas y archivos anotados
  se sueltan. Nunca se poda una sin terminar, ni la que vino de un registro de un solo diario, ni un registro
  archivado (D304). **Por qué:** una terminada no se sigue, así que su detalle no se usa; la identidad sí, para que
  una reserva nueva no repita un proyecto (v0.213; mismo doc).
- **D308 · Al cancelar o fallar un zip, el archivo del destino se borra solo si estaba vacío al elegirlo** (2026-10-06; tomada al repararlo, Lega la puede cambiar). El
  selector del navegador crea el `.zip` vacío al elegir el nombre; ese se saca. Uno que al elegirlo tenía contenido
  (se eligió reemplazar un zip anterior) no se borra. Si el navegador no dice el peso, tampoco. **Chrome y Edge
  (los únicos navegadores con ese selector) vacían el archivo existente en el momento de elegirlo**, antes de que la
  app haga nada: sale de leer el código de Chromium (al guardar, crea el archivo si no existe y lo trunca si existe);
  no se vio en un navegador. Entonces, hoy, elegir reemplazar un zip anterior lo pierde igual: queda en 0 bytes al
  elegirlo y, por estar vacío, se saca al cancelar. La regla solo evita llevarse un archivo con contenido en un
  navegador que no lo vacíe. Conservar el zip anterior pide otro diseño (`Doc_Roadmap.md`).
  **Por qué:** desde v0.204 no se borraba nada, para no llevarse un archivo de la persona, y quedaba un zip vacío;
  mirar si estaba vacío da las dos cosas (v0.213; `Doc_Exportar.md`, "Guardado local antes del PDF"). Sin verificar
  en un navegador real.
  Desde v0.216 la misma regla vale para *Download all* de una carpeta, incluido el zip de *Retry missing*
  (`Doc_Carpetas.md`).
- **D309 · *Folder* en el menú "/", solo en computadora** (2026-10-06; tomada al implementarlo, Lega la puede
  cambiar). Abre el selector de carpetas del sistema y sigue el mismo camino que una carpeta arrastrada. En un teléfono
  no se ofrece: ahí el selector de carpetas no está probado y se sigue pidiendo comprimir. No se ofrece sin permiso de
  editar, sin Drive conectado ni entrando por un link.
- **D310 · Quitar el workspace con una carpeta a medio subir avisa y no frena** (2026-10-06; tomada al implementarlo,
  Lega la puede cambiar). La ventana dice cuántos archivos faltan y que esa subida se corta. **Por qué:** los archivos
  siguen en el disco de la persona; lo que se pierde es la lista de trabajo, no un dato.
- **D311 · Al copiar o cortar, los links a páginas propias llevan el workspace solo en lo que se pega afuera de la
  app** (2026-10-06; tomada al implementarlo, Lega la puede cambiar). El documento y lo que se pega adentro no cambian.
  Entrando por un link público no se agrega nada (no se copia el acceso a escondidas), y el arrastre no se toca.
- **D312 · La lista de archivos por peso la ve quien ve el peso del proyecto, y cada uno ve lo que la base le deja
  leer** (2026-10-06; tomada al implementarlo, Lega la puede cambiar). La entrada está donde se ve el peso (quien ve
  la papelera de archivos del proyecto: el dueño, los admins con algún permiso sobre el proyecto entero y quien tiene
  "Editar y crear páginas" sobre el proyecto entero). La lista se lee de `files` y `page_files` con la sesión, sin
  función nueva ni migración. **Consecuencia:** un admin con solo *Ver* no recibe los archivos sacados de páginas que
  no edita ni los de páginas que están en la papelera; la lista le dice cuánto falta para llegar al número del
  proyecto. La alternativa es una función con la puerta de la papelera, que le mostraría todo
  (`Doc_Peso_Proyectos.md`, "Cómo quedó: la lista por peso").
- **D313 · La lista por peso muestra lo que ocupa lugar en el Drive y solo se lee** (2026-10-06; tomada al
  implementarlo, Lega la puede cambiar). Entra lo subido que no se mandó a la papelera de Drive, con lo de la papelera
  de la app marcado como sin uso; no entra lo que todavía no subió ni lo que ya está en la papelera de Drive. Se abre
  desde el pie del selector de proyectos (*Files by size*, arriba de *Trash*), con un desplegable para elegir el
  proyecto, el más pesado primero; no desde un ícono en cada renglón (le saca ancho al subtítulo, donde está el
  peso), ni desde el diálogo de Google Drive, ni desde la papelera. No borra ni reemplaza: el link abre la página.
- **D314 · La base limpia «(via link)» del nombre del visitante; no rechaza el pedido** (2026-10-06; tomada al
  implementarlo, Lega la puede cambiar). El roadmap decía "que la base rechace". Rechazar es un error definitivo: un
  comentario o una edición de una app anterior a v0.215 con el rótulo en el nombre quedarían sin entregar para siempre.
  Se guardan con el nombre limpio; si el nombre era solo el rótulo, queda `-`. La otra opción: rechazar
  (`author_invalid`) y aceptar esa pérdida (`Doc_Link_Publico.md`, "El nombre del visitante sin el rótulo, también en la
  base").
- **D315 · El nombre de un comentario importado puede seguir trayendo «(via link)»** (2026-10-06; tomada al
  implementarlo, Lega la puede cambiar). Al importar un archivo exportado, la app escribe `Ana (via link)` como autor de
  lo que se había comentado por un link, para que no se pierda de dónde vino. Por eso `import_comment` no limpia ese
  nombre, y quien puede importar en una página (Editar y crear páginas) puede escribirlo como autor: se ve con la
  marca de importado, no con el estilo de un visitante. La otra opción: que el archivo diga "vino por un link" en un
  campo aparte y la base saque el rótulo también ahí.
- **D316 · De qué link vino un comentario: una línea siempre a la vista, solo para quien comparte la página del link,
  y sin decir en qué página está** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). Debajo del nombre del
  visitante va *Can view link · created by lega*, también cuando el link ya se apagó, se renovó o venció (*closed*,
  *expired*): el comentario queda, y saber que su link ya está cerrado es lo que evita ir a buscarlo. Quien comenta o
  edita sin poder compartir la página del link no ve nada (lo más conservador: la base no le contesta). La base no
  entrega la página raíz del link: en *Share* de la página del comentario ya figuran su link y el de más arriba. Las
  otras opciones: mostrarlo solo al pasar el mouse, ocultar el de un link cerrado, o sumar el título de la página del
  link (`Doc_Link_Publico.md`, "De qué link vino cada comentario (v0.222)").
- **D317 · El rótulo del link no se guarda en el dispositivo ni sale en lo exportado** (2026-10-07; tomada al
  implementarlo, Lega la puede cambiar). Se pide a la base y se recuerda solo mientras dura la sesión: sin red el
  comentario se ve sin rótulo, y otra cuenta en la misma pestaña no recibe nada de la anterior. El PDF y el zip siguen
  diciendo solo `Ana (via link)`: lo exportado lo lee gente que no administra el link. La otra opción: guardarlo en el
  dispositivo por cuenta, para verlo sin red.
- **D318 · Las listas largas le piden el total a la API en vez de hacer un pedido más** (2026-10-07; tomada al
  implementarlo, Lega la puede cambiar). Para no suponer cuántas filas entrega la API por pedido hay dos formas: pedir
  el total con el mismo pedido, o seguir hasta una página vacía. Se eligió el total: una sincronización hace los
  mismos pedidos que antes, a cambio de que la base revise dos veces los permisos de las filas (el árbol pasa de 8 a
  15 ms). Dos excepciones, donde contar sale caro y la lista no se pide en cada sincronización: los archivos por id
  (se vuelve a pedir lo que no llegó) y los archivos por peso (un pedido más, vacío, al final). La otra opción: la
  página vacía en todas, que no carga a la base y suma un pedido por lista (`Doc_Sincronizacion.md`, "Las listas
  largas").
- **D319 · Una lista de un pedido que la API recortó es un error, salvo donde un error deja peor que una parte**
  (2026-10-07; tomada al implementarlo, Lega la puede cambiar). El equipo, quién tiene acceso, los proyectos borrados
  y el peso de los proyectos: si no entran en el tope de filas del workspace, la pantalla dice *This list is longer
  than this workspace's database sends in one request…* en vez de mostrar una parte como si fuera todo. Las
  invitaciones y los nombres de versión llevan el mismo control, pero sus pantallas no muestran errores: no se ven.
  Con el tope de fábrica (1000) nada de eso pasa. **Sin el control, con lo que llega, como antes:** lo apartado de
  los links y la papelera de un proyecto en una base sin la función nueva (pasan de 1000 de verdad, y un error las
  dejaba vacías), los candidatos del `@` y lo que no entró de un link en una página (quien las pide se traga el
  error). Los correos de quienes comentaron o escribieron se piden por clave, enteros. La otra opción: paginar todas
  por su clave, que es más trabajo y queda anotado (`Doc_Sincronizacion.md`, "Las listas largas", la tabla).
- **D320 · Los comandos esperan a Supabase un minuto por un ajuste y diez por el SQL** (2026-10-07; tomada al
  implementarlo, Lega la puede cambiar). El tope es por pedido: una migración o una prueba larga que está respondiendo
  no se corta (la API corta por su cuenta cerca de los 100 segundos). Se cambian con `SUPABASE_API_TIMEOUT` y
  `SUPABASE_QUERY_TIMEOUT`, en segundos (`Doc_Supabase.md`).
- **D321 · Si el árbol de un link cambia mientras se baja, se empieza de nuevo hasta 3 veces; si no deja de cambiar,
  el visitante sigue con el árbol que tenía** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). Con una
  rama más grande que el tope de filas de la API el árbol llega en varios pedidos, y todas sus filas tienen que ser
  del mismo estado (la misma firma). Si cambia a mitad, lo juntado se descarta. Después de 3 intentos el visitante
  sigue con el árbol que tenía, sin aviso (lo que escribió sube igual), y la bajada se vuelve a probar de a un
  intento: a los 20 segundos, después el doble cada vez, hasta cada 10 minutos. Solo si todavía no bajó ningún árbol
  desde que abrió la app ve un aviso, que se va solo. La otra opción: seguir intentando en cada sincronización (cada
  intento cuenta en el tope del día del link: se gastaba en minutos), o quedarse con una mezcla de dos estados
  (`Doc_Sincronizacion.md`, "Las listas largas", "El modo link").
- **D322 · Lo que no entró de un link en una página se pide entero, con una función nueva, y el aviso no dice «500 de
  N»** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). El aviso de la página contaba y descargaba hasta
  500. Había dos formas: que la función de siempre dijera el total y el aviso mostrara «500 de N», o poder seguir desde
  la última fila. Se eligió seguir (`public_link_updates_page`): el aviso cuenta y *Download it* baja todo, sin un
  texto nuevo. La función de siempre queda igual para la app publicada. Con miles de filas en una página, el aviso
  hace un pedido cada 1000 al abrirla y como mucho una vez por minuto.
- **D323 · Las páginas con link y los pedidos de acceso siguen llegando con lo que entra en un pedido** (2026-10-07;
  tomada al implementarlo, Lega la puede cambiar). Para que `public_link_pages` pase del tope de fábrica hacen falta
  más de 1000 links vivos, y lo que faltaría es el ícono del árbol en algunas páginas o la dirección del link en un
  PDF. `access_requests_pending` muestra los 100 pedidos más nuevos y, al decidir uno, aparece el siguiente. Lo
  apartado de los links, en cambio, sí pasa a llegar entero: de ahí salen el ícono del árbol y la lista de *Share*.
  La otra opción: paginar las dos por su clave (`Doc_Sincronizacion.md`, "Las listas largas", "Lo que queda").
- **D324 · Cada pedido de más del árbol de un link cuenta el árbol entero en su tope del día** (2026-10-07; tomada
  al implementarlo, Lega la puede cambiar). Se arregló sin migración: la base cuenta cada pedido con los bytes de
  toda la lista. Solo pesa con una rama más grande que el tope de filas (que antes llegaba cortada), y ahí crece con
  el cuadrado de la rama: con el tope de fábrica, 1501 páginas son 56 bajadas del árbol por día, 5001 son 5, 10001 es
  una y desde unas 12.800 el link no carga; con un tope de 137, 1501 páginas son 10. Con el tope lleno nadie baja el
  árbol ni los comentarios nuevos de ese link hasta el día siguiente. **Hay que resolverlo antes de usar links sobre
  ramas de más de 1000 páginas.** La otra opción, anotada con su diseño: una función que entregue el árbol de a
  páginas y cuente lo que entrega, con migración (`Doc_Sincronizacion.md`, "Las listas largas", "Lo que cuesta: el
  cupo del día del link").
- **D325 · Al editar un comentario, la base compara el texto del que partió la persona, no la fecha de la última
  edición** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). El roadmap proponía mandar el `edited_at`
  que el dispositivo tenía. Se manda el texto: un comentario nunca editado no es un caso aparte, no depende de cómo
  viaja una fecha ni de la hora de ningún dispositivo, y dos ediciones seguidas del mismo dispositivo se encadenan
  solas (la segunda parte del texto de la primera), sin que la app tenga que reescribir nada al confirmar. Lo que se
  pierde: si el comentario cambió y volvió a quedar igual que antes, la edición entra (el texto que la persona vio es
  el que está). La otra opción: `edited_at`, o un contador nuevo en la tabla, que pide cambiar lo que devuelven las
  listas de comentarios (`Doc_Sincronizacion.md`, "Dos ediciones del mismo comentario").
- **D326 · La edición que no entró queda apartada en el dispositivo, fuera de la cola, y cuenta con lo rechazado**
  (2026-10-07; tomada al implementarlo, Lega la puede cambiar). No es un rechazo más de la cola: lo rechazado se
  reintenta cada vez que abre la app, y una versión anterior de la app que tomara esa edición la mandaría sin base y
  pisaría. Queda guardada aparte, nada la manda sola, y lo que la persona hizo después sobre ese comentario, todavía
  no había salido y partía de ese texto va con ella (lo apartado es su último texto; sus menciones no se mandan sobre
  el texto de otro dispositivo). Hay un solo texto apartado por comentario y nada lo reemplaza sin que la persona lo
  haya visto: otra edición del mismo comentario que también choca y no partía de él (una rechazada vieja que se
  reintenta) queda en la cola como rechazada, con su texto, en vez de ocupar su lugar. En el estado suma a *N changes
  rejected by the server*, con su texto en el detalle, y va en el archivo de lo que no se subió; si todo lo rechazado
  son ediciones apartadas, el detalle no ofrece *Retry* y dice dónde se decide. La otra opción: un número aparte en
  el estado ("1 edit to review").
- **D327 · Lo que ve la persona: los dos textos con su rótulo y tres acciones, *Keep mine*, *Discard mine…* y *Copy
  mine*** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). En el comentario, primero *Saved now, changed
  from somewhere else* con lo guardado y después *What you wrote on this device* con lo propio, y arriba una oración
  que dice que no se perdió nada. Hasta decidir no se ofrece *Edit* sobre ese comentario (borrarlo, sí). El roadmap
  decía *Keep the other*: se llama *Discard mine…* porque es lo que pasa (lo guardado ya está guardado; lo que se va
  es lo propio). No hay un cuadro para juntar los dos textos: se copia uno y se edita el otro. Si el cuadro de edición
  ya estaba abierto cuando llegó el conflicto, sigue abierto con un aviso, y lo que se guarda desde ahí pasa a ser lo
  propio que espera decisión (no se manda). En un hilo resuelto, los resueltos se abren solos. La otra opción: sumar
  *Edit mine*, que abre el cuadro con lo propio sobre lo guardado.
- **D328 · Descartar lo propio pide confirmación y no se puede deshacer; lo apartado se va solo únicamente si la base
  termina teniendo ese mismo texto** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). *Keep mine* manda
  lo propio sobre lo que la persona está viendo como guardado; si la base volvió a cambiar mientras tanto, vuelve a
  quedar apartada (nunca pisa lo que no se vio). Si el comentario se borra después, lo apartado sigue a la vista en
  el comentario borrado, solo para copiarlo o descartarlo. "Se va solo" vale también cuando las menciones que
  quedaron en la base son otras que las de la edición apartada: el texto está guardado, y a quien ella nombraba no se
  le avisa. Fuera de ese caso, lo único que cambia lo apartado es la persona: decidir, o guardar otro texto desde un
  cuadro que ya tenía abierto con ese (pasa a ser lo apartado). La otra opción: vencerlo a los N días, que es perder
  texto sin que nadie lo pida.
- **D329 · `min_app_version` se sube a 0.227 al publicar** (2026-10-07; tomada al implementarlo; por la LEY 1 no
  espera a nadie). No hace falta para que ande: la app publicada sigue editando con la firma de dos argumentos, igual
  que hoy. Pero esa firma guarda lo que llega, así que mientras quede abierto un dispositivo con una versión anterior
  a la v0.227 su edición tardía sigue pisando en silencio. Con la mínima en 0.227 la base frena de verdad una edición
  nueva hecha desde una versión vieja (503 `app_outdated`: no escribe, y queda en su cola para reintentar).
  **Achica el hueco, no lo cierra:** lo que la versión vieja ya dejó en la cola no dice de qué texto partió; al
  actualizarse toma de base lo que el dispositivo tiene guardado, que acierta si no bajó nada en el medio y, si no,
  entra como antes. `plink_edit_comment` no cambia: el visitante de un link edita lo suyo solo desde el navegador con
  el que lo escribió, así que no hay dos dispositivos que choquen (dos pestañas de ese navegador siguen con «gana la
  última»).
- **D332 · El cuadro de edición que no puede guardar: lo dice, ofrece copiar lo escrito y *Cancel* pide
  confirmación** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). Pasa cuando el cuadro está abierto
  sobre lo guardado y una edición rechazada de antes se reintenta, choca y queda esperando decisión: desde ese cuadro
  no se puede guardar. El aviso lo dice, el cuadro suma *Copy text* y *Cancel* pregunta antes de descartar (solo
  ahí; en los demás cuadros *Cancel* sigue sin preguntar). Van las dos cosas: copiar es la salida que conserva el
  texto, y la confirmación es lo que impide perderlo por un click. *Save* no se apaga: si se toca, el error dice lo
  mismo. La otra opción: dejar guardar ese texto como una segunda edición apartada (rompe «un solo texto apartado
  por comentario», D326).
- **D333 · Salir de la cuenta pregunta también por lo rechazado y por las ediciones que esperan decisión**
  (2026-10-07; tomada al implementarlo, Lega la puede cambiar). La pregunta contaba solo lo pendiente. Ahora suma
  lo que el servidor rechazó (del árbol, de archivos y de comentarios) y las ediciones apartadas, con un solo número
  y las mismas palabras que el estado (*N changes were rejected by the server and are only on this device…*); con
  lo pendiente además, van las dos oraciones. No frena la salida: avisa. La otra opción: un número aparte para las
  ediciones que esperan decisión.
- **D334 · La lista de páginas atrasada de un link se dice en el detalle del estado, sin cambiar la insignia**
  (2026-10-07; tomada al implementarlo, Lega la puede cambiar). No cambia D321: sigue sin ser un error y sin frenar
  la subida. La insignia sigue diciendo «All synced» (lo del visitante está todo subido) y su detalle suma una
  línea que se va sola. La otra opción: cambiar el texto de la insignia («Updating the page list…»), más visible y
  más ruidosa para algo que el visitante no puede resolver.
- **D335 · Con varios textos rechazados del mismo comentario, el cartel los lista, cada uno con su *Copy text***
  (2026-10-07; tomada al implementarlo, Lega la puede cambiar). Mostraba y copiaba solo el primero. Cada texto va
  en un renglón, cortado con «…». *Retry* y *Discard…* siguen valiendo para todos juntos. Con uno solo, el cartel
  queda como estaba (no muestra el texto). La otra opción: descartar o reintentar cada uno por separado.
- **D336 · Un link revocado se nota por los comentarios de la página abierta; no se suma ningún pedido**
  (2026-10-07; tomada al implementarlo, Lega la puede cambiar). Mientras el árbol espera su próximo intento (hasta 10
  minutos, D321), lo único que el visitante le pide al link en cada ciclo son los comentarios de la página que tiene
  abierta: si esa respuesta dice que el link ya no anda, la pantalla lo muestra. No gasta nada del tope del día. La
  otra opción: un pedido propio por ciclo (`plink_open` cuenta en el tope de aperturas, 300 por día por link, y no
  alcanza para un visitante con la pestaña abierta varias horas).
- **D337 · Un hilo con un cuadro abierto se queda donde está; la respuesta a un hilo que se resolvió mientras tanto
  se puede mandar y no lo reabre** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). Mientras hay una
  respuesta o una edición abierta en un hilo, el panel no lo cambia de lista aunque se resuelva o se reabra desde
  otro lado: un aviso discreto lo dice. Mandar la respuesta la guarda en el hilo, que **sigue resuelto** (la base ya
  lo aceptaba así); al cerrarse el cuadro el hilo pasa a los resueltos, que se abren para que se vea. Las otras
  opciones: que mandar una respuesta reabra el hilo (deshace lo que otra persona decidió, y un visitante de un link
  no puede reabrir), o no dejar mandar hasta reabrirlo a mano.
- **D338 · El cuadro de un comentario o un hilo que se borró desde otro lado no puede guardar** (2026-10-07; tomada
  al implementarlo, Lega la puede cambiar). Lo tipeado sigue a la vista con *Copy text*, *Save* / *Reply* quedan
  apagados y *Cancel* pide confirmación (el mismo cuadro de D332). La otra opción: dejar mandar (la base acepta una
  respuesta en un hilo cuyo primer comentario se borró, y una edición quedaría rechazada con su texto): más caminos
  y un hilo que reaparece con su primer comentario borrado.
- **D339 · Cambiar de página con un comentario a medio escribir no pregunta: deja un aviso con *Copy text***
  (2026-10-07; tomada al implementarlo, Lega la puede cambiar). El aviso dura 15 segundos (el de siempre) y sale
  cada vez que un cuadro con algo escrito se desmonta sin que la persona lo cierre: al cambiar de página, o si la
  página deja de verse. Cerrar o recargar el navegador sí pregunta. Las otras opciones: preguntar antes de cambiar
  de página (hoy nada frena un cambio de página; hay 45 llamadores de `navigate`, y el Atrás del navegador no se
  puede frenar), o guardar el borrador de cada cuadro y devolverlo al volver a la página (más interfaz: habría que
  mostrar que hay un borrador esperando).
- **D340 · Con varios textos rechazados del mismo comentario, los botones llevan la cantidad** (2026-10-07; tomada
  al implementarlo, Lega la puede cambiar). *Retry all 3*, *Discard all 3…* y *Discard all 3*, y la confirmación en
  plural; con uno solo, como siempre. Completa D335 (siguen valiendo para todos juntos). *Retry* reintenta además
  todo lo rechazado de la app, como siempre.
- **D341 · Salir de la cuenta y quitar el workspace del dispositivo preguntan también por un comentario a medio
  escribir, en la misma pregunta** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). Completa D333: la
  pregunta de salir suma una oración (*A comment you are writing has not been sent and will be lost.*, con la
  cantidad si son varios) a lo pendiente y a lo rechazado, y la de quitar el workspace lleva la misma. Con un «no»,
  el cuadro sigue como estaba. La otra opción: una pregunta aparte antes de la de siempre (dos carteles seguidos,
  como hoy al cambiar de workspace).
- **D342 · Un comentario nuevo con algo escrito se queda cuando se le pide otra cosa al panel** (2026-10-07; tomada
  al implementarlo, Lega la puede cambiar). Abrir un hilo desde el margen o la campana, o tocar *Comment* en otro
  bloque, ya no lo cierra: puede haber un comentario nuevo en curso por bloque y uno de la página, cada uno hasta
  que se manda o se cancela; el vacío se va solo, como siempre. La otra opción: preguntar antes de reemplazarlo (un
  cartel para un gesto frecuente, como tocar la marca de otro hilo para leerlo mientras se escribe).
- **D343 · Varios cuadros con algo escrito que se cierran a la vez van en un solo aviso** (2026-10-07; tomada al
  implementarlo, Lega la puede cambiar). Completa D339: el aviso dice cuántos son y su botón, *Copy all 3*, copia
  todos los textos separados por una línea en blanco. La otra opción: listar cada texto en el aviso con su botón
  (como el cartel de D335), más alto que lo que entra abajo de la pantalla en un teléfono.
- **D344 · El rótulo de los resueltos cuenta los hilos resueltos de verdad** (2026-10-07; tomada al implementarlo,
  Lega la puede cambiar). Un hilo que se reabrió desde otro lado y sigue en esa lista por su cuadro abierto (D337)
  no cuenta: mientras sea el único ahí, el rótulo dice *0 resolved threads*. La otra opción: esconder el rótulo en
  ese caso (se pierde el botón de plegar la lista mientras dura el cuadro).
- **D345 · El cursor de los comentarios pide desde un minuto antes hasta quedar asentado, y el asentado se guarda**
  (2026-10-07; tomada al implementarlo, Lega la puede cambiar). Lo anotado era «pedir siempre con un minuto de
  margen». El minuto sale del tope de 8 segundos por sentencia, con lugar de sobra. No se pide así siempre porque los
  comentarios importados de una página entran todos en unos segundos: con el margen fijo, cada bajada (una cada 10
  segundos por página abierta) los traería a todos de nuevo para siempre, y en un link contra su tope del día. El
  margen va hasta una bajada con margen hecha un minuto después de la que movió el cursor; ahí el cursor queda
  asentado, se guarda con él, y desde entonces es una fila por bajada, como antes, también al abrir la app de nuevo.
  Con una página de 200 comentarios importados: 1.405 filas la primera vez que se abre en el dispositivo (antes, 211)
  y 12 cada vez que se vuelve a abrir (como antes). Las otras opciones: el margen fijo (más simple, más tráfico) o
  que `list_comments` devuelva la hora de la base, con migración (`Doc_Sincronizacion.md`, "El cursor y los cambios
  que confirman tarde").
- **D346 · El árbol pide el total solo mientras el dispositivo tiene menos de 1000 páginas** (2026-10-07; tomada
  al implementarlo, Lega la puede cambiar). De las dos formas anotadas se eligió «según el tamaño»: no pedir nunca el
  total sumaba un pedido a cada sincronización chica (la de hoy) para ahorrar en las grandes. El tamaño es lo que el
  dispositivo ya tiene; 1000 es desde donde contar cuesta más que una ida y vuelta. Si la base corta por tiempo un
  pedido que contaba, se repite sin contar. Los usos de archivos siguen contando: no tienen un tamaño anterior. La
  otra opción: confirmar siempre el final con un pedido por clave (`Doc_Sincronizacion.md`, "El costo de contar a
  escala").
- **D347 · En la papelera, el error del pedido que junta varios proyectos es una línea con un *Retry* que repite
  ese pedido** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). La línea dice de cuántos proyectos y por
  qué, sin nombrarlos. *Retry* vuelve a hacer el pedido único, no uno por proyecto: si ese pedido no sale nunca, la
  papelera de cada proyecto se sigue viendo abriéndolo (*This project*). La otra opción: que *Retry* pida proyecto
  por proyecto, y que cada uno muestre su propio error.
- **D348 · Lo tipeado en un comentario cuando la app se reemplaza sola queda en un cartel fijo hasta copiarlo o
  descartarlo** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). Otra pestaña que toma el control, sacar
  a la persona, quedarse sin proyectos, un error que frena la app o la sesión que se corta: el texto aparece arriba de
  la pantalla que quedó, entero, con *Copy text* y *Discard* (que pregunta si no se copió), y cerrar o recargar
  pregunta mientras no se copió. También queda en la pantalla de entrada si la sesión se cortó sin preguntar (vive en
  la memoria de esa ventana; salir de la cuenta diciendo que sí a perderlo no lo deja). Las otras opciones: el aviso
  de siempre con 15 segundos en esas pantallas (la persona puede no estar mirando), o guardar el borrador en el
  dispositivo (el diseño de D339, con sus preguntas abiertas). **Para que Lega lo revise:** en la pantalla de entrada,
  sin sesión, el cartel muestra lo de la última cuenta (lo puede ver quien esté frente a esa ventana); si entra otra
  cuenta, se descarta (D350).
- **D349 · Después de un «sí» de la app a perder un comentario a medio escribir, el navegador no pregunta de nuevo**
  (2026-10-07; tomada al implementarlo, Lega la puede cambiar). Vale para *Reload*, forzar la actualización, cambiar
  o quitar el workspace, y solo para lo escrito tal como estaba al contestar; si la salida no ocurre, deja de valer.
  Cambiar de workspace con un comentario y algo sin subir hace una sola pregunta con las dos cosas. La otra opción:
  dejar las dos preguntas (la de la app dice qué se pierde; la del navegador, genérica, no). El «sí» de salir de la
  cuenta se anota recién cuando la salida se ejecuta (cancelar la ventana de salir no deja nada anotado). Lo que quedó
  en el cartel sin copiar solo lo cubre un «sí» a una pregunta que lo contó (salir de la cuenta, cambiar o quitar el
  workspace) y tal como estaba: el de *Reload* o forzar la actualización cuenta solo los cuadros abiertos, así que con
  un cartel el navegador sigue preguntando. Salir de la cuenta descarta el cartel recién cuando la salida ocurrió.
- **D350 · Lo que quedó en el cartel es de la cuenta que lo escribió: entra otra y se descarta; salir de la cuenta lo
  cuenta** (2026-10-07; tomada al implementarlo, Lega la puede cambiar). Si entra otra cuenta en la misma ventana, los
  textos de la anterior se descartan (no se esconden: no quedan en memoria). Las salidas de la cuenta (el menú, la
  pantalla de «sacaron a la persona», la sin proyectos, el error del arranque) cuentan los textos sin copiar del cartel
  en la misma oración que un comentario a medio escribir, y con el «sí» lo descartan. La otra opción: esconderlos
  mientras está la otra cuenta y devolverlos si vuelve la primera (quedan en memoria a mano de otra cuenta).

- **D355 · Estructura estándar de un proyecto: escenas, locaciones y días relacionados** (2026-10-08; tomada al
  reorganizar un proyecto importado de Coda, Lega la puede cambiar). El árbol va por etapas (Mapa,
  Preproducción con desglose, locaciones y scoutings, y decorados; Rodaje con un día por página; Tablas y referencia;
  Archivo); la escena es el eje, con su número completo en el título y sus fichas de desglose adentro; el reporte es el
  día y no se parte; cada relación se escribe una vez donde nace y lo inverso es derivado; sin galerías ni `#` por
  ahora. Detalle y alternativas descartadas (páginas índice por día, la escena como contenedora de reportes partidos):
  `Doc_Estructura_Proyecto.md`, ES1 a ES10.
- **D356 · El aviso de un comentario cerrado con *Copy text* no lo saca ningún otro aviso** (2026-10-08; tomada al
  implementarlo, Lega la puede cambiar). Es lo único que queda de lo tipeado: los avisos que llegan mientras está a la
  vista esperan su turno y salen cuando vence o lo cierran (`keep` en `notice.ts`). La otra opción: mostrar dos avisos
  a la vez, uno encima del otro (más lugar tapado y más casos de superposición).
- **D357 · Un aviso sin botón que llega sobre uno con botón (*Undo*, *Redo*) sale enseguida, y el del botón vuelve
  después con lo que le quedaba (al menos 6 segundos)** (2026-10-08; tomada al implementarlo, Lega la puede cambiar).
  Un aviso sin botón suele ser la respuesta a lo que la persona acaba de hacer y no puede esperar 15 segundos. Uno con
  botón que llega sobre otro con botón lo reemplaza, y el anterior no vuelve (*Undo* y después *Redo*: vale el último).
  La otra opción, la que proponía el roadmap: que el aviso sin botón espere a que venza el que tiene uno.
- **D358 · Lo que espera detrás de un aviso de comentario cerrado vence y tiene tope** (2026-10-08; tomada al
  implementarlo, Lega la puede cambiar). Un aviso que esperó más de lo que iba a estar a la vista (6 o 15 segundos) ya
  no sale: era de otra página o de otra tecla. Esperan como mucho los últimos tres, sin contar otros avisos de
  comentarios cerrados, que esperan todos y no vencen. La otra opción: mostrar todos, en orden, por viejos que sean.
- **D359 · La pregunta de salir dice «A comment you wrote…» (antes «you are writing»)** (2026-10-08; tomada al
  implementarlo, Lega la puede cambiar). La misma oración cuenta los cuadros abiertos y los textos sin copiar del cartel
  (D350), que ya no se están escribiendo; «que escribiste» vale para los dos. Vale para salir de la cuenta, quitar y
  cambiar de workspace. La otra opción: dos oraciones distintas según qué se cuenta (más textos, y una pregunta más
  larga cuando hay de los dos).
- **D370 · El árbol que sigue a la página no le roba el desplazamiento a quien lo mueve a mano** (2026-10-08; tomada
  al implementarlo, Lega la puede cambiar). Si la persona movió la barra lateral (rueda, dedo, barra, teclado) en los
  últimos 200 ms, llevar la fila a la vista espera a que frene, y se rinde a los 5 s. La otra opción: desplazar igual,
  aunque la persona esté moviendo el árbol (el árbol se le escapa de la mano).
- **D371 · Hacia arriba, si la fila cabe en la primera pantalla, el árbol vuelve al principio** (2026-10-08; tomada al
  implementarlo, Lega la puede cambiar). Así reaparece el selector de proyectos arriba. La otra opción: el movimiento
  mínimo, con la fila pegada al borde de arriba (más quieto, pero el selector queda escondido).
- **D372 · Los días de rodaje se marcan solo con la carpeta de reportes (`dayReports`), nunca con `holds: 'day'`**
  (2026-10-08; tomada al implementar D369, Lega la puede cambiar). *Type* → *Shoot days* y *Use for day reports* escriben
  `dayReports` y sacan un `holds` de otro tipo; *Scenes*, *Locations*, *Nothing in particular* y *Stop using for day
  reports* lo dejan de usar (`dayReports: false`). Una carpeta de reportes deducida por sus reportes también es de días,
  y `holds: 'day'` se lee igual (salvo con `dayReports: false`). La otra opción: escribir las dos claves (se
  desincronizan: dejar de usarla para reportes dejaría vivo `holds: 'day'`).
- **D373 · La marca de una página nueva se escribe al tener título, no al crearla vacía** (2026-10-08; tomada al
  implementarlo, Lega la puede cambiar). El «+» no sabe si la página va a ser una escena o un grupo (`106 | Episodio 6`,
  `Bloque 3`); mientras no tiene título, la carpeta ya le da el tipo al leer. Crear con título (*New day report*) marca
  enseguida, y *Scene*/*Location* marcan al aplicarse. La otra opción: marcar al crear (un episodio nuevo quedaría escena).
- **D374 · Desmarcar una carpeta deja las marcas de sus páginas** (2026-10-08; tomada al implementarlo, Lega la puede
  cambiar). Una escena sigue siendo escena; se cambia de a una con *Type* → *None of these*. La otra opción: sacarlas
  (se pierde lo que sabe un invitado que ve la página sin su carpeta).
- **D375 · Mover adentro de una carpeta con tipo marca lo que no tenía marca; sacar no desmarca** (2026-10-08; tomada al
  implementarlo, Lega la puede cambiar). Con un episodio entero, también sus escenas. Nada automático pisa una marca de
  otro tipo ni «nada de esto». La otra opción: que la marca siga siempre a la carpeta (una escena archivada dejaría de
  serlo).
- **D376 · El número de escena sigue al título confirmado, esté donde esté la página** (2026-10-08; tomada al
  implementarlo, Lega la puede cambiar). Si el título trae otro número canónico se actualiza; si no trae ninguno, el
  guardado se queda (también al elegir *Scene* sobre una escena que ya lo es). La otra opción: actualizarlo solo adentro
  de la carpeta (afuera quedaría desactualizado).
- **D377 · Sin episodio no hay número de escena** (2026-10-08; tomada al implementarlo, Lega la puede cambiar). `074 |
  título` en un largo queda escena sin `code`: el contrato es `EP_NNN`. La otra opción: guardar `074` (un formato
  distinto que el motor tendría que distinguir); queda para cuando se mida un largo.
  Reemplazada por D383.
- **D378 · *Type* marca también la página misma** (2026-10-08; tomada al implementarlo, Lega la puede cambiar): *This
  page is: Scene / Location / Shoot day / None of these*, en el mismo submenú que *Pages created inside are*. Es la forma
  de corregir una página mal clasificada por su carpeta. La otra opción: solo la carpeta (sin arreglo para un caso
  suelto).
- **D379 · La tira de la página vacía ofrece las plantillas según el lugar** (2026-10-08; tomada al implementarlo, Lega
  la puede cambiar). *Scene* en una carpeta de escenas, *Location* en una de locaciones, *Tech scout* y *Creative scout*
  adentro de una locación, *On-Set Report* en una de días; en otro lado, las tres de siempre. *More…* muestra las siete.
  La otra opción: las siete siempre (una tira demasiado larga).
- **D380 · El rótulo de los días en castellano es «DÍAS»** (2026-10-08; tomada al implementarlo, Lega la puede
  cambiar). El árbol mide 288 px y el rótulo no se achica. La otra opción: «DÍAS DE RODAJE» (le come el nombre a la
  carpeta).
- **D381 · Un link público no sabe el tipo de las páginas** (2026-10-08; tomada al implementarlo, Lega la puede
  cambiar). `plink_tree` manda solo `header` y `format`; mostrarlo pide una migración que sume `entity`, y no hace falta
  para el primer hito. La otra opción: hacer la migración ahora.
- **D382 · El título escrito en la página cuenta para el tipo recién al confirmarlo** (2026-10-08; tomada en la
  corrección de la auditoría, Lega la puede cambiar). El título se guarda en cada pausa de 300 ms; la marca y el número
  se escriben con Enter, al salir del campo, al cambiar de página o al cerrar la app. Así un episodio tipeado con una
  pausa antes del número no queda escena, y no se suben números a medio escribir (`105_000`, `105_007`). La otra opción:
  corregir sola una marca puesta por la carpeta mientras la página no tenga hijos ni contenido (no distingue una marca
  puesta a mano).

- **D383 · Un proyecto sin episodios numera sus escenas con 3 cifras y su letra (`074`, `069A`)** (2026-10-08; tomada al
  implementar el motor de relaciones, E1; reemplaza a D377; Lega la puede cambiar). El lector las reconoce con
  «Escena/Esc/Sc/Scene» delante, como plano `ABC_074_010`, o primero en un título con ceros, con letra o seguidas de
  `|`, `-`, `:`, `.`, INT/EXT o nada; «plano 12», «toma 74» y un número suelto nunca. `kind.ts` saca `074` del título
  sin episodio de contexto (después de las formas con episodio) y lo acepta como código guardado; un número sin
  episodio no reemplaza uno guardado con episodio. Un título de solo `074` en la carpeta de escenas sigue siendo un
  grupo. La otra opción: largos sin número (no se reconocerían). Ajustada en la corrección de la auditoría (D391).
- **D391 · En un largo, lo primero de un título cuenta como escena solo con 3 cifras o seguido de INT/EXT**
  (2026-10-08; corrección de la auditoría de E1, B1; Lega la puede cambiar). Cuenta `074`, `074A` (con ceros, sigan con
  lo que sigan), `120 | Plaza` (3 cifras con un separador o nada después), `12 - INT. COCINA`, o con «Escena/Sc»
  delante; nunca una letra pegada a 1–2 cifras («3D Tracking», «4K Plates», «2D») ni una lista numerada («1. General»).
  `kind.ts` igual: sin episodio, 3 cifras o «Escena» delante; y en la carpeta de escenas de una serie no hay número sin
  episodio («100 | Notas» al lado de los episodios). Lo dibujado en un título decide de quién son las fotos de la sección.
  La otra opción: la regla de D383 (títulos comunes de VFX se volvían escenas con sus fotos).
- **D392 · «Esc» sin punto cuenta solo con un número de 2 cifras o más** (2026-10-08; corrección de la auditoría de E1,
  O3; Lega la puede cambiar). «Presioná Esc 2 veces» es la tecla; «Esc. 2» y «Esc 27» sí. La otra opción: pedir «Esc»
  al principio del bloque (deja afuera «ver Esc 27»).
- **D384 · El índice del proyecto se guarda entero en el dispositivo** (2026-10-08; E1, Lega la puede cambiar). El texto
  de cada bloque y lo de cada bloque para las relaciones, con la marca `version:cursor` de la página, en `meta`
  (`searchIndex:`); al abrir la app solo se lee lo que cambió, también para ⌘K. Una página con ediciones sin subir se
  relee igual. 7 MB para un proyecto como FARO. La otra opción: guardar solo las referencias (cada inicio volvería a
  abrir todos los documentos para la búsqueda).
- **D385 · «Escena/Sc/plano/toma» cuentan como palabra entera delante del número** (2026-10-08; E1, Lega la puede
  cambiar). En la maqueta «disc 27» valía como «sc 27». En FARO no cambia nada. La otra opción: la regla de la maqueta.
- **D386 · El progreso de la primera lectura se muestra solo con 20 páginas o más por leer** (2026-10-08; E1, Lega la
  puede cambiar). «Reading 340 of 921…» en un renglón después del árbol, pegado al borde de abajo de la barra lateral, chico y
  apagado, con un tooltip; se va solo. Una
  lectura chica no lo muestra (sería un parpadeo). La otra opción: mostrarlo siempre que lee.
- **D387 · `graph: false` saca una página y todo lo de adentro de las relaciones** (2026-10-08; E1, Lega la puede
  cambiar). Clave de `PageSettings`, no se hereda con `resolveSetting`, viaja al exportar e importar. Para `90 |
  Archivo` y los backups que repiten nombres. La otra opción: plegarlas como páginas índice (seguirían sumando ruido).
- **D388 · La ayuda explica la primera lectura** (2026-10-08; E1, Lega la puede cambiar). Entrada *Reading the project*
  en *Find*: el usuario ve el rótulo. La otra opción: sin entrada hasta que se vean las cabeceras (E3).
- **D389 · Cerrar el panel de buscar ya no corta la lectura del proyecto** (2026-10-08; E1, Lega la puede cambiar).
  Las relaciones la retienen. La otra opción: cortarla y que las relaciones la vuelvan a pedir.
- **D390 · Releer después de un cambio del árbol o una sincronización espera 300 ms; una edición, 500 ms** (2026-10-08;
  E1, Lega la puede cambiar). Un título que se escribe no relee el estado de todas las páginas por tecla. La otra opción:
  releer en el acto.
- **D393 · «Planned at» de una escena son las locaciones que nombra su propio desglose** (2026-10-08; E3, Lega la puede
  cambiar). La escena y sus fichas; se rotula «named in its breakdown». El motor no lee campos («Locación real»). La otra
  opción: esperar a leer campos de las fichas (sin dato hasta entonces).
- **D394 · En el teléfono la cabecera viva de escena y de locación arranca plegada en un renglón** (2026-10-08; E3, Lega
  la puede cambiar). Lo elegido se recuerda por tipo (escena / locación) en el dispositivo, también en la computadora. La
  otra opción: plegada solo la del día (C7 B2), abierta en escena y locación.
- **D395 · «No VFX» solo con un campo o una celda que lo dice entero, y para la escena entera solo si lo dice la escena
  o todas sus fichas con texto** (2026-10-08; E3, corregida al auditar la v0.238; Lega la puede cambiar). «No VFX» o
  «VFX…: No VFX»; una frase que lo nombra de pasada no cuenta. Una ficha «No VFX» al lado de otras con DMP o CG (FARO
  105_062) dice «No VFX in 1 of 4 cards», no «No VFX»; una ficha sin texto no cuenta. La otra opción: una sola ficha
  marca la escena (afirmaba de más).
- **D396 · La tira de fotos de la cabecera muestra la cantidad, sin «All N · by source»** (2026-10-08; E3, Lega la puede
  cambiar). La vista por fuente y el carrete de varias páginas son de E8; tocar una foto lleva a su sección. La otra
  opción: un botón que todavía no hace nada.
- **D397 · Las páginas índice no aportan extractos, días ni fotos a la cabecera** (2026-10-08; E3, Lega la puede
  cambiar). Van plegadas en un botón «N index pages». La otra opción: listarlas con las demás (inundan la cabecera).
- **D398 · La locación de un día de rodaje es la que nombra su título** (2026-10-08; E3, Lega la puede cambiar). Vale
  para «filmada en» de la escena y para los días de la locación, y se rotula «per the day title» (C8 §7.2). La otra
  opción: una fila *Location* bajo cada sección (no existe todavía).
- **D399 · Ir al lugar exacto deja abierta, para vos, la sección colapsada** (2026-10-08; E3, Lega la puede cambiar).
  Como «Ir al bloque» de los comentarios; la búsqueda, en cambio, la vuelve a cerrar al terminar. La otra opción: abrirla
  solo mientras dura el resaltado.
- **D400 · Lo de adentro de un día que no es su reporte (un plan, una hoja de llamado) dice «planeada», nunca
  filmada** (2026-10-08; E3, Lega la puede cambiar). La cabecera de la escena lo muestra como «planned in «Plan | Día
  60»» y la locación no cuenta esa escena en ese día. En FARO, los 35 plannings son «parte de» su día y nombran 115
  escenas. La otra opción: sumarlos como menciones del día (parecería filmada).
- **D401 · Quien no ve el proyecto entero lee las ausencias como «you can see»** (2026-10-08; corrección de la auditoría
  de E3, O1; Lega la puede cambiar). Un invitado a una rama (sin ser dueño, admin ni tener permiso sobre el proyecto)
  ve «No report section you can see» y «No report section you can see yet: …», con un tooltip que dice que un reporte
  que no ve puede tener la sección. La otra opción: no mostrar la ausencia (el invitado no sabría por qué está vacío).
- **D402 · Mientras el índice lee, el renglón plegado muestra solo lo que ya encontró y «Reading…»** (2026-10-08;
  corrección de la auditoría de E3, B2; Lega la puede cambiar). Nada de ceros ni de «No report section» hasta que la
  lectura termina; el punto «Reading…» va también en el renglón (el teléfono arranca plegado, D394). La otra opción:
  «Reading…» en lugar de cada cifra (un renglón largo que no dice nada).
- **D403 · En FARO los días se marcan por bloque, no en `2 | Rodaje`** (2026-10-08; E4, Lega la puede cambiar).
  *Type* → *Shoot days* en `Bloque 1`, `Bloque 2` y `Europa`: en su primer nivel alcanza la fecha y salen los 73 días.
  Con `2 | Rodaje` los bloques son grupos y adentro de un grupo un día pide fecha y número: los 14 «Sin reporte» quedan
  afuera (59 de 73). *New day report* desde un día crea en su bloque. Revertir: *Nothing in particular* en cada bloque y
  *Shoot days* en `2 | Rodaje`.
- **D404 · Escenas y locaciones se marcan en la carpeta de arriba** (2026-10-08; E4, Lega la puede cambiar).
  `1.1 | Desglose` → *Scenes* (los cinco episodios quedan grupos solos) y `1.2 | Locaciones y scoutings` → *Locations*
  (los scoutings, «parte de» su locación). `1.3 | Decorados` no se marca: decorado no es locación (ES3).
- **D405 · Los títulos de escena de FARO llevan `101_074`** (2026-10-08; E4, Lega la puede cambiar). Solo la tercera
  parte: `074 | título | 101-074` → `074 | título | 101_074`, 226 títulos. El motor no lo necesita (saca el número del
  corto y el episodio), pero lo visible va en la forma canónica (D368). El número guardado no cambia.
- **D406 · `graph: false` solo en `90 | Archivo`** (2026-10-08; E4, Lega la puede cambiar). El backup de BD Main
  duplicaría todo el desglose. BD Main, Rodaje Planning, `1.3 | Decorados` y los grupos EP quedan en el grafo como
  fuentes originales; la cabecera las pliega como páginas índice. Revertir: borrar la clave `graph` de la fila.
- **D407 · En la ficha de un día con reporte se van Escenas y Planning; quedan Fecha, Día y Locación** (2026-10-08; E4,
  Lega la puede cambiar). Escenas listaba también las planeadas y, como link en un día, el motor las contaba filmadas
  (99 falsas); Planning repite el árbol. Fecha, Día y Locación los lee *New day report*. En los 15 días generados se va la
  ficha entera y su nota.
- **D408 · Se borran las primeras líneas de identidad de escena y de locación** (2026-10-08; E4, Lega la puede
  cambiar). La de locación («Montelindo · también: Montelindo 1, Montelindo 2») relacionaba lugares que el armado
  separó. Los alias quedan en la reorganización para cuando la app tenga alias de locación. Efecto: ⌘K ya no encuentra
  la escena por `101-074` (roadmap R).
- **D409 · Lo generado se borra; lo escrito por alguien se queda** (2026-10-08; E4, Lega la puede cambiar). Fichas,
  secciones «Relacionado · generado», leyendas, índices de carpeta y `## Notas` vacío se van (3.223 bloques en 365
  páginas, 116 filas); un bloque que no tiene la forma exacta de lo generado corta la limpieza de su sección y se queda.
  Las escenas y locaciones quedan como página libre debajo de la cabecera viva.
- **D410 · Los renglones «→ Escena» de los reportes se conservan con el número `101_074`** (2026-10-08; E4, Lega la
  puede cambiar). 126 renglones, 139 links: se reescribe solo el texto del link, con el mismo destino.
- **D411 · `00 | Mapa` va a la papelera** (2026-10-08; E4, Lega la puede cambiar). Era una foto congelada del día de la
  importación; lo reemplaza el Mapa vivo (roadmap R). Se restaura desde la papelera.
- **D412 · Los 15 días sin reporte se quedan como páginas vacías** (2026-10-08; E4, Lega la puede cambiar). Son días
  planeados; la cabecera del día los va a llenar en vivo. La otra opción: mandarlos a la papelera.
- **D413 · La base real se toca con la app de desarrollo y el código de la app** (2026-10-08; E4, Lega la puede
  cambiar). Las marcas con clicks en el menú *Type*; el renombre, la limpieza y el Mapa por el gancho de desarrollo
  (`__shotdocsDev`), una transacción de Yjs por página, siempre con ensayo antes; la verificación, desde un perfil de
  navegador nuevo que baja todo del servidor. La otra opción: escribir en la base por SQL (salta las reglas de la app).
- **D414 · FARO pasa a vivo después de E1, E2 y E3 en `main`** (2026-10-08; E4). Sin el motor no hay verificación y sin
  la cabecera no se ve el resultado.
- **D415 · La foto de antes se toma después de las marcas; antes de escribir nada, la foto sin marcas y el ensayo**
  (2026-10-08; E4, al ejecutar). Sin marcas el motor no reconoce entidades y la comparación con la simulación no dice
  nada; para saber si FARO había cambiado antes de escribir alcanzan el emparejado del árbol (921 de 921) y el ensayo de
  la limpieza, igual página por página (365 de 365). La foto con marcas dio 18 bien y 10 mal (la simulación, 17 y 11): el
  Mapa ya no tenía la frase «Todo lo demás lo arma el mapa», reemplazada por otra el mismo día, y se fue a la papelera.
- **D416 · Un paréntesis no da alias de locación; el nombre sin él, solo con dos palabras o más y sin compartir**
  (2026-10-08; corrección de la auditoría de E4, hallazgo 1; Lega la puede cambiar). Qué pasaba: el registro tomaba
  como alias lo de adentro del paréntesis y el nombre sin él. `Europa (plates)` volvía locación a «plates» (cualquier
  reporte de VFX: «2 plates de humo negro», «Plates furgoneta»), cinco «… (Europa)» compartían «Europa» y `Lümmen
  (Europa)` tomaba el «Lümmen» del guion. En FARO, 36 pares página–locación sin respaldo: la escena 101_074 «planeada
  en Europa (plates)» y esa locación con 14 días ajenos. Medido sobre FARO real contra la reorganización como única
  verdad: sin ningún alias del paréntesis, 0 falsos pero se pierden «La Alameda» y otros nombres (50 de 58 días con su
  lugar por el título); con el nombre sin paréntesis si no se comparte, 5 falsos («Lümmen»); sumando el paréntesis
  único que no es palabra común, 6 («Magnolia»). Elegí el nombre sin paréntesis solo con dos palabras o más y sin
  compartir: 0 falsos, 131 de 176 «planeada en» bien (antes 133, con 17 de más; ahora 6 de más, ninguna por alias).
  Una sola palabra suele ser la ciudad o el sustantivo de la historia; en el texto, «Conventillo», «Blankenburgo» y
  «Lümmen» solos no se reconocen hasta que existan los alias de locación (en el título de un día, sí: D417). Revertir:
  volver a sumar el paréntesis y el nombre sin él en `locationFromTitle` (`src/relations/register.ts`).
- **D417 · El nombre sin paréntesis de una sola palabra vale solo para el lugar de un día por su título** (2026-10-08;
  re-verificación de E4, R1; decidida sin Lega, la puede cambiar). Qué pasaba: con D416, tres días
  verdaderos según la reorganización perdieron su lugar (D398): «Día 73 | Conventillo», «Día 78 | Lummen Puente y
  calle» y «Día 79 | Blankenburgo»; sus locaciones decían que ningún día las nombra en el título y sus escenas
  mostraban esos días sin lugar. Los falsos de «Lümmen» que motivaron D416 venían del texto del guion, no de títulos de
  día. Opciones: dejarlo así (tres días sin lugar), volver a la regla de antes en todos lados (vuelven los falsos del
  texto) o aceptar la palabra sola solo en el título de un día. Elegí la última: si ninguna otra locación comparte ese
  nombre, cuenta en el título de un día (`dayTitleAliases` en el registro, `scan(…, { dayTitle: true })` en `dayRef`) y
  en ningún otro texto. Medido sobre FARO real: de los 70 días con locación en la reorganización, 57 la reciben por su título y
  0 reciben una falsa (como antes de D416; los otros 13 usan otro nombre y esperan los alias), 0 pares nuevos
  sin respaldo (28 de 28). Revertir: sacar `dayTitle: true` en `dayRef` (`src/relations/liveView.ts`).
- **D419 · Un campo de una página es una fila de una tabla de dos columnas (cualquier rótulo), o un título o un
  renglón «Rótulo:» con un rótulo conocido** (2026-10-08; E3b, Lega la puede cambiar). Los rótulos conocidos están en
  `FIELD_LABELS` (`src/relations/fields.ts`), en castellano e inglés, sin tildes ni mayúsculas. Un renglón cuenta solo si
  empieza con el rótulo y dos puntos: «open question» en el medio de un texto no es un campo. La otra opción: cualquier
  título o «algo:» como campo (todo reporte con «Llamado 7:00» o «Escena 105_027» sumaría campos de mentira).
- **D420 · El valor de un título-campo llega hasta el próximo título o hasta un renglón que es otro campo**
  (2026-10-08; E3b, Lega la puede cambiar). Así «Consultas» con «Open question: …» abajo son dos preguntas. La otra
  opción: hasta el próximo título de su nivel o mayor, como las secciones (se tragaría los subtítulos de una ficha).
- **D421 · Las tablas guardan en el índice la fila y la columna de cada celda** (`BlockMeta.cells` y `cols`;
  2026-10-08; E3b). Sin eso una celda vacía corre los valores de toda la ficha. Sube `CACHE_FORMAT` a 2: la primera vez
  después de actualizar, el dispositivo relee cada página una vez (como la primera lectura; medido en FARO: 4,6 s en
  la PC, ~23 s con la CPU ×4). Una versión vieja abierta (v0.238) y la nueva alternando sobre el mismo dispositivo se
  pisan la caché: cada una relee todo al recargar después de la otra (no se pierde nada; cada una descarta el formato
  ajeno); se termina cuando la vieja se actualiza, y `min_app_version` lo acota. La otra opción: emparejar las unidades
  de a dos (falla con la celda vacía de *Notas*, que FARO tiene).
- **D422 · La pregunta abierta de la escena es la primera de su desglose (la escena, después sus fichas en el orden del
  árbol); dos fichas con el mismo primer renglón cuentan como una («in 2 cards»); tocarla abre la ficha con la pregunta
  resaltada** (2026-10-08; E3b, Lega la puede cambiar). Un valor «—», «n/a» o vacío no es una pregunta. La maqueta
  agrupaba por el texto entero y no la hacía tocable. Se revierte en `sceneLive` (`questions`) y `QuestionRow`.
- **D423 · Los decorados de una escena salen del campo *Locacion Guion* / *Sets* de la escena y de sus fichas**
  (2026-10-08; E3b, Lega la puede cambiar). Con link, el chip lleva a la página del decorado si la persona la ve; si no
  la ve (un invitado), muestra el texto del link (que está en la ficha que sí ve) y no lleva a ningún lado. Sin link,
  cada renglón del valor es un chip que no lleva a ningún lado.
- **D424 · Los decorados de una locación son su propio campo *Sets* y las páginas sueltas (sin tipo y fuera de escenas,
  locaciones y días) cuyo campo *Locacion Real* la nombra; esas páginas salen de «Also named in»** (2026-10-08; E3b, Lega
  la puede cambiar). Es la tabla «Decorados» de Coda. «La nombra» es por su nombre o por un alias que el registro
  reconoce y que no comparte otra locación (corrección de la auditoría, B1: en FARO «Europa» le daba los 15 decorados
  de Europa a las seis locaciones «… (Europa)»); la regla de alias es la del registro, no se deriva del título. Un campo
  de lugar dice dónde se filma, como el título de un día: valen los alias de lugar del registro (`locDayTitleAlias`,
  D417), así «Locacion Real: Lümmen» es de `Lümmen (Europa)` si ninguna otra comparte «Lümmen». La fila *Sets* aparece solo si hay alguno; la nota de la maqueta
  «no art photos or art links in FARO» no va (habla de FARO, no de la app).
- **D425 · INT/EXT de la escena: los valores distintos de su desglose, hasta 3, separados por coma** (2026-10-08; E3b,
  Lega la puede cambiar). La maqueta mostraba solo el de la primera ficha; con fichas INT y EXT eso diría algo falso.
- **D426 · *Where* de una locación: las primeras coordenadas escritas en la locación o en sus scoutings (o un campo
  *Coordenadas* que dice una), solo las coordenadas, y tocarlas lleva a donde están escritas** (2026-10-08; E3b, Lega la
  puede cambiar). Coordenada = grados con hemisferio o un par decimal con signo o hemisferio; un par sin signo, solo
  como valor de un campo de coordenadas. «Ubicación: Ruta 205 km 40» o «Formato 1.7778, 2.3900» no son *Where*
  (corrección de la auditoría, O1 y O2). La maqueta mostraba el renglón entero («PBA 34° 46'…»). La otra opción: abrir un mapa (sale de la app con
  la ubicación: queda para cuando Lega lo pida).
- **D427 · Una ficha en la etapa *Breakdown* se titula con su *Shot Name* y muestra su *Descripción*** (2026-10-08;
  E3b, Lega la puede cambiar), como la maqueta. Sin esos campos, el título de la ficha y sus primeros renglones sin las
  tablas (antes salía el texto de la tabla, «Shot Name FARO_… INT/EXT…»).
- **D428 · Las filas que salen de campos aparecen solo cuando hay un valor, también mientras el índice lee**
  (2026-10-08; E3b). Nunca dicen «ninguno» ni «0 questions»: sería afirmar una ausencia que el dispositivo puede no
  saber todavía (D402) o que un invitado no puede ver (D401).
- **D429 · Las escenas de un día salen de los títulos de sección de su reporte: «shot» con algo escrito o fotos debajo,
  «prepared» si la sección sigue vacía, «shot · not in plan» si hay plan y no la nombra** (2026-10-08; E5, Lega la puede
  cambiar). Una fila por sección (la más externa de cada escena, con su parte); dos secciones vacías de la misma escena
  son una sola fila. Sin plan, nunca «not in plan». Una sección vacía nunca cuenta como filmada (§9.2 de la propuesta).
  La sección general del reporte («Info general», o la primera de arriba sin número) no es una fila: sus fotos son del
  día y van primero (como la maqueta; corrección de la auditoría, B1; vale también para el *Shoot* de la locación).
- **D430 · El plan de un día: su página *Plan* (lo de adentro del día, en el orden en que nombra las escenas) → las
  fichas con esa *Fecha Rodaje* (por número) → nada** (2026-10-08; E5). La maqueta ordenaba también el plan por número;
  el orden del plan es el del día de rodaje y es el que se usa para preparar. Las copias de fichas pegadas en el plan de
  otro día no cuentan (`cardFields`).
- **D431 · Una sección de arriba sin número y con fotos es una fila con aviso que lleva a la sección; sin *Assign***
  (2026-10-08; E5). Asignarle una escena es de E7 (el selector de `/`); el tooltip dice que escribir el número en el
  título la relaciona sola.
- **D432 · *Tomorrow* es el día siguiente por fecha entre los días que la persona ve; si no hay, no hay tarjeta**
  (2026-10-08; E5, Lega la puede cambiar). Crear el reporte de mañana desde la tarjeta queda en el roadmap. Un día se
  nombra corto en los botones y en la tarjeta: «Día 58», o su fecha («10/03») si el título no tiene número de día (los
  «Sin reporte» de FARO), con el título entero en el tooltip solo entonces; en el teléfono, *Live* y *Collapse* quedan
  siempre a la vista (corrección de la auditoría, B2 y O10).
- **D433 · Lo que se saca o se suma a la lista de mañana se recuerda en el dispositivo, como diferencia con el plan**
  (2026-10-08; E5, Lega la puede cambiar). No va al documento ni a la base: es la preparación de quien prepara; si el
  plan cambia, lo ajustado se sigue aplicando encima. La otra opción: escribirlo en la página *Plan* (tocaría lo de otro).
- **D434 · El título que agrega *Prepare* usa la palabra y el nivel que ya usa el proyecto** (2026-10-08; E5): el de las
  secciones de escena de mañana, de hoy o del día anterior más cercano («Escena», título 1 en FARO); si ninguno tiene,
  «Escena» o «Scene» por el idioma de la app y el nivel de los títulos de mañana. El número va como link a la escena
  (`/p/<id>`), sin el título de la escena.
- **D435 · *Prepare* agrega antes del renglón vacío del final (si lo hay) y solo para escenas con una página que la
  persona ve** (2026-10-08; E5). Una escena del plan sin página (pendiente) no se puede enlazar: se saltea.
- **D436 · Dos dispositivos que preparan a la vez sin red: al juntarse quedan títulos repetidos; *Prepare* de nuevo saca
  los títulos preparados y vacíos que sobran (deja el primero, o el que tiene algo escrito), solo el título, nunca solo**
  (2026-10-08; E5, Lega la puede cambiar). Yjs no puede fundir dos títulos insertados por separado. Solo cuenta el par:
  dos o más títulos con la forma de *Prepare* («Escena» + el número como link) de la misma escena; una sección escrita a
  mano («Escena 105_029a») nunca hace sacar nada, y el aviso de la tarjeta sale solo con ese par (corrección de la
  auditoría, B4). Se borra **solo el contenedor de cada título, directo en el Y.Doc** (por su id, verificado en el
  momento, en una transacción), nunca con el editor: `removeBlocks` pasa por y-prosemirror, que reutiliza contenedores y
  borraba el del renglón donde otro escribía (R2 de la re-verificación). El renglón vacío del repetido queda: si alguien
  escribe ahí sin red mientras otro limpia, su texto no se pierde (probado con una, dos y tres
  escenas y con el servidor de prueba), pero con varias escenas puede quedar debajo de la última sección de la tanda y
  no de la suya (auditoría, O-a; roadmap). La
  cabecera los cuenta una vez. Un título a mano idéntico al de *Prepare* (con el link) no se puede distinguir: dos de
  ellos vacíos de la misma escena se juntan igual. La otra opción: limpiar solo al abrir el reporte (borraría sin que
  nadie lo pida, quizás mientras otro escribe).
- **D437 · *Undo* de *Prepare* está en el aviso (15 s) y saca cada título agregado con su renglón solo si siguen iguales
  y vacíos; si lo agregado ya salió del dispositivo, saca solo los títulos** (2026-10-08; E5). Si queda alguno, el aviso
  lo dice. «Ya salió»: el servidor tiene algo de este dispositivo posterior a lo de antes de preparar, o hay una subida
  en camino (`syncedSV` y `pending` del estado de la página). Entonces otro dispositivo pudo recibirlo y estar
  escribiendo en ese renglón sin que llegue todavía: borrar el bloque se llevaría su texto (corrección de la auditoría,
  O1, con su prueba). El costo: renglones en blanco donde estaban las secciones, y el aviso lo dice. Sin red, *Undo*
  deja el reporte idéntico. Borra directo en el Y.Doc, bloque por bloque y verificando en el momento que cada uno sigue
  siendo lo agregado (mismo id, mismo texto, vacío): borrar con el editor perdía lo escrito bajo una sección que no era
  la última (R1). Si un título quedó adentro de otro bloque (la estructura no es la esperada), no borra nada y avisa. La maqueta mostraba además una franja con *Undo* en el
  reporte; sin una marca guardada de «preparado», la app no sabe después qué agregó *Prepare*.
- **D438 · Después de preparar, la app lleva al reporte de mañana con lo agregado resaltado** (2026-10-08; E5), como la
  maqueta.
- **D439 · En el editor de un reporte, al lado del link de un título que lleva a una escena, su título en vivo; debajo,
  la primera pregunta abierta de su desglose** (2026-10-08; E5, Lega la puede cambiar). Para cualquier título con link a
  una escena (no hay marca de «preparado» en el documento; los títulos sin link de FARO no la muestran, como la
  maqueta). Son decoraciones: no se guardan, no se copian, no se imprimen; tocar la pregunta abre la ficha.
- **D440 · Las preguntas abiertas del día: hasta 3, con la ficha y la categoría** (2026-10-08; E5). La maqueta mostraba
  solo la categoría; la ficha dice de dónde sale (como la escena, D422).
- **D441 · El día se pliega por su tipo y en el teléfono arranca plegado** (2026-10-08; E5), como la escena y la
  locación (D394) y como pedía B2 de C7.
- **D442 · Sin permiso de editar el reporte de mañana, la tarjeta se ve sin *Prepare* y dice por qué** (2026-10-08;
  E5). Las ausencias, para quien no ve todo el proyecto, dicen «you can see» (D401).
- **D443 · *Prepare* no toca un reporte que no está entero en el dispositivo (intenta bajarlo 8 s) ni uno con contenido
  que esta versión no conoce** (2026-10-08; E5). Sin el reporte entero no se puede saber qué secciones ya tiene:
  duplicaría.
- **D444 · *Prepare* lee el reporte en el momento, no la foto del índice** (2026-10-08; E5). La foto puede tener medio
  segundo de atraso o no haber leído lo que llegó por sincronización: con ella, preparar dos veces seguidas duplicaría.
- **D445 · La barra *Today* sobre el teclado y la ficha-chip del link quedan para E6/E7** (2026-10-08; E5). E5 escribe
  el link con la marca `link` de siempre; cómo se dibuja un link a una escena es del subrayado y de `/`.
- **D446 · Volver link un subrayado: Ctrl+Alt+K (⌘⌥K en la Mac) y el botón *Make it a link* del adelanto** (2026-10-08;
  E6, Lega la puede cambiar). La maqueta usaba ⌘↵/Ctrl+↵, que es el salto de hoja; Tab es la sangría. ⌘⇧K duplica la
  pestaña en Edge y abre la consola en Firefox; ⌘⌥L abre las descargas en Chrome y Safari de la Mac. La K es la del link
  (⌘K). Atajo `relLink` del registro.
- **D447 · Lo que llega de otro dispositivo se subraya en el momento** (2026-10-08; E6). y-prosemirror reemplaza el
  documento entero con cada cambio de Yjs (también deshacer): corrido así, el subrayado desaparecía medio segundo (un
  parpadeo). Se arma de nuevo en el momento; en una página que tarda más de 12 ms, se corre por el tramo distinto y se
  relee a los 500 ms.
- **D448 · La página de una escena o una locación no subraya la suya** (2026-10-08; E6). Su adelanto sería la página que
  se está viendo y volverla link, un link a sí misma.
- **D449 · La ficha también para los links a una locación** (2026-10-08; E6), como la maqueta (el encargo nombraba la
  escena); el título en vivo, solo de las escenas y solo en un título.
- **D450 · El título en vivo de un link a una escena va al final del título, en cualquier página** (2026-10-08; E6; O4
  de la auditoría de E5). Antes iba pegado al link y solo en los días: lo escrito después del link se leía como parte
  del título de la escena.
- **D451 · Tocar con el teclado cerrado abre el adelanto sin abrir el teclado; un segundo toque sobre el mismo lo cierra y
  pone el cursor. Con el mouse, el adelanto es solo al pasar: el click pone el cursor** (2026-10-08; E6). Con el teclado
  abierto, tocar solo pone el cursor (C7, B3).
- **D452 · La barra *Today*: las escenas del plan del día (si no hay plan, las que tienen sección), la locación, la cámara
  si el teléfono saca fotos y el micrófono del dictado; el botón redondo de dictar se esconde mientras está** (2026-10-08;
  E6, Lega la puede cambiar). El botón quedaba encima de la barra; la maqueta del flujo ya tenía el micrófono en ella.
- **D453 · Una letra de unidad pegada (`1080p`, `1080i`, `4050K`, `2030h`) no hace escena en el texto si no existe la
  escena con esa letra** (2026-10-08; E6; auditoría de la v0.237). Con el subrayado se vería en cualquier reporte de VFX.
  En FARO no cambia nada.
- **D454 · El adelanto de un pendiente solo dice que no existe; *Create* y *Assign* quedan para E7** (2026-10-08; E6).
- **D455 · El adelanto con el mouse se abre solo después de un movimiento real del puntero** (2026-10-09; E6, B1 de su
  auditoría). Al dibujarse el subrayado a los 500 ms, debajo del puntero quieto, Chromium manda `pointerover` al elemento
  nuevo y el adelanto se abría solo mientras se escribía. Ahora cada tecla desarma el mouse y recién un `pointermove` a
  otra posición lo vuelve a armar; el toque y mantener apretado no cambian.
- **D456 · Con texto elegido no sale el adelanto del mouse, y uno abierto con el mouse se cierra** (2026-10-09; E6, O4).
  Con un doble click sobre un subrayado salían a la vez la barra de formato y el adelanto. Elegir es para dar formato; el
  adelanto vuelve al pasar el mouse con el cursor sin elegir nada. Lo abierto por toque no se toca.
- **D457 · Lo que una edición de acá toca por dentro de un subrayado se saca hasta la relectura** (2026-10-09; E6, O5).
  Reemplazar con buscar «105_029» por «105_025» dejaba medio segundo el adelanto de 105_029. Escribir pegado a un
  subrayado, antes o después, no lo apaga.
- **D458 · Ctrl+Alt+K (⌘⌥K) donde no hay nada para volver link muestra un aviso corto** (2026-10-09; E6, O3): «Nothing
  to link here», «105_120 doesn’t exist yet: nothing to link to» o «It’s already a link». Responde a una tecla apretada a
  propósito, así que no molesta. En solo lectura y sin el subrayado (la exportación), nada.
- **D459 · ⌘⌥K se queda aunque Firefox de la Mac lo use para su consola** (2026-10-09; E6, O6; Lega la puede cambiar).
  No hay una combinación con K libre en los navegadores de la Mac (⌘⇧K y ⌘⌥L chocan en Edge, Chrome y Safari); en
  Firefox de la Mac queda el botón *Make it a link* del adelanto. Anotado en `Doc_Relaciones.md`, sección 14.
- **D460 · «la 5029h» (una parte con letra `p`, `i`, `k` o `h` sin escena propia) ya no se reconoce en el texto**
  (2026-10-09; E6, O7). Es el precio de D453: esas letras son mucho más a menudo unidades (`1080p`, `2030h`) que partes. Con «Escena»,
  «plano» o en un título se sigue reconociendo; si existe la escena con esa letra, también. En FARO no cambia nada.
- **D466 · En la escena, una fuente por sección de reporte («Día 59 · Escena 105_027b»), no una por día** (2026-10-08;
  E8). La maqueta juntaba el día; el encargo pedía la sección, y una sección es un lugar exacto (el Día 76 tiene dos).
- **D467 · El carrete recibe todas las fotos de la galería aunque haya una fuente elegida** (2026-10-08; E8), empezando
  por la tocada; cada foto dice su fuente. Se revierte en `PhotoSources` (`entries`).
- **D468 · Cada foto del carrete lleva a su propio bloque; la fuente elegida, a la sección entera** (2026-10-08; E8).
- **D469 · En la locación, un grupo por día entero, uno por decorado-página y ninguno vacío** (2026-10-08; E8). La
  maqueta mostraba «Art (sets)» vacío con su explicación; la fila *Sets* de la cabecera ya lo dice.
- **D470 · Desde el carrete de varias páginas no se anota; las anotaciones se ven** (2026-10-08; E8), de una copia de
  lo guardado de cada página (solo lectura).
- **D471 · Las miniaturas de los renglones de día y de los extractos siguen yendo a su lugar** (2026-10-08; E8): el
  carrete se abre desde la tira y la galería. Se cambia en `Thumbs` y `ExcerptCard` (`LiveHeader.tsx`).
- **D472 · Técnico o creativo sale del título; la fecha, del campo *Date*/*Fecha* o del principio del título**
  (2026-10-08; E8). Sin tipo en el título, «Scouting».
- **D473 · Con más de una ficha con fotos, una fuente por ficha con su plano** (2026-10-08; E8; la maqueta: un solo
  «Breakdown»). En FARO la 105_027 tiene dos fichas con una foto cada una.
- **D474 · Ir a una foto pasa el id por un módulo aparte (`photoTarget.ts`), no por el pedido de la búsqueda**
  (2026-10-09; corrección de E8, B1): así el editor y `ResultRequest` no cambian (los tocan otros frentes). La foto en
  línea se resalta sola y queda centrada aunque crezca al cargar.
- **D475 · Dos fuentes del mismo tipo con exactamente las mismas fotos son una sola** (2026-10-09; O1): la misma
  imagen en dos fichas era dos botones con la misma foto.
- **D476 · En la miniatura, el rótulo corto (el día; el tipo y la fecha del scouting); el entero, en el selector**
  (2026-10-09; O1). El arte de un decorado: «Art · Negocio de Lanas» (O2).
- **D477 · En el teléfono el selector de fuentes es un renglón que se desliza de costado** (2026-10-09; O1): eran 6
  renglones a 390 px. La página no se desliza.
- **D486 · El mapa se abre desde una fila *Map* arriba de *Pages* en la barra lateral, en `/map/<pestaña>`**
  (2026-10-08; E9, Lega la puede cambiar). Como la maqueta; solo en un proyecto con escenas, locaciones o días (en uno
  sin tipos sería una pantalla vacía) y con «N pending» solo si hay alguno. Cada pestaña tiene su dirección (se puede
  volver con atrás y abrir aparte). La otra opción: un ítem del menú del proyecto (más escondido).
- **D487 · El mapa se arma en una sola pasada (`projectMap`) con las reglas de la cabecera viva** (2026-10-08; E9):
  «filmada» = una sección de un reporte; la locación de un día, la de su título (D398); «planeada en», lo que nombra su
  desglose (D393). Armar la cabecera de cada una de las 226 escenas y 52 locaciones repetía la pasada entera cada vez.
- **D488 · *Locations*: «N scenes» = las que planea su desglose más las que tienen sección en uno de sus días; punto
  lleno = el reporte tiene un renglón escrito que no es un título, o fotos** (2026-10-08; E9). Ordenadas por su primer
  día; las que no tienen días, al pie; un día sin fecha en el título no tiene punto. Con 0 escenas dice solo los días.
- **D489 · *Scenes* va por episodio; sin sección dice «in a plan» o «No report section», nunca «not shot»**
  (2026-10-08; E9). Las locaciones de cada escena, rotuladas «report» (un día suyo tiene una sección) o «planned».
- **D490 · *Pending* junta los números que no existen, las escenas en dos páginas y las secciones con fotos sin número;
  sin *Create* ni *Assign*** (2026-10-08; E9). Crear y asignar con guardas es de E7: cada fila (`PendingRow`) tiene una
  ranura `actions` vacía para eso. Las duplicadas van acá para que E7 no arme otra lista.
- **D491 · Mientras el índice lee, el mapa dice «Reading 340 of 921…» y no muestra ceros** (2026-10-08; E9), como la
  cabecera (D402): los números de las pestañas aparecen si no son cero o si ya está todo leído.
- **D492 · *Copy map* copia texto legible y *Copy JSON* el formato `shotdocs.map` versión 1; sin descargar un archivo**
  (2026-10-08; E9, Lega la puede cambiar). La maqueta tenía un botón que bajaba `faro_map.json`. El texto (48 KB en
  FARO) es lo que se pega en un chat; el JSON (538 KB, compacto, páginas una vez con `pageUrl`) es para un programa o el
  MCP. Formato documentado en `Doc_Relaciones.md`, sección 12.
- **D493 · La lupa pone arriba *Scenes and locations*: escenas solo por su número (cualquier forma, con el lector),
  locaciones por nombre o parte, y un número que no existe solo si alguna página lo nombra** (2026-10-08; E9). El título
  de una escena no la sube al grupo: ya sale en *Pages* y empujaría la búsqueda de texto. «Escena 27»: el episodio de la
  página abierta primero, después los demás. Con una entidad no se ofrece «New project».
- **D494 · La búsqueda de escenas es una función pura en `src/relations/sceneSearch.ts`** (`searchScenes(src, q, { ep,
  near, limit, loose })`, `searchLocations`, `findEntities`; 2026-10-08; E9), la misma para la lupa y, desde E7, para el
  `/`, *Add scene* de *Tomorrow* y *Assign*: exacto por el lector, después los dígitos, después el título.
- **D495 · Con un link público no hay mapa** (2026-10-08; E9): el visitante no tiene tipos de página (D381); `/map` lleva
  a la página compartida.
- **D496 · El mapa no tiene atajo propio** (2026-10-08; E9): la fila de la barra lateral y la lupa alcanzan; no se suma
  nada al registro de atajos.
- **D497 · En la lupa, un número de 4 cifras solo se lee como la forma compacta** (2026-10-08; E9): lo escrito se lee como
  un título, así que `2025` es la escena `102_025` si existe; las páginas que dicen «2025» siguen abajo. La otra opción
  (pedir letra o «Escena») rompería `1074` y `5027`, que son lo que se escribe en los reportes.
- **D498 · Quien ve una parte del proyecto nunca lee que una escena «no existe»** (2026-10-08; E9, auditoría O1): el
  número nombrado que no está en su registro dice «isn’t in the pages you can see» en *Pending*, la cabecera del día y la
  lupa; el texto copiado lo pone bajo «Scene numbers named that are not in the pages I can see» y el JSON lleva
  `scope: "visible"`. Puede existir en una página que no ve (D401).
- **D499 · En la línea de tiempo, los días que se tocarían van juntos, uno al lado del otro** (2026-10-08; E9, O3): se
  mide el ancho de la línea (13 px por punto); cada día sigue siendo su propio link. Un día se suma al grupo si cae antes
  de donde termina el grupo ya dibujado, no solo cerca del día anterior (si no, a 390 px un grupo largo tapaba 2 de 58
  días). La otra opción (una pastilla con un menú) pide un click más.
- **D500 · Los números de *Pending* van separados en el JSON y la fila *Map* usa el total de la pestaña** (2026-10-08;
  E9, O4): `counts.pending`, `duplicates` y `unnumbered`, cada uno el largo de su lista (antes `pending: 8` con
  `pending: []`); la barra lateral y la pestaña dicen el mismo número.
- **D501 · En la lupa, las locaciones por una parte del nombre solo desde 3 letras y por el principio de una palabra**
  (2026-10-08; E9, O5): con «la» o «de» subían media lista arriba de las páginas.
- **D506 · El `/` de escenas es el mismo menú `/` de siempre** (2026-10-09; E7): su lista cambia según lo escrito
  (`/e 027`); BlockNote ya lee lo de después de `/` con espacios. Nada de un segundo menú ni otro disparador (`@`, `[[`).
- **D507 · El `/` pasa a escenas solo con la palabra y un espacio, o pegada a cifras** (2026-10-09; E7): `/e 027`,
  `/e5027`. La palabra sola es el menú de siempre con *Scene* y *Location* al final: `/sc`↵ sigue siendo *Script*.
- **D508 · Las palabras** (2026-10-09; E7): escenas `e`, `sc`, `esc`, `sce`, `scen`, `scene`, `esce`, `escen`, `escena`;
  locaciones `l`, `lo`, `loc`… `location`, `locación`; sin tildes ni mayúsculas. `s` sola no. Una lista en
  `slashRelations.tsx`.
- **D509 · ↵ deja un link común con el número canónico** (`105_027`) o el nombre de la locación, y un espacio
  (2026-10-09; E7): la marca `link` de siempre (una versión vieja la ve igual) que el subrayado dibuja como ficha. No copia
  el título de la escena al documento.
- **D510 · El filtro es `searchScenes` de E9** (2026-10-09; E7): exacto por el lector con el episodio de la página,
  después las cifras y el título; tope 7. `/e ` sin nada: primero las escenas que nombra la página (en un día, también su
  plan), después las del episodio y por número.
- **D511 · Lo que no existe: *Create* o *Keep as text*, nunca un ↵ que borre** (2026-10-09; E7): el último ítem es
  *Create scene 105_120* si pasan las guardas; si no, *Keep 105_120 as text* con el motivo. *Create* escribe el número
  enseguida y lo vuelve link cuando la página existe: si crear falla, el número queda escrito y pendiente.
- **D512 · G1: crea solo quien ve el proyecto entero** (2026-10-09; E7, C8 B3): permisos conocidos y nivel sobre el
  proyecto (la cuenta de `private.project_level`). Un invitado a una carpeta, aunque sea *Edit & create*, no: puede no ver
  una escena con permiso aparte. Para él queda *Assign*.
- **D513 · G2: con el índice completo** (2026-10-09; E7): mientras lee (un teléfono nuevo, páginas sin bajar), no.
- **D514 · G3: con red, y una sincronización en el momento antes de crear** (2026-10-09; E7): además de «en línea con
  una sincronización buena en esta sesión», `createEntity` sincroniza (hasta 6 s) y vuelve a mirar las guardas con el
  árbol recién bajado (desvío del plan, que solo miraba el estado). La auditoría midió que no alcanza para dos
  dispositivos que crean casi a la vez (2 páginas con hasta 1,6 s de diferencia, 1 con 3 s: la fila del primero subía en
  el ciclo siguiente); con D546 la ventana es un viaje de ida y vuelta, y lo que quede lo cubre D520. El «+» del árbol
  sigue creando sin red, como siempre.
- **D515 · G4: mira todo el árbol, también la papelera, `graph: false` y las páginas sueltas** (2026-10-09; E7): por la
  marca y por el número del título. Una página suelta que empieza con el número («105_120 | notas») también frena: se
  prefiere no ofrecer crear a duplicar. En la papelera dice cuál restaurar; fuera de las relaciones, dónde está.
- **D516 · Ni la base ni otra letra** (2026-10-09; E7): con `105_120A`, `105_120` no se ofrece (y al revés); las letras
  se crean con el «+» del árbol, a propósito.
- **D517 · Dónde y cómo queda la escena creada** (2026-10-09; E7): la carpeta de las otras escenas de su episodio (si
  dos empatan, no se ofrece), si no su grupo de episodio en *Scenes*, si no la única *Scenes*; título = el código
  canónico; en orden por número si las hermanas lo están; marca de tipo explícita; la plantilla *Scene* (o la propia que
  salió de ella si hay una sola). Locación: el nombre escrito con mayúscula inicial, al final de su carpeta, *Location*.
- **D518 · Crear no te saca de donde escribís** (2026-10-09; E7): aviso «Created scene 105_120 in «105 | Episodio 5»» con
  *Open* y *Undo*. *Undo* la manda a la papelera solo si nadie la tocó (título, lugar, contenido, sin páginas adentro) y,
  si salió del `/`, le saca el link al número, que vuelve a ser pendiente.
- **D519 · *Create* en cuatro lugares, el mismo botón** (2026-10-09; E7): el `/`, el adelanto de un pendiente, la fila
  «doesn't exist» del día y cada número de *Map › Pending* (en la ranura `actions` de E9). Sin las guardas, un rótulo de
  borde punteado con el motivo en el tooltip.
- **D520 · Dos páginas de la misma escena: quedan las dos** (2026-10-09; E7): nada las funde ni las borra solo; *Map ›
  Pending* ya las lista (E9, «in 2 pages»), no se agregó otro renglón. Un *Merge* que solo agregue queda para después.
- **D521 · *Assign* en una sección sin número agrega « · 105_025» al final del título** (2026-10-09; E7, D431): con link,
  solo agregando, directo en el documento verificando el título; otra escena suma la suya. En el día y en *Map ›
  Pending*, con permiso de editar el día.
- **D522 · *Assign* de un número que no existe pone el link sobre lo escrito** (2026-10-09; E7): no cambia el texto.
  Desde la fila del día marca cada aparición de ese número en ese bloque (directo en el Y.Doc); desde el adelanto, la que
  se señaló, por el editor (⌘Z la deshace; el ancla de E6, no la posición vieja). Es el camino del invitado.
- **D523 · Sin atajo de teclas nuevo** (2026-10-09; E7): `/e ` y `/l ` van al registro como lo que se escribe, con su
  texto en la ayuda (*Link a scene or a location with /*).
- **D524 · Un solo filtro de escenas** (2026-10-09; E7): el `/`, *Assign* y *Add scene* de *Tomorrow* usan
  `searchScenes` de E9 (el selector `ScenePicker` reemplaza al de la cabecera del día).
- **D525 · *Create location* desde `/l`** (2026-10-09; E7): con G1–G3, desde 3 letras, y no si el nombre coincide sin
  tildes con el nombre, un alias o el nombre sin el paréntesis de otra locación (también en la papelera o fuera de las
  relaciones). Un nombre genérico o corto se crea igual y el ítem avisa que no se reconoce solo en el texto.
- **D546 · Crear sube la fila enseguida** (2026-10-09; E7, O1 de la auditoría): `createEntity` pide una sincronización
  apenas crea la página (sin esperarla): la ventana en que otro dispositivo todavía no la ve se achica del ciclo siguiente
  (2–3 s medidos) a un viaje de ida y vuelta.
- **D547 · *Undo* de *Create* sincroniza y compara antes de la papelera; sin red, no deshace** (2026-10-09; E7, O2): lo que
  otro dispositivo ya escribió en la página nueva llega antes de comparar; si no se puede sincronizar, el aviso dice que
  hace falta conexión (no se sabe si alguien escribe).
- **D548 · Una pregunta abierta sin nada después del rótulo no está abierta** (2026-10-09; E7, O11): «Director: » de la
  plantilla *Scene* aparecía como pregunta abierta en cada escena creada y en los días que la nombran. Se filtra al
  mostrar (`openQuestionText` en `fields.ts`), no al leer: el índice y su `CACHE_FORMAT` no cambian.
- **D549 · «En la papelera» a la vista** (2026-10-09; E7, O4): en vez del rótulo «Create scene» con el motivo en el
  tooltip, «In the trash · restore it», que lleva a la papelera.
- **D550 · El selector de *Assign* del adelanto va adentro de la tarjeta** (2026-10-09; E7, B1): en el lugar de la nota,
  con el campo arriba, la lista con su alto y primero las escenas de la página y del episodio del número (la tarjeta recorta
  lo que sale de ella; en el teléfono es una hoja). En la cabecera y el mapa, flotando, se corre lo justo para no salirse de
  la pantalla (O3).

**R6 · «Repartir por escenas» un reporte (2026-10-09, v0.246; D581–D588).** Plan y auditoría en el trabajo de relaciones;
lo que quedó escrito del diseño está en `Doc_Relaciones.md`, sección 16. D587 y D588 son reglas «si algún día…»: no
rigen hoy porque nada de eso se construye.

### D581 · «Repartir por escenas» no mueve ni copia texto: la escena muestra su parte
**Qué pasaba:** el roadmap (R.6) pedía repartir un reporte por escenas con prueba de conservación y deshacer. El punto
venía de la propuesta P2 (b6: mover cada sección a la escena) y de la especificación de FARO (D-FARO-10), y D355 (ES8: el
reporte no se parte) ya lo había descartado; el diseño aprobado muestra en la escena cada sección suya, en vivo.
**Las opciones:** A) mover cada sección a una subpágina de la escena y dejar un link; B) copiarla a la escena y dejar
el día; C) no escribir: la escena muestra su parte (cabecera viva, fotos por fuente y carrete, mapa) y R.6 se cierra.
**Elegí C** porque A pierde lo que otro dispositivo escribe sin red adentro de la sección movida (Yjs integra borrado lo
insertado en un bloque borrado; medido en E5), rompe el ancla de los comentarios, las fotos por página, el PDF y la
lectura del día, y no es atómico entre dos documentos; B duplica el texto, lo cuenta dos veces en el índice y envejece
(la lista congelada que Lega rechazó el 2026-10-08). C da lo que pide el pedido: ir de la escena a cada reporte y ver sus
fotos, sin tocar nada.
**Reemplaza** el punto R.6 del roadmap y a D-FARO-10 (especificación de FARO, «roadmap de la app»).
**Si preferís otra:** Lega puede cambiarlo cuando quiera. B es lo único razonable que escribe; su protocolo está en el
plan de R6, anexo A (24–34 h, riesgo alto).

### D582 · Los casos que «no se reparten solos» ya los resuelve el lector
**Qué pasaba:** el roadmap advertía que los encabezados con el número solo, las escenas en títulos de segundo nivel y las
secciones que no son de una escena no se reparten solos.
**Las opciones:** A) reglas nuevas para repartir esos casos; B) dejarlos a la vista, que ya los lee: número pelado en
títulos, secciones a cualquier nivel, y las sin número con fotos a *Map › Pending* con *Assign*.
**Elegí B** porque en FARO son 18 títulos sin «Escena», 11 escenas en títulos de segundo nivel y 6 secciones sin escena con
72 fotos, y la vista los da bien (139/139 secciones; el mapa 131/131 escena × día, más 9 subtítulos reales; 0 falsos).
Faltaba una prueba que lo fije: D583.
**Si preferís otra:** A solo tiene sentido si Lega elige mover o copiar en D581.

### D583 · R6 se cierra con una prueba de cobertura, una línea de ayuda y la documentación
**Qué pasaba:** «con prueba de conservación» pedía asegurar que nada se pierde ni se duplica. Sin escritura, lo que se
puede perder es una sección que la vista no muestre, o una foto que cruce a una escena que no es la suya.
**Las opciones:** A) cerrar solo en los docs; B) docs + prueba + oración en la ayuda; C) además, R.6b ahora.
**Elegí B:** `src/relations/sectionCoverage.test.ts` fija, sobre un día sintético con los casos raros de FARO, que cada
sección de escena aparece una vez en cada escena que nombra con el mismo lugar en la cabecera y en el mapa, que las fotos
son un **conjunto** (ninguna se pierde, ninguna de la parte general ni de una sección sin escena llega a una escena, y las
que llegan a dos son solo las previstas), que lo que no es de ninguna escena queda en *Pending* y que armar las vistas no
cambia el documento. No es una suma: `readPageRelations` anota cada foto en todas las secciones abiertas (la de un
subtítulo cuenta en el subtítulo y en la sección que lo contiene, a propósito). La oración de la ayuda («los reportes
quedan enteros», y las palabras *split* y *repartir* para encontrarla) evita que alguien busque cómo repartir y no
encuentre nada.
**Si preferís otra:** A ahorra unas 3 h; C suma 14–20 h (D584).

### D584 · «Read here» (leer la sección entera en la escena) va al roadmap como R.6b, diseñado y sin construir
**Qué pasaba:** lo único que el reparto daba y la vista no es leer la sección entera sin ir al día (el extracto corta a
280 caracteres).
**Las opciones:** A) construirlo ahora; B) dejarlo diseñado en el roadmap; C) descartarlo.
**Elegí B** porque en FARO la mediana es 1 sección por escena y solo 18 de 117 escenas tienen secciones en dos días o
más: hoy un click ya lleva al lugar exacto, abierto y resaltado. Vale la pena cuando un proyecto nuevo junte muchas partes
por escena; con el diseño escrito, construirlo no pide otra etapa de diseño.
**Si preferís otra:** A, con el diseño de `Doc_Relaciones.md` sección 16: 14–20 h, riesgo medio-bajo (solo lectura).

### D585 · «Read here» lee de una copia con el editor de solo lectura del historial
**Qué pasaba:** mostrar una parte de otro documento sin poder escribirlo.
**Las opciones:** A) `docs.snapshot` + los bloques de la sección en un `Y.Doc` en memoria + el editor con `preview` y los
servicios del historial; B) el HTML del exportador; C) el texto del índice.
**Elegí A** porque se ve igual que en el día (fotos con anotaciones, Script, tablas, carrete) y las versiones del
historial ya usan ese camino sin escribir. B pierde el carrete y las anotaciones; C pierde todo menos el texto.
**Si preferís otra:** B es la salida si el editor pesa demasiado en el teléfono con *Read all*.

### D586 · Desde la escena no se edita la sección: se edita en el día
**Qué pasaba:** con la sección a la vista, tienta escribir ahí.
**Las opciones:** A) solo lectura y *Edit in Día 59* al lugar exacto; B) un editor atado al documento del día que muestre
solo la sección.
**Elegí A** porque y-prosemirror ata un editor al fragmento entero; mostrar un tramo editable obliga a otro mecanismo de
vista parcial con colaboración, justo donde se pierden datos. Ir al día es un click y abre la sección resaltada (D399).
**Si preferís otra:** B pide su propio diseño y prueba con dos dispositivos; no entra en R.6b.

### D587 · Si algún día se escribe, solo copiar y nunca borrar del reporte (regla «si algún día…», no vigente hoy)
**Qué pasaba:** dejar escrita la regla para que nadie retome «mover» desde el roadmap.
**Las opciones:** A) nunca mover: a lo sumo copiar con procedencia, verificado y deshacible por id; B) mover en dos fases
(copiar, verificar, borrar).
**Elegí A** porque ni con dos fases se salva lo que otro escribe sin red en lo borrado; copiar solo agrega y el reporte no
cambia.
**Si preferís otra:** B necesita un modo de «sección bloqueada» que no existe y que con offline no se puede garantizar.

### D588 · Un reporte escrito de corrido no se parte solo; si aparece, *Make it a section* solo inserta un título (regla «si aparece», no vigente hoy)
**Qué pasaba:** la otra cara de «repartir» es un reporte sin títulos de escena, con renglones que empiezan con el número.
La escena lo ve como «named in the text» (un renglón), sin las fotos de abajo. En FARO hay 0 casos.
**Las opciones:** A) nada por ahora (*Prepare*, *Today* y `/e` ya dejan títulos); B) *Make it a section*: insertar un
título `Escena 105_027` (link) antes del renglón, solo inserta, como *Prepare*; C) convertir el renglón en título (cambia
el tipo de bloque: borra y crea, y pierde lo que otro escribe en él).
**Elegí A, con B anotado en el roadmap** porque no hay un caso real que lo pida; si aparece, B es seguro y C no.
**Si preferís otra:** B son 6–9 h reutilizando `prepareDay.ts`.

- **D526 · Los otros nombres de una locación se escriben en su página, como un campo** (2026-10-09; E10): un renglón
  «Otros nombres: Alameda, Estudio» o la fila «Also known as» / «Otros nombres» de su tabla, leído por `fields.ts`. Es
  texto del documento: se escribe en el teléfono, anda sin red, se sincroniza y se exporta; una versión vieja lo ve como un
  renglón. Descartado: un ajuste de la página (invisible en la página y en el `.md`) o una lista central del proyecto.
- **D527 · Rótulos y separadores** (2026-10-09; E10): `also known as`, `aka`, `a.k.a.`, `other names`, `alias`, `aliases`,
  `otros nombres`, `también conocida/o como`, `nombres alternativos`; se separan por coma, punto y coma, renglón, viñeta y
  « · » (`|` y `/` quedan adentro: «Estudio | Autos» es un nombre). Sin comillas ni `?` del final; se ignoran vacíos, «—»,
  menos de 2 letras, más de 60 caracteres, el nombre propio y repetidos; tope 40 por locación.
- **D528 · Solo cuenta la página de la locación misma** (2026-10-09; E10): no sus scoutings, ni una ficha o un decorado con
  una fila «Alias», ni plantillas, papelera o lo que está fuera de las relaciones.
- **D529 · Dónde vale cada nombre escrito** (2026-10-09; E10): dos palabras o más, en todos lados; una palabra, solo donde
  se espera un lugar, por palabra; una palabra genérica o corta en minúsculas, solo ahí y como parte entera. Es la regla de
  D416/D417 aplicada a lo que escribe la gente.
- **D530 · Dónde «se espera un lugar»** (2026-10-09; E10): el título de un día y el valor de un campo de locación
  (*Locacion Real*, *Location*, *Locación*; tabla, renglón o título) en cualquier página. *Locacion Guion* no: es el
  decorado de la historia. La mención sigue siendo de texto (`placeUnits`, clave de caché propia).
- **D531 · «Parte entera» para un genérico** (2026-10-09; E10): entre el borde o un separador (`|`, `,`, `;`, `/`, `+`,
  `·`, paréntesis, `:`, « - ») solo espacios o `?!.`. «Estudio | Autos», «Europa ?» sí; «Estudio UnMuelle» no.
- **D532 · Las abreviaturas se resuelven solo con nombres escritos** (2026-10-09; E10): ninguna regla de parecido decide;
  una regla así solo ordenaría sugerencias en *Link to a location…* (D539).
- **D533 · Conflictos: nombre > escrito > derivado** (2026-10-09; E10): el nombre de una locación nunca se le da a otra; dos
  escritos iguales no cuentan para ninguna; un escrito tapa al derivado igual de otra (el nombre sin paréntesis, una parte
  del título). No depende del orden del árbol.
- **D534 · El conflicto se avisa en la cabecera de las dos locaciones** (2026-10-09; E10): un renglón apagado con un toque a
  la otra («“Europa” is also another name of Blankenburgo (Europa) — not used for either»). Pasivo: no salta nada al
  escribir.
- **D535 · Los genéricos suman su versión en inglés** (2026-10-09; E10): `studio, europe, center, centre, house`.
- **D536 · Los nombres escritos se ven en el Map, la lupa, el `/l` y «also written»** (2026-10-09; E10):
  `LocationEntry.aliases` (y `forms`) son todas las formas, valgan en el texto o solo en un lugar.
- **D537 · Lo que se está escribiendo se aplica a los 2 s** (2026-10-09; E10): cambiar los nombres obliga a reconocer todo
  el proyecto; mientras se tipea el renglón se usa lo aplicado antes y se aplica 2 s después del último cambio. Al abrir
  el proyecto, o la primera vez que se lee una locación, enseguida.
- **D538 · La plantilla *Location* trae la fila «Also known as» / «Otros nombres»** (2026-10-09; E10): primera fila de su
  tabla de datos; las versiones viejas la abren igual (una fila más).
- **D539 · *Link to a location…* desde un día sin lugar** (2026-10-09; E10): en la cabecera del día sin locación y en
  *Map › Shoot days*: selector con las parecidas arriba (la regla solo ordena), escribe con `addAliasesInDoc` en la
  locación elegida y avisa con *Open* y *Undo* (saca solo lo agregado y solo si sigue igual). Hecho en la misma tanda.
- **D540 · *Leave out of relations* en el menú ⋯, debajo de *Type*** (2026-10-09; E10): casilla con `canEditRow` y sin link
  público; escribe solo `settings.graph`. Aparece si el proyecto tiene escenas, locaciones o días, o si ya hay una marca;
  heredada de una carpeta: marcada, deshabilitada, «By folder».
- **D541 · Lo que queda afuera se nota** (2026-10-09; E10): rótulo `LEFT OUT` en el árbol (solo la página marcada) y, en
  una escena, locación o día de adentro, «Left out of relations · by “90 | Archivo”» donde iba la cabecera.
- **D542 · Qué nombres se cargan en FARO** (2026-10-09; E10): solo los que hacen falta (20 en 14 locaciones), sacados de
  `mapa.json` con un guion, en castellano, primer renglón de cada página; «Centro Viejo» no (la verdad dice que no es un
  lugar), «Mansión Altamira» sí (escrita «Altamira», D562).
- **D543 · FARO se carga con la app, una sola vez y con copia antes** (2026-10-09; E10): ensayo en memoria sin escribir, copia de la
  base, escribir con `addAliasesInDoc` por el gancho de desarrollo y verificar desde un dispositivo nuevo.
- **D544 · Cuándo se da por bueno en FARO** (2026-10-09; E10): faltan ≤ 1 «planeada en», 69 de 70 días con lugar,
  decorados como la verdad, 0 pares sin respaldo y 0 pares nuevos que la verdad no respalde (revisados uno por uno).
- **D545 · El subrayado usa el mismo contexto de lugar** (2026-10-09; E10): lo que cuenta en un campo de locación se
  subraya, y lo que se subraya cuenta.
- **D556 · «Location (planned)» también es un campo de lugar** (2026-10-09; E10): la plantilla *Scene* trae esa fila;
  `location planned` y `locacion planeada` se suman a los rótulos de locación, así lo escrito ahí da «planned at».
- **D557 · El subtítulo del `/l`** (2026-10-09; E10): con todas las formas (D536) podía ser largo; muestra «Location» y
  hasta dos formas, más «+N» si hay más.
- **D558 · Escribir los nombres va en su propio módulo** (2026-10-09; E10): `addAliasesInDoc` está en `aliasWrite.ts` y no
  en `aliases.ts`, para que el índice no cargue el editor. Agrega al renglón o a la celda de la fila (inserción de Yjs sin
  formato); un campo en forma de título con una lista abajo recibe un renglón nuevo arriba (nunca se reescribe la lista).
- **D559 · `registerProject` sigue devolviendo lo del título** (2026-10-09; E10): suma `titleLocations` y el índice resuelve
  ahí lo escrito (`resolveLocationNames`); sin nada escrito el resultado es idéntico al de antes (pruebas de E4 intactas).
- **D560 · «by» nombra la carpeta más alta que deja afuera** (2026-10-09; E10): como *Create* (G4), es donde se deshace; si
  la página y una carpeta de arriba tienen la marca, la casilla se ve heredada.
- **D561 · *Create location* tampoco crea un nombre en conflicto** (2026-10-09; E10): además de las formas, compara con los
  nombres escritos que no cuentan (D533): son de una locación que existe.
- **D562 · En FARO se escribe «Altamira», no «Mansión Altamira»** (2026-10-09; E10, ensayo): «Mansión Altamira» es
  también el nombre de la historia (el decorado) en una ficha y en el reporte del Día 46; con dos palabras contaba en el
  texto y daba 3 pares falsos (C10). Con una palabra cuenta solo donde se espera un lugar (el título del Día 54).
- **D563 · *Link to a location…* solo con permiso de editar la locación** (2026-10-09; E10): el selector lista solo las
  locaciones cuya página la persona puede editar, y el botón no aparece si no puede editar ninguna (ni con un link
  público). El texto que se ofrece es la parte de lugar del título sin la fecha, el día ni lo de entre paréntesis.

- **D566 · *Undo* de *Assign* en su aviso: solo lo agregado y solo si sigue igual** (2026-10-09; E11, roadmap v0.245 (2)).
  Qué pasaba: *Assign* no se podía deshacer desde la fila del día ni del mapa (había que borrar « · 105_025» o el link a
  mano). Las opciones: el deshacer del editor (la fila no tiene editor y deshacería lo último escrito, no lo de *Assign*),
  sacar el bloque y volverlo a poner (se lleva lo que otro escribe, la lección de E5) o borrar exactamente lo agregado.
  Elegí lo último porque es lo único que no puede tocar lo de otro: al asignar se guardan anclas relativas de Yjs sobre los
  caracteres agregados (« · 105_025») o marcados (`105_120`); *Undo* los ubica, verifica que digan lo mismo con el mismo
  link y recién ahí borra esos caracteres o saca esa marca, en una transacción, todo o nada. Si alguien escribió en el
  medio, sacó el link o borró el bloque, no toca nada y lo dice. Desde el adelanto (que linkea por el editor) se miran
  los tramos que la edición linkeó y su aviso tiene el mismo *Undo* (⌘Z sigue andando). Si preferís otra: que *Undo*
  saque lo que pueda aunque algo haya cambiado (`undoAssignInDoc` en `assign.ts`, hoy todo o nada).
- **D567 · *Assign* en *Map › Pending* sobre un número que no existe: en todos los lugares que lo nombran** (2026-10-09;
  E11, roadmap v0.245 (3)). Qué pasaba: ahí solo estaba *Create*. Las opciones: un *Assign* por cada lugar (una fila por
  página), uno solo que linkea todos, o mandar a cada página. Elegí uno solo, en la ranura `actions`, porque el error de
  tipeo suele estar repetido y *Pending* lo muestra como una sola fila: linkea cada aparición en cada página que lo nombra
  **y la persona puede editar**, directo en cada Y.Doc (como desde el día); las que no pudo (no bajó entera, algo que esta
  versión no conoce, el número ya no está) se dicen en el aviso. *Undo* mira primero todas las páginas y deshace solo si
  en todas sigue igual. Si preferís otra: un botón por página (`AssignButton` con `kind: 'mention'` por cada lugar).
- **D568 · Lo que se tipea en el menú `/` de escenas no cuenta como pendiente mientras el menú está abierto** (2026-10-09;
  E11, O7 de la auditoría de E7). Qué pasaba: «/e 105_141» está escrito en el documento mientras se elige, el índice lo
  leía y *Map › Pending* y el número de la fila *Map* lo sumaban hasta elegir. Las opciones: que el lector ignore todo lo
  que empieza con «/e » (también lo que quedó escrito con Esc, que sí es texto), o anotar la consulta abierta. Elegí lo
  segundo: mientras el menú está abierto, este dispositivo anota qué números de qué bloque son la consulta
  (`slashDraft.ts`) y el mapa no los cuenta en ese bloque; al cerrarse el menú (elegir, Esc, tocar afuera) se borra y, si
  quedó escrito, vuelve a contar. No cambia el lector ni el índice. Queda: el subrayado gris de ese número mientras se
  tipea (es de `relUnderline.ts`, de otro frente) y otro dispositivo, que puede verlo un momento. Si preferís otra: que el
  lector tape «/palabra número» siempre.
- **D569 · `/e 105_027a`: la escena con letra si existe; si no, la base con la letra de la parte** (2026-10-09; E11, O6).
  Qué pasaba: con una parte (`105_027a`, sin escena `105_027A`) ↵ dejaba `105_027` y la letra se perdía. Las opciones:
  dejar el código canónico de la base, o el texto con la letra. Elegí: si existe `105_027A` va primero y se linkea esa; si
  no, el ítem dice «105_027a · part of 105_027» y deja `105_027a` (la letra como se escribió) con el link a `105_027`,
  como escribe el set las partes. `searchScenes` lleva la parte en la opción (`part`). Si preferís otra: siempre el código
  de la escena, sin la letra.
- **D570 · Sin episodio propio (un día), primero el plan y después el episodio del plan** (2026-10-09; E11, O8). Qué
  pasaba: en el selector de un día, `104_054A` salía antes que las escenas de 105 del plan, porque el día no tiene
  episodio y el resto iba por número. Elegí: primero las cercanas en su orden (el plan, las secciones del día, lo que nombra
  la página), después las de los episodios de esas cercanas, después el resto. El `/` de un día suma a las cercanas el plan
  del desglose (las fichas con su fecha), que antes solo contaba si una página lo nombraba. Si preferís otra: las cercanas
  por número, como antes (`pickerOptions` en `EntityActions.tsx`).
- **D571 · El fondo del subrayado bajo el mouse, solo con el mouse movido de verdad** (2026-10-09; E11, O9 de la auditoría
  de E6). Qué pasaba: el subrayado nuevo que se dibuja debajo del puntero quieto se pintaba con el fondo de `:hover`
  mientras se escribía. Elegí el mismo criterio que el adelanto (D455): el contenedor del editor lleva `data-rel-mouse`
  mientras el mouse se movió a otro lugar desde la última tecla, y el CSS lo pide. Va en `hoverGate.ts` con su propio
  `MouseGate` (sin tocar `relUnderline.ts`). Si preferís otra: el fondo siempre (sacar `[data-rel-mouse]` del CSS).
- **D572 · *Today* no deja un espacio antes de la puntuación** (2026-10-09; E11, O11 de E6): el espacio de después va solo
  si lo que sigue no es un espacio, puntuación o un cierre («… doble 101_001.», no «101_001 .»); al final del renglón queda
  (para seguir escribiendo).
- **D573 · Un día sin día siguiente tiene tarjeta *Tomorrow*: crear y preparar el reporte de mañana** (2026-10-09; E11,
  roadmap v0.241 (1)). Qué pasaba: sin un día siguiente no había tarjeta, y había que crear el reporte con *New day report*
  y después volver para prepararlo. Las opciones para la fecha: el día siguiente siempre, la de hoy en el dispositivo (lo
  que propone *New day report*) o la próxima que planea el desglose. Elegí la próxima fecha con escenas en el desglose
  dentro de una semana (un fin de semana o un franco en el medio) y, si no hay, el día siguiente, con su plan del desglose
  ajustable como en la otra tarjeta. Solo con el índice completo (si no, mañana puede existir sin estar leído) y para quien
  ve el proyecto entero (si no, mañana puede estar donde no ve). Si preferís otra: el día siguiente siempre
  (`proposeTomorrow` en `tomorrowNew.ts`, `LOOKAHEAD_DAYS`).
- **D574 · El título del reporte de mañana tiene la forma del de hoy, sin la locación** (2026-10-09; E11). Qué pasaba: *New
  day report* titula `2026-02-21 | Day 61` en el idioma de la app; los días de FARO dicen `2026-04-06 | Día 81 | Farmacia
  Mirasol`. Elegí la palabra, el separador y los ceros del de hoy (`2026-04-07 | Día 82`) y no copiar lo de después: es
  la locación de hoy, y el título es de donde la cabecera saca el lugar del día (D398); mañana puede ser otro. Sin esa
  forma, el de *New day report*. Si preferís otra: copiar la locación de hoy al título.
- **D575 · Crear el reporte de mañana con las garantías de *Prepare*** (2026-10-09; E11). Qué pasaba: crear en un paso
  podía duplicar el reporte (dos toques, dos dispositivos) y *New day report* crea sin red. Elegí: primero una
  sincronización buena en el momento (sin red no crea y lo dice: otro dispositivo pudo crearlo); si la carpeta ya tiene un
  reporte con esa fecha, prepara ese y no crea otro; dos toques seguidos dan uno solo; si no, la página como *New day
  report* (la plantilla de la carpeta o *On-Set Report*, la ficha llena con lo de ayer) en la carpeta del día de hoy, con la
  marca de día explícita y **sin tocar la marca de la carpeta**; *Prepare* la prepara antes de subirla y se sube enseguida.
  **Corregida por D579 y D580** (auditoría de E11, B2): la ventana real no era «un viaje» sino todo el trabajo del
  primero (2–3,5 s medidos en la base), y el segundo podía preparar la página del primero antes de que llegara su
  contenido y repetir las secciones. Si preferís otra: que cree sin red como *New day report*.
- **D576 · *Undo* del reporte de mañana: a la papelera solo si nadie lo tocó** (2026-10-09; E11). Elegí lo de *Create*
  (D547): sincroniza y, solo si el reporte sigue como quedó (título, lugar, contenido, sin páginas adentro), va a la
  papelera; si alguien escribió, queda y lo dice; sin red no deshace. Si el reporte ya existía, *Undo* es el de *Prepare*
  (saca solo lo agregado que sigue vacío).
- **D577 · Quién ve la tarjeta para crear** (2026-10-09; E11): quien ve el proyecto entero; sin permiso de crear en la
  carpeta del día, la tarjeta lo dice sin el botón (y se vuelve a mirar al crear, después de sincronizar). Un invitado a
  una parte no la ve.
- **D578 · Tipeando un número en un día, también primero el episodio del plan** (2026-10-09; corrección de E11, B1 de la
  auditoría). Qué pasaba: D570 ordenaba solo la lista vacía; al tipear `026` en un día de 105, el lector probaba los
  episodios en orden (101, 102…) y salían `101_026A` o `101_026` antes que `105_026` (en FARO, `054` daba 101, 102 y
  104_054A antes que 105_054), y elegir el primero asignaba la escena equivocada. Las opciones: dejarlo (el número
  completo `105_026` igual funciona) o que la búsqueda exacta use el mismo orden que la lista. Elegí lo segundo: sin
  episodio propio, `exact()` prueba primero los episodios de las escenas cercanas (`nearEpisodes`: el plan, las secciones
  del día). Con el episodio de la página, manda ese; sin nada cerca, por número como antes. Si preferís otra: sacar
  `prefer` de `exact()` en `sceneSearch.ts`.
- **D579 · Nunca se prepara un reporte cuyo contenido todavía está llegando** (2026-10-09; corrección de E11, B2). Qué
  pasaba: la fila de un reporte nuevo llega al servidor antes que su contenido; otro dispositivo lo veía vacío, lo
  preparaba y, al llegar lo del primero, quedaban `Escena 105_026` y `Escena 105_029` dos veces. Las opciones: preparar
  igual y que *Prepare* de nuevo limpie (D436), esperar el contenido, o no tocarlo. Elegí: (1) el reporte de mañana se
  escribe **de una vez**, la plantilla y las secciones en un solo guardado (una sola subida: nadie ve la plantilla sin
  las secciones); (2) *Prepare* (también el de la tarjeta de siempre) no escribe en una página creada en otro dispositivo
  hace menos de 2 minutos que no tiene nada ni en el servidor ni en el dispositivo: espera hasta 10 s sincronizando y, si
  no llega, no toca nada y lo dice («se acaba de crear en otro dispositivo… probá en un momento»); (3) la tarjeta del
  último día, si encuentra así el reporte de esa fecha, no lo prepara: el otro dispositivo lo está preparando
  (`elsewhere`). Una página vacía de verdad (más de 2 minutos) se prepara como siempre. Si preferís otra: preparar
  igual y confiar en *Prepare* de nuevo (`isArriving` en `prepareDay.ts`).
- **D580 · Dos dispositivos que crean el mismo día a la vez: cede el de id mayor; si quedan dos, se ven** (2026-10-09;
  corrección de E11, B2). Qué pasaba: con 0–3,5 s de diferencia quedaban dos reportes del mismo día. Las opciones: una
  restricción en la base (fecha única por carpeta: no vale para una segunda unidad), dejar los dos o que uno ceda. Elegí:
  lo local (la carpeta, la plantilla) antes de sincronizar; la fila sola y subida apenas se crea; una lectura más
  empezada después de subirla; si aparece otro reporte con el mismo día y **id menor**, este dispositivo abandona su
  página **todavía vacía** (a la papelera) y queda el del otro. «Vacía» es seguro para quien la creó, no para un tercer
  dispositivo: si alguien abre esa copia en sus primeros segundos y escribe, su texto puede llegar después de la
  decisión y quedar en la página de la papelera (no se pierde: se ve con «Restaurar»; la re-verificación lo reprodujo con
  un tercero que la buscaba cada 100 ms). Mirar una última vez antes de la papelera queda en el roadmap. El de id
  menor nunca cede, así que siempre queda al menos uno. Si ninguno vio al otro, quedan los dos: el aviso lo dice y *Map ›
  Pending* lista los días con el mismo título (««2026-03-16 | Día 76» is in 2 pages», con ícono de día y su ayuda; una
  segunda unidad con el mismo título también sale, y puede quedar). Medido en la base real con la hora del toque fijada,
  0, 1, 2, 2,5, 3 y 3,5 s (dos tandas, 11 corridas): siempre un reporte, nunca secciones repetidas. El costo: el que crea
  espera una sincronización más (aviso a los 4,5–7 s en vez de 2–4). Si preferís otra: no ceder y dejar los dos listados.
  **Corregida por D626–D630** (E15): la copia que cede lleva una marca y vuelve sola de la papelera si alguien escribió en
  ella; el aviso de «quedaron dos» sale solo si quedaron.

- **D661 · El `data-tip` de la nota de un nombre que no cuenta, un texto por caso** (2026-10-09; E17, auditoría de la v0.247
  (6)). Qué pasaba: decía «cambialo en una de las dos» también cuando el nombre es el de otra locación, y ahí no hay dos
  páginas que cambiar. Ahora «es el nombre de otra locación… sacalo de esta página» y, para el nombre repetido en dos,
  «cambialo en una de las dos».
- **D662 · Lo que se escribe en «Otros nombres» es un nombre que el lector va a leer** (2026-10-09; E17, v0.247 (7)). Qué
  pasaba: *Link to a location…* escribía el texto del título tal cual; con comas se partía en varios nombres y con más de
  60 caracteres el lector lo ignoraba mientras el aviso decía «agregado». Las opciones: avisar después o no ofrecerlo.
  Elegí no ofrecerlo: `writableName` (`aliases.ts`) es la misma limpieza del lector (un solo nombre, comillas y `?` fuera,
  hasta 60 caracteres, dos letras); `titleFragment` lo usa y el botón no aparece si no pasa; `addAliasesInDoc` también la
  aplica (nada ignorado se escribe) y, si el texto es el nombre de la locación misma, el aviso dice que ya era un nombre.
  Un nombre ya presente no se repite (ya lo hacía `addAliasesInDoc`). Si preferís otra: ofrecerlo y partir en varios.
- **D663 · *Leave out of relations* no se ofrece con un link público: con prueba** (2026-10-09; E17, v0.247 (9)). El código
  ya lo cortaba (`if (link) return null`); la prueba pone una página que ya tiene la marca (si no, la casilla tampoco
  salía por falta de sesión) y falla sin la guarda.
- **D664 · El subrayado gris de pendiente salta la consulta abierta del `/`** (2026-10-09; E17, v0.248 (1)). Qué pasaba:
  mientras se tipea `/e 105_141` el número quedaba subrayado de pendiente. Ahora `buildUnderlines` lee `slashDraft` (que
  guarda también la consulta tal como está escrita, `query`) y no subraya los pendientes de esa consulta, en su bloque y
  desde el `/`; al cerrarse el menú sin tocar el documento (Esc) se vuelve a dibujar.
- **D665 · La consulta descuenta solo su mención** (2026-10-09; E17, v0.248 (9)). Qué pasaba: `withoutDraft` sacaba el
  bloque entero de las menciones del número, así que una mención escrita antes del `/` dejaba de contar. Ahora `noteDraft`
  mira el resto del bloque (`textWithout`, con los links a páginas tapados) y no anota como consulta un número que el
  bloque nombra también afuera.
- **D666 · *Assign* en *Pending* dice qué páginas no pudo tocar por permisos** (2026-10-09; E17, v0.248 (5)). El aviso suma
  «también está en «X», que no podés editar» con las páginas que nombran el número y la persona no edita (se saltean
  como siempre). Si ninguna se pudo editar, el botón no está (como antes).
- **D667 · Las fechas largas y cortas de la cabecera salen en el idioma de la app** (2026-10-09; E17, v0.248 (11)). Qué
  pasaba: `locale() === 'es'` nunca era cierto (`locale()` devuelve `es-AR`), así que salían siempre en inglés
  («Thu 19 Feb 2026») también con la app en castellano. Ahora `language()`: «jue 19 feb 2026».
- **D668 · «Dejar fuera de las relaciones» en un renglón** (2026-10-09; E17, v0.247 (8)). Elegí no partir el rótulo ni
  acortarlo (es el de D540, también citado en los avisos): `white-space: nowrap` y el menú ⋯ se coloca con el ancho real
  (`PAGE_MENU_WIDTH`, 290; antes 240 y se salía de la pantalla). En inglés el menú no cambia de ancho.
- **D669 · En el teléfono la nota de la tarjeta *Tomorrow* deja libre la columna del botón de dictar** (2026-10-09; E17,
  v0.248 (10)). Solo CSS de la tarjeta: `padding-right: 60px` en el renglón de la nota y el aviso, hasta 760 px (donde
  aparece el botón redondo). El botón sigue tapando lo que pasa por debajo mientras se desliza: es un botón fijo.
- **D670 · Borrar la última cifra de un número ya no deja la referencia vieja en el resto** (2026-10-09; E17, v0.244 (7),
  O10). `dropShrunk` saca lo dibujado cuyo tramo quedó más corto al correrlo con la edición; escribir al lado sigue sin
  apagarlo.
- **D651 · Un link a cualquier página de una escena repetida cuenta para la escena (parte E16-0)** (2026-10-09; E16, plan
  §1.4 y auditoría del plan, C1). Qué pasaba: con dos páginas del mismo número, el mapa de destinos de los links tenía solo
  la primera (`registration.scenes`); un link a la segunda tapaba su texto y no daba mención. Es el caso de la carrera de
  *Create*: el `/e` del segundo dispositivo apunta a su propia página. Las opciones: esperar al *Merge* o sumarlas al mapa.
  Elegí sumarlas: `RelationIndex` agrega cada página de `registration.duplicates` con el código de su escena y deja el
  mapa en la foto (`linkTargets`); `linkTargetOf` (la cabecera del día, *Prepare*) usa ese mismo mapa. Las que están fuera
  de las relaciones no están en `duplicates` y siguen sin contar. Si preferís otra: no hay; contar una mención no escribe
  nada.
- **D641–D660 · *Merge* (E16), con el alcance reducido de la auditoría del plan** (2026-10-09; plan
  `E16_plan.md`, auditoría `E16_auditoria_plan.md`, C1–C10). Quedan como en el plan: D641 (copiar al final de la que
  queda y mandar la otra entera a la papelera con un puntero), D642 (*Pending* y la cabecera viva de las dos; los días con
  el mismo componente), D643 (siempre con el adelanto), D644 (cuál queda, con M9), D645 (en el Y.Doc, al final, los mismos
  ids, separador título 1; el id del separador y los de B que A ya tenía, derivados, también anidados: C4), D646, D649,
  D650, D653, D657, D659 y D660. **Cambiadas:** D647 (sin funciones en la base: el orden de C3 en el dispositivo, anotado
  para seguir), D651 (los links a la unida cuentan para la de A por el puntero; la redirección automática de `/p/B#bloque`
  y en la exportación, al roadmap), D652 (M1 y una M8 local, C6), D654 (lo que llega tarde se lista en *Pending* con *Open*
  y *Dismiss*; no se trae), D655 (*Undo* solo en el aviso), D658 (dos reportes del mismo día se unen con el mismo
  *Merge*; ceder el reporte de mañana uniéndose no se hizo: D683). **No usadas:** D648 (los comentarios no se mueven:
  D676) y D656 (la versión con nombre «Before merging»: no hace falta sin mover nada de A; al roadmap).
- **D676 · Una página con comentarios no se va (M9)** (2026-10-09; E16, auditoría del plan, punto 2 y C7). Mover
  comentarios rompe `comment_mentions` (B1) y pide una función en la base. Elegí no unir si la que se va tiene alguno, en
  cualquier estado (la base, `comments_view`, más los de la cola del dispositivo): el adelanto propone como la que queda
  la que tiene comentarios, y si las dos tienen, el botón queda apagado con «Both pages have comments…». Se mira al abrir
  el adelanto, al empezar y otra vez justo antes de la papelera: uno que aparece en el medio frena ahí y A queda con la
  copia y B viva («Someone commented on «B» while merging…»). FARO: 0 comentarios en páginas de escena.
- **D677 · Sin migración: el puntero es una pista** (2026-10-09; E16, auditoría del plan, punto 1). `settings.merged =
  { into, seq, at }` va por `patch_page_settings` (como cualquier ajuste) antes de mandar B a la papelera con `tree.trash`
  (sus políticas, triggers y versión mínima de siempre). Nadie en la base confía en él y la app lo valida al leerlo (C2):
  B en la papelera, el destino vivo, del mismo proyecto, visible, distinto de B, cadena de hasta 5.
- **D678 · M6 solo para la que se va** (2026-10-09; E16). Si la que se va está llegando de otro dispositivo (D579), se
  copiaría nada y su contenido llegaría a la papelera: no se une. La que queda puede estar llegando: su contenido se junta
  con la copia (Yjs, `mergeRootGroups`). Lo encontró la prueba con la app montada (una escena recién creada y vacía).
- **D679 · La que se va se lee sin abrirla en el editor** (2026-10-09; E16). `docs.indexSnapshot(B)` (un documento
  aparte): abrirla con `docs.open` puede escribirle una reparación, que sube su `update_seq` y haría aparecer en *Pending*
  un «changed after it was merged» falso (O1 de la auditoría).
- **D680 · *Undo*: qué es «intacto» y el separador** (2026-10-09; E16, C5). Intacto: el contenedor, cada valor de su mapa
  (y lo que tuvo antes) y cada item de su lista, a cualquier profundidad, son del autor de Yjs de la copia y caen enteros
  en su rango de relojes, y ninguno está borrado. El separador sale solo si salieron todos los bloques copiados (si alguno
  queda, el título le da contexto). Las anotaciones y los colapsados copiados quedan (claves sin bloque: no se ven).
- **D681 · Una unión que quedó a mitad sigue sola** (2026-10-09; E16, C3). `MergeResumer` (montado en el espacio de
  trabajo) la sigue con cada sincronización buena; *Pending* la lista en el dispositivo que la empezó («Merging «B» into
  «A» didn’t finish») con *Finish*. Otro dispositivo no la puede terminar (sin cerrojo en la base: E16b).
- **D682 · *Dismiss* anota también las subpáginas vistas** (2026-10-09; E16). Una página nueva adentro de B después de
  unir se lista igual que un cambio de texto; *Dismiss* sube `seq` al de ahora y guarda los ids de las subpáginas de ese
  momento (`kids`), así una nueva después vuelve a listarse.
- **D683 · Lo que no se hizo en esta tanda** (2026-10-09; E16). Ceder el reporte de mañana uniéndose (punto 7 de la
  auditoría del plan, roadmap v0.248 (0) y (14)): `tomorrowNew.ts` lo estaba cambiando E15 y el encargo pedía no tocarlo.
  B en la papelera en solo lectura (O5): no se hizo; lo que se escribe ahí se ve en *Pending*. Los dos, al roadmap.
- **D684 · Cada unión tiene su id** (2026-10-09; E16, recorrido en la base real). Qué pasaba: el id del separador salía
  solo de B; si una versión vieja restauraba B, alguien le escribía y se volvía a unir, A ya tenía ese separador, la copia
  se salteaba y lo nuevo quedaba solo en B, en la papelera, sin aviso (el puntero nuevo tenía el `seq` de ahora). Ahora
  el trabajo guarda un id propio (`nonce`) y el separador y los ids derivados salen de `B:nonce`: retomar la misma unión no
  duplica y otra unión de la misma página copia lo suyo, sin ids repetidos en A. La última mirada antes del puntero no
  frena por un puntero viejo de una página viva (solo por uno de después de empezar, a otra página).
- **D685 · *Restore* desde la app saca el puntero** (2026-10-09; E16). Si no, una página restaurada y mandada después a la
  papelera a mano se leería como unida (sus links contarían para la otra). Una versión vieja no lo saca: queda sin efecto
  mientras esté viva.
- **D686 · *Merge* y la copia que cede (E15) conviven** (2026-10-09; E16, al unir `main` v0.251). Las dos claves de
  `settings` (`merged`, `ceded`) son distintas y la base las fusiona por clave. Una copia cedida en la papelera no es una
  unida (no tiene `merged`) ni está en las repetidas (está en la papelera): no se ofrece para *Merge* ni cambia *Pending*.
  Si el vigía de E15 la devuelve, queda viva y repetida y se puede unir; su marca deja de valer (otra hora de papelera), así
  que una página unida nunca se lee como cedida ni la devuelve el vigía. Con prueba.
- **D687 · Un solo candado por página que se va** (2026-10-09; E16, B1 de la auditoría del resultado). Qué pasaba: la unión
  del adelanto no se anotaba como corriendo; el vigía (`MergeResumer`), que corre con cada sincronización, encontraba el
  trabajo y arrancaba otra corrida igual. La segunda no tenía el registro de la copia (`already`), así que no esperaba las
  fotos: B podía ir a la papelera sin sus usos en A (C3 roto, medido) y avisaba «… queda» con B ya en la papelera. Las
  opciones: que el vigía saltee lo anotado hace poco, o un candado. Elegí el candado, por dispositivo (`runningOf(docs)`),
  compartido por `runMerge` (tomado antes de la primera guarda), `resumeMerges` y *Finish*: si la página ya corre, el vigía
  la saltea sin avisar, *Pending* no ofrece *Finish* y otro *Merge* dice «ya se están uniendo». Además las fotos a confirmar
  se anotan en el trabajo antes de copiar (`photos`): no dependen de qué corrida copió. Pruebas: `mergeRace.test.ts` (la
  del auditor, que fallaba, y una corrida sin el registro de la copia) y la montada, sin un segundo aviso.
- **D688 · Cada guarda del trabajo, con un caso que falla sin ella** (2026-10-09; E16, O4 y O5). Contenido desconocido en la
  que se va o en la que queda, la que se va llegando de otro dispositivo (M6), la que se va atrás del servidor, la que queda
  en la papelera antes del puntero, un invitado con *Edit & create pages* y quien recibe base limpia. El informe anterior
  las daba por probadas y no lo estaban (la de M6 se vio en la app montada y no quedó como prueba).
- **D689 · La frontera del *Undo*, dicha entera** (2026-10-09; E16, O1). Una edición de otro dispositivo en un bloque copiado
  que llega después de la mirada del *Undo* (sin red, o con red en el viaje de ida y vuelta) queda en el historial de A, no a
  la vista. Es la de E5; achicarla (volver a mirar después de un viaje) va al roadmap.
- **D690 · Lo que la auditoría del resultado anotó y no entra en esta ronda** (2026-10-09; E16). Al roadmap: no copiar lo
  idéntico a la plantilla (la carrera de *Create* con texto en las dos duplica «Director:/Arte:» y la tabla, O3); el adelanto
  con el índice atrasado (O2); la segunda unión tras *Restore* repite lo de la primera (O6, se prefiere duplicar);
  `addsNothing` ignora mayúsculas y formato (O7); filas y avisos con el mismo título sin «· 1 / · 2» (O8).
- **D706 · Dos páginas con el mismo título se distinguen con algo que la persona entiende** (2026-10-09; E19, O8 de E15 y de
  E16). Qué pasaba: *Pending* (repetidas), el «Open “…”» de la copia que cede y los avisos de *Merge* mostraban dos
  páginas con el mismo título. Elegí dos formas según qué se pueda decir: **«· 1» / «· 2»** (el orden del árbol, el mismo
  del adelanto; con un `data-tip` que lo explica) y, en cada fila de repetidas, cuánto tiene escrito cada una (bloques y
  fotos, de lo que leyó el índice); y, para lo que habla de una unión (avisos, filas de después, el cartel de la unida),
  **«· la que se va» / «· la que queda»**, porque ahí el árbol ya no sirve (una está en la papelera). El cartel de la copia
  que cede dice «(la que quedó)». Solo se agrega cuando los títulos son iguales (menos el cartel de la que cedió, que lo
  son siempre). Si preferís otra: un contador solo, o la fecha de creación.
- **D707 · *Merge* copia solo lo que la que queda no tiene, decidido con los documentos** (2026-10-09; E19, O2, O3, O6 y O7
  de E16). Qué pasaba: B se copiaba entera: lo que las dos traían de la plantilla (la carrera de *Create*) y lo que una unión
  anterior ya había copiado (unir otra vez después de *Restore*) quedaban dos veces; y «no agrega nada» comparaba el texto en
  minúsculas y sin formato (B con el mismo texto en mayúsculas o en negrita iba a la papelera sin copiarse), con el índice,
  que puede ir atrasado. Elegí: una **firma** de cada bloque de primer nivel (tipo, atributos menos el id, texto con su
  formato y lo de adentro) y se copia lo de B cuya firma A no tiene, **contando cuántas veces**; los renglones en blanco del
  principio y del final no se copian, los de en medio sí. Nada se pierde: lo que no se copia está idéntico en A (o es un
  renglón en blanco), y B va entera a la papelera con *Restore*; una prueba con mezclas al azar lo verifica. El adelanto lo
  lee de los documentos (`planCopy`) y dice cuántos bloques se agregan. Si preferís otra: copiar siempre todo (más simple,
  duplica).
- **D708 · Mientras une, el adelanto solo dice si la red se cortó** (2026-10-09; E19, O10 de E16). Con la red cortada a mitad
  decía «Conectate para unir…» con el botón en «Uniendo…»; y lo demás que dice el adelanto cambia a medida que avanza la
  unión (B entra a la papelera: «ya no son dos»). Ahora, ocupado, calla salvo «Se cortó la red: la unión sigue sola cuando
  vuelva». La prueba montada (O9) también afirma que *Pending* no ofrece *Finish* mientras la unión corre.
- **D709 · La locación en el título del reporte de mañana, cuando todas las fichas de esa fecha dicen la misma** (2026-10-09;
  E19, la opción B de D631). Medido en `mapa.json` de FARO (la verdad independiente; solo lectura): de 73 días, 12 tienen
  páginas con esa *Fecha Rodaje* (son los días «Sin reporte», los que se planean con el desglose) y en **11 de esos 12** las
  fichas dicen un solo lugar, igual al del título; el 12.º (15/03/2026) dice dos. Elegí hacerlo: `plannedPlace` pide que
  **todas** las páginas con esa fecha tengan un campo de locación, que cada valor sea una locación del registro y que sean
  la misma; si no, sin lugar. Y solo cuando el título de hoy lleva un lugar (la forma del proyecto: `2026-04-06 | Día 81 |
  Farmacia Mirasol`): un proyecto cuyos días no llevan lugar no lo gana. La tarjeta lo muestra antes de crear. Si
  preferís otra: dejarlo como D574 (nunca la locación).
- **D710 · El menú ⋯ cabe en 320 px con «POR CARPETA»** (2026-10-09; E19, v0.250 (13)). El renglón más largo mide 341 px
  y a 320 se salía 43. Elegí: hasta 356 px de pantalla el rótulo baja a dos renglones (el estado no se parte), el menú de
  página nunca pasa del ancho de la pantalla menos 16 px (`max-width`), `menuBelow` lo coloca pegado al margen cuando no
  entra y `useFloating` lo vuelve a medir después de correrlo (al correrse se ensancha). Desde 357 px el renglón sigue en una
  línea. Medido en Chromium a 320, 340, 356, 357, 360, 375 y 390 px, en castellano e inglés.
- **D711 · Un lugar del título que no puede ser un nombre se muestra y dice por qué** (2026-10-09; E19, v0.250 (12)). Un día
  cuyo lugar lleva coma («Hall, Pasillo del Ministerio») no ofrece *Link to a location…* (D662) y no decía nada. Opciones:
  partirlo en varios nombres o explicar. Elegí **explicar**: partirlo pide una locación por cada parte y la persona sabe
  cuáles son; la cabecera y *Map › Days* muestran el texto apagado con un tooltip distinto para «varios lugares» (agregá cada
  uno como nombre propio en su locación) y para «demasiado largo» (más de 60 caracteres). Si preferís otra: un selector por
  cada parte.
- **D712 · Un aviso con botón no vence con el mouse o el foco encima** (2026-10-09; E19, v0.248 (6)). El *Undo* de *Assign*
  y del reporte de mañana vive solo en el aviso de 15 s, que seguía corriendo con el mouse encima del botón. Ahora el aviso
  se detiene mientras el mouse o el foco del teclado están encima y, al soltarlo, queda lo que le quedaba, con un mínimo de
  4 s (`RESUME_MS`) para llegar al botón; un `mouseleave` que no llega (el aviso se cerró con OK) no traba el siguiente. El
  aviso pasó a su componente (`NoticeBar.tsx`). La cola (D356–D359) no cambió. Corregida por D717 (el toque y el foco).
  Queda: el aviso sin botón que llega encima lo corre un rato (es D357).
- **D713 · Un título idéntico viaja con su sección** (2026-10-09; E19, ronda de corrección, B1 de la auditoría). Qué pasaba: D707
  saltaba el título de escena idéntico en las dos páginas pero copiaba lo que B había escrito debajo, que quedaba bajo el separador
  «General · merged from the other report»: el lector toma eso como la sección general y la escena dejaba de ver esa foto y ese
  texto; el adelanto prometía lo contrario. Elegí lo que sugería la auditoría: un título (`heading`) idéntico se saltea solo si
  **toda su sección** en B también se saltea (hasta el próximo título de su nivel o de uno más alto, contando los de adentro);
  si algo de debajo se copia, el título va con eso. Cuesta un título repetido cuando solo cambia una línea de su sección (también
  en la plantilla de una escena: «Notes»); lo idéntico de adentro igual no se copia. Si preferís otra: copiar siempre los títulos.
- **D714 · Antes de la papelera se vuelve a mirar que lo salteado siga en la que queda** (2026-10-09; E19, O2). Qué pasaba: si otro
  dispositivo borraba de A, mientras se unía, un renglón que B tenía idéntico (y por eso no se copió), ese renglón quedaba solo en
  B, en la papelera. Elegí lo más simple: el trabajo anota las firmas de lo salteado (`job.skipped`) y, después de la última
  sincronización y antes del puntero, cuenta que A todavía las tenga (`missingFrom`); si falta alguna, **se frena** como cuando
  aparece un comentario: A queda con la copia y B viva y repetida («… changed while merging…»), y unir otra vez copia solo lo que
  falta. Una edición de ese renglón en A también lo frena (no es el mismo bloque): se une otra vez y nada se pierde.
- **D715 · Una foto con anotaciones que A no tiene no es «idéntica»** (2026-10-09; E19, O1). Qué pasaba: la misma foto (pegada en las
  dos) anotada solo en B daba el mismo bloque, no se copiaba y las formas se quedaban en B. Elegí que un bloque con fotos solo se
  saltea si **cada forma de B** (su id y sus campos) ya está en A; si no, se copia el bloque y las formas pasan con las reglas de
  pegar. Si A tiene más anotaciones que B, o las mismas, se saltea.
- **D716 · «· 1 / · 2» estable con tres páginas y «la que se fue» en el aviso de después** (2026-10-09; E19, O3 y O5). El número
  de cada repetida sale del grupo entero (`MergePair.group`) y es el mismo en *Pending* y en el adelanto abierto desde la
  cabecera de la tercera («· 1» y «· 3»). El aviso de una unión hecha dice «la que se fue» (antes «la que se va», que queda para
  lo que todavía no pasó). El adelanto sigue con «· 1 / · 2» y los avisos con los papeles: son dos nombres para las mismas dos,
  elegidos en D706 (el árbol ya no sirve cuando una está en la papelera).
- **D717 · El aviso solo lo sostiene un mouse o el foco, cada uno por su lado** (2026-10-09; E19, O4). En una pantalla táctil un
  toque emulaba «mouse encima» y retenía el aviso hasta el próximo toque afuera; y el mouse y el foco compartían una bandera.
  Ahora solo cuenta un puntero de tipo mouse (`onPointerEnter`), el foco es otra bandera y soltar uno no libera si el otro sigue.
  En el teléfono el aviso sigue corriendo, como decían D712 y la ayuda. El foco que deja un click o un toque en un botón del
  aviso no lo sostiene (si no, después de *OK* el aviso siguiente quedaba quieto hasta un click afuera): solo el que llega
  con el teclado.

### D601 · Abrir una página en un dispositivo nuevo no vuelve a registrar las fotos que ya usa
**Qué pasaba:** en un dispositivo nuevo, abrir una página durante la primera sincronización ponía en la cola un aviso
«esta página usa esta foto» por cada foto del documento, antes de comparar la página con el servidor. En FARO, el Día 59:
«Uploading 52 changes…», después «41 changes not uploaded», y 52 `link_page_file` que no cambiaban ninguna fila.
**Las opciones:** A) que la pastilla no los cuente (se seguirían mandando: mentiría el conteo); B) no anotarlos al abrir y
dejarlos a la comparación del motor (pierde la línea base: una foto borrada antes de la primera comparación nunca se
desvinculaba y el archivo no llegaba nunca a la papelera); C) anotarlos igual, pero **sin confirmar**: `pending` 0 y la
marca `unconfirmed`, ni contados ni mandados; la comparación (`reconcilePage`) los confirma con lo que el servidor ya tiene
(`serverUses`, B.14), los pone por mandar o los quita.
**Elegí C** porque corta la causa sin tocar cuándo se vacía la cola ni el orden de subida, y conserva la línea base para
mandar el `unlink`. Lo que la persona pega o agrega en el editor se sigue encolando en el acto. Todo uso que el servidor no
tenga lo encola la comparación en el primer ciclo completo con la página bajada (no con un error al guardar en el
dispositivo, que la frena, ni en un ciclo que se corta antes). Durante la primera bajada la pastilla dice «Syncing…».
**Si preferís otra:** A es una línea pero contradice la regla 6; B necesita otra forma de recordar qué tenía la página.

### D602 · Solo queda sin confirmar lo que vino del servidor
**Qué pasaba:** la marca de sin confirmar supone que el documento local es el del servidor.
**Las opciones:** A) marcar siempre al abrir; B) marcar solo si la página ya existe en el servidor, no tiene nada propio sin
guardar, sin subir ni rechazado (`PageDocs.hasOwnUnsent`) y guardar en el dispositivo no está fallando; si no, como antes.
**Elegí B** porque una página creada acá, duplicada o con una copia que entró sin el editor tiene usos que solo este
dispositivo conoce: esos se mandan en el acto y siguen frenando el `unlink` del mismo archivo en otra página
(`hasUnsentUse`). Las filas sin confirmar no frenan ese `unlink` (como las páginas que nunca se abrieron).
**Si preferís otra:** A dejaría esos usos esperando a la comparación, que no mira páginas sin crear en el servidor.

### D603 · Dos síntomas vecinos van al roadmap
**Qué pasaba:** al probar D601 quedan dos cosas parecidas que no son esta causa.
**Las opciones:** A) arreglarlas acá; B) anotarlas como frente aparte.
**Elegí B:** (1) con usos de verdad por mandar, la pastilla dice «N changes not uploaded» mientras la cola de archivos los
manda, porque el ciclo ya terminó (`syncing` en falso) y solo las subidas de archivos ponen `uploading`; (2) una página con
algo propio sin subir no usa la lectura de B.14 y encola todas sus fotos (escribir una letra en una página de 52 fotos
durante la primera bajada vuelve a mostrar 53). Las dos tocan el texto de la pastilla o la cola: piden su propia revisión.
**Si preferís otra:** (1) es un cambio de texto en `SyncBadge`; (2) pide decidir cuándo una lectura de usos sigue valiendo.

### D604 · La prueba con la versión anterior usa una copia de la cola publicada
**Qué pasaba:** la fila de usos gana un campo (`unconfirmed`); una versión anterior puede abrir la misma base.
**Las opciones:** A) razonar que la ignora; B) copiar `src/media/queue.ts` de v0.247 a `src/media/fixtures/v247/` y probar
con ella sobre la misma base, como las copias de `src/sync/fixtures/`.
**Elegí B:** la prueba confirma que la versión anterior no cuenta ni manda las sin confirmar, que manda el `unlink` si la
persona quitó la foto, y que la versión nueva las confirma después sin mandar nada.
**Si preferís otra:** A ahorra 3000 líneas de copia, pero la regla del repo pide la prueba con lo publicado.

### D626 · La copia que cede vuelve sola de la papelera si alguien escribió en ella
**Qué pasaba:** cuando dos dispositivos crean el reporte del mismo día a la vez, el de id mayor manda su página vacía a la
papelera (D580). Un tercero que la abrió en sus primeros segundos y escribió podía quedar con su texto en la papelera: lo
escrito sube 1–3 s después de tipear y la decisión ya estaba tomada (re-verificación de E11).
**Las opciones:** A) una última sincronización antes de la papelera (achica la ventana pero no la cierra: el texto puede
llegar después de cualquier mirada); B) no ceder nunca (quedan dos reportes, uno vacío, siempre que hay carrera); C) ceder
con una marca en la fila (`settings.ceded`: a cuál cedió y la hora de la papelera) y que **cualquier dispositivo** que vea
algo escrito en una copia así (lo suyo, subido o no, o lo que bajó) la saque de la papelera y le quite la marca.
**Elegí C**, más la mirada antes de ceder (sin nada en el servidor después de la última sincronización ni en el
dispositivo): el texto no depende de cuándo llega. La copia que vuelve queda como día repetido en *Map › Pending* (D520) y
quien la devolvió lo ve en un aviso. Si quien cede ve que ya escribieron, no cede y le agrega solo las secciones (antes
`writeNewPage` no escribía en una página con algo y el aviso decía «se agregaron 2» sin agregarlas). La marca vale solo con
esa hora de papelera: si alguien la restaura y la vuelve a borrar a mano, no vuelve. Abrirla sin escribir no se ve (no hay
presencia): queda en la papelera y su cartel lleva a la que quedó (D628).
**Si preferís otra:** B es sacar `cedeCopy` de `createTomorrow`; A sola deja el caso de la re-verificación abierto.

### D627 · El aviso de «quedaron dos reportes» sale solo si quedaron
**Qué pasaba:** el que no cede decía «si quedan dos reportes, *Pending* los lista» aunque el otro cediera segundos después.
**Las opciones:** A) sacar el aviso (*Pending* igual los lista); B) mirar unos segundos si los otros cedieron y avisar solo
si siguen vivos.
**Elegí B** (`twinsLeft`: hasta 4 sincronizaciones separadas 2,5 s, en segundo plano): el aviso de crear sale sin esa
frase y, si de verdad quedaron dos, llega uno aparte con el título.
**Si preferís otra:** A es borrar la llamada a `twinsLeft` en `DayHeader.tsx`.

### D628 · El cartel de la copia en la papelera dice por qué y lleva a la que quedó
**Qué pasaba:** quien abría la copia que cedió veía solo «Esta página está en la papelera · Restaurar».
**Las opciones:** A) dejarlo; B) un cartel propio: que otro dispositivo creó el mismo día a la vez, que si escribe ahí
vuelve, y un botón a la página que quedó (si existe y no está en la papelera).
**Elegí B:** es el único rastro que ve alguien que la abrió sin escribir.
**Si preferís otra:** A es sacar la rama `ceded` del cartel en `PageView.tsx`.

### D629 · Crear y *Prepare* dicen qué están haciendo mientras esperan
**Qué pasaba:** crear el reporte de mañana tarda 3,7–7,3 s y *Prepare* sobre un reporte que está llegando hasta 12 s, con
el botón apagado como única señal.
**Las opciones:** A) achicar las esperas: la segunda lectura después de subir la fila hace falta, porque el árbol se baja
por partes ordenadas por id y una fila nueva de otro dispositivo puede caer en una parte ya bajada; B) decirlo.
**Elegí B:** mientras crea, la tarjeta dice «Creating «…»… first it checks that no other device created it» (también la
tarjeta de siempre, que aparece apenas sube la fila, hasta que termina, y sin *Prepare* mientras tanto); mientras
*Prepare* espera, «Waiting for «…» to arrive from the device that just created it…». *Prepare* deja de esperar apenas esa
página va a la papelera (la copia que cedió).
**Si preferís otra:** una consulta propia de la carpeta en vez de la segunda sincronización entera (un cambio en `remote`
y en el servidor de prueba).

### D630 · La copia que cedió se ve en la papelera, reconocible
**Qué pasaba:** queda en la papelera, vacía, igual que cualquier página (roadmap v0.248 (14)).
**Las opciones:** A) no mostrarla; B) mostrarla con «Empty copy: another device created the same day at the same time».
**Elegí B:** esconderla sería esconder una página que alguien pudo haber abierto; con el rótulo no confunde. Se borra con
la papelera como todo.
**Si preferís otra:** A es filtrar `cededMark` en `TrashView.tsx`.

### D631 · La locación en el título del reporte de mañana: barata, pero se usa poco
**Qué pasaba:** D574 no copia la locación de hoy al título de mañana; se pidió evaluar si sumarla es barato.
**Las opciones:** A) dejarlo; B) ponerla solo cuando **todas** las escenas del plan de mañana tienen en su ficha la misma
*Locación real* y el registro la reconoce (≈40 líneas y sus pruebas, sin tocar el lector).
**Elegí A por ahora, sin hacerlo:** medido en `mapa.json` de FARO, de 73 días solo 12 tienen fichas con esa fecha; en 11 las
fichas dan un solo lugar y coincide con el del título, y en 1 dan varios. Es correcto cuando hay dato pero sirve poco; queda
en el roadmap.
**Si preferís otra:** B, en `nextDayTitle` con un argumento más.

### D632 · El vigía de las copias cedidas corre solo después de una sincronización
**Qué pasaba:** corría también al arrancar, con el árbol guardado en el dispositivo. Un dispositivo cerrado con «copia en la
papelera, marca válida y texto» que arrancaba después de que otro la había sacado y la persona la había vuelto a mandar a
la papelera **a propósito**, la sacaba de nuevo (O1 de la auditoría de E15, prueba AUD-2).
**Las opciones:** A) correr solo cuando cambia `lastSyncAt` (el árbol ya se bajó de nuevo); B) además, que la base
restaure solo si `deleted_at` sigue siendo la hora de la marca.
**Elegí A:** una línea, y alcanza: con el árbol al día la marca de esa copia ya no vale. Lo escrito sin red no se pierde:
quien lo escribió la saca después de su primera sincronización. B queda en el roadmap.
**Si preferís otra:** B pide una función en la base.

### D633 · Un solo aviso cuando la copia vuelve
**Qué pasaba:** el que ganó podía recibir «… volvió de la papelera» y, unos segundos después, «… quedaron los dos» (O3).
**Elegí:** no mandar el segundo si este mismo dispositivo ya la sacó de la papelera (`wasRevivedHere`). Si la sacó otro, el
de «quedaron los dos» sigue saliendo: acá no se avisó nada.

### D634 · Los textos de la copia no prometen de más
**Qué pasaba:** el cartel decía «Si escribís acá, vuelve» y la papelera «Copia vacía», pero un invitado no la trae de vuelta
(D637) y un miembro sin permiso depende de otro dispositivo; «Mapa › Pendientes lista los dos» no se cumple si después se
deshizo el que ganó (O5).
**Elegí:** cartel «Esta copia fue a la papelera… Escribí en la que quedó; lo que se escriba acá la trae de vuelta cuando
sincroniza un dispositivo que puede restaurar páginas»; rótulo «Copia que cedió…»; aviso «Mientras estén los dos, Mapa ›
Pendientes los lista». Ayuda con el mismo matiz.

### D635 · *Deshacer* cuando el reporte se creó pero alguien ya había escrito
**Qué pasaba:** en ese camino (D626) el resultado traía `created: true` sin firma: *Deshacer* contestaba «cambió» y no sacaba
las secciones agregadas (O6).
**Elegí:** marcarlo (`joined`) y deshacer como *Prepare* (`undoPrepared`): saca solo las secciones agregadas que siguen
vacías; la página y lo escrito quedan.

### D636 · El vigía compara antes de leer
**Qué pasaba:** leía el contenido guardado de cada copia cedida (candado, guardado, IndexedDB) en cada sincronización antes
de mirar si algo había cambiado (O7).
**Elegí:** comparar primero `update_seq` y el estado guardado (`stateOf`: cursor y versión); el contenido se lee solo si
cambió algo desde la última vez que se vio vacía.

### D637 · Un invitado que escribe en la copia cedida no la trae de vuelta (límite documentado)
**Qué pasaba:** una página en la papelera le da nivel 0 a un invitado (`user_page_level`): `push_page_update` rechaza lo que
escribe y ningún otro dispositivo lo ve (O2). Lo escrito queda en su dispositivo como rechazado, sin perderse, y sube si
alguien restaura la página.
**Las opciones:** A) documentarlo (hace falta un invitado con permiso de editar que abra la copia en los segundos de una
carrera); B) aceptar en la base lo escrito en una copia cedida, o que su dispositivo pida restaurarla.
**Elegí A** por ahora (Doc_Relaciones, sección 19; roadmap v0.251 (8)); el cartel ya no le promete que vuelve (D634).
**Si preferís otra:** B toca permisos en la base: pide su propia auditoría de Row Level Security.

### D611 · Con algo propio sin subir, la lectura de usos vale para todo lo que no trae lo propio
**Qué pasaba:** un dispositivo nuevo que escribía una letra en una página de 52 fotos durante la primera bajada (lo típico
en el set: el ciclo sube antes de bajar, así que la letra llega sin subir a la comparación) mostraba 53 cambios y mandaba
52 `link_page_file` que no cambiaban nada: con algo propio sin subir, la comparación descartaba entera la lectura de usos
del servidor (B.14).
**Las opciones:** A) creerle solo para las filas sin confirmar (no cubre una copia sin el editor de una foto que otro
dispositivo quita al mismo tiempo, A2 de `trash.test.ts`, con la página abierta); B) esperar a que lo propio suba (un
ciclo más, y una página rechazada nunca); C) creerle salvo para las fotos que trae lo propio: la diferencia contra
`syncedSV`, la misma que arma la subida (`ownMediaIds` en `usage.ts`).
**Elegí C** porque es exactamente donde la lectura puede ser vieja. Una foto que este dispositivo tiene por lo ya
confirmado está en el servidor con su `seq`: un `unlink` de otro dispositivo que no la vio lo rechaza `p_seen_seq`, y si la
vio, su documento la tiene y no la quita. Lo único que el otro no puede ver es lo no subido, y en Yjs nada vuelve sin un
ítem nuevo (pegar, mover, deshacer reescriben el `url`). Sin `syncedSV`, sin lectura, o si el cálculo falla, se manda todo
como antes, página por página, sin cortar la comparación de las siguientes.
**Si preferís otra:** B es más simple pero deja los 52 contados un ciclo más.

### D612 · La pastilla dice «Uploading» también mientras la cola de archivos manda
**Qué pasaba:** con usos de verdad por mandar, decía «N changes not uploaded» mientras salían: la cola corre después del
ciclo y solo las subidas de archivos ponían `uploading`.
**Las opciones:** A) dejar `syncing` prendido hasta que termine la cola (mezcla los dos ciclos); B) un estado propio,
`mediaSending`, verdadero mientras hay una vuelta de la cola en curso.
**Elegí B,** sin texto nuevo. Se lee de la cola al publicar el conteo, no al empezarlo: un conteo lento que termina después
del último no deja un «Uploading» viejo. Sin red, con la app vieja o con un error de la cola (Drive sin conectar) ganan sus
avisos, como antes.
**Si preferís otra:** prenderlo recién al primer pedido evitaría un parpadeo de milisegundos en vueltas sin nada que mandar.

### D613 · La guarda `hasUnsentCreate` de `linkOnOpen` tiene su prueba
**Qué pasaba:** sacándola, ninguna prueba fallaba (la cubría de rebote `hasOwnUnsent`).
**Elegí** una prueba con dependencias de mentira (página sin crear en el servidor y sin nada propio → todo por mandar) y,
en el arnés, que el uso por mandar de la página nueva frena el `unlink` de la original hasta que se crea.

### D614 · Un solo recorrido de las filas sin confirmar con más de 32 páginas por mirar
**Qué pasaba:** la comparación leía las filas de cada página por separado: 0,14 ms cada una, 121–140 ms con 973 páginas
(medido en la auditoría de la v0.249) y unos segundos estimados en un teléfono cuando cambian todas las marcas a la vez.
**Elegí** `MediaQueue.pagesWithUnconfirmed`: hasta 32 páginas como antes; con más, un `getAll` de todas (14 ms). Solo lee.

### D615 · Una página con un archivo propio en espera no queda mirada
**Qué pasaba:** un archivo guardado acá que el documento nunca mostró (la página se cerró antes de ponerlo) se quita pasados
5 minutos, pero la comparación hecha dentro de esa espera daba la página por mirada y, si el documento no volvía a cambiar,
el uso que creó `register_file` quedaba activo para siempre y el archivo nunca llegaba a la papelera.
**Elegí** que `reconcilePage` avise (`onGraceWait`, con el mismo predicado que la espera) y el motor no marque la página:
se vuelve a mirar cada ciclo hasta que pase la espera. Si el archivo terminó en otra página, su `unlink` espera (`held`) a
que se confirme ese otro uso.

### D616 · La prueba con la versión anterior reutiliza la cola v0.247
**Qué pasaba:** D611 y D617 no cambian el formato de nada guardado; D617 crea filas sin confirmar en un caso nuevo.
**Elegí** probar con `src/media/fixtures/v247/queue.ts` (la que peor lee esas filas: las ve confirmadas) y no copiar otra
cola: una v0.249 solo manda de más (inofensivo). Subir `min_app_version` a la versión que publique esto cierra lo demás.

### D617 · Abrir una página con algo propio sin subir: sin confirmar lo que vino del servidor
**Qué pasaba:** `linkOnOpen` ponía por mandar todas las fotos si la página ya tenía algo propio (escrito sin el editor,
como *Assign*, o en otra pestaña): la segunda vía del síntoma de D611.
**Elegí** la misma regla: sin confirmar las fotos de lo guardado que no trae lo propio; por mandar las que sí, y las que el
editor muestra y todavía no están guardadas. Página sin crear en el servidor, error al guardar, sin `syncedSV` o cualquier
falla al leer: todo por mandar, nunca una foto sin fila.

### D618 · Borrar una foto sin el editor en una página nunca comparada queda en el roadmap
**Qué pasaba:** la auditoría de la propuesta encontró que, si durante la primera bajada algo que no es el editor (*Assign*,
repartir por escenas) quita una foto de una página que este dispositivo nunca abrió ni comparó, no queda fila y el archivo
nunca se desvincula (queda «en uso»; dirección segura, sin pérdida). Pasa igual antes y después de D611.
**Elegí** anotarlo en el roadmap (punto 28) y no arreglarlo acá.

### D691 · Lo propio que vuelve a poner una foto que la página ya tenía se confirma con el servidor después de subir
**Qué pasaba:** en una página ya comparada, un dispositivo sin red recuperaba una foto (deshacer un borrado, mover el
bloque, pegar una copia de la misma página) mientras otro la quitaba con red y mandaba el `unlink`. Al volver, subía la
página con la foto pero no mandaba el `link`: su fila seguía confirmada y la comparación solo le pregunta al servidor por
páginas nuevas o con filas sin confirmar. El archivo quedaba en la papelera de archivos con la foto en el documento hasta
que el otro volviera (roadmap 29).
**Las opciones:** A) anotar en memoria las fotos de lo subido y preguntar en la comparación de ese ciclo (se pierde si la
app se cierra entre subir y comparar); B) lo mismo, pero pasando las filas confirmadas a sin confirmar en la base del
dispositivo antes de subir; C) que la purga lea los documentos (Yjs en el portero, historiales enteros, y no cubre lo no
subido); D) leer los usos de toda página que cambió en cada ciclo (una lectura más por ciclo en cada dispositivo y más
carreras); E) marcar al editar (no ve lo escrito sin el editor ni lo que hace el deshacer).
**Elegí B:** `PageDocs.beforePush` justo antes de cada `pushUpdate` (también al reintentar un envío armado antes) saca los
`sdmedia://` del envío (`mediaIdsInUpdate`) y `MediaQueue.recheckUses` pasa a sin confirmar solo las filas confirmadas de
esas fotos en esa página. Lo demás ya existía (D601): la comparación del mismo ciclo, con el envío ya en el servidor, lee
los usos y manda el `link` de lo que el servidor quitó. Una página de 52 fotos movidas sin red cuesta una lectura y ningún
`link`. Si anotar falla, la subida sigue igual. Sin migración, sin tocar el portero y sin subir `min_app_version`: no
cambia nada guardado (`unconfirmed` existe desde la v0.249).
**Si preferís otra:** D cura desde cualquier dispositivo, no solo desde el que recuperó la foto, a cambio de una lectura por
ciclo en todos.

### D692 · Purgar mientras el que recuperó la foto sigue sin red queda para Lega
**Qué pasaba:** D691 actúa cuando el dispositivo vuelve. Mientras sigue sin red nadie más sabe que la foto volvió, y un
dueño o admin puede vaciar la papelera de archivos en cualquier momento (no hay plazo mínimo; la purga automática a los 30
días está apagada): el `link` que llega después no deshace `purged_at`. El original queda 30 días en la papelera de Drive.
**Elegí** dejarlo como punto propio del roadmap (sección C, punto 14) con una mitigación posible (no incluir en *Empty* lo
que entró hace poco), porque es una decisión de producto.

### D693 · Los dos restos de la auditoría de la v0.252
**Elegí** sumar la prueba de `linkOnOpen` cuando guardar empieza a fallar mientras se lee lo guardado (la mutación que
sobrevivía) y que el bucle de la prueba de filas sin confirmar en lote avance con `Math.max(1, UNCONFIRMED_SCAN_FROM)`, así
con el umbral en 0 falla en vez de colgarse.

### D694 · La versión mínima sube a 0.255 igual
**Qué pasaba:** D691 no necesita subir `min_app_version` para funcionar (no cambia nada guardado), pero el riesgo está
justamente en el dispositivo viejo que vuelve sin red con una foto recuperada: una 0.254 sube su envío sin marcar la fila
y el archivo queda en la papelera.
**Elegí** subir `workspace_settings.min_app_version` a 0.255 después de publicarla (2026-10-09, por SQL): el dispositivo
viejo se actualiza antes de subir, y lo que tenía guardado sin subir sale con el arreglo (el gancho corre también al
reintentar un envío armado antes). **Si preferís otra:** bajarla a 0.252 por SQL.

### D721 · Reordenar bloques del mismo grupo sin reutilizar el contenedor vecino
**Qué pasaba:** y-prosemirror reescribía los contenedores al reordenar: si un dispositivo movía sin red y otro borraba
el movido, podía desaparecer el vecino, que nadie tocó. Pasaba con fotos y texto, tanto con el teclado como arrastrando.
**Las opciones:** cubrir solo los gestos del teclado y arrastre, modificar el parche de la librería, migrar a Yjs 14,
o guardar todo reordenamiento del mismo grupo en dos pasadas desde la app.
**Elegí las dos pasadas:** antes de la traducción habitual se borra el lado de menor peso (incluye los hijos), y luego
se inserta en el orden final. Los borrados e inserciones se hacen directamente en Yjs por identidad: traducir un
documento intermedio tampoco conserva los contenedores cuando hay varios tramos separados. El serializador oficial
arma los nodos nuevos, clonados antes de insertarlos. En un grupo con inversión se reconcilian además sus bloques
nuevos y borrados intencionales, para que la traducción final reciba el orden completo; los grupos sin inversión
siguen por el camino habitual. Todo queda en una transacción de Yjs. Reemplaza el límite de la decisión 20 de
`Doc_Colapsar.md`: la pérdida silenciosa del vecino también ocurría al mover un bloque suelto.
**El costo:** lo que otro escribe a la vez en el bloque que se recrea se pierde; si esa persona sigue con la página
abierta en esa sesión, ve el aviso de B.16 con el texto para copiar. La ampliación del aviso tras reabrir se describe
en `Doc_Colaboracion.md`. Un borrado concurrente del lado recreado puede volver con la copia.

### D722 · Empate al elegir qué lado se conserva
**Elegí** conservar, entre subsecuencias de igual peso, la que tenga más bloques cuyo nodo del editor cambió: es la
huella del teclado de BlockNote y conserva lo movido. Si el arrastre conserva todos los nodos, se elige el menor
índice del último nodo conservado en el orden anterior; los óptimos intermedios usan la misma regla. El desempate es
fijo, sin depender de cuál dispositivo sincroniza primero.

### D723 · La guarda solo reconoce cambios de orden
**Elegí** no recrear bloques que desaparecen o cambian de id: con la corrección de ids repetidos, ampliar la guarda
a esos casos impedía converger a dos editores. Los borrados por id de Prepare y Merge (D436/D437) siguen vigentes.
Con ids repetidos o ausentes en un grupo se conserva la traducción habitual hasta que una edición deja ids únicos.

### D724 · Versión mínima 0.256 por comportamiento
**Elegí** subir `workspace_settings.min_app_version` a 0.256 al publicar. No hay esquema, tipo de bloque ni propiedad
nueva: una versión anterior lee los borrados e inserciones. El mínimo evita que una versión vieja siga generando la
reescritura al mover; no corrige movimientos que ya estaban guardados sin subir. Se hace durante el desarrollo
(LEY 1); en producción, un cambio de comportamiento por sí solo no justificaría expulsar versiones anteriores.

### D725 · Entrar en los hijos de un bloque borrado a la vez
**Qué pasa:** si un bloque entra en los hijos de otro que el otro dispositivo borra a la vez, se borra con su padre.
Es la misma regla de Yjs que al sangrar con Tab. No se extiende la guarda a cambios de grupo; el aviso de B.16 conserva
lo que este dispositivo escribió o movió cuando se puede reconocer como propio.

### D726 · Guarda en la app, sin otro parche a la librería
**Elegí** `src/ui/blockReorder.ts` y una extensión del editor. La instalación envuelve la traducción ya usada por
`blockMove.ts`, se suelta al destruir el editor y no cambia `node_modules` ni el formato guardado.

### D727 · El aviso después de reabrir queda pendiente por costo
**Qué pasa:** B.16 solo examina lo propio sin subir o escrito en esa sesión. Si A ya subió sus letras y cerró la app
antes de recibir el movimiento de B, no ve el aviso aunque esas letras queden dentro del contenedor borrado.
**Probado:** reconocer un `blockContainer` borrado cuyo id sigue vivo y usar los autores propios persistidos permite
avisar al rearmar el motor con el mismo IndexedDB, sin avisar por un borrado común. Pero el costo del prototipo en la
página más grande de FARO por bytes fue 105,15 ms de media (20 revisiones tras dos de calentamiento, 2.072.235 bytes).
**Elegí** no activar esa ampliación: supera el límite de 50 ms fijado en C3 por la propuesta auditada. Queda como
residuo aceptado de esta entrega, con su punto del roadmap. El aviso durante la sesión y el guardado sin GC siguen.

### D736 · Respuesta inmediata del botón de actualización (2026-10-09)
**Qué pasaba:** Lega tocó *Update now* en la app instalada con Brave y parecía no hacer nada hasta que recargó más tarde.
**Elegí:** círculo de actividad y *Updating the app… Please wait* desde el click; aviso fuera del detalle, botones de
actualizar y forzar deshabilitados durante el intento y una sola ejecución de cada acción repetida. El estado espera
también el guardado local antes de recargar y termina al cancelar o fallar. Se conserva la cantidad pendiente. No hay
porcentaje ficticio ni cambios en los datos, la instalación o la mínima requerida: sigue 0.256.

### D737 · Expandir las subpáginas al elegir una página (2026-10-09)
**Pedido de Lega:** un ajuste para desplegar las subpáginas al hacer click en una página que las contiene.
**Elegí:** *Expand subpages* en el menú de la cuenta, *On click* de fábrica y *Manual* como alternativa. Se expande
el nivel elegido, con todas sus hijas directas; no se abre recursivamente la rama. Enter y Espacio equivalen al click,
las flechas de recorrido no expanden automáticamente y la flecha de plegar sigue funcionando sobre la página activa.
Otro click en la misma página la despliega de nuevo. La preferencia sigue a la cuenta, guardada primero localmente; no
cambia contenido ni permisos. Una versión vieja puede omitir esta clave, igual que las otras preferencias nuevas.
La mínima sigue 0.256; no hay esquema nuevo.

### D738 · Dónde van atrás y adelante (2026-10-17)
**Pedido de Lega:** botones ‹ › para volver a las páginas anteriores y a las siguientes; la app instalada no tiene los
del navegador. **Elegí:** en la barra de arriba, a la izquierda del breadcrumb (en el teléfono, después del menú), como
en un navegador o en Notion; también en la práctica. Apagados cuando no hay a dónde ir dentro de la app. En el teléfono
la barra pasa a un hueco de 4 px y los dos botones a 30 px: a 375 px el título del breadcrumb conserva unos 55 px (el
título grande de la página sigue debajo). Detalle: [Doc_Navegacion.md](Doc_Navegacion.md).

### D739 · Registro propio de posición, no la Navigation API (2026-10-17)
**Qué pasaba:** el navegador no dice si atrás es de la app o del sitio anterior. La Navigation API lo sabe, pero no está
en todos los Safari que usan los iPhone. **Elegí:** una marca `{ tramo, posición }` en el `state` de cada entrada,
envolviendo `pushState` y `replaceState` al arrancar (así ningún `replaceState(null, …)` la pierde), y el máximo en
`sessionStorage` para sobrevivir a una recarga. Ante la duda (un tramo viejo, la caché del navegador), adelante queda
apagado: un botón de la app nunca saca de la app.

### D740 · Atajos de atrás y adelante (2026-10-17)
**Elegí:** los de los navegadores: Alt+← y Alt+→ en Windows y Linux, ⌘[ y ⌘] en la Mac (⌘← y ⌘→ mueven el cursor en el
renglón). No chocan con el editor (BlockNote y Tiptap no los usan). En el anotador ⌘[ y ⌘] siguen cambiando el grosor;
el carrete sigue usando ← y → para las fotos; con una capa abierta el atajo no actúa. Sin a dónde ir dentro de la app
el atajo no se frena y el navegador hace lo suyo, como antes. El registro suma `macKeys` para las teclas propias de
la Mac.

### D741 · El carrete y «Show me» no cuentan como páginas para adelante (2026-10-17)
**Qué pasaba:** los dos suman una entrada al historial para que atrás los cierre. Después de cerrarlos, adelante
volvía a esa entrada sin reabrir nada. **Elegí:** marcarlas como capa (`overlayState`); al volver de una, lo de
adelante se olvida. Atrás de la barra las cierra igual que el atrás del navegador. Durante «Show me» el bloqueador de
la recorrida tapa la barra: la recorrida pone una copia del ‹ encima, en el mismo lugar, que vuelve igual. Solo donde el ‹ de verdad se vería: no
con el cajón de páginas abierto (en el teléfono lo tapa) ni si su lugar se cruza con el globito o la barra lateral.

### D742 · Un doble click no salta dos páginas (2026-10-17)
**Elegí:** después de un atrás o adelante, otro click o atajo no hace nada hasta que llegó su vuelta y pasaron 500 ms
desde el click (el doble click de Windows es de hasta 500 ms; si la vuelta no llega, se deja de esperarla a los 2 s).
Dos clicks a 150 ms van una sola página, y dos clicks rápidos en la segunda página no sacan la app al sitio anterior.
Para ir varias páginas atrás alcanza con clicks separados por medio segundo. La tecla mantenida (Alt+← o ⌘[ con
repetición) va una sola página: sus repeticiones se frenan siempre y no navegan, así el navegador no sigue yendo atrás
hasta salir de la app.

### D743 · Sin versión mínima nueva (2026-10-17)
La marca va solo en el historial de la pestaña: no cambia el documento, el árbol ni la base. Una versión vieja abierta
ignora la marca. `min_app_version` sigue en 0.256.

### D744 · La sección *Scenes* vive en la barra lateral, debajo de *Map* (2026-10-17)
**Pedido de Lega:** una sección automática de escenas, con links a todas las páginas que hablan de cada una.
**Elegí:** un bloque *Scenes* debajo de la fila *Map* y arriba de *Pages*, en todo proyecto con escenas en el registro
de lo que la persona ve. Lo genera la app desde el índice: no es una página del árbol, no se guarda ni se edita y no
existe con un link público (como el Mapa). Arriba y no al pie del árbol: en un proyecto grande el pie no se ve.

### D745 · Por episodio, uno abierto a la vez, recordado por proyecto en el dispositivo (2026-10-17)
**Elegí:** un renglón por episodio con su cantidad; con un solo grupo (un largo, un episodio) las escenas van directo.
De fábrica la sección abierta y los episodios cerrados (FARO ocupa 6 renglones). **Un episodio abierto a la vez**:
abrir otro cierra el anterior, así *Pages* no queda cientos de filas más abajo. Lo plegado se guarda por proyecto en el
dispositivo (`localStorage`), como lo abierto del árbol; no sigue a la cuenta. Abrir una escena abre su episodio y lleva
su fila a la vista (también al abrir el cajón del teléfono).

### D746 · La lista de una escena es una vista del Mapa, no una ruta nueva (2026-10-17)
**Elegí:** `/map/scenes?scene=<código>`, dentro de *Map › Scenes*, con las pestañas arriba y «← All scenes». Sin tocar
el enrutador (otro frente trabaja ahí) y con lo que el Mapa ya tiene. Como `navigate` ignora lo de después del «?»,
«All scenes», la pestaña *Scenes* y la fila *Map* van con la barra final (`/map/scenes/`) cuando la ruta es la misma.
El número de la dirección se lee con el lector de la lupa: `105_055a`, `101-012` o `5055` abren la escena exacta.

### D747 · Los grupos, su orden y una escena repetida (2026-10-17)
**Elegí:** *The scene and its breakdown* (la escena primero aunque su texto no se nombre, después sus fichas y el resto
del desglose que la nombra o la linkea), *Locations and scoutings*, *Shoot days* (por fecha; el reporte con su rótulo
«Día 59»), *Other pages*. Es la etapa que ya calcula el índice (`PageRole.stage`), sin reglas nuevas. Si dos páginas
tienen el mismo número de escena, las dos van en el primer grupo, la segunda marcada *repeated*, con un aviso arriba que
lleva a *Map › Pending* (donde se unen); las relaciones siguen usando la primera del árbol.

### D748 · Un link a la escena o a una ficha suya cuenta; las páginas índice van aparte (2026-10-17)
**Elegí:** una página que linkea la escena, otra página con su número o una ficha suya habla de ella, con el bloque del
link como lugar (el índice tapa el texto de un link con su destino y una ficha no es una entidad, así que esos links no
eran menciones). Las páginas que nombran o linkean más de 20 escenas y locaciones (BD Main, una tabla de decorados con
links a las fichas) van al final en *Index pages*, plegadas, con un tooltip que dice por qué; «N pages» no las cuenta.
Una ficha o la escena misma nunca van ahí.

### D749 · Cada lugar lleva al bloque exacto, con un extracto corto (2026-10-17)
**Elegí:** por página, la sección de la escena (título, primer renglón y fotos) o el bloque que la nombra o la linkea
fuera de esa sección, en el orden de la página; tres y «N more». El extracto (110 caracteres, palabras enteras) se
centra donde el lector de relaciones encontró la escena o su link, nunca en el número de otra escena; en una tabla,
solo la fila que la nombra como «rótulo: valor». Un click va con `goToPlace` (sección resaltada).

### D750 · *Map › Scenes* suma la columna *Pages* (2026-10-17)
**Elegí:** «N pages» por escena, que despliega la misma lista a lo ancho de la fila. El número sale sin leer texto
(`scenePageCount`, probado igual al de la lista en todas las escenas); los links se juntan una vez por foto del índice
(`sceneLinks`) y los extractos se leen recién al desplegar.

### D751 · Sin ceros ni negaciones mientras lee; el invitado lee «you can see» (2026-10-17)
**Elegí:** mientras el índice lee, «Reading…» al pie de la lista y en la columna (hasta tener más que la escena misma),
nunca «No other page names it» (D402). Quien ve una parte del proyecto lee «pages you can see» y, para un número fuera de
su registro, «isn’t in the pages you can see», nunca que no existe (D401).

### D752 · Muchas escenas: de a 60, sin virtualizar (2026-10-17)
**Elegí:** cada lista de la barra dibuja 60 filas y «Show 60 more»; la escena abierta se dibuja siempre. Con los
episodios cerrados de fábrica FARO (226) dibuja 6 renglones; un episodio de 58 abre en 30–130 ms. Virtualizar complicaba
el foco, el desplazamiento del árbol y el cajón del teléfono sin necesidad medida.

### D753 · Sin atajo, sin paso de tutorial, sin escribir nada (2026-10-17)
**Elegí:** ayuda nueva *Every page about a scene* (`scenesSection`); sin atajo nuevo (el registro no cambia) ni paso del
tutorial (no muestra el Mapa). Solo lee el índice: ningún tipo de bloque nuevo, nada en un Y.Doc ni en la base, ninguna
migración; la versión mínima no cambia.

### D754 · Llamados a Google con tope de 20 s hasta que contestan (2026-10-17)
**Elegí:** `DRIVE_TIMEOUT_MS` = 20 s en todo `drive()` y en la renovación del token, solo hasta los encabezados, con
`504 drive_timeout` (la app lo reintenta como cualquier 5xx). 20 y no 30: lo normal es menos de un segundo, y con la app
cortando el pedido a los 60 s hacía falta lugar para que quien espera a un pedido muerto (D755) llegue a hacer la
carpeta. El cuerpo no tiene tope (videos servidos); las partes siguen con su propio plazo (`PART_ANSWER_MS`).

### D755 · Entre pedidos se comparte el resultado de una carpeta, no la promesa (2026-10-17)
**Elegí:** `once` anota quién crea cada carpeta y su última señal; los demás miran cada 50 ms el resultado y, si no hay
señales en 30 s (`ONCE_STALE_MS`), la toma el siguiente. Se descartó esperar la promesa del otro pedido con un tope:
en Workers una promesa empezada por un pedido cortado puede no terminar nunca y su continuación quedaría atada a otro
pedido; mirar un valor con un temporizador propio no depende de nada del otro pedido. Las señales salen de cada llamado
a Google, así una creación lenta pero viva no se pisa.

### D756 · Antes de crear una carpeta de la app, buscarla (2026-10-17)
**Elegí:** por nombre adentro de su carpeta (la de la app, pruebas, `Via_link`, la del día, `Carpetas`) y la del
proyecto por su marca `sdProject`, sin las de la papelera y la más vieja si hay varias. Cuesta un llamado a Drive solo
cuando hay que crear. Una carpeta del mismo nombre hecha a mano en ese lugar se adopta; con `drive.file` el portero
solo ve las que creó la app.

### D757 · Mandar y traer la carpeta de un proyecto: turno con señales, no promesas encadenadas (2026-10-18)
**Elegí:** `oneAtATime` usa el mismo turno que `once` (`projectDrive:<id>`, mirar cada 50 ms, tomarlo si no hay señales
en 30 s), sin compartir resultado: cada pedido hace lo suyo, de a uno. Las señales salen también de cada llamado a la
base (`rpc`), porque estas rutas hablan más con la base que con Google. Tomar el turno de uno vivo pero mudo es lo mismo
que dos instancias a la vez: los dos pasos se pueden repetir sin perder nada.

### D758 · La clave de los pases se guarda importada (2026-10-18)
**Elegí:** `hmacKeys` guarda la `CryptoKey` ya lista y no la promesa de importarla. No se colgaba (es cálculo local,
sin red), pero así no queda ninguna promesa compartida entre pedidos. Dos pedidos que llegan juntos la importan cada uno.

### D759 · El tope de Google en la carpeta de un proyecto sale como `drive_failed` (2026-10-18)
**Elegí:** `withProjectCode` traduce `drive_timeout` a `drive_failed` (mismo estado HTTP, texto sin «trying again
shortly»), y la app muestra los dos con el mismo mensaje de `projectDrive.driveFailed`. Ahí nadie reintenta solo: la
persona vuelve a apretar. Ningún texto nuevo.

### D760 · La carpeta del proyecto hallada por su marca se anota con su nombre real (2026-10-18)
**Elegí:** anotar el nombre que tiene en Drive. La próxima subida la renombra al nombre del proyecto, como a cualquier
carpeta que conserva el nombre que le puso la app. Si el dueño la había renombrado a mano y el portero perdió su
registro, también se renombra: sin el registro no hay forma de distinguir un nombre puesto a mano de uno viejo de la
app, y la marca dice que es de la app.

### D761 · El candado entre instancias del Worker, después (2026-10-18)
**Elegí:** no hacerlo en esta tanda. Cambia la interfaz del almacenamiento y el Durable Object, y pide una corrida en
workerd; una carpeta repetida no pierde nada. Propuesta concreta en `Doc_Roadmap.md`, punto 32.

### D762 · Las funciones de la base con tope de 20 s (2026-10-18)
**Elegí:** `rpc` corta a los 20 s (`DB_TIMEOUT_MS`, solo hasta los encabezados, con su señal sumada a la que traiga) y
sale `504 db_error`, un código que ya existía: la app lo reintenta en las subidas (5xx) y en la papelera de proyectos
muestra el texto, que no promete reintentar. Sin tope, un llamado a la base de más de 30 s dejaba mudo a quien lleva el
turno de un proyecto y el siguiente lo tomaba con el primero vivo: mandar y traer solapados podían dejar la base y Drive
desparejos. Quien espera ese turno ya no da señales (no lleva ninguno).

### D763 · El candado entre instancias, en la memoria del Durable Object (2026-10-18)
**Elegí:** `claim` y `release` en el `Store` que ya existe, con un mapa en memoria (`LockTable`), sin escribir en su
almacenamiento: no hay migración, no queda nada guardado y no suma escrituras. Si el objeto se reinicia se pierden los
candados y vuelve lo de antes (una carpeta repetida como mucho). Se pide solo antes de buscar y crear, y siempre en
mandar o traer la carpeta de un proyecto. **Reemplazada por D766** en lo de la memoria: el resto sigue.

### D764 · Renovar con las señales cada 5 s como mucho; esperar cada 2 s hasta 40 s (2026-10-18)
**Elegí:** `LOCK_RENEW_MS` = 5 s y no 10: la renovación va con las señales, que pueden estar separadas por un llamado
de 20 s; con 10 s, dos renovaciones podían quedar a 30 s justos y el candado vencer con su dueño vivo. Quien espera
pide cada 2 s hasta 40 s (`LOCK_WAIT_MS`): lo que tarda en vencer el de uno muerto, con margen, en 20 pedidos como
mucho, que cuentan en `DRIVE_CALL_BUDGET`.

### D765 · Si el Durable Object no contesta: carpetas sí, mandar y traer no (2026-10-18)
**Elegí:** con tope de 5 s por respuesta; una carpeta sigue con el turno de la instancia (lo peor es una repetida, que
no pierde nada); mandar o traer la carpeta de un proyecto responde `503 project_busy` (texto nuevo en la app,
`projectDrive.busy`), porque solapados pueden dejar la base y Drive desparejos. Pasado el tope de espera, `folder_busy`
(la app reintenta) o `project_busy`.

### D766 · El candado, en el almacenamiento del Durable Object y no en su memoria (2026-10-18)
**Elegí:** guardarlo con la API KV sincrónica del objeto (SQLite, claves `candado:<clave>`), que mira y anota sin
esperar nada entre medio. En memoria (D763) se perdía cuando Cloudflare hiberna el objeto (a los ~10 s sin pedidos),
lo desaloja o lo reinicia al publicar, y un dueño vivo pero lento (llamados de hasta 20 s) podía quedarse sin él. Cada
candado guarda su vencimiento (el de quien lo pidió), solo su dueño lo suelta, y al dar uno nuevo se borran los
vencidos. Suma una escritura por `claim` y por `release`; el objeto ya era SQLite, no hay migración.

### D767 · Mandar y traer reintentan el candado si el objeto falla, hasta la misma espera de 40 s (2026-10-18)
**Elegí:** en el modo estricto (`oneAtATime`), un error o el tope de 5 s del Durable Object cuenta como un «no»: se
vuelve a pedir cada 2 s dando señal, y `project_busy` recién a los 40 s. Reemplaza en eso a D765, que respondía
`project_busy` al instante: en workerd, un «Network connection lost» pasajero lo daba a los 2–4 s. Si el «sí» se
perdió en el camino, el pedido siguiente con el mismo dueño es una renovación y también da «sí». Las carpetas siguen
como en D765.

### D768 · El registro de Wanka se abre solo para invitados, ya (2026-10-20)
**Elegí:** hacer en Wanka, en la misma sesión, los pasos de «Abrir el registro solo para invitados» de
`Doc_Supabase.md` (plantilla *Confirm signup* con el código, hook *Before User Created* conectado y probado con el
registro cerrado, recién después `disable_signup: false`), en vez de invitar a mano desde el panel de Supabase cada
vez. Lo destapó la primera invitación real: sin cuenta previa, Supabase rechaza el pedido del código antes de mirar
la invitación, y la app muestra «No hay ninguna cuenta con este correo». Sin esto, *Members* invita pero nadie
nuevo puede entrar. El paso 9 del plan ya lo preveía (D-09); solo faltaba hacerlo.

### D769 · Exportar las páginas de una escena desde el mapa (2026-10-25)
**Elegí:** un botón *Export…* en la vista de una escena (`/map/scenes?scene=<código>`) que abre la misma ventana de
exportar con todas las páginas de la lista, en el orden en que se ven, en un solo PDF o zip. Cada página va sola, sin
las de adentro (la lista ya trae las fichas y los días que la nombran; sumar las de adentro metería días enteros de
rodaje que no hablan de la escena), y sin las páginas índice (nombran decenas de escenas: un plan general entero por
cada escena). El PDF y el zip se llaman «Scene 115»; el zip se anota como `page` en su manifiesto, así que vuelve a
Shot Docs como cualquier otro. Pedido de Lega: «así no tengo que entrar y exportar una por una».

### D770 · Map, Scenes y Pages: tres títulos iguales en la barra, y Pages se pliega (2026-10-25)
**Pedido de Lega:** los tres más oscuros, en mayúsculas y alineados a la izquierda, porque son los títulos importantes de
la barra; *Map* sin su ícono; *Pages* plegable como *Scenes*; y *Map* elegida con la misma selección que una página
(en una barra larga se veía finita). **Elegí:** la flecha de plegar va después del título (si fuera adelante, *Map*,
que no se pliega, quedaría corrido); *Pages* plegada se recuerda por proyecto en el dispositivo y se despliega sola al
abrir otra página del mismo proyecto (un link, la búsqueda, Atrás), como el árbol sigue a la página abierta; cambiar de
proyecto no la despliega, plegarla con una página abierta la deja plegada y el tour, al señalar el árbol, la despliega. La fila finita era la columna de la barra achicando *Map* hasta la altura del texto.

### D771 · Al bajar por la barra, lo de arriba queda fijo (2026-10-25)
**Pedido de Lega:** «siempre tengo que ver al padre»: con muchas escenas, al bajar se iba *Scenes* y quedaba una lista
de escenas sin saber de qué; adentro de *Pages*, al bajar por Preproducción › Decorados se perdía dónde estaba.
**Elegí:** encabezados pegajosos (`position: sticky`). *Scenes* y *Pages* quedan arriba mientras se ve algo de su lista;
debajo, apiladas, las madres abiertas (el episodio, cada página abierta de arriba) mientras se ve algo de lo suyo. Cada
una se pega dentro de su bloque, así que al terminar su lista se va sola: al pasar de *Scenes* a *Pages* el título de
*Scenes* y su episodio se van y queda *Pages* (no se apilan las dos secciones, que dejarían poca lista a la vista).
*Map* no se pega (no tiene nada adentro). Llevar una fila a la vista (seguir a la página abierta, las flechas, la
escena abierta) la deja debajo de lo pegado (`topCover` en `treeNav.ts`).

### D772 · *Overview*: el mapa con sus partes adentro, en la barra (2026-10-25)
**Pedido de Lega:** *Scenes* era un acceso a una parte del mapa y no tenía sentido que fueran secciones paralelas; tocar
*Scenes* tendría que abrir también su vista; ¿qué pasa con *Locations* y las otras partes?; ¿otro nombre que *Map*?
**Eligió:** la opción A del mockup: un solo bloque *Overview* (*Panorama*) con *Locations*, *Scenes*, *Shoot days* y
*Pending* adentro, como páginas del árbol (el nombre abre su vista y despliega su lista, la flecha solo pliega), una
sola parte desplegada a la vez y la marca *AUTO*. El nombre cambia en toda la app (barra, vista, copiar, ayuda); la
ruta `/map` y el formato `shotdocs.map` quedan. Detalle: `Doc_Relaciones.md`, sección 22.

### D773 · Escenas en frambuesa, locaciones en azul (2026-10-25)
**Pedido de Lega:** un color propio para los números de escena (el ámbar se confundía con la fila elegida y los avisos),
y las locaciones no deberían ser verdes. Eligió con un selector interactivo, viendo las dos cosas juntas y al lado de
los ámbares de la app.
**Eligió:** escenas en frambuesa (`#a5306d` en claro, `#ff9ccc` en oscuro) y locaciones en azul (`#3451b2`, `#9db2ff`).
Variables `--scene-*` y `--loc-*` de toda la app; el ámbar queda para lo elegido y lo que avisa. En el árbol, solo el
número de las páginas que son escenas.

### D774 · Una sola regla de colores (2026-10-25)
**Pedido de Lega:** ¿por qué el scouting tiene color y el reporte de rodaje no? Las cosas con color tendrían que ser las
que la app reconoce, más los estados (amarillo aviso, verde ok, rojo problema); falta un color de acento que no sea el
ámbar. Lo eligió con mockups y una revisión independiente.
**Eligió:**
- **Entidades:** escenas en frambuesa, locaciones en azul, días y fechas en violeta (`--day-*`). En el texto, una escena
  o una locación reconocida va escrita en su color y subrayada; un número que no existe, gris de rayas. En la lupa y en
  *Pending*, un número que no existe va en frambuesa sin relleno y con borde punteado.
- **Estados:** verde lo hecho (`--ok`, `--ok-bg`, `--ok-line`: *Shot*, *Shot outside the plan*, un día con reporte
  escrito); ámbar los avisos y las preguntas (`--warn`; las preguntas y la mención propia también); rojo lo que falló en
  la app (`--danger`: una parte que no bajó, el editor que tiró un error).
- **Acento turquesa** (`--accent`, `--accent-text`, `--focus`): lo elegido (la raya, el foco), los links y la miga de
  pan. El monograma del proyecto y el avatar siguen en ámbar: son la marca.
- **Neutro:** el scouting (una etapa de la locación, no algo que se reconozca en el texto), las etiquetas y los puntos
  de etapa, las páginas y las menciones de otros.

## Decididas en la implementación, a confirmar por Lega (2026-09-30)

Decisiones de diseño que el plan no fijaba, tomadas al implementar los pasos 5 a 13 de
`Plan_Workspaces.md` con la opción más simple que no cierra caminos. Siguen así hasta que Lega diga otra
cosa.

- **Crear proyectos:** con las políticas del equipo, solo el dueño y los admins. Las cuentas `member` que
  ya tenían proyectos conservan todo lo suyo pero no crean proyectos nuevos (se las puede pasar a admin).
- **Sacar a alguien:** su dispositivo no borra nada solo; ofrece bajar lo que no subió (un archivo con los
  cambios y cada original pendiente) y borra recién cuando la persona toca *Remove from this device*. Sus
  proyectos compartidos pasan a un dueño o admin con permiso sobre el proyecto entero; si no hay, quedan
  como están.
- **Invitaciones:** una sola viva por correo; invitar de nuevo suma permisos y conserva quién invitó;
  se pueden revocar. Un correo nuevo en *Share* entra como invitado (*Guest*) por defecto.
- **Sesiones con contraseña:** la base no les da acceso a nada (la app entra solo con código o link),
  para que abrir el registro a invitados no permita quedarse con la cuenta de otro.
- **Archivos:** con portero, también las fotos van a Drive. La carpeta del día es el día en que se agregó
  el archivo en el dispositivo. El original queda también en el dispositivo después de subir.
- **Papelera de archivos:** la ve quien tiene "editar y crear páginas" sobre el proyecto; mandar a la
  papelera de Drive, solo el dueño y los admins; una vez pedido no vuelve atrás desde la app (se recupera
  desde la papelera de Drive). Un archivo pegado en otro proyecto se ve como "Photo from another project"
  y nunca entra a la papelera mientras se use.
- **Comentarios:** atajo Ctrl/⌘+Alt+M; preguntas Ctrl/⌘+Alt+P; borrar un comentario lo marca (el texto
  queda en la base). Los invitados ven los correos de quienes comentan (D-18).
- **Varios workspaces:** cambiar de workspace recarga la app; el de la compilación (Wanka) no se puede
  quitar del dispositivo; un link cuya clave local ya usa otro workspace con otra dirección se rechaza.
- **Restaurar sobre el mismo proyecto:** nunca devuelve accesos quitados; las cuentas borradas después de
  la copia vuelven bloqueadas hasta que el dueño decida.

## Abiertas

- **D330 · Migrar el editor a `@blocknote/core/y` (Yjs 14, y-prosemirror 2)** (pendiente; planteada el 2026-10-07 con
  la evaluación de v0.225, `Doc_Evaluacion_BlockNote_Y.md`). Opción indicada: **esperar** y volver a medir cuando se
  cumplan tres condiciones (Yjs 14 e y-prosemirror 2 publicadas como estables; BlockNote la documenta, la usa sin
  parche propio y trae deshacer; Yjs 14 pasa los casos mínimos del deshacer o el parche del repo está rehecho). Lo
  medido hoy: no arregla lo que se esperaba, empeora el deshacer y el tiempo por tecla, y obliga a convertir todas las
  páginas guardadas sin vuelta atrás simple. Las otras opciones: empezar ahora por lo que no toca lo guardado (las
  pruebas con los dos bindings, el parche del deshacer sobre Yjs 14 y una capa propia sobre Yjs), o descartar B.10.
- **D331 · Mandar a Yjs los casos mínimos del deshacer (B.21, B.22 y B.26)** (pendiente; 2026-10-07). Es un reporte
  público con la cuenta de Lega en el repositorio de Yjs. Opción indicada: sí: Yjs 14 tiene los mismos tres errores
  (`Doc_Evaluacion_BlockNote_Y.md`, 3.3) y, si los arreglan ahí, el parche del repo deja de hacer falta el día que se
  migre. La otra opción: no reportar y seguir con el parche propio.
- **D-06 · Dónde se guarda la clave del asistente.** Opción indicada: solo en el dispositivo, sin pasar
  por el servidor; la app llama directo al proveedor. Es lo más privado, pero hay que cargarla en cada
  dispositivo. La alternativa es guardarla cifrada en Supabase (Vault) y llamar al proveedor desde una
  función del servidor: se carga una vez y funciona en todos lados.
  **Propuesta (2026-10-02, `Doc_Asistente.md`, IA1):** solo en el dispositivo, nunca en un servidor; se guarda cifrada,
  pero el cifrado solo evita verla en claro por accidente (quien usa ese navegador o un script de la app la puede usar),
  así que se recomienda un tope de gasto en el proveedor; el pedido va directo al proveedor (IA3).
  **Lega (2026-10-02, D72 → B):** además, una copia sincronizada entre sus dispositivos, cifrada con una frase que solo
  sabe la persona; diseño en `Doc_Clave_Sincronizada.md` (CS1 a CS9, propuestas).
- **D-07 · MCP.** Opción indicada: un servidor MCP en el portero de Cloudflare del workspace, que entra
  con la sesión del usuario y edita con sus permisos. Se hace en la fase 5, después del asistente de la
  app.
  **Propuesta (2026-10-02, `Doc_Asistente.md`, IA2):** en el portero, con el OAuth del Supabase del workspace, el token
  cerrado de fábrica y la base limpia de D14; con páginas reales pide, casi seguro, el plan pago de Workers del dueño
  (US$ 5 por mes); antes, la prueba técnica M0; si no, un MCP local.
  **Lega (2026-10-02, D77):** además de leer y escribir, mover y mandar a la papelera con confirmación explícita de la
  persona; compartir e invitar, nunca (`Doc_Asistente.md` 9.3 bis, IA11).
- **D-08 · Formato por defecto de un proyecto nuevo.** Opción indicada: libre. El formato no se guarda
  en el proyecto: se fija por proyecto en sus páginas raíz y lo heredan las de abajo
  (`pages.settings.format`, `Plan_ShotDocs.md`, sección 10).

### D775 · Encabezado 1 al doble del texto (2026-10-25)
**Pedido de Lega:** que el Encabezado 1 sea más grande que ahora.
**Quedó:** el H1 mide el doble del cuerpo (32px con texto mediano; antes 1.75, 28px), siempre 1px por debajo del
título de la página (en el teléfono y en el PDF el tope manda). H2 a H6 no cambian.

### D776 · «Escena» va con su número, y el título en vivo centrado con la ficha (2026-10-25)
**Pedido de Lega:** al escribir «Escena 59», que la palabra también quede en el color de la escena, en un párrafo y en un
título; y que el título de la escena que sigue a la ficha («· PUENTES PLATES») no quede más arriba que ella.
**Quedó:** el subrayado de una escena o un pendiente toma también la palabra pegada antes («Escena», «Esc.», «Sc.»,
«Scene»; no «plano» ni «toma»): un solo tramo, en su color y con su punteado. El lector y el índice siguen marcando solo
el número. Volverlo link (⌘⌥K o *Make it a link*) toma el tramo entero, así que queda una sola ficha «Escena 59», como
las que trajo la importación de Coda. El título en vivo baja a `vertical-align: -0.14em` (antes `0.15em`): su centro
queda a menos de 1px del de la ficha en cualquier nivel de título.

### D777 · El triángulo de un H1 y un H2 se ve siempre (2026-10-25)
**Pedido de Lega:** en el Encabezado 1 y el 2, el triángulo para colapsar se ve siempre, no solo con el mouse encima.
**Quedó:** clase `always` en `CollapseToggles.tsx` para H1 y H2 (opacidad entera, también en pantallas táctiles); H3 a
H6 siguen como antes. El ámbar cuando tu vista difiere de la compartida no cambia.

### D778 · Scouting y pruebas: documentos por contenido, no por lugar (2026-10-25)
**Pedido de Lega:** trabajar como siempre (reuniones, desglose, scoutings, pruebas, planeamiento, rodaje) y que la app
conecte las cosas sin obligar a meter cada scouting adentro de su locación. **Decidido** (auditoría de código y de flujo
contra Coda; `Plan_Estructura_Etapas.md`, sección 9): los scoutings y las pruebas son documentos (`entity`/`holds` con
`'scouting'`/`'test'`), valen a cualquier profundidad, gana lo más cercano, la marca se deduce de la carpeta al leer, y
se conectan con las locaciones que nombran (título, campo *Locación*, títulos de sección). *Type*, *Tech scout*,
*Creative scout*, *Test report* nueva, la cabecera de la locación y *Overview › Scouting* por fecha. Los planes y los
decorados siguen en las partes 3 y 4 del plan.

### D779 · FARO y DEMO reacomodados por etapas, sin reimportar (2026-10-25)
**Pedido de Lega:** hacer el reacomodo con los archivos que ya están en el Drive (no volver a importar ni subir nada).
**Quedó:** con las operaciones de la app (`move`, `rename`, `setSetting`), en los dos proyectos: carpeta `2 | Scouting`
(*Scouting reports*) con los scoutings por fecha (10 en FARO, 29 en DEMO), `3 | Pruebas` (*Test reports*) en DEMO con
«Autos: comparación de técnicas» y «Puestas de cámara», y `2 | Rodaje` / `3 | Tablas y referencia` renombradas `5 |` y
`6 |` para dejar lugar a las etapas. Prueba en seco antes (las locaciones de cada scouting fuera de su locación: ninguna
perdida) y verificación después sobre la base real (cada uno es documento, tiene su locación y está en su cabecera). Los
archivos, comentarios e historial no se tocan: van con la página. La versión mínima no hacía falta para este orden (las
carpetas nuevas están en la raíz, no adentro de la de locaciones); queda subirla a 0.275 cuando haya token.

### D780 · Planes de jornada: conectados con su día por fecha y jornada (2026-10-25)
**Pedido de Lega:** tener los planes como en Coda (Info o Planeamiento, por semana) y que igual se conecten con su día.
**Decidido** (`Plan_Estructura_Etapas.md`, decisión 4, con la auditoría de flujo contra Coda): el plan es un documento
(`entity`/`holds` = `'plan'`); su día sale del puntero `entity.day`, de un campo *Día* con link o de la fecha y la
jornada del título; si se contradicen o empatan no se pega a ninguno y va a *Pending* (en Coda hay unos 7 planes con
fecha y jornada que no coinciden, como el D43 de FARO). `AA.MM.DD` se lee solo así; `DD.MM` sin año, contra los días.
El reacomodo escribe el puntero con el día donde estaba cada plan, así nada cambia de día al moverlo.

### D781 · Las tablas de las páginas, con el borde del Overview (2026-10-25)
**Pedido de Lega:** los bordes de las tablas se veían casi blancos en el tema oscuro. **Quedó:** un borde apagado
alrededor con las esquinas redondeadas y líneas suaves entre celdas, como las tablas del Overview, en oscuro y en claro.

### D782 · Los planes de FARO y DEMO, en *Planeamiento* (2026-10-25)
**Pedido de Lega:** los planes como en Coda, separados de los reportes. **Quedó:** con las operaciones de la app, carpeta
`4 | Planeamiento` (*Day plans*) en los dos proyectos: DEMO con sus 12 semanas (67 planes) y FARO con sus 2 bloques (35).
Cada plan lleva el puntero `entity.day` al día donde estaba y un título como en Coda (`D03_26.03.25_Colomar Delfina | Mie`
en DEMO, `D03 25.11.03 | Patio Aldana` en FARO). Se comparó el plan de cada día antes y después (68 + 73 días): sin
diferencias. Para deshacer: el puntero es el día de origen y el título viejo es «Plan | » más lo que sigue a la fecha (en
FARO, «Plan | Día NN · …»). Los dos planes «D44 | TUMA» de FARO son los que la importación pegó al Día 44; en Coda uno era
el D43 (falta revisarlo con Lega).


### D783 · La escena en el Overview: un renglón por etapa y tipo (2026-10-26)
**Pedido de Lega:** la vista de la escena del Overview no se entendía (títulos que no parecían títulos, links de colores
distintos, renglones como «Shot Name: …» o «§ Escena — → Escena»). Propuso «Etapa | Tipo: links». **Eligió la opción A**
de los mockups: un renglón por etapa del árbol y tipo, con sus links y lo que falta dicho («No day plan names it»).

### D784 · La cabecera de la página de la escena, con los mismos renglones (2026-10-26)
**Eligió la opción D** de los mockups para la página de la escena: arriba, los renglones de D783 sin *Breakdown* (es esa
página); reemplazan los paneles *Breakdown / Scouting / Shoot* de la cabecera. La de una locación no cambia.

### D785 · Los planos de una escena, adentro de su página (2026-10-26)
**Pedido de Lega:** que una escena con varios planos se vea en una sola página, sin subpáginas (en Coda, `BD Main` es una
fila por plano). **Quedó:** cada plano es un título 2 dentro de un título 1 «Planos»/«Shots» de la página de la escena;
*Bring them into this page…* trae las fichas que siguen como subpáginas con la maquinaria de *Merge* (copia entera, la
ficha a la papelera con un puntero al plano, un link a la ficha abre el plano). Quedan como subpágina las que tienen
comentarios o están compartidas aparte. Los nombres repetidos llevan «· 2», «· 3» (propuesta, no sale de Coda).

### D786 · Traer los planos de todo el proyecto desde *Pending* (2026-10-26)
**Decidido** (sin preguntar, como pide Lega): *Overview › Pending* ofrece hacerlo con todas las escenas a la vez, solo al
dueño o a un admin, con *Stop*. Así FARO y DEMO se pasan con un click, sin reimportar.

### D787 · El turquesa, solo para «estás acá»: links con raya y botones sin relleno (2026-10-26)
**Pedido de Lega:** el turquesa le gusta en la ruta (el «BLOQUE 1» arriba del título) pero no en los links subrayados
ni en botones como *Prepare tomorrow's report*. **Eligió la opción C** de los mockups (canvas «Colores y barra lateral»):
los links del texto van con la tinta de la interfaz y una raya fina turquesa (`--link-line`, 3:1 o más contra el papel;
plena al pasar); el botón principal en oscuro va delineado en turquesa, sin relleno (en claro sigue la tinta rellena);
las acciones de tarjeta (*Prepare…*) en gris elevado. El turquesa pleno queda para la ruta, lo elegido y el foco; el
anillo de foco pasa a `--accent-text` (el de relleno daba 2,8:1 en claro). Los rellenos que no son botones de texto
(micrófono del dictado, número del instalador) siguen con `--primary-bg`.

### D788 · La tarjeta *Tomorrow* ofrece solo lo que falta (2026-10-26)
**Pedido de Lega:** el botón *Prepare tomorrow's report* aparecía aunque el reporte de mañana ya estuviera preparado, y
en FARO el Día 05 · Frente Este apuntaba como «mañana» al Día 05 · Los Ceibos (el siguiente de la lista, misma fecha).
**Eligió los estados del mockup:** «mañana» es el primer día con fecha mayor (a igual fecha, el que comparte locación);
los otros reportes de la misma fecha salen como *Same day*. Completo: un renglón «prepared · N of N scenes» con *Open*,
sin botón; parcial: ✓ en las escenas con sección y «Add the N missing scenes»; vacío: el botón de siempre; día pasado (la
fecha del dispositivo o el reporte de mañana ya con algo filmado): un renglón *Same day · Next*. Detalle en
`Doc_Relaciones.md`, secciones 11 y 18.

### D789 · Los días, scoutings y planes con fecha, iguales en la barra lateral (2026-10-26)
**Pedido de Lega:** en la barra, Scouting perdía la locación (la tercera parte del título), Rodaje y Planeamiento salían
crudos (su código pasa de 7 letras y apagaba la división de toda la lista) y la fecha solo se pintaba en la fila
elegida. **Eligió la opción A:** una página de día, scouting, prueba o plan con una sola fecha clara en el título se ve
como en el *Overview*: fecha corta `DD/MM` en violeta, jornada (`D05`) al lado, el lugar en azul si la app lo reconoce
como locación (gris si no) y el resto del título apagado; el tooltip da el título entero con el año (D794 lo saca). La fila elegida no
cambia esos colores. Lo que no tiene una fecha clara (ninguna, dos, `05.11` que se lee de dos formas) se ve como antes. Como los títulos
cortos, sigue el ajuste *Short titles* de la rama: apagado, los títulos se ven enteros.

### D790 · Lo que llega de otro dispositivo no cuenta como «por subir» (2026-10-27)
**Pedido de Lega:** después de traer los planos a sus escenas en la PC, la Mac mostró «Subiendo 688 cambios…» sin que
faltara nada. Eran los usos de las fotos que llegaron con las páginas: la base ya los tenía (689 filas de `page_files`
creadas desde la PC) y la Mac los volvía a mandar, uno por uno, sin escribir nada. La comparación de fotos ahora le
pregunta al servidor también por las páginas ya comparadas que traen archivos que el dispositivo no conocía, y solo
manda lo que falta. Detalle en `Doc_Sincronizacion.md`, "Papelera de archivos".

### D791 · La pastilla dice «Downloading» mientras baja lo de otro dispositivo (2026-10-27)
**Pedido de Lega:** si está bajando, que diga bajando y no subiendo. La pastilla no tenía un estado de bajada: solo
contaba lo que el dispositivo iba a mandar. Ahora, si la bajada del contenido pasa de 0,8 s, dice «Downloading N
pages…» («Bajando N páginas…») con una flecha para abajo y cuenta las que faltan. Lo propio por subir sigue ganando.
Detalle en `Doc_Sincronizacion.md`, "Estado visible".

### D792 · En la barra, la jornada antes que la fecha; los planes con «|» (2026-10-27)
**Pedido de Lega:** en Planeamiento la barra mostraba `24/03 D02`; tiene que ser `D02 24/03`. Cambia el orden de D789
(el resto queda igual: fecha violeta, lugar azul si es una locación, lo demás apagado). Además, un día de la semana
(`Lun`, `Mier`, `Sab`) o una unidad (`U2`) nunca es el lugar: va a la nota. Los títulos de los planes de DEMO pasan de
`D02_26.03.24_Autos Pedro de Luna | Mar` a `D02 | 26.03.24 | Autos Pedro de Luna | Mar` (con unidad,
`D20 | U2 | 26.04.16 | Aeropuerto | Jue`): con `_` la barra no los leía como fecha. Renombrados los 65 desde la app.

### D793 · La importación de Coda no repite el título (2026-10-27)
**Pedido de Lega:** las páginas importadas empezaban con su título otra vez. Era el subtítulo de Coda, que entraba en
cursiva como primer renglón y casi siempre repetía el título (a veces con la fecha en otra forma, o solo el lugar).
Ahora no se pone si no agrega nada (`subtitleRepeats`: todas sus palabras están en el título, con las fechas y las
jornadas en cualquier forma). Sacados de FARO y DEMO los 93 que ya estaban. Quedan 180 que suman algo (`Reporte`, el
día de la semana, otra fecha u otra jornada, como `D43 26.01.27 | TUMA | Lunes` bajo `D44 26.01.27 | TUMA`): Lega
decidió dejarlos como están (2026-10-27).

### D794 · En la barra, el foco del teclado se ve como el click, y sin tooltip del nombre (2026-10-27)
**Pedido de Lega:** al navegar la barra con el teclado, la fila con el foco tenía un borde turquesa alrededor; con un click
se ve con el fondo y la raya turquesa a la izquierda, y así tiene que verse siempre. Ahora `.tree-row:focus-visible` usa
el fondo y la raya de la fila elegida, sin borde, también en las filas del *Overview* de la barra; en alto contraste
(`forced-colors`) vuelve el borde, porque ahí el sistema descarta la sombra y el fondo. La raya de la elegida y del foco
pasa a `--accent-text`: `--accent` daba 2,3:1 sobre `--active` en claro (un control pide 3:1, como D787). Los botones ⋯ y
+ siguen apareciendo con el foco del teclado (como con el mouse encima), para llegar a ellos sin mouse. Además, pasar el
mouse por una fila mostraba un tooltip con el nombre de la página, que ya se ve: no va más, en ninguna fila de *Pages*
(tampoco el del título cortado ni el que sumaba el año) ni del *Overview*. Queda uno solo: el de un scouting del
*Overview* que muestra sus locaciones, que da el título del scouting (no se ve en la fila). El + conserva el suyo. El
título entero de una fila cortada con «…» se ve abriendo la página.

### D795 · Las fotos a un tercio y las capturas del guion a la mitad (2026-10-27)
**Pedido de Lega:** es el formato de sus proyectos, para todas las páginas (empezando por los scoutings) y para lo que
se importe de Coda. Una **foto** va a un tercio del ancho de la página; dos o tres fotos seguidas, sin texto en el
medio, van en la misma fila (de a tres por fila, con *Arrange in rows*; un salto de renglón entre ellas no cuenta como
texto y se saca). Una **captura del guion** (página blanca con texto) va a la mitad del ancho, cada una en su renglón,
y entre una y otra va un salto de Shift+Enter (el mismo párrafo), no un párrafo nuevo. Para separarlas sin mirar una
por una: una captura del guion no tiene color (saturación media menor a 1 sobre 255) y más del 60 % de sus píxeles son
casi blancos; acertó en las 36 imágenes que Lega ya había acomodado a mano. Con dos fotos seguidas, *Arrange in rows*
las estira a media página: se dejan en un tercio, como las acomodó Lega. Hechos a mano por Lega dos scoutings de
DEMO; aplicado a otros dos para que Lega lo apruebe antes de seguir con el resto.

### D796 · Un link de Drive escrito pasa a tarjeta, la tarjeta elige su ancho y los links van del color del texto (2026-10-27)
**Pedido de Lega:** en Coda muchas veces el link a un video de Drive estaba dos veces, escrito y como embebido; en la
app la tarjeta ya muestra el reproductor y el link. Para dejar uno solo, la barra que aparece sobre un link de Drive ya
escrito (video, foto, carpeta o documento) suma **Show as card**, que lo convierte en tarjeta como **Card** al pegar. La
tarjeta elige su ancho como las fotos (1/1, 1/2, 1/3, 1/4, al pasar el mouse): `driveCardWidth`, otra propiedad del
párrafo, que una versión vieja ignora (muestra la tarjeta entera). Además, los links del texto tenían otro color (el de
la interfaz, más claro) que el texto que los rodea: ahora van del mismo color que ese texto, según el nivel de
contraste, y lo único que los distingue es la raya turquesa. Lega va a probarlo a mano antes de limpiar los links
repetidos de los scoutings.

### D797 · La grilla de una carpeta de Drive, más chica (2026-10-27)
**Pedido de Lega:** en la tarjeta de una carpeta, los íconos y las miniaturas de la grilla de Google eran demasiado
grandes. La grilla es de Google (otro origen) y no se le puede cambiar el tamaño: la tarjeta la dibuja más grande y la
achica entera al 60 %, solo en las carpetas. **Corregido en v0.287:** Lega quiere que en el mismo espacio entren cinco
archivos por fila, no dos más chicos; Google pone las columnas según el ancho del iframe al cargar, así que la grilla se
arma siempre con 1100 px (`FOLDER_GRID_WIDTH`) y se achica al ancho de la tarjeta (`folderGridFit`).
Además, en Iglesia Santa Rita los links `drive.google.com/open?id=…` de «Fotos de locación» y «Escaneo de locación»
eran carpetas (lo dice la redirección de Drive, sin sesión) y la tarjeta los tomaba como archivo («No hay una vista
previa disponible»): se cambiaron por `drive.google.com/drive/folders/<id>`. Que la app lo reconozca sola queda
pendiente (tendría que preguntarlo el portero).

### D798 · Encabezados en 1, aire antes de cada encabezado y de cada plano, imágenes en su renglón (2026-10-27)
**Pedido de Lega:** en las páginas que vienen de Coda, «Generales» y cada «Escena N…» estaban en encabezado 2 (alguno en
3) y deben ser **encabezado 1**; los subtítulos de una sección («Interior», «Exterior», «Fotos de locación») quedan como
están. Antes de cualquier encabezado van **dos renglones vacíos**, así cada sección queda separada de la anterior (salvo
el primer bloque de la página). Un **«Plano NN:»** lleva un renglón vacío arriba y su texto **debajo**, con Shift+Enter,
nunca seguido en el mismo renglón. Y una **imagen nunca comparte renglón con texto**: en Coda no se notaba, en la app
sí; va con Shift+Enter antes o después. Es formato de datos, no de la app: se aplicó en los 29 scoutings de DEMO y queda
anotado en `Doc_Importar_Coda.md` para Planeamiento de DEMO y para FARO.

### D799 · «Arrange in rows» con fotos de renglones contiguos, y páginas de guion altas en una fila (2026-10-27)
**Pedido de Lega:** poder elegir dos o más fotos que están en renglones contiguos (una debajo de la otra, con Shift+Enter
o con Enter) y que «Arrange in rows» se prenda y las ponga en una sola fila; antes solo se prendía con fotos seguidas
en el mismo renglón. Entre las elegidas solo puede haber saltos de renglón, espacios o renglones vacíos; con texto, otra
foto o un título en el medio no se juntan. **En los datos:** las capturas del guion chicas van una por renglón (nunca
dos lado a lado), y las páginas de guion enteras (altas) que van seguidas se ponen en una fila; una captura chica
antes o después queda en su renglón. Se aplica a los scoutings de DEMO y queda anotado para Planeamiento y FARO.

### D800 · Hasta seis fotos por fila al acomodar, y las páginas de guion cortas también en fila (2026-10-27)
**Pedido de Lega:** seis páginas de guion seguidas (Embotellamiento Abedul, escena 120) tienen que poder ir en una
sola fila, y *Arrange in rows* las partía en dos de tres: tenía un tope de 4 por fila. Sube a 6 **solo cuando toda la
fila son verticales**; con fotos comunes o mezcladas sigue en 4 (si no, la cuenta armaba pocas filas muy bajas). En un
teléfono, seis páginas en una fila se ven chiquitas (unos 51 × 71 px cada una). Además, en los datos, una página de guion cortada
(más ancha que alta, como la segunda de la escena 37 de Pizzería Santa Ana, ancho/alto 1,42) cuenta como página y va
en la fila con la anterior: el corte para separar capturas chicas pasa de 1,2 a 1,5 (las tablas del desglose de varias
escenas están en 1,7 o más).

### D801 · El "?" de la ayuda, en la barra de arriba (2026-10-27)
**Pedido de Lega:** el "?" ocupaba un renglón propio de 36 px arriba de la cuenta, en el pie de la barra lateral. Se le
mostraron cuatro lugares (al lado de la cuenta, al lado de *All synced*, adentro del menú de la cuenta, en la barra de
arriba) y **eligió la barra de arriba**: va antes del menú de la página, después del micrófono, en todas las pantallas
(también la práctica del tutorial). **En el teléfono (hasta 760 px) va al pie del cajón, a la derecha de la cuenta**
(decisión propia): en 375 px, con la campana de menciones, el título de la página en la barra quedaba en unos 15 px
(solo «…»). Ahí el botón de menú sigue llevando el punto de novedades. Para revertir: `HelpButton where` y
`.not-mobile` en `styles.css`.

### D802 · El selector de proyectos y la cuenta, siempre fijos en la barra lateral (2026-10-27)
**Pedido de Lega:** al bajar por la barra, el selector de proyectos de arriba y la fila de la cuenta de abajo nunca se
van. La barra se parte en tres: arriba **solo el selector** (v0.292: Lega no quiere *All synced* fijo, se va al bajar),
el medio, que es lo único que se desplaza (`.sidebar-scroll`, donde siguen pegados los títulos de D771), y el pie con la
cuenta en un renglón de 36 px (antes 48). La barra de desplazamiento del medio es fina (4 px a la vista), oscura, sin
flechas, y está escondida: aparece con el mouse en su franja (14 px del borde) o mientras se desplaza.

### D803 · Decorados en violeta y días en terracota (2026-10-27)
**Pedido de Lega:** los decorados tienen que diferenciarse de las locaciones, pero con colores parecidos: los dos son
«dónde» (el lugar de la historia y el real). Propuso pasar el violeta de los días a los decorados y darles otro color a
los días. Eligió con una prueba sobre la app (cinco paletas, oscuro y claro, escena, locación, decorado y día).
**Eligió:** decorados en el violeta de antes (`--set-*`: `#6d3fc0` en claro, `#b99cff` en oscuro) y días y fechas en
terracota (`--day-*`: `#a64b1b`, `#f0a274`). Queda la regla: los lugares en tonos fríos, el tiempo en uno cálido, las
escenas en frambuesa. Hoy el violeta va en el chip del decorado de las cabeceras y en el renglón *Set* de la escena;
cuando el decorado sea entidad (parte 4 de `Plan_Estructura_Etapas.md`), en todos lados.

### D804 · El decorado, cuarto tipo de página (2026-10-27)
**Pedido de Lega:** «los decorados deberían tener su propia entidad», con su página en *Overview* (parte 4 de
`Plan_Estructura_Etapas.md`, que ya lo preveía).
**Quedó así:** `set` se suma a escena, locación y día en `settings.entity` y `settings.holds` (una versión vieja lo
lee como «otro tipo» y no lo pisa). Sin grupos adentro. El nombre es el título entero. Una página nombra un decorado solo
con el valor entero de un campo de decorado (*Locación Guion*, *Decorado*, *Set*) igual a su título o a uno de sus
*Otros nombres*, o con un link a su página; un nombre que escribieron dos decorados no es de ninguno. Dónde se filma sale
de su campo *Locación*, con la regla de D424. Su cabecera (etiqueta SET violeta) muestra escenas, locaciones y días;
*Overview › Sets* va después de *Locations*, ordenado por nombre. La escena y la locación leen el mismo índice, así las
tres cabeceras dicen lo mismo.

### D805 · Colapso automático del árbol y página centrada (2026-10-27)
**Pedido de Lega:** al abrir una página, que quede abierto solo el camino hasta ella y se plieguen las demás ramas, y
que su fila quede siempre centrada en la barra (en los extremos el desplazamiento se frena y la fila sigue). Más
adelante, un switch en Settings; por ahora una constante en sí.
**Quedó así:** `AUTO_COLLAPSE = true` en `treeNav.ts`. Vale para todo lo que abre una página: click, flechas, link,
búsqueda, atrás y adelante. Lo plegado o desplegado a mano se pisa al abrir otra página. Las ramas de otros proyectos no
se tocan. El centro es el de la zona que se ve, debajo de los títulos pegados.

### D806 · Overview y Pages, un solo árbol (2026-10-27)
**Pedido de Lega:** las flechas tienen que recorrer también las listas del *Overview* y pasar de *Pages* al *Overview* y al
revés; lo que se despliega en uno pliega el otro, «todo debería funcionar como la misma cosa»; y con la tecla apretada,
la fila elegida tiene que cambiar enseguida.
**Quedó así:** ↑/↓ recorren, en el orden en que se ven, los nombres de las partes, los episodios y las filas del *Overview*
y las filas de *Pages*. Una parte se abre (y se despliega, una sola a la vez), un episodio solo recibe el foco (Enter lo
despliega), una fila se abre como un click. Con el colapso automático, lo abierto desde el *Overview* (una vista del
mapa o una página de sus listas) pliega todo *Pages* sin moverlo, y una página abierta por otro camino pliega la parte
abierta del *Overview*. La marca de elegida sigue al foco con la tecla apretada; la página se abre al frenar.

### D807 · El Overview, con el teclado de una carpeta (2026-10-27)
**Pedido de Lega:** que el *Overview* funcione igual que *Pages*, no distinto: sin el recuadro de foco, con ← y →, y
sin desplegar una parte al llegar con las flechas.
**Quedó así:** las partes y los episodios son carpetas y las filas son páginas. → despliega o pasa al primer hijo; ←
pliega o sube a la madre. Llegar a una parte con ↑/↓ abre su vista sin desplegarla (la que estaba desplegada sigue así)
y pliega las demás. Un click en una parte la despliega solo con *Expand subpages: On click* (D737).

### D808 · Un click en una parte del Overview deja el foco ahí, y Scenes sin tooltip (2026-10-27)
**Pedido de Lega:** después de un click en *Scenes* o *Sets*, ↑/↓ desplazaban la barra y ← → no hacían nada; y el
tooltip de *Scenes* («Cada escena abre todas las páginas que hablan de ella») no debería existir.
**Quedó así:** un click en cualquier lugar de la fila de una parte (el nombre, el hueco, el número o la flecha) deja el
foco en la parte, como una fila de *Pages*. Antes solo el nombre lo tomaba: el resto de la fila dejaba el foco en el
documento o en el botón de la flecha, y ahí las teclas no eran del árbol. La flecha sale del recorrido con Tab, como en
*Pages*. *Scenes* queda sin tooltip.

### D809 · El colapso automático pliega al desplegar, no al moverse (2026-10-27)
**Pedido de Lega:** bajando con el teclado de un día de *Semana 01* a *Semana 02*, *Semana 01* no se tiene que plegar
mientras *Semana 02* siga plegada; recién al desplegar otra cosa. A prueba: Lega lo usa y decide si queda o se revierte.
**Quedó así:** abrir una página que ya se ve en el árbol (las flechas, un click en *Manual*) no pliega nada. Desplegar
`X` (→, su flecha, un click con *On click*, crear o soltar una página adentro) deja abiertas sus madres, `X` y lo que ya
estaba abierto adentro de `X`, y pliega lo demás de su proyecto (`collapseForExpand`). Abrir una página de una rama
plegada (un link, la búsqueda, Atrás) sigue dejando solo su rama (D805). Lo del *Overview* no cambia (D806, D807).

### D810 · Las flechas no encolan páginas pesadas (2026-10-27)
**Pedido de Lega:** apretando las flechas seguido por las páginas de rodaje, la app se clavaba intentando cargar cada
una; pidió la solución más profesional.
**Quedó así:** como en un explorador de archivos, la selección se mueve al instante y la página se abre recién cuando la
persona frena. Una tecla que llega mientras la app dibuja la página anterior, o que esperó en cola más de 50 ms, cuenta
como seguida: no abre otra página pesada en el medio. La pulsación suelta con la app libre sigue abriendo al instante.
Lo que queda: que la página de rodaje en sí se dibuje más rápido (medirlo primero).

### D811 · Tabs adentro de la app instalada (2026-10-27)
**Pedido de Lega:** Ctrl+T abre otro tab adentro de la app, con el mismo proyecto, otro, la misma página u otra, sin
que se rompa nada.
**Quedó así:** solo en la app instalada y fuera del teléfono (en un navegador, Ctrl+T es del navegador y la página no
lo recibe; ahí se usan sus pestañas, D812). Ctrl/⌘+T abre un tab con la página que se ve; Ctrl/⌘+click, la rueda o
*Open in new tab* del menú lo abren de fondo; Ctrl/⌘+W cierra; Ctrl+Tab / Ctrl+Shift+Tab (⌘⇧] / ⌘⇧[ en la Mac) pasan.
La barra de tabs aparece recién con dos (con uno la app se ve como siempre). Cada tab tiene su atrás y adelante, su
proyecto y su desplazamiento, y vuelven al abrir la app. Se ve un tab por vez: el de ahora es la dirección de la
ventana. Un tab de otro workspace no se puede (cambiar de workspace recarga la app).
**Cómo se revierte:** `tabsAvailable()` en `src/ui/tabs.ts` devolviendo `false`.

### D812 · Varias pestañas del navegador a la vez (2026-10-27)
**Pedido de Lega:** en el navegador, poder tener varias pestañas abiertas. Hasta v0.299 la segunda mostraba «abierta en
otra pestaña» con *Take over* y había que tocarlo cada vez.
**Quedó así:** sigue escribiendo una sola pestaña (es lo que cuida que no se pierdan datos), pero la que se usa toma el
control sola: le pide a la otra que lo deje, la otra guarda y queda en pausa («Open in another tab»), y al volver a
ella (el foco o un toque) lo pide de vuelta. Una pestaña abierta de fondo espera sin sacarle el control a nadie. Si la
otra está importando, reemplazando, subiendo una carpeta o tiene un comentario a medio escribir, dice que no y aparece
*Take over* como antes (también si no contesta en 3 s: puede estar ocupada); si no contesta en 15 s (el navegador la
congeló), se le saca.
**Cómo se revierte:** `handoffChannel()` en `src/services.ts` devolviendo `null` (vuelve el *Take over* de siempre).

### D813 · Fichas en el Panorama, documentos en Páginas (2026-10-27)
**Pedido de Lega:** el Panorama abría las mismas páginas que estaban en *Pages* (Decorados se veía igual en los dos
lados y se podía editar), `BD Main` repetía el Desglose y el plan de cada día vivía en otra carpeta que su reporte. Pidió
pensar cómo ordenar la información para cargarla rápido en cada etapa y que en post se llegue a todo desde la escena.
**Eligió la alternativa B** de tres (A: el Panorama como lente sobre *Pages*; C: un Panorama que nunca se edita): se
escribe por etapa y se lee por cosa, y cada página vive en un solo lugar. Las fichas (escena, locación, decorado) se ven
solo en el Panorama, con lo automático arriba y lo propio editable abajo; *Pages* es el cuaderno por etapas; el plan y el
reporte de cada día van uno al lado del otro en Rodaje; `BD Main` se reemplaza por una tabla de planos generada
(*Overview › Shots*). Plan, partes y preguntas abiertas: `Plan_Fichas_Cuaderno.md`. Con «Sí, arrancá» (2026-10-27)
Lega aprobó el plan y sacar *Overview › Scouting* de la barra (pregunta 2). La parte 1 (la barra) salió en v0.302; los
títulos de las escenas de DEMO (pregunta 1) siguen abiertos. La parte 2 (el plan al lado del reporte) salió en v0.303:
en la carpeta de días un plan se reconoce por su marca o por una parte « | Plan» del título, lo contrario de la decisión
3 de `Plan_Estructura_Etapas.md` para los planes que viven en Rodaje. La parte 3 (*Overview › Shots*, la tabla de
planos que reemplaza a `BD Main`) salió en v0.304. En la mudanza de DEMO y FARO (parte 4), cada plan toma el nombre de su
día con « | Plan», y lo que su título viejo decía y el del día no (el lugar planeado, «SIN VFX») queda como « · nota»:
no se pierde nada del nombre.

### D814 · El lugar en el título de un día nuevo: el escrito o el del plan, nunca el de ayer solo (2026-10-28)
**Qué pasaba:** la simulación de D813 mostró que *New day report* y *New day plan* titulaban sin el lugar
(`2026-11-03 | Day 01`), y como el Overview saca de ahí dónde se filmó (D398), los días quedaban sin locación en todo
el Panorama. Pero el globito propone la locación del reporte anterior, y ponerla siempre en el título diría mal dónde
se filmó cuando nadie la cambia: es lo que D574 evitó para el reporte de mañana.
**Elegí:** el título sigue la forma de los días de la carpeta (la misma palabra, `Día` o `Day`, los mismos ceros y el
mismo separador) y lleva el lugar que se escribió; la locación de ayer que el globito propone y nadie tocó va solo si
el plan de esa fecha la nombra en su título (el día sigue en el mismo lugar y está planeado). Un plan lleva siempre la
locación escrita (su campo arranca vacío). Abierto desde un plan, *New day report* propone la fecha, el día y el lugar
de ese plan.
**Si preferís otra:** A) poner siempre la locación del globito en el título (más días con lugar, con el riesgo de D574);
B) nunca ponerla (como antes: hay que escribirla a mano en el título). Se cambia en `titlePlace`
(`src/templates/dayReportCreate.ts`).

### D815 · El Panorama de solo lectura: todas las páginas en Páginas (2026-10-28)
**Qué pasó:** Lega miró DEMO después de D813 y no entendió la barra: `1 | Preproducción` quedaba vacía (sus carpetas
de desglose, locaciones y decorados se escondían de *Pages* y vivían en el *Overview*), no sabía dónde estaba lo que
anota en preproducción, y en cada semana de Rodaje el plan y el reporte del mismo día se veían iguales (la etiqueta
PLAN iba al final y se cortaba). Su idea, que es la buena: **se escribe en las páginas, y el Panorama se arma solo a
partir de ellas.** La parte 1 de D813 hacía lo contrario.
**Elegimos (Lega: «Sí, corregilo»):** todas las páginas viven en *Pages*, por etapa, y el *Overview* no tiene páginas
propias ni se edita. Una escena abre su vista del mapa; una locación o un decorado, un resumen (la cabecera de su
página, siempre abierta, con links), y su nombre abre la página en *Pages*; un día de *Shoot days* abre su página, que se
ve en su semana. Sin «+» ni ⋯ en el *Overview*: se crea en *Pages* o con `/e` y `/l`. En la semana de Rodaje cada fila
empieza con PLAN o REPORT, y un plan con nota muestra la nota. Se queda lo demás de D813: el plan al lado de su
reporte (parte 2), *Overview › Shots* en lugar de `BD Main` (parte 3), la mudanza de DEMO y FARO (parte 4) y sin
*Overview › Scouting* en la barra. En la base no cambió nada: la parte 1 nunca movió páginas.

### D816 · PLN y REP, chicos y alineados con la semana (2026-10-28)
**Qué pasó:** las etiquetas PLAN y REPORT de v0.307 iban al principio de la fila, ocupaban mucho ancho y no se
alineaban con el nombre de la semana.
**Elegimos (Lega):** **PLN** en ámbar y **REP** en verde, en el lugar del triángulo de la fila: quedan debajo de donde
empieza «Semana» y las fechas forman una columna.

### D817 · Un proyecto nuevo arranca con las carpetas de las etapas (2026-10-28)
**Elegimos (Lega):** al crear un proyecto se crean, vacías y con su tipo, `1 | Preproducción` (con `1.1 | Escenas` y
`1.2 | Locaciones`), `2 | Scouting reports`, `3 | Pruebas y previs`, `4 | Rodaje`, `5 | Referencias` y `90 | Archivo`,
en el idioma de la interfaz (`projectStructure.ts`).

### D818 · Escenas, locaciones y decorados en Pages (2026-10-28)
**Qué pasó:** Lega no entendía la diferencia entre las locaciones y los decorados de *Pages* y los del *Overview*, ni
para qué una carpeta de decorados: «tenemos unas locaciones y dentro de las locaciones se escribe qué escenas van acá y
qué decorados van acá». `Desglose` lo renombró él mismo `Escenas`.
**Elegimos:** *Preproducción* es Escenas y Locaciones. La carpeta de Escenas (y la de Locaciones) muestra arriba *New
scene* (*New location*) y una tabla armada sola: foto, número, nombre, locación y decorado. El título de una escena se ve
partido: el número en gris (un click lo deja cambiar) y el nombre; se guarda como siempre (`029 | Nombre`). **Un decorado
es una página adentro de su locación**: se crea con *New set* en la cabecera de la locación o con *Create page* al lado
del decorado que nombra la escena, y se filma en la locación de arriba. Una locación dice qué escenas van ahí en su
campo *Escenas*; la escena dice su locación en su campo, y una locación escrita que todavía no existe se crea con *Create
page* desde la escena. Mover una página no le cambia el tipo (antes, un decorado arrastrado adentro de una locación
pasaba a leerse como un scouting). En DEMO y FARO cada decorado se marca como decorado y, si tiene una sola locación
conocida, pasa adentro de ella; los demás quedan en `1.3 | Decorados`. Una revisión independiente mostró que un
decorado sin página no existe para la app: por eso siempre tiene página. El *Overview* empieza por Escenas; sus listas
desplegables (D806, D807) quedan como están: sacarlas lo decide Lega.

### D819 · La ayuda: el nombre de la app, los recorridos primero (2026-10-28)
**Qué pasó:** la ayuda era «una cantidad de texto ridícula», con una barra de desplazamiento ancha y sin poder
agrandarse; no tenía el encabezado de las demás apps de Lega.
**Elegimos (Lega):** arriba, como en las demás apps LGA, `LGA Shot Docs` con la versión, *Developed by Lega Pugliese* y
`lega.com.ar`. Debajo, tres pestañas: **Tours** (primero: la ayuda es sobre todo con recorridos), **Topics** (las
entradas de antes, plegadas, con la búsqueda) y **Shortcuts**. La ventana se agranda desde la esquina y recuerda su
tamaño; la barra de desplazamiento es la fina de la barra lateral.

### D820 · Recorridos con capítulos, sobre un proyecto de práctica (2026-10-28)
**Elegimos (Lega):** la ayuda se da con recorridos por capítulos. *A project from scratch* arma un proyecto desde cero
(escenas, su locación creada desde la escena, el decorado, el salto a «veinte escenas después», scouting, plan, reporte
y el *Overview* para postproducción) sobre la app de verdad con un servidor en memoria, aparte, sin login ni red y sin
tocar la base de este dispositivo. Un paso de acción se cumple cuando la persona lo hace; *Next* nunca lo hace por
ella. El proyecto de práctica es un corto inventado, «El último tren», con fotos libres (Wikimedia Commons, dominio
público y CC0; Lega dio permiso para bajarlas).

### D821 · Las tablas: columnas en porcentaje y encabezado pegado (2026-10-28)
**Elegimos (Lega):** toda tabla que arma la app (la de Escenas y Locaciones, las vistas del *Overview*, *Shots*) deja
agrandar sus columnas arrastrando el borde del encabezado o con doble click (se ajusta al contenido), en porcentaje del
ancho para que siga siendo responsive, y su encabezado queda pegado arriba mientras se ve alguna fila, como las carpetas
de la barra lateral. Las tablas que se escriben en una página no entran (el editor ya deja arrastrar sus bordes).

### D822 · Esc vuelve a la tabla (2026-10-29)
**Elegimos (Lega):** en una página abierta desde una fila de una tabla (Escenas, Locaciones, *Shots* y las tablas del
*Panorama*), Esc vuelve a la tabla. Si hay algo abierto encima (un menú, un diálogo, el carrete, el adelanto de un
subrayado, el recorrido) o el foco está en un campo de texto que no es el título, el Esc es de eso. La marca va por
entrada del historial: atrás y adelante la conservan, y una página abierta después desde la escena no vuelve a la tabla.
Detalle: [Doc_Navegacion.md](Doc_Navegacion.md), «Esc vuelve a la tabla».

### D823 · Locaciones y decorados, siempre en su color (2026-10-29)
**Elegimos (Lega):** el nombre de una locación va siempre en su azul y el de un decorado en su violeta (D774, D803):
también en la barra lateral (*Pages*, también en la fila elegida, y las listas del *Panorama*), en el breadcrumb, en las
tablas de Escenas y Locaciones (con página o solo escrito), en las tablas del *Panorama* (también al pasar el mouse y
en «Shot at» de Decorados), en las columnas de lugar de *Shots* (con cualquiera de sus rótulos: «Locación real»,
«Decorado»…) y en los resultados de la búsqueda y su ruta.

### D825 · El Panorama está siempre (2026-10-29)
**Elegimos (Lega):** el *Panorama* se ve en la barra lateral en todo proyecto, también en uno vacío, con todas sus
partes: Escenas, Locaciones, Decorados, Días de rodaje, *Shots* y *Pending*. Una parte vacía dice 0 (más apagado) y no
se despliega (un click abre su vista sin plegar las otras); su vista dice dónde se escribe (*Nueva escena* en Escenas,
*Nueva locación* en Locaciones, los planes y reportes en Rodaje, o *Tipo* en el menú de otra carpeta). Mientras lee, el
0 no se muestra (D402). Quien ve solo una parte del proyecto (un invitado a una rama) ve solo las partes con algo, y sin
nada no tiene *Panorama* (D401). Antes se escondía hasta que hubiera algo, y un proyecto nuevo parecía no tenerlo.

### D824 · La miniatura de una fila se elige en el carrete (2026-10-29)
**Elegimos (Lega, del canvas «Carrete y miniatura de la fila»):** en la tabla de Escenas o Locaciones, un click en la foto
de una fila abre el carrete con las fotos de esa fila. Arriba, *Use as thumbnail* (opción A); abajo, la tira de todas
las fotos del carrete, más chica que en la opción B, con la miniatura de la fila marcada. La miniatura elegida se guarda
en la página de la escena o la locación, para todos.
Está desde v0.310: si esa foto deja de estar entre las de la fila, la tabla vuelve a la primera; la tarjeta de un link a
la escena o la locación muestra la misma miniatura. Elegirla es de quien puede editar la fila. Detalle en
`Doc_Carrete.md`, «La miniatura de una fila».

### D826 · Otro click en la página abierta la pliega (2026-10-29)
**Pedido de Lega:** si un click en una página con subpáginas la despliega, otro click tiene que plegarla.
**Elegimos:** con *Expand subpages: On click*, un click en la página que ya está abierta y desplegada la pliega, y el
siguiente la despliega (reemplaza el «otro click la despliega de nuevo» de D737). Un click en una madre desplegada que no
es la abierta la abre y la deja desplegada. Las partes del *Panorama* hacen lo mismo: otro click en la abierta la pliega
sin cambiar de vista. Vale cualquier click del mouse, también si el sistema lo cuenta como doble click (en la Mac
de Lega dura 1,8 s; v0.312). Enter y Espacio solo abren; con *Manual*, nada cambia.

### D827 · El encabezado pegado también en las tablas de una página, y la paleta de colores de la app (2026-10-29)
**Pedido de Lega:** en *Preproducción › Decorados* (una tabla importada de Coda) el encabezado se iba al bajar, y en las
tablas del *Panorama* no; un texto de un color sobre un fondo del mismo color tiene que leerse, como en Coda; y el verde
de la app era celeste.
**Elegimos:** el renglón de encabezado de toda tabla escrita en una página queda pegado debajo de la barra de arriba
mientras se ve alguna fila, y se va con la última, igual que en las tablas que arma la app (D821; amplía lo que D821
dejaba afuera). Solo las filas de encabezado: una columna de encabezado no se mueve. La impresión y el PDF no se tocan.
Los nueve colores de texto y de fondo son de la app (`Doc_Contraste.md`, sección 5): cada color se lee sobre su propio
fondo, sobre la página y con el texto por defecto encima, a 4,5:1 o más en claro y en oscuro; el verde es verde y el azul,
azul. El documento guarda el nombre del color: lo ya escrito cambia solo, sin migrar nada.

### D828 · Un link a un decorado, en su violeta (2026-10-29)
**Pedido de Lega:** en la tabla de *Preproducción › Decorados* (importada de Coda) la columna Decorado tiene que ir en el
color de los decorados, como la de Locación va en azul.
**Elegimos:** en el texto de una página, un link a la página de un decorado se escribe en su violeta (D803) con el
subrayado punteado de una locación reconocida; sin ficha con caja ni ícono, que en una columna angosta se partía, y sin
adelanto (un decorado todavía no tiene). Sigue D804: el nombre de un decorado escrito sin link no se marca. Es solo vista:
no se guarda en la página ni sale en el PDF.

### D829 · Los links, con puntitos de su mismo color (2026-10-29)
**Pedido de Lega:** que los links dejen la raya turquesa y lleven debajo puntitos del mismo color que el texto del link,
como los decorados y las locaciones, para no confundirlos con un texto subrayado.
**Elegimos:** en toda la app (el texto de las páginas, la cabecera viva y las etapas de la escena), un link va con el color
del texto que lo rodea o el que se le eligió, y debajo puntitos de ese mismo color; al pasar el mouse, la línea llena.
Reemplaza la raya turquesa de D787. Lo que la app reconoce (escena, locación, decorado) se distingue de un link común por
su color. Al imprimir y en el PDF, también con puntitos.

### D830 · El nombre de una escena es el de los planes de rodaje (2026-10-30)
**Pregunta:** cómo se titulan las escenas de DEMO (pregunta 1 de `Plan_Fichas_Cuaderno.md`): hasta acá eran el comienzo
de la descripción del primer plano, del Coda.
**Eligió Lega:** el nombre corto que él les pone en los planes de rodaje, de lo que pasa en la escena («004 | Cruza la
plaza con el perro», «037 | Nico busca las llaves»), no el decorado (que se repite: siete serían «Acma | Salon Azul»). Para
las escenas sin nombre en ningún plan, uno en el mismo estilo armado de su descripción, que revisó y aprobó. Aplicado en
DEMO: 130 renombres (solo el título; el contenido no se toca), 12 escenas sin descripción quedan como estaban. En la
misma charla aprobó que la columna *Breakdown* de *Preproducción › Decorados* (los planos, `DEMO_180_010_Aeropuerto`)
pase a llamarse **Planos**, con cada link acortado a su código, y que FARO se revise para lo mismo (su columna *BD Main*);
queda por hacer desde la app.

### D831 · Los reportes de otro supervisor que faltaban en FARO (2026-11-05)
**Pregunta:** Lega no encontraba reportes de la escena 104_011 de FARO y sospechaba nombres de escena mal escritos en los
reportes que hizo otro supervisor en un segundo doc de Coda.
**Qué pasaba:** los nombres estaban bien (forma corta: «4-11» = 104_011, coincide con la *Fecha Rodaje* del desglose). Lo
que faltaba era el contenido: en el Coda principal, los días 62 a 67 (La Magdalena) eran la plantilla vacía, y así
entraron («… (en blanco)»). **Decidido:** se escribió en esos seis días el contenido del otro doc (114 fotos), sin tocar
su primer renglón ni su ficha; los números de escena pasan al formato del proyecto («Escena 104_011», «104_011 plano 1»)
con su marca «→ Escena …»; las que no están en el desglose (104_015A, 104_043, 104_048) entran como escenas «Solo en
reportes», y 105_006A va a la sección de 105_006 (la regla de la letra de la importación). Las fechas de los días 66 y
67 quedan las del desglose (02/03 y 03/03; el otro doc las tenía corridas un día, y el 01/03 era domingo). Copia del
contenido anterior y del exportado, fuera del repo.

### D832 · La limpieza completa de un reporte de rodaje importado de Coda (2026-11-05)
**Pedido de Lega:** en los reportes de FARO quedaron muchas secciones de la plantilla sin llenar (planos y escenas sin
nombre ni contenido, subtítulos vacíos) y los títulos con tamaños desparejos. Pidió probar en uno o dos días antes de
hacer todos y, al verlos, que estuvieran también las fotos acomodadas como en los scoutings de DEMO, que los títulos de
escena y de plano no lleven los colores de Coda (la escena ya tiene su color automático), y que el procedimiento quede
escrito entero para hacerlo de una la próxima vez, sin que tenga que recordar ninguna regla. **Quedó:** la limpieza de
`Doc_Importar_Coda.md` («Reportes de rodaje: la limpieza completa»): secciones de plantilla vacías afuera (también
«Cámara testigo» tal como viene en la plantilla), títulos en 1, 2 y 3 sin saltar niveles, sin colores de Coda en los
títulos de nivel 1 (menos «Info general») y 2, fotos a un tercio en filas de a tres, capturas del guion y tiras del
desglose a la mitad, y dos renglones vacíos antes de cada título. Aplicada primero en FARO, días 36 y 81, y con el
visto bueno de Lega en todos (D833).

### D833 · «Info general» siempre violeta, y sus renglones sin llenar se quedan (2026-11-05)
**Pregunta:** después de la limpieza de D832, los títulos de escena y de plano quedaron sin los colores de Coda, pero
«Info general» conservaba su fondo violeta, y sus renglones «Llamado:», «Partichelas:», «Reportes de cámara:» y
«Script report:» estaban vacíos en muchos reportes. **Decidido por Lega:** «Info general» va **siempre** con fondo
violeta, como regla (si le falta, se le pone); y esos renglones vacíos **se quedan**: tendrían que estar llenos, y así
queda a la vista que alguien se olvidó de hacerlo. Anotado en `Doc_Importar_Coda.md` («Reportes de rodaje: la limpieza
completa», paso 3). Con este sí, la limpieza de D832 se aplicó a los 73 reportes de FARO.

### D834 · Subtítulos escritos como texto pasan a título, y ningún subtítulo lleva color (2026-11-05)
**Pregunta:** en los reportes de otro supervisor (sobre todo sus días) algunos subtítulos de la plantilla estaban
escritos como texto en negrita («Sup notes previa:», «Fotos extras en set», «Clean Plate», «Altura, pan, tilt en cada
toma»), y los subtítulos de nivel 3 de su plantilla tenían el resaltado amarillo de Coda. **Decidido por Lega:** esos
párrafos (solo el subtítulo, sin nada después de los dos puntos, salvo «Locación Guion: <decorado>», que en los
reportes va siempre en el título) **pasan a título**, con el nivel que les toca (2 bajo la escena o en «Info general», 3
dentro de un plano), y
**ningún título, de ningún nivel, lleva color de Coda**, salvo «Info general» (D833). Anotado en `Doc_Importar_Coda.md`
(«Reportes de rodaje: la limpieza completa», pasos 2 y 3); aplicado en FARO (16 párrafos en 9 reportes, 37 subtítulos
amarillos).

### D835 · Lo que faltaba de los docs de los supervisores de FARO (2026-11-05)
**Pedido de Lega:** traer lo que solo estaba en los docs de Coda de los supervisores. **Quedó:** el Día 58 (era la
plantilla vacía) con el reporte entero del otro supervisor, conservando su ficha; su escena «h3-02B» pasa a 103_002B y,
como no está en el desglose, su marca va a la página de 103_002 «(sección 103_002B)», la regla de la letra de D831. El
Día 57 suma la versión del otro supervisor sin reemplazar la que había: el uso de la cámara testigo, una nota de la escena,
las fotos extras y el plano 1 de 104_066 antes del plano 5; las dos descripciones de la escena y las dos
notas previas quedan juntas, y a la segunda descripción se le saca la «x » de la plantilla. Donde chocaban, Lega eligió
lo del otro supervisor: «Cámara testigo» pierde el «No se usó» que había, y la nota pasa a decir que se
plantean dos situaciones (son dos versiones de la misma escena). El Día 59 suma las 4 fotos
finales de los plates de la furgoneta, y el scouting de La Magdalena la sección «Concepts arte». Después, la limpieza
de D832 a D834 a los tres días y las reglas de fotos al scouting.

### D836 · Los planes del día de rodaje se limpian con el mismo criterio que los reportes (2026-11-05)
**Pregunta:** Lega propuso dejar los planes del día («| Plan», 35 en FARO) con las mismas reglas que los reportes. Su
plantilla es otra (secciones del día, un título por plano con su imagen y su ficha, subtítulos de nivel 4) y las reglas
de los reportes aplicadas tal cual se equivocaban (por ejemplo, tomaban «Cámara testigo» de «Necesidades rodaje», que es
un ítem, por un subtítulo). **Decidido por Lega, con capturas del Día 28:** nivel 1 para las secciones del día (Notas /
pendientes, Notas, Pendientes, Tareas rodaje, Tareas post rodaje, Necesidades rodaje) y para cada plano; nivel 2 para lo
de adentro de un plano (Descripción, VFX Task, Sup Notes TXT, Consultas, Locacion Real); el decorado que agrupa planos
(siempre arriba, en la ficha del día) deja de ser título y pasa a un renglón en negrita; todas las imágenes a un tercio, también la del plano; las secciones del día vacías se borran; y lo
demás como en los reportes (ningún título con color, dos renglones vacíos antes de cada título). Anotado en
`Doc_Importar_Coda.md` («Planes del día de rodaje»); aplicado y verificado en los 35 planes de FARO.

### D837 · El link desde PipeSync va a la escena, y el proyecto se nombra por su código (2026-11-05)
**Pregunta:** cómo saltar desde PipeSync (la tarjeta de un plano, la tabla de producción) a Shot Docs. **Decidido con
Lega, sobre el plan del 2026-11-05:** el link va al **panorama de la escena**, no al plano: los nombres de los planos no
coinciden entre las dos apps (`FARO_1066_0160_VAL` en Flow, `FARO_101_066_010` en el desglose) y el número de escena sí
se puede sacar del de Flow. La dirección es la de la vista de escena del Panorama con el proyecto y el workspace
(`/map/scenes?project=FARO&scene=1066`); el proyecto se nombra por su id, su nombre o la primera palabra del nombre,
porque PipeSync solo sabe el código, y solo se elige si hay uno (no se adivina; si hay más, la vista los nombra). Se
cuenta sobre los proyectos que ve la persona: quien ve «FARO prueba» y no «FARO | Serie» cae en el primero; por eso el
aviso de una escena que no está nombra el proyecto. La resolución vive en Shot Docs: PipeSync
no guarda ids de Shot Docs. Primera parte hecha en v0.317 (`Doc_Link_Escena.md`); el resto, en `Doc_Roadmap.md`.

### D838 · Los reportes y los planes del día de DEMO, con el mismo criterio que FARO (2026-11-05)
**Pedido de Lega:** dejar prolijos los reportes de rodaje y los planes del día de DEMO, igual que los de FARO. Los
reportes tienen la misma plantilla que los de FARO y llevan la limpieza de D832 a D834 (más dos títulos que Coda dejaba
en otro nivel). Los planes no: tienen la plantilla de los scoutings de DEMO, y las reglas de D836 los arruinaban (todos
sus títulos salían como decorados). **Decidido por Lega, con capturas de los planes de los días 09 y 02 y de los
reportes de los días 09 y 54 U2:** en los planes de DEMO, nivel 1 para las secciones del día y cada escena, adentro los
niveles comprimidos a 2 y 3 sin cambiar su orden, afuera las secciones del día vacías (salvo que su título diga algo
que no está en otro lado de la página: escenas sin sección propia, «Estudio») y el «Indicaciones:» + «-» sin
llenar, y las fotos como en los reportes: la tira del desglose y la captura del guion de cada escena a la mitad (en
FARO todo iba a un tercio). Anotado en `Doc_Importar_Coda.md` («Planes del día de DEMO»); aplicado y verificado en los
68 reportes y los 71 planes de DEMO.

### D839 · Un plan del día muestra lo que se planeó; los planos y decorados repetidos se corrigen así (2026-11-05)
**Pregunta:** los planes de FARO tenían decorados repetidos entre días y planos repetidos dentro de una misma página.
Se cruzaron con los DIT de cada día, las planillas de script, los planes de rodaje y los mails. La causa casi siempre:
en Coda el renglón del decorado era texto copiado de la plantilla y nadie lo actualizaba al mover un día, y la tabla de
planos tiene una fila por acción con el mismo código. **Decidido por Lega:** (1) **un plan del día muestra lo que se
planeó**; el plano que se filmó otro día lleva debajo de su título «Rodaje: se filmó el Día N (fecha)» con link a ese
día (lo filmado ya está en el reporte). Un decorado mal copiado, que nunca fue el plan de ese día, sí se corrige. (2)
**Dos acciones con el mismo código van en una sola ficha:** las fotos de las dos en una fila, las filas de la tabla
que faltaban, «Descripción» con «Acción 1» y «Acción 2» (la fila «Descripción» de la tabla sale, y «Acción 2» enlaza a
esa acción en su escena), y lo demás de la segunda como «Acción 2: …»; un duplicado exacto se borra. Si las dos filas son escenas distintas (2-17A y 2-17B), la segunda toma su código. (3) **La ficha que
falta en un plan se suma** desde la página de su escena, con las filas de los planes. Aplicado en FARO: decorados de
los días 33, 35 y 52; fichas nuevas en los días 33 y 35; fichas unidas en los días 17 y 36; duplicado fuera en el 37;
notas en los días 18, 20, 21 y 31; el Día 46 era el 47 (30/01); el plan «TUMA (2)» era del Día 43; el plan vacío «sin
lugar (2)» del Día 37 a la papelera.

### D840 · Códigos de FARO en la forma de la post (2026-11-05)
**Pregunta:** FARO numeraba las escenas `101_013` y los planos `FARO_101_066_010`, y la post y PipeSync los escriben
distinto. **Decidido por Lega:** escena `1013` en vez de `101_013` (la última cifra del episodio y las 3 de la escena) y
plano `FARO_1066_010` en vez de `FARO_101_066_010`, igual que en la post y en PipeSync. El código interno sigue
`101_013` (la marca de la página, el registro y el orden), y la app entiende y muestra la forma de la post. El link de
escena abre con las dos formas. Un inserto es parte de su escena (`1033A-INS` → `101_033A`). DEMO (un largo) no cambia.
Implementado en v0.319 (`Doc_Relaciones.md`, sección 2).

### D841 · El color de cada proyecto, el punto en los tabs y Ctrl/⌘+click en la lista de proyectos (2026-11-05)
**Pedido de Lega:** que se pueda cambiar el color de los proyectos: el recuadro amarillo con dos letras se reemplaza por
un punto de color que se elige con un buen picker, como el de sus apps de escritorio; cada tab lleva el punto del
proyecto al que pertenece; el hover de un tab lo pinta entero hasta la cruz (la cruz se marca sola solo con el puntero
encima); y Ctrl/⌘+click sobre otro proyecto en la lista lo abre en un tab nuevo, como con las páginas. **Decidido sin
Lega (lo puede cambiar):** (1) **un círculo**, no un cuadrado (es el punto de los tabs de sus apps de escritorio). (2)
**Sin elegir, un color de fábrica según el proyecto** (uno de los ocho del picker, siempre el mismo), para que los
proyectos se distingan desde el primer día; elegir justo ese color lo deja sin elegir. (3) **Lo cambia quien puede
renombrar el proyecto** y vale para todos los que lo ven (está en la base, no en el dispositivo). (4) El picker es el
de `LgaColorPickerDialog`: ocho de fábrica, ocho recientes (por dispositivo), *Custom* plegable y abierto de entrada, con
vista previa en vivo en todos los puntos del proyecto; *Cancel* lo deja como estaba. (5) Los workspaces conservan sus
dos letras. (6) Ctrl/⌘+click abre el proyecto **de fondo** (como las páginas) y deja la lista abierta para abrir varios;
el tab va a la última página vista de ese proyecto o a su inicio. (7) El color elegido sin red queda pendiente **aparte de
la cola del árbol**, para que una versión anterior de la app abierta en otra pestaña siga arrancando. Detalle:
`Doc_Navegacion.md`, «Color del proyecto».

### D842 · En una fila de fotos mandan las alturas, no los anchos (2026-11-05)
**Pedido de Lega:** en una fila de fotos con el mismo ancho guardado (las de «un tercio» que dejó la limpieza de los
reportes), una vertical entre dos apaisadas salía el doble de alta; las fotos de una fila tienen que verse a la misma
altura, con el ancho repartido según la forma de cada una. **Decidido sin Lega (lo puede cambiar):** (1) **Se arregla al
dibujar, no en lo guardado:** abrir una página no escribe nada, se corrige solo en todas las páginas donde pasó y una
versión anterior de la app sigue viendo lo de siempre. (2) **Solo las filas con el mismo ancho guardado** se emparejan; las
de anchos distintos (elegidos con los tiradores o con *Arrange in rows*, que ya salen parejas) quedan como estaban. Por
eso ya no se pueden tener columnas del mismo ancho a propósito con fotos de distinta forma, salvo con anchos casi
iguales a mano. (3) La fila ocupa lo mismo que antes y corta en el mismo lugar. (4) Al tocar una foto de una fila pareja
(tirador o tamaño rápido) las demás guardan el ancho con que se veían, así cambia solo la tocada; un arrastre de menos de
unos 15 px no cambia nada. (5) «1/4» sobre la vertical sola de una fila llena la agranda (se veía a 0,18) y, como ya no
entra, baja a la fila de abajo, igual que el tirador. Detalle: `Doc_Fotos_En_Linea.md`, «Filas con la misma altura».

### D846 · Las demás páginas, con las mismas reglas de títulos, imágenes y colores (2026-11-05)
**Pedido de Lega:** que en DEMO y FARO todo lo que no es reporte ni plan quede prolijo con las reglas de títulos,
imágenes y colores. **Decidido** (Lega dormía; anotado para que lo vea): escenas y lugares con las fotos a un tercio y
aire; toda página empieza en título 1 sin saltar niveles; en los scoutings de DEMO, acomodados a mano por Lega, las
fotos no se tocan y salen los colores de los títulos (el texto ya dice «Sin VFX»); una captura con texto chico o un
plano de planta a la mitad, un storyboard o una foto histórica a un tercio; los colores adentro de las tablas y los
links de Drive no se tocan; una plantilla de modelo y una tabla de Coda aplanada en títulos («Previs Furgoneta») quedan
como están. Detalle en `Doc_Importar_Coda.md`, «Las demás páginas».

### D843 · *Share scenes*: compartir escenas de un proyecto con un vendor, entrega B-1 (2026-11-06)
**Pedido de Lega (2026-11-05):** *Share scenes of “<proyecto>”…*: elegir a una persona de un vendor y las escenas en las
que trabaja; al entrar, que vea solo lo de esas escenas, con seguridad máxima (material con NDA). La propuesta pasó por
una auditoría que la dividió en B-1 (esta, v0.323), B-2 (pedir una escena desde un link) y B-3 (prender D14).
**Decidido sin Lega (lo puede cambiar):** (1) una escena compartida es **un permiso de Ver o Comentar sobre su página**,
el de siempre: la RLS de lectura no cambia y lo de arriba y los costados no le llegan. (2) Nivel de fábrica Ver, se
ofrece Comentar, nunca Editar. (3) **Solo el dueño y los admins** que pueden compartir el proyecto, aunque quien creó un
proyecto lo comparta con *Share*. (4) **Una persona por guardado**, con *Same scenes for another email…*. (5) Alguien
nuevo entra como **invitado**, con el link copiado; a su invitación pendiente solo se le suma (para sacar, se revoca y se
vuelve a invitar). (6) **La base exige la marca de escena** en cada página que se agrega, y la app la escribe sola antes
de compartir y espera a que suba (el vendor no ve la carpeta: sin la marca no tendría Panorama). (7) Agregar **nunca
baja un nivel**; sacar revoca solo un Ver o Comentar sobre esa misma página. (8) **Frenado hasta prender D14**: la base
rechaza con `clean_off` y la ventana lo dice. `share` y `create_invitation` no se tocaron: hoy *Share* de una página a
un invitado tiene la misma fuga de lo borrado (para decidir con B-3). (9) La compuerta antes de compartir va **sin *Share
anyway***. (10) **El ojo del árbol** en lo que ven personas de afuera (invitados, o Ver o Comentar) y en lo de adentro,
solo para quien puede compartir el proyecto, con una pregunta al mover una página adentro y un aviso al crear. (11) Si
una escena ya la ve otra persona de afuera, la ventana lo avisa y deja seguir (se ven comentarios y correos entre
ellos): **lo decide Lega**. (12) Sin paso en los recorridos: es de dueño y admins y necesita la base y otra persona; va
en la ayuda. (13) El vendor **no ve la locación ni los días** de sus escenas: es el límite dicho en la ayuda. **Después
de las auditorías de la entrega (2026-11-06), también sin Lega:** (14) la base garantiza «solo esa escena»: no comparte
una escena con otra entidad adentro (`scene_contains_entities`) y un trigger no deja crear, mover ni marcar adentro de
una escena compartida una escena, locación, día, decorado o carpeta que los guarda; **solo frenan las escenas
compartidas** (frenar en cualquier rama que ven de afuera rompería *Share* de una carpeta de locaciones con un cliente) y
lo que ya estaba adentro se puede seguir cambiando. (15) La ventana es más estricta que la base: apaga también las
escenas con algo que el registro reconoce como entidad o con título de escena (un episodio tomado por escena), sin
opción para seguir. (16) Un miembro con una invitación pendiente para su mismo correo no recibe escenas hasta revocarla.
(17) Lo compartido en la papelera se muestra aparte para poder sacarlo. (18) *Retry* manda siempre lo que muestra la
ventana, y cambiar a quién, las escenas o el nivel borra el aviso, también en *Share*, *Members*, los pedidos de acceso
y el link público. (19) Quien edita sin poder compartir el proyecto sabe solo sí o no (la página abierta y el destino al
crear o mover), nunca quién ni cuántos. (20) Unir dos fichas pregunta como mover. (21) **Después de la
re-verificación de la base:** la escena compartida no deja de ser escena (desmarcar, meter una locación y volver a
marcar), y cuenta como entidad también lo que la app deduce sin marca: la carpeta de reportes del día y lo que sale de
una carpeta de entidades (el padre o el abuelo), de forma más conservadora que la app (ante la duda, frena). *Share* e
invitar desde *Members* sobre una escena siguen sin pasar por ese chequeo: para decidir con B-3. (22) **La regla de los
movimientos (decisión del coordinador, después de la segunda re-verificación):** nada entra moviéndolo a una escena
compartida desde afuera de ella, sea lo que sea, con marca o sin ella (`moved_into_shared_scene`: la escena compartida
más cercana del destino tiene que ser la del origen); mover adentro de la misma o sacar algo, sí. Reemplaza a adivinar
entidades por su carpeta al mover (que se esquivaba en dos pasos y frenaba fichas de más). Para meter algo: dejar de
compartir, mover y volver a compartir, y ahí `scene_contains_entities` y la ventana lo vuelven a mirar; ese chequeo
rechaza también una escena que es ella misma carpeta de entidades. La app dice «The scene … is shared with people outside
the team. To move a page into it, stop sharing it first.» sin opción de seguir, también al unir fichas. Detalle,
condiciones de las auditorías y lo pendiente: `Doc_Compartir_Escenas.md`.

### D847 · Pedir una escena desde su link, entrega B-2 de *Share scenes* (2026-11-06)
**Pedido de Lega (2026-11-06):** en PipeSync hay botones que linkean a una escena del Panorama. Quien toca el link sin
acceso al proyecto (o a esa escena) cae en una página «no tenés acceso a esto, ¿querés pedirlo?»; lo pide, y el dueño,
los dueños o los admins se enteran y deciden si le dan acceso y a qué. Seguridad máxima (NDA): nadie sin acceso puede ver
nada del proyecto, ni el nombre de la escena ni si el proyecto existe. **Decidido sin Lega (lo puede cambiar):** (1) La
pantalla dice solo «You don't have access to this. Request access?» y el botón, y después «Request sent»; **no muestra
nada del link** (ni el proyecto ni la escena) y es la misma exista o no. Aparece para un proyecto que la persona no ve,
para una escena que no está en lo que ve quien ve una parte del proyecto (D401), y para quien no ve ningún proyecto. (2)
**La base nunca resuelve nada al pedir:** guarda el id del proyecto (o el nombre del link, normalizado) y la escena como
vinieron, y responde siempre `sent`; **el tope cuenta todas las llamadas** (20 cada 24 horas por persona), así la llamada
21 da lo mismo exista o no lo pedido. Un repetido no deja otra fila. (3) **Los pedidos les llegan al dueño y a los admins
del workspace que pueden compartir el proyecto** (B3 de la auditoría): son quienes pueden dar la escena (*Share scenes*
es de dueño y admins, D843 (3)). Un dueño o admin sin permiso sobre el proyecto no los recibe: no ve el proyecto, y
mostrarle el pedido sería contarle que existe; tampoco podría darlo. Quien creó el proyecto siendo miembro común tampoco
(puede compartirlo con *Share*, no darlo como escena): un proyecto que solo comparte un miembro no le llega a nadie. (4)
El nombre del link se resuelve **al leer** los pendientes, **solo entre los proyectos que puede compartir quien mira y
antes de comparar el nombre entero** (si no, que «faro» no le llegue a un admin le diría que existe otro «Fáro» que no ve),
con la regla del link (el nombre entero gana a la primera palabra); si nombra dos, una fila por proyecto y decidir una
cierra las dos. Si salió por la primera palabra, quien decide elige la escena a mano y confirma «the link asked for X,
you're giving Y»; con el id o el nombre entero y la escena encontrada, la lista queda fija. Quien ve una parte del
proyecto (sin mirar el rol) pide con el id solo si el link lo nombra sin dudas; si no, con el texto del link. Un tope de
Nada de lo que decide quien decide cambia la respuesta de quien pide (un tope de abiertos al pedir lo filtraba: un
rechazo pasaba de `rate_limited` a `sent`); el tope de abiertos vive en la lista (los 20 pendientes más nuevos de cada
persona), y al pedir se borra lo propio creado hace más de 30 días, en cualquier estado.
(5) **Dar acceso es *Share scenes* para una escena:** Ver o Comentar, sobre una página marcada como escena de ese
proyecto, con la marca escrita y subida antes, sin *Share anyway*, y la base llama a `set_page_shares` (no repite reglas
de seguridad); hasta B-3 está frenado por `clean_off`, como *Share scenes*; rechazar sí se puede. Antes de *Give access*
la ventana dice qué es la página y cuántas lleva adentro. La escena del link se busca con el lector del Panorama; si no
aparece, se elige de la lista. (6) Un rechazo deja en silencio el mismo pedido por un día (como los pedidos de páginas).
(7) Quien pidió no recibe aviso: la escena le aparece con la próxima sincronización. (8) El link del correo de login
vuelve al link entero. (9) Sin paso en los recorridos (como D843 (12)): necesita un link ajeno, la base y otra persona;
va en la ayuda. Detalle: `Doc_Compartir_Escenas.md`, sección 10.

### D848 · Menos pedidos de fondo y sin deltas entre bases limpias, por ahora (2026-11-06)
**Pedido de Lega:** que la privacidad de lo borrado (D14) no le complique el plan gratis de Supabase y que se optimice
todo el tráfico que se pueda, con la seguridad primero. **Decidido sin Lega (lo puede cambiar):** (1) **El ciclo de
fondo se espacia sin uso:** 10 s con la app en uso, 30 s tras 2 minutos quieta, un minuto tras 15; volver a la app la
pone al día enseguida. Lo que escribe otro le llega a una pestaña quieta en hasta un minuto. (2) **Proyectos y permisos
propios, cada minuto** (y cuando algo los pudo cambiar): un permiso nuevo o un proyecto compartido desde otro
dispositivo aparece en hasta un minuto; la base sigue decidiendo cada pedido. (3) **Sin deltas entre bases limpias:**
medido con filas reales, ahorran 64 % solo a un lector con la app abierta mientras se edita y 22 % a uno que entra de
vez en cuando; no compensa tocar lo que recibe quien no ve lo borrado. (4) **La copia de seguridad diaria ya no lleva
las bases limpias** (la restauración las tiraba igual). (5) Sin paso en los recorridos ni en la ayuda: no cambia nada que
se vea. Detalle: `Doc_Sincronizacion.md`, «El ciclo en reposo y las listas cada minuto», y `Doc_Privacidad_Borrado.md`,
«Entrega 2».

### D849 · El nombre de una escena dice dónde pasa; FARO, con los reportes (2026-11-08)
**Pedido de Lega:** que las escenas de FARO queden nombradas como las de DEMO (D830): hasta acá eran el comienzo de la
descripción del desglose («1034 | Un micro cruza la ruta. El Chofer y el…»). **Qué pasaba:** FARO no tiene nombres en
los planes de rodaje; lo más parecido es la «Descripción de la escena» corta de cada sección de los reportes, en 117
escenas. **Decidido:** (1) El nombre sale de esa descripción corta (acortada) y, donde no hay, de un borrador en el
mismo estilo a partir de la descripción; tres escenas sin descripción en ningún lado quedan con su decorado. (2) Al ver
la primera vuelta, Lega agregó una regla para todos los proyectos: **el nombre dice dónde pasa la escena cuando la acción
no lo deja claro**, porque el lugar define el efecto (en un auto hay croma; el frente del Arsenal no es su salón): «En el
auto, Nora le da la llave», «Bar: el Chofer oye su nombre en la radio». Si la acción ya lo dice («sale de la
panadería», «se queda dormido en el sillón»), no se agrega. Cortos: unos 40 caracteres, 45 como máximo. (3) Aplicado en FARO:
229 renombres, solo el título, con el código adelante como antes y ningún « | » dentro del nombre (la barra lateral parte
el título por ahí); el contenido, el código interno y los links no se
tocan.

### D850 · El selector de proyectos como tabla (2026-11-08)
**Pedido de Lega:** rediseñar el menú de proyectos: espacios, íconos, decidir qué es ícono y qué es texto («tiene poco
cariño»). **Qué pasaba:** siete íconos casi iguales por renglón, la estrella que saltaba de lugar, el dato cortado, tres
bordes izquierdos y un pie de siete renglones iguales que mezclaba tres trabajos. **Decidido:** de tres propuestas (A
silenciosa, B con el proyecto abierto arriba, C tabla), **la C**: columnas de páginas, peso y fecha; estrella y ⋯ en un
lugar fijo; las acciones del renglón en un menú ⋯ con texto; *New* junto al buscador (crear e importar); y una barra de
abajo con *Share*, *Files by size* y *Trash*. Íconos que quedan: buscar, estrella, ⋯, +, flechas, *Files by size* y
*Trash*. Detalle: `Doc_Navegacion.md`, «El selector de proyectos».

### D851 · *Share scenes* como tabla (2026-11-08)
**Pedido de Lega:** rediseñar la ventana de compartir escenas («tiene poco cariño»): espacios, íconos, qué es ícono y qué
es texto, y poder ordenar por número de escena, locación y decorado, filtrar y ver colores. **Qué pasaba:** la casilla se
estiraba (el `width: 100%` de todos los `input`) y desordenaba cada fila; el número salía dos veces desde D849; el aviso de
quiénes de afuera ya ven la escena se repetía en cada fila con los mismos correos; no se podía ordenar ni agrupar; los
avisos quedaban debajo de *Save*. **Decidido:** de tres propuestas (A tabla, B dos paneles con el resumen a la derecha,
C fichas por locación), **la A**: una tabla con columnas ordenables (número, escena, locación, decorado, INT/EXT,
páginas de adentro, cuántos de afuera la ven y el estado para la persona), buscador, desplegables de locación y decorado,
vistas de un click (*Selected*, *Not selected*, *Seen from outside*, *Can't be shared*), Shift+click para un rango, el
aviso de afuera una sola vez arriba de la tabla y el pie fijo con lo que cambia y *Save*. Ícono solo donde ahorra una
palabra repetida (correo, buscar, ojo y globo de Ver y Comentar, personas de afuera, candado, flechas del orden); texto
en columnas, vistas y acciones. Color por estado, siempre con su palabra (se suma, se saca, compartida, no se puede).
Detalle: `Doc_Compartir_Escenas.md`, sección 2.

### D852 · Vendors por proyecto y *Can share scenes* (2026-11-09)
**Pedido de Lega:** que un productor o coordinador de post, con permiso de comentar, pueda compartir escenas con los
vendors; y vendors por proyecto, creados desde la misma ventana, con color, más de un correo y escenas asignadas antes
de tener correo. **Decidido con Lega:** (1) el permiso es una casilla al lado del nivel, **Can share scenes**, no un nivel
nuevo; (2) quien la tiene maneja **todos** los vendors del proyecto, también los que armó otro; (3) sacarle la casilla o
el acceso no toca lo que ya compartió; (4) también la puede tener alguien de afuera (un invitado). (5) Vendors: nombre,
código corto opcional (hasta 4), color de la paleta de los proyectos, Ver o Comentar por vendor, cero o más correos;
escenas (no planos), una escena en más de un vendor; sin correos es solo planificación; un correo, un solo vendor por
proyecto; todo lo que sale hacia afuera pasa por un vendor (lo compartido antes persona por persona pasa a un vendor por
persona); los vendors nunca ven la lista de vendors; dos vendors en la misma escena se ven entre sí y la ventana lo
avisa. Lega aprobó la maqueta y dijo «va así, implementá». **Decidido en la implementación:** quien tiene la casilla da
hasta su propio nivel (con Ver, solo Ver) y solo escenas que ve; una escena sin la marca la escribe al guardar solo quien
edita (si no, la fila queda apagada); la invitación de un correo de afuera es de invitado y no copia las escenas: al
aceptarla se dan las que el vendor tiene en ese momento; la casilla se apaga si el permiso se revoca y no vuelve sola;
una escena asignada que deja de poder compartirse no se le da a nadie y se ve bloqueada; el vendor no se toma un permiso
propio de la persona; con la casilla, uno no se carga a sí mismo en un vendor. Detalle: `Doc_Compartir_Escenas.md`,
sección 11.

### D853 · Selector de proyectos en dos líneas y compartir en el ⋯ (2026-11-09)
**Pedido de Lega:** que las páginas, el peso y la fecha de edición no ocupen columnas: una segunda línea chica dentro del
renglón de cada proyecto, como en el teléfono, y el selector mucho más angosto. *Share* deja el pie y pasa al ⋯ de cada
proyecto, en este orden: *Available offline…*, *Color…* y *Rename…*; *Share…*, *Share scenes…* y *Export project…*;
*Archive* y *Delete…*. **Decidido:** la lista mide 400 px (la papelera y *Files by size* siguen en 520 por su contenido);
el pie queda con *Files by size* y *Trash*; en el teléfono, el ⋯ despliega la misma lista con el mismo orden. Un
archivado se sigue compartiendo, como antes. Detalle: `Doc_Navegacion.md`, «El selector de proyectos».

### D854 · El equipo de un vendor y sus artistas (2026-11-09)
**Pedido de Lega:** que un vendor (el productor o el coordinador de post) pueda, desde el ⋯ del proyecto, compartirle
todo a otra persona de su equipo y repartir sus escenas entre artistas (3D, comp, roto…), con artistas armados antes de
tener correo, como los vendors; que en ese ⋯ no tenga color, renombrar, compartir, exportar, archivar ni borrar; y que el
dueño vea y pueda sacar todo lo que se armó debajo de cada vendor. **Decidido con Lega:** (1) el equipo saca solo lo que
sumó el equipo, nunca lo que sumó el proyecto; (2) *Available offline…* se queda en el ⋯; (3) los nombres *Share all
scenes…* y *Share scenes with artists…* (y en castellano, *Compartir todas las escenas…* y *Compartir escenas con
artistas…*); (4) maqueta primero, aprobada con «hacelo». **Decidido en la maqueta y aceptado:** dos niveles nada más (un
artista no comparte); un artista nunca tiene más nivel que el vendor ni una escena que el vendor no tiene; sacarle una
escena al vendor se la saca a sus artistas, bajarlo a Ver los baja y borrarlo los borra; el nombre, el color y el nivel del
vendor los decide el proyecto; un correo, un solo lugar por proyecto (vendor o artista); el vendor nunca ve los otros
vendors (si un correo ya tiene acceso por otro lado, se dice sin decir dónde); ante el vendor, lo del proyecto firma como
el proyecto; el proyecto puede sacar correos y artistas, pero no reparte las escenas de un artista; dos artistas de una
escena se ven entre sí, como dos vendors. **Decidido en la implementación:** un artista es un vendor hijo en la misma
tabla (reusa el acceso que se arma solo, las invitaciones y los frenos); quien ya maneja los vendors del proyecto no ve
las dos entradas del equipo (los ve todos desde *Share scenes…*). Detalle: `Doc_Compartir_Escenas.md`, sección 12.

### D856 · Buscar en todo el proyecto, a la vista y doble (2026-11-13)
**Pedido de Lega:** el campo de arriba del selector de proyectos, que solo buscaba nombres de proyecto, pasa a buscar en
todo el proyecto; y la búsqueda de la página es doble: un botón para seguir en todo el proyecto, también elegible antes
de escribir. **Decidido en la implementación:** el campo abre el panel de Ctrl/⌘+K con lo escrito (que ya lista los
proyectos que coinciden y ofrece crear uno), en vez de un buscador nuevo; el par *Page | Project* está en las dos
búsquedas y se lleva el texto; sin resultados en la página se ofrece *Search the whole project*; los archivados siguen
filtrándose por nombre. Detalle: `Doc_Buscar.md`, «Buscar en la página o en el proyecto».

### D855 · Importar vendors desde una planilla (2026-11-09)
**Pedido de Lega:** sumar a los vendors la asignación desde un breakdown en Excel (el de FARO, 839 planos), sacando de
cada plano solo la escena (del shot name) y el vendor. **Decidido con Lega:** (1) *Sur-Fx* y *Sur VFX* son el mismo
vendor; (2) *Valle* (el estudio propio) se crea como vendor; (3) las escenas de la planilla sin página en el proyecto
(seguramente surgieron en post) se listan durante la importación, aclarando que no tienen reporte, y no se importan;
(4) una segunda importación suma y, si una escena cambió de vendor, lo reemplaza con confirmación, sin borrar nunca;
(5) maqueta primero, aprobada con «sí, implementá». **Decidido en la maqueta y aceptado:** la escena sale del shot name
(`FARO_1016_0300` → 1016), no de la columna ESC (en FARO, 533 filas no coinciden); si el proyecto tiene la escena solo
con letra, la letra sale del clip (`101_16A2-01-06` → 1016A); una celda con dos vendors se parte por la coma; un nombre
que se escribe casi igual a otro se propone como el mismo; los reemplazos vienen desmarcados; los vendors nuevos nacen
sin correos; aplicar solo marca en la tabla, y *Save* guarda. **Decidido en la implementación:** sin librería y sin subir
nada (el .xlsx se lee en el dispositivo, solo el índice del zip y las hojas: la planilla de FARO pesa 323 MB por las
miniaturas); en vez de recordar los nombres unidos, cada importación los vuelve a proponer por la escritura parecida (sin
tabla nueva en la base); un vendor nuevo se crea aunque la planilla no le deje ninguna escena con página. Detalle:
`Doc_Compartir_Escenas.md`, sección 13.

### D857 · Un vendor ve lo relacionado con sus escenas y las secciones del proyecto (2026-12-21)
**Pedido de Lega**, al compartirle DEMO a una persona como vendor (40 escenas), que veía una lista plana de escenas:
«debería tener solo acceso a los reportes que tienen que ver con los shots asignados a ese vendor. Las jornadas que
incluyen a esos shots. Lo mismo con preproducción, lo mismo con scouting, lo mismo con pruebas. Si en pruebas no tienen
nada asignado, no se mostrará esa sección para no mostrar una sección vacía, pero sí tiene que ver todas las secciones
con todo el contenido que tenga que ver con los shots que tiene asignados el vendor». **Decidido con Lega:** (1) de cada
día, plan, scouting o prueba que nombra una escena suya, el vendor ve **la página entera**, también lo que dice de otras
escenas: reemplaza, para estas páginas, el «compartir algo nunca puede dejar ver otra cosa» y el «no ve la locación ni
los días de sus escenas» de D843; (2) ve también **las locaciones y los decorados** de sus escenas; (3) ve **las
secciones** (las carpetas de arriba, solo su título) y **ninguna sección vacía**. **Decidido por la coordinación
(reversible):** en la base un vendor tiene escenas, no planos, así que «los shots del vendor» son sus escenas; lo
relacionado se da siempre con **Ver**, aunque el vendor tenga Comentar sobre sus escenas; la relación entre una escena y
sus páginas la **publica sola** la app de quien edita el proyecto entero, nadie la elige a mano. **Decidido en la
implementación:** la base filtra lo que la app propone (nunca una escena ni una carpeta; al principio tampoco una página con una escena
adentro, que desde A1 ya no hace falta frenar); la app publica solo con el índice del proyecto completo, compara una huella como mucho cada 10 minutos y manda
solo las escenas que cambiaron; las secciones se guardan aparte de las páginas, se reemplazan enteras, no se abren y no
se escriben nunca; una app o una base anterior ven lo de antes. **Después de la auditoría (2026-12-21):** (A1) un permiso
de página relacionada vale **solo para esa página, no para lo de abajo**: un decorado adentro de una locación se ve solo
si él mismo es de una escena del vendor, nada que se cree o se mueva adentro de una página relacionada queda a la vista,
y la locación de un decorado suyo que no es suya sale como sección; (A2) una escena que va a la papelera o vuelve rearma
lo relacionado en ese mismo cambio; (A4) **quien edita el proyecto entero puede hacer que una página quede relacionada
con una escena** (escribir el código de una escena en un día ya lo hace, y la base no puede comprobar que la relación
exista): queda así, dicho en la ayuda de quien comparte, y el ojo del árbol lo muestra; (A5) la app nunca publica con
una foto del índice anterior al último cambio que conoce el dispositivo; (A6) las secciones valen para cualquiera que ve
un proyecto en parte, también por *Share* de una página; (A7) si otro dispositivo publica distinto una escena, la app
deja de mandarla por una hora en vez de pisarse. Detalle: `Doc_Compartir_Escenas.md`, secciones 4 y 14.

### D858 · Un link a una ficha integrada le abre el plano también a quien solo lee (2026-12-23)
**El problema:** las locaciones y los decorados enlazan a fichas de plano que entraron en la página de su escena (D785) y
están en la papelera. Quien edita llegaba al plano; un vendor no recibe la papelera y veía «esta página no existe».
**Quedó:** la base le dice a quien no recibe la papelera a dónde llevan **solo** los links cuyo destino ya ve (tres ids,
nada más), y la app salta igual que para quien edita, también sin red. De lo que lleva a una escena que no ve no se dice
nada; si la ficha era de una escena que no ve pero terminó en una que sí ve, sale su id suelto, sin decir de dónde era.
**Se descartó** reescribir los links de cada proyecto (son contenido de decenas de páginas, no arregla los que vengan ni
los de otros proyectos), mandarle a quien lee las filas de la papelera (traen título, padre y ajustes) y preguntar recién
al hacer click (no anda sin red). **Decidido en la implementación (reversible):** vale para cualquiera que no recibe la
papelera, no solo vendors; una unión sin plano (*Merge*) lo lleva a la página que quedó; si la ficha cambió después de
entrar, quien lee va igual al plano; los links públicos quedan como estaban. Detalle: `Doc_Relaciones.md`, sección 20.1.

### D859 · En castellano se escribe «click», con CK (2026-12-23)
**Pedido de Lega:** «click» se escribe siempre con CK, en la app, en los recorridos y en todo lo demás. **Quedó:** «click»,
«clicks», «clickear» y «clickeable» en los textos, los documentos, los comentarios y las pruebas; los gestos compuestos
igual («Shift+click», «Doble click»). Lo cuida `src/i18n/clickSpelling.test.ts`, que lee los archivos de la app enteros y no
solo el diccionario, porque hay textos escritos en los recorridos y en algún componente. No se tocaron las migraciones
aplicadas ni las entradas viejas del changelog.

### D860 · La fila elegida de la barra, sin raya a la izquierda (2026-12-24)
**Pedido de Lega:** la raya turquesa de la fila elegida, que con las esquinas redondeadas se ve como un paréntesis
celeste, no va más. **Quedó:** en toda la barra lateral (*Pages*, las partes del *Overview* y *Scenes*) la fila elegida
se marca con el fondo y el título en peso medio, y en *Pages* además con el número en turquesa (el de una escena o un
día conserva su color). La fila con el foco del teclado se sigue viendo como la elegida (D794), o sea con el fondo y sin
raya; en alto contraste (`forced-colors`) sigue el borde. Reemplaza la raya de D794 y D806. **Fuera de este cambio:** la
opción marcada de la búsqueda, el capítulo elegido de la ayuda y la sesión elegida del historial, que no están en la
barra.

### D861 · Ninguna selección de la app lleva raya a la izquierda (2026-12-24)
**Pedido de Lega:** completa D860. Primero pidió sacar la raya turquesa también de la búsqueda y después «en todos lados».
**Quedó:** lo elegido se marca con el fondo, nunca con una raya a la izquierda, tampoco en una pantalla nueva (lo cuida
`src/ui/chosenMark.test.ts` en todas las hojas de estilos).
- **Búsqueda:** el fondo que ya tenía (`--hover`: 1,10:1 contra el panel en claro y 1,14:1 en oscuro; la fila de la barra
  da 1,12:1 y 1,22:1). Alcanza porque es el único de la lista: el mouse mueve la elegida.
- **Capítulo elegido de la ayuda y versión elegida del historial:** un tono nuevo, `--chosen` (1,26:1 en claro; en oscuro,
  1,24:1 en la ayuda y 1,28:1 en el historial), más marcado que el de pasar el mouse, que ahí se ve a la vez. Si el capítulo
  elegido es donde quedaste, gana este fondo y el texto «Acá quedaste» lo sigue diciendo.
- **Alto contraste** (`forced-colors`): un borde del color de selección del sistema, porque los fondos se descartan.

**Siguen:** las rayas que no marcan una selección: la cita de un comentario y la de un cambio del asistente, los avisos
del historial, las notas de lo exportado y la marca de un bloque cambiado.

### D862 · El lugar al que se llega se marca con el fondo, sin barra a la izquierda (2026-12-26)
**Pedido de Lega:** completa D861. Al ir a una sección, la barra turquesa del primer bloque se veía como un borde doble y
raro; preguntado si la sacaba y dejaba solo el fondo, contestó «Sí, sacala». **Quedó:** el fondo de la sección entera por
2,4 s, con el tono del resaltado de un comentario (`--lh-flash`: 1,20:1 contra la página en claro y 1,31:1 en oscuro; era
1,15:1 y 1,25:1). Con menos movimiento (`prefers-reduced-motion`), el mismo fondo, quieto. En alto contraste
(`forced-colors`), donde no hay fondos, un borde del color de selección del sistema en el primer bloque de la sección, y
también en el bloque de un comentario, que no tenía ninguna marca. **Siguen:** el contorno de una foto a la que se va, la
barra de la cita de un comentario y las de los avisos.

### D863 · El mismo margen a cada lado, ocupe lugar o no la barra de desplazamiento (2026-12-26)
**Pregunta de Lega:** la fila elegida de la barra lateral se veía con más aire a la izquierda que a la derecha. **Era así**
donde la barra de desplazamiento no ocupa lugar (iPhone, iPad): 12 px y 4; en la computadora, 12 y 12. **Quedó:** 12 y 12 en
todos lados. El ancho de esa barra se mide al abrir (`src/ui/scrollbarSpace.ts`, `--scrollbar-space`) y se descuenta del
margen derecho. Se mide porque un navegador puede decir que sabe `scrollbar-gutter` y no reservar nada; por eso mismo la
lista lleva siempre su barra (`overflow-y: scroll`, escondida) y no cambia de ancho cuando hace falta desplazarse. La ayuda
usa lo mismo: 24 y 24 en el texto, y 8 y 8 en la lista de recorridos, que en la computadora tenía 8 y 16. Medido
en Chromium y WebKit con la barra en 0 (12 y 4 antes, 12 y 12 ahora); falta mirarlo en un iPhone y un iPad de verdad: el
WebKit de escritorio, con tamaño de teléfono, le da 8 px a la barra cuando la lista se desplaza.

### D864 · El fondo del lugar al que se llega lleva aire a los costados (2026-12-26)
**Decidido por Lega** entre dos imágenes: «Con aire». Completa D862. **Quedó:** el fondo de una sección, y el del bloque de
un comentario, sobresale 28 px a cada lado del texto, así la flechita de colapsar queda adentro; donde hay menos margen (el
teléfono, 20 px) llega hasta el borde de la página. Ni el texto ni las fotos se mueven. Es un solo rectángulo detrás de toda
la sección (`src/relations/flashBackground.ts`) y no un fondo por bloque: las fotos de una fila, las listas anidadas y las
tablas dejarían zonas más oscuras, huecos o escalones. Un texto con color de fondo propio conserva el suyo. En alto contraste, un
borde encierra ese mismo rectángulo (antes, solo el primer bloque).
