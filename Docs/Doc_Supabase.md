# Supabase

Cómo está armado el backend y cómo se prepara un proyecto nuevo. Un workspace nuevo se prepara con el
comando `scripts/setup-workspace.mjs` ("Preparar un workspace nuevo", abajo), siguiendo la guía para
usuarios `Guide_Create_Workspace.md` (en inglés); lo que sigue explica qué hace y cómo rearmarlo a mano.

## Proyecto

- Al crearlo: **Data API** activada, **"expose new tables" desactivado** (cada migración da sus permisos a
  mano) y **RLS automático** activado.
- **CORS:** el navegador manda en cada pedido a la base el header `x-shotdocs-version` (la versión de la app, B.17).
  El proyecto de Supabase acepta cualquier header pedido; una base autohospedada (o una Edge Function, que escribe su
  propio CORS) tiene que aceptar `x-shotdocs-version`: si no, el navegador corta todos los pedidos de la app. Con un
  link público (`Doc_Link_Publico.md`) van además `x-shotdocs-link` y `x-shotdocs-device`, también a Storage.
- La app solo usa la **URL del proyecto** y la **clave pública** (`sb_publishable_...`), como variables de
  entorno `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY`. La clave secreta nunca va a la app: si se carga una
  por error, la compilación se corta.
- **Claves y llaves de firma en Wanka (2026-10-03):** se desactivaron las claves API heredadas (la `anon` y la
  `service_role` en formato JWT; `PUT /v1/projects/<ref>/api-keys/legacy?enabled=false`) y se revocó la llave de firma
  HS256 heredada: los tokens se firman solo con la ES256 que está en uso. La app y el portero usan la publicable
  (`sb_publishable_…`); las pruebas de punta a punta, la secreta (`sb_secret_…`). Volver: `enabled=true` en el mismo
  `PUT` (la llave HS256 revocada no vuelve).
- Para desarrollo local: copiar `.env.example` a `.env.local` y completarlo.

## Base de datos

Las migraciones están en `supabase/migrations/`, en orden:

| Migración | Qué hace |
|---|---|
| `20260929120000_fase1_esquema.sql` | Tablas `workspaces`, `pages` y `page_updates`, integridad del árbol (sin ciclos, el padre en el mismo espacio), Row Level Security, privilegios por columna y las funciones `ensure_workspace`, `push_page_update` y `pull_page_updates`. |
| `20260929130000_fase1_archivos.sql` | Bucket privado `page-files` para las imágenes pegadas, con un tope de 25 MB por archivo y los permisos de la página a la que pertenece cada archivo. |
| `20260929140000_fase1_politica_filas_nuevas.sql` | La política de lectura de `pages` decide con los datos de la fila, para que crear una página con `upsert` funcione. |
| `20260929150000_fase1_auditoria.sql` | Correcciones de la auditoría: los cambios de padre de un espacio se aplican de a uno (dos movimientos simultáneos ya no arman un ciclo), topes de largo, el bucket acepta solo imágenes raster (sin SVG) y las tablas nuevas no dan TRUNCATE por defecto. |
| `20260929160000_ajustes.sql` | Columna `pages.settings` (ajustes por rama, un objeto JSON de hasta 2000 caracteres) y tabla `user_settings` con las preferencias de cada cuenta: cada usuario ve y cambia solo la suya, y no se borra desde la API. |
| `20260929170000_proyectos.sql` | Proyectos: cada usuario puede crear los suyos (`workspaces`, con el id generado en el dispositivo). El dueño es siempre quien lo crea y no se puede cambiar; un proyecto no se borra desde la API. |
| `20260929171000_proyectos_nombre.sql` | Los primeros proyectos que se seguían llamando "Mis documentos" pasan a "My project", el nombre de fábrica nuevo. |
| `20260930100000_workspace_settings.sql` | Tabla `workspace_settings` (una fila, solo lectura para la app): la generación de la base (sube al restaurar una copia de seguridad), la versión mínima de la app que puede subir contenido y la versión de la base. `push_page_update` recibe la versión de la app y la compara con `private.app_version_allowed`; la de siempre (sin versión) queda para las versiones anteriores y deja de andar si hay versión mínima. Ver `Doc_Sincronizacion.md`. |
| `20260930120000_portero.sql` | `workspace_settings` suma el dueño del workspace (`owner_id`, arranca como el dueño del primer proyecto) y la dirección del portero de archivos (`media_url`, solo https). `media_whoami()` dice quién es la sesión y si es el dueño: la usa el portero (ver `Doc_Portero.md`). |
| `20260930140000_miembros.sql` | Paso 5 de `Plan_Workspaces.md`, sin cambios visibles. Tablas `members` (persona, rol y `removed_at`: sacar a alguien no borra la fila), `grants` (permiso de una persona sobre un proyecto o una página) e `invitations` (correo en minúsculas, rol, permisos que va a recibir, vencimiento a los 30 días y si se usó). Por ahora la API solo las lee: cada uno ve su fila y sus permisos; el dueño y los admins, todo. Funciones `private.workspace_role`, `private.page_level` y `private.project_level` (0 nada, 1 ver, 2 comentar, 3 editar, 4 editar y crear páginas: quien creó el proyecto tiene 4, los permisos valen para lo de abajo y gana el más alto; los de alguien sacado no cuentan). Las políticas de páginas, contenido y archivos no cambian. `ensure_workspace()` ya no crea "My project": devuelve el primer proyecto propio, o nada (lo compartido se suma en el paso 9, con las políticas que dejan verlo). Crear proyectos queda para quien ya tiene alguno o es dueño o admin (`private.can_create_project`). `workspace_settings` suma el nombre del workspace (`name`) y la clave local (`local_key`); en Wanka, "Wanka" y `znlvpuddswymxpffgvbz`, y `schema_version` pasa a 2. Las cuentas que ya existen entran como miembros: el dueño como `owner` y las demás con proyectos propios como `member`, con `edit_pages` sobre cada uno. `media_whoami()` suma el rol. |
| `20260930150000_archivos.sql` | Pasos 6 y 8 de `Plan_Workspaces.md`: los archivos de las páginas (fotos y videos que van al Drive del dueño por el portero). Tablas `files` (id creado en el dispositivo, proyecto, nombre, tipo en minúsculas, peso, ancho, alto, duración, id en Drive cuando termina la subida, `thumb_at` si ya hay miniatura, quién y cuándo, `uploaded_at` y `trashed_at` para la papelera del paso 11) y `page_files` (qué páginas usan cada archivo), de solo lectura desde la API y sin borrar nada. Se ve un archivo si se lo creó o si se ve alguna página que lo usa (`can_view_page`, como las páginas hasta el paso 9). `private.file_level` da el permiso sobre un archivo (el más alto sobre sus páginas, con `page_level`; quien lo creó tiene al menos editar mientras pueda editar alguna página de su proyecto, así que sacarlo del workspace le corta también sus archivos). Funciones `register_file` (en una página que se edita; reintentar no cambia nada), `link_page_file` (sumar a otra página del mismo proyecto; `file_not_found` si todavía no llegó), `media_file` (para el portero: el archivo, su proyecto y el permiso, o nada), `set_file_drive` (el id en Drive, una sola vez) y `set_file_thumb`. Bucket privado `thumbs` con las miniaturas (`<id del archivo>.jpg`, JPEG o WebP de hasta 512 KB): lee quien ve el archivo y sube quien lo edita; no se reemplazan ni se borran. `schema_version` pasa a 3. |
| `20260930160000_equipo.sql` | Paso 9 de `Plan_Workspaces.md` (la base). Las políticas de `pages`, `page_updates`, `page_files`, `files`, el bucket `page-files` y `workspaces`, y `push_page_update`/`pull_page_updates`, pasan a mirar `members` y `grants`: una página se ve con `page_level >= 1` y se edita (título, ícono, ajustes, contenido, imágenes) con 3; crear, mover (4 en la página y en el destino; el orden entre hermanas es del padre) y mandar a la papelera o restaurar piden 4 (trigger `pages_permissions`, con los errores `page_create_denied`, `page_move_denied` y `page_trash_denied`). Quien creó un proyecto tiene 4 solo mientras es miembro activo: sacar a alguien le corta todo, también sus archivos. Un proyecto se ve con permiso sobre él o sobre una página de adentro (para mostrar su nombre); lo crean solo el dueño y los admins y nace privado (el dueño del workspace no ve los privados de otros); lo renombra quien tiene 4. `ensure_workspace()` devuelve el propio más viejo, si no el primero con permiso de proyecto, si no el de una página compartida. Una sesión abierta con contraseña (un `amr` con `method = 'password'` en el token) no es miembro de nada (`private.session_allowed`): todos los niveles dan 0 y `accept_invitations` se niega; ver "Abrir el registro solo para invitados". Funciones del equipo: `create_invitation` (una invitación viva por correo: quien la hizo puede volver a invitar y se suma a la suya; si la viva es de otra persona, `invitation_exists`), `list_invitations`, `revoke_invitation` (la marca con `revoked_at`), `accept_invitations` (con el correo verificado; aplica cada permiso solo si quien invitó todavía tiene 4 sobre eso), `list_members`, `set_member_role`, `remove_member` (cada proyecto que la persona compartía pasa a un dueño o admin con permiso sobre el proyecto entero, primero `edit_pages`; si no hay, queda sin heredero y se informa: devuelve `{"transferred": [...], "without_heir": [...]}`), `share`, `unshare` y `list_access`. Nada se borra: un permiso sacado, y los de alguien sacado que vuelve con una invitación, quedan en `grants` con `revoked_at`, sin efecto. Para los hooks de Supabase, sin conectar (ver "Login"): `private.hook_before_user_created` (*Before User Created*) y `private.hook_custom_access_token` (*Custom Access Token*, opcional); `supabase_auth_admin` puede ejecutar solo esas dos y no tiene permisos sobre tablas. `schema_version` pasa a 4. Cambio de comportamiento: un `member` ya no crea proyectos (las dos cuentas de antes del paso 5 que no son del dueño siguen con todo lo suyo, pero no crean proyectos nuevos). |
| `20260930170000_comentarios.sql` | Paso 10 de `Plan_Workspaces.md`: los comentarios, en una tabla propia y no dentro del documento. Tabla `comments` (id creado en el dispositivo, página, `block_id` del bloque de BlockNote al que se ancla o nada para la página entera, `thread_id` del primer comentario del hilo en las respuestas, que tiene que ser de la misma página y les da su bloque, texto de 1 a 10000 caracteres, autor, `edited_at`, `resolved_at`/`resolved_by` en el primer comentario del hilo, `deleted_at`/`deleted_by` y `updated_at`, el último cambio, con índice por página). Se ven los de las páginas que se ven (`page_level >= 1`); desde la API la tabla se lee sin la columna `body`. La app los lee con `list_comments(página, desde)`, que calcula el permiso una sola vez (500 comentarios: unos 2 ms, contra 800 ms de la vista), da el texto vacío si el comentario se borró y, con una fecha, solo lo cambiado desde entonces (la app pide desde el último `updated_at` que tiene menos un margen); `page_not_found` si no ve la página. La vista `comments_view` (con los permisos de quien consulta) da lo mismo y queda para compatibilidad. Borrar marca y el texto queda en la base. Se escribe solo con funciones: `add_comment` (pide comentar; reintentar con el mismo id y el mismo contenido no hace nada, con otro es `comment_conflict`; el reintento se reconoce antes de mirar el permiso, así que da bien aunque después le hayan bajado el permiso o la hayan sacado), `edit_comment` (solo quien lo escribió; el mismo texto, igual), `delete_comment` (quien lo escribió o quien tiene editar y crear páginas; el reintento de un borrado propio, igual), `resolve_thread` (comentar; abre o resuelve el hilo) y `comment_authors` (id y correo de quienes escribieron, resolvieron o borraron comentarios en una página, a quien la ve: los invitados ven los nombres y correos del equipo, decisión de Lega). Los invitados no tienen reglas propias: valen los permisos por página del paso 9. `schema_version` pasa a 5. |
| `20260930180000_papelera_archivos.sql` | Paso 11 de `Plan_Workspaces.md` (la base): la papelera de archivos. Un archivo entra a la papelera (`files.trashed_at`, la fecha en que entró) cuando ninguna página viva lo usa (una página en la papelera de páginas, o adentro de una, no cuenta) y sale si vuelve a usarse; lo recalcula `private.refresh_file_trash` desde triggers de `page_files` y de `pages` (entrar o salir de la papelera, moverse). Dejar de usar un archivo es marcar su fila de `page_files` con `removed_at` (columna nueva) con `unlink_page_file(p_page_id, p_file_id, p_seen_seq)` (pide editar la página; la app la llama cuando un bloque `sdmedia://` desaparece de la página, con el `update_seq` del contenido que tenía: si el servidor ya tiene contenido más nuevo, no marca nada y devuelve false para que el dispositivo vuelva a comparar; sin `p_seen_seq`, marca siempre y devuelve true); `link_page_file` y `register_file` la reactivan y ahora devuelven `'ok'`. Un archivo de otro proyecto que la sesión ve, en una página que edita (una foto cortada de un proyecto y pegada en otro): `link_page_file` y `register_file` guardan el uso marcado `page_files.is_foreign` y devuelven el texto `'file_other_project'` sin error (con error, la fila se desharía en el mismo pedido); si no lo ve, el error de siempre y nada guardado. El uso de afuera cuenta para la papelera (mientras una página viva lo use no entra, y `purge_file` responde `file_not_trashed`) pero no da permisos: `file_level` y `can_view_file` no lo cuentan, y la fila solo la ve quien ve el archivo. `trashed_files(p_project)`: lo que está en la papelera del proyecto (id, nombre, tipo, peso, `thumb_at`, `trashed_at`, `days_left` para los 30 días, `purged_at`, e `in_trashed_page` con `trashed_page_title` si lo usa una página que está en la papelera de páginas, también de otro proyecto: restaurarla lo saca; el título solo si la sesión ve esa página), para quien tiene editar y crear páginas sobre el proyecto entero y para el dueño y los admins con algún permiso sobre el proyecto entero. `purge_file` (solo dueño y admins con permiso sobre el proyecto, solo si está en la papelera) marca `purged_at`/`purged_by` sin borrar nada; el portero lo manda a la papelera de Drive y lo confirma con `media_purged` (`drive_trashed_at`; la puede llamar también quien edita el archivo, para cuando la subida termina después de pedirlo). Pedirlo es definitivo para la app: un archivo con `purged_at` ya no sale de la papelera aunque se vuelva a usar. `media_file` suma `trashed_at`, `purged_at` y `drive_trashed_at` sin sacar nada. Borrado automático a los 30 días armado y **apagado**: `workspace_settings.auto_purge_files` (`false`) y `files_due_for_purge(p_project)`, que no devuelve nada mientras esté apagado y nunca devuelve los que usa una página en la papelera de páginas (quedan para mandarlos a mano). Nada borra filas. `schema_version` pasa a 6. |
| `20260930190000_peso_proyectos.sql` | P.7 del roadmap (`Doc_Peso_Proyectos.md`): cuánto ocupa cada proyecto en el Drive. Solo agrega `project_sizes()` (security definer, `search_path` vacío, sin `anon`): una fila por proyecto cuya papelera de archivos ve la sesión (`private.can_see_file_trash`, calculada una vez por proyecto en un CTE materializado), también los que no tienen archivos (en cero), con `drive_bytes/files` (el número principal: en uso más lo subido de la papelera de la app), `trash_bytes/files` (la papelera de la app: el mismo conjunto que `trashed_files`), `drive_trash_bytes/files` (en la papelera de Drive, subido, con `greatest(drive_trashed_at, uploaded_at)` de hace menos de 30 días) y `pending_bytes/files` (registrado y sin subir). Cada archivo cuenta en un solo estado, en ese orden: papelera de Drive (o nada, si pasaron 30 días o nunca se subió), papelera de la app, sin subir, en uso. Suma `files.size` por `files.project_id`, sin unir con `page_files` (un uso de otro proyecto no cuenta dos veces). Solo al dueño (`workspace_role() = 'owner'`, así que no con una sesión de contraseña), una fila más con `project_id` nulo: el total de los proyectos cuya papelera no ve, sin nombres. No cambia ninguna fila; la app publicada no la llama. `schema_version` pasa a 7. |
| `20260930200000_comentarios_importados.sql` | Comentarios importados de otra herramienta (hoy, Coda; `Doc_Importar_Coda.md`, "3. Comentarios"), también de personas sin cuenta en la app. `comments` suma `imported_from` (solo `'coda'`), `imported_author` y `imported_author_email` (el nombre y el correo que da la herramienta; con ellos, `author_id` va nulo) e `imported_by` (quien importó), con restricciones que los atan. `import_comment(id, página, bloque, hilo, texto, fecha original, resuelto, origen, nombre, correo)` pide editar y crear páginas (4) en la página (`import_denied`), guarda la fecha original en `created_at` (desde 2000 y no futura: `created_invalid`) y la de la importación en `updated_at`, acepta el hilo resuelto (sin quién; en una respuesta o fuera de fecha, `resolved_invalid`), con nombre nulo lo deja a nombre de quien importa, y es idempotente por id como `add_comment`; el mismo comentario importado de nuevo por la misma persona con otro bloque pasa el hilo (y sus respuestas) a ese bloque, y otra fecha, otro autor u otra persona es `comment_conflict`. `list_comments` (se borra y se crea de nuevo: cambia lo que devuelve) y `comments_view` suman las cuatro columnas al final, y `comment_authors` suma a quien importó; quien ve la página ve el nombre y el correo importados. Un importado de afuera no lo edita nadie y lo borra quien tiene 4. La app publicada ignora las columnas nuevas y lo muestra como de una cuenta borrada. `schema_version` pasa a 8. |
| `20261001120000_proyectos_archivar_borrar.sql` | **Aplicada (v0.077)** (P.14, entrega 1; `Doc_Proyectos_Borrar.md`, secciones 1.3 y "Cómo quedó (entrega 1)"). Archivar y borrar proyectos sin borrar filas: `workspaces.archived_at`/`archived_by` y `deleted_at`/`deleted_by` (no se escriben desde la API); con el proyecto borrado todos los niveles dan 0 (`user_page_level`, `user_project_level`; el cálculo de siempre en `*_any`) y `workspaces_select` no lo lista; `can_manage_project`, `could_view_project`, `page_alive` y `file_in_deleted_project` (sus archivos entran a la papelera de archivos, y uno de otro proyecto que solo usaba no se manda a Drive); `set_project_archived`, `delete_project`, `restore_project`, `trashed_projects`, `project_delete_info`; `ensure_workspace`, `accept_invitations` y `project_sizes` ajustadas. Sube `schema_version` a 9 (`PROJECT_STATES_SCHEMA_VERSION`). |
| `20261001150000_carpetas_creador.sql` | **Aplicada** (verificada en la base el 2026-10-06; P.9, `Doc_Carpetas.md`; no sube `schema_version`). `media_file` dice también quién agregó el archivo (`created_by`): el portero deja subir adentro de una carpeta soltada en una página solo a quien la agregó (sin el dato, toma a quien la creó en Drive). La función conserva su firma y suma una clave al JSON; no cambia permisos ni datos. |
| `20261005120000_proyectos_drive.sql` | **Aplicada (v0.080)** (P.14, entrega 2; `Doc_Proyectos_Borrar.md`, secciones 3.6 y "Cómo quedó (entrega 2)"). La carpeta de un proyecto borrado en la papelera de Drive: `workspaces.drive_trash_requested_at`/`_by`, `drive_trashed_at` y `drive_missing_at`/`_by` (el estado va en el proyecto, no en cada archivo); `can_purge_project` (dueño o admin que lo maneja), `media_project`, `request_project_drive_trash`, `project_drive_trashed`, `project_drive_untrashed` (para el portero) y `project_files_purged`; `restore_project` pide traer la carpeta antes (`drive_untrash_first`) salvo `p_without_drive`, que deja una marca reversible; `trashed_projects` suma el estado de Drive y `can_purge`; `project_sizes` cuenta la carpeta mandada. Sube `schema_version` a 10 (`PROJECT_DRIVE_SCHEMA_VERSION`). |
| `20261007120000_historial.sql` | **Aplicada (2026-10-01, v0.098).** El historial de versiones (P.18, `Doc_Historial.md`): `page_history(page, after_seq, limit)` (las filas de `page_updates` con autor y hora) y `page_history_authors(page)` (los correos), solo con nivel 3 o más, sin ser invitado y fuera de la papelera (`private.check_history`); el autor y la hora ya no se leen directo de la tabla (`authenticated` lee solo las columnas del contenido). Sube `schema_version` a 11 (`HISTORY_SCHEMA_VERSION`). |
| `20261006120000_version_minima_archivos.sql` | La versión mínima de la app también frena la cola de archivos (v0.090): `register_file`, `link_page_file` y `unlink_page_file` con `p_app_version` (la misma regla que el contenido), y las de siempre, que llaman solo las versiones anteriores, dejan de andar cuando la mínima es 0.090 o más (`private.files_version_allowed`). No sube `schema_version`. Ver `Doc_Sincronizacion.md`, "La versión mínima y los archivos". |
| `20261008120000_version_minima_arbol.sql` | **Aplicada (2026-10-02, v0.099).** La versión mínima también frena el árbol y los comentarios (B.17, v0.099): la app manda su versión en el header `x-shotdocs-version` y dos políticas restrictivas (insert y update) en `pages` y `workspaces`, un trigger en `comments` y adentro `set_project_archived`, `delete_project` y `restore_project` (mismas firmas) la comparan con la mínima (`private.require_write_version`); sin header, rechazan solo con la mínima en 0.099 o más (el número real lo pone quien publica). El rechazo es un 503 `app_outdated` (`raise sqlstate 'PGRST'`), que todas las versiones reintentan. No sube `schema_version`. Ver `Doc_Sincronizacion.md`, "La versión mínima, el árbol y los comentarios". |
| `20261010120000_privacidad_borrado.sql` | **Aplicada** (verificada en la base el 2026-10-06; D14, entrega 1; `Doc_Privacidad_Borrado.md`; `schema_version` 12; el interruptor `clean_min_version` sigue nulo, apagado). Lo borrado de una página lo recibe solo quien ve su historial (`private.sees_deleted`): con el interruptor prendido, los demás bajan la **base limpia** (`page_clean_bases`, que arma y sube un editor con `push_clean_base`). Desde que se aplica, la columna `update` de `page_updates` no se lee directo desde la API y un uso sacado de un archivo deja de dar permiso a quien no ve lo borrado. Nada se borra ni se reescribe. Ver "Lo borrado y quién lo recibe (bases limpias)". |
| `20261011120000_versiones_con_nombre.sql` | **Aplicada el 2026-10-02** (v0.106; P.18, entrega 3; `Doc_Historial.md`). Las versiones con nombre: la tabla `page_versions` (un nombre, `kind = 'named'`, o la marca de una restauración, `kind = 'restore'` con `restored_from_seq`, que apunta a una fila de `page_updates` por su `seq` y guarda su `id` en `update_id`; sin contenido; `removed_at`/`removed_by` en vez de borrar), sin acceso directo desde la API (RLS sin políticas y `revoke all`). Funciones, todas con `private.check_history` (nivel 3, no invitado, ni la página ni una de arriba en la papelera): `list_page_versions(page)` (solo las vigentes cuya fila sigue teniendo ese `id`: después de restaurar una copia de seguridad, un `seq` reusado no hereda el nombre), `name_page_version(id, page, seq, label)` (id del dispositivo, idempotente; `version_conflict`, `version_named` si ya tiene nombre, `version_not_found`, `label_invalid`), `rename_page_version(id, label)` y `remove_page_version(id)` (quien lo puso o nivel 4 sobre la página; `not_allowed`; una marca de restauración, `version_not_named`), y `mark_page_restored(id, page, seq, from_seq)` (solo sobre una fila que subió quien llama). Las cuatro que escriben miran la versión mínima (`private.require_session_write_version`) antes de escribir. Sube `schema_version` a 13 (`NAMED_VERSIONS_SCHEMA_VERSION`; después de `20261010120000_privacidad_borrado.sql`, la 12). No toca `page_updates` ni las funciones de siempre. |
| `20261014120000_asistente_politica.sql` | **Aplicada** (verificada en la base el 2026-10-06; A1 del asistente, v0.118; `Doc_Asistente.md`, 7.3). `workspace_settings.assistant_policy` (`on` de fábrica, `local_only` u `off`, con su `check`): la política del dueño sobre el asistente. La app la lee con el resto de la fila y sin la columna toma `on`; nadie la escribe desde la API (se cambia desde el SQL Editor hasta la ventana de A2). En la app es una regla, no una barrera; el MCP la va a mirar dentro de sus funciones. No sube `schema_version` (la app no necesita saber si está). Fechada después de las del link público y las menciones (en otras ramas): quien publica la renumera si hace falta. |
| `20261012120000_link_publico.sql` | **Aplicada** (verificada en la base el 2026-10-06; v0.114; P.19, entregas 0 y 1; `Doc_Link_Publico.md`). El link público *Anyone with the link* con *Can view* (que comenta), sin cuenta: `public_links` (token `sdl_` + 43, buscado por su huella SHA-256; uno vivo por página; `revoked_at` en vez de borrar), `public_link_usage` y `public_link_usage_all` (cantidad y bytes por día), `private.db_guard` y `workspace_settings.link_limits` (vacío: los topes de `private.plink_limit`); `comments.plink_id`, `plink_author` y `plink_device_hash`. El visitante usa el rol `anon` con el header `x-shotdocs-link` (y `x-shotdocs-device`): `private.current_plink` lo valida en cada pedido (existe, no revocado ni vencido, y quien lo creó todavía puede compartir: `private.user_can_share_page`, la regla única que ahora llama `can_share`, que además nunca deja a un invitado) y `private.plink_page_level` da 2 solo en su página y lo de abajo, fuera de la papelera. Funciones del visitante (solo `anon`, `VOLATILE` las que cuentan): `plink_open`, `plink_tree` (columnas cerradas, el id del link en lugar del proyecto, sin cambios no devuelve ni cuenta), `plink_pull_page` (solo la base limpia de D14, nunca filas), `plink_media_files`, `plink_media_file` (el portero), `plink_list_comments` (sin correos ni ids) y `plink_add_comment` / `plink_edit_comment` / `plink_delete_comment` (con nombre; los propios por dispositivo; nunca resolver). Topes de cantidad y bytes por link, por día, de todos los links, del mes y de por vida, y la guarda del tamaño de todas las bases (350 MB) para todo lo que escribe un link. Quien comparte: `create_public_link` (pide el interruptor de D14: `clean_off`, D33; reinicia la rama), `set_public_link`, `reset_public_link`, `revoke_public_link`, `get_public_link`, `public_link_pages` y `delete_public_link_comments`. La política `thumbs_select_link` (anon, solo con el header y las miniaturas de la rama; `usage` de `private` y `execute` solo de `plink_token` y `plink_thumbs`). `remove_member` revoca los links de quien se va; `has_plain_readers` y `clean_work` cuentan los links; `list_comments` y `comments_view` suman `plink_id` y `plink_author` al final; `rls_auto_enable` sin `execute` para `anon`. Sube `schema_version` a 14 (`LINK_SCHEMA_VERSION`). |
| `20261015120000_menciones.sql` | **Aplicada** (verificada en la base el 2026-10-06; v0.120; P.21, entrega 1; `Doc_Menciones.md`). Las menciones en comentarios: la tabla `comment_mentions` (una fila por comentario y persona, con el rótulo; `removed_at` y `read_at`, nada se borra; sin acceso desde la API), la regla `private.mention_allowed` (miembro activo que ve la página; un miembro a un invitado solo si ya participa; un invitado solo a quien participa, le compartió algo o lo invitó), `mention_candidates`, `set_comment_mentions` (el conjunto entero, idempotente, descarta sin error a quien no pasa la regla, mira la versión mínima), `mentions_inbox` (sin leer contadas hasta 10, lo cambiado desde una fecha; lo que ya no se ve llega solo con `id`, `gone` y `updated_at`), `mentions_index` y `mark_mentions_read`. `list_comments` y `comments_view` (por `private.comment_mentions_json`) suman `mentions` al final y `comment_authors`, a las mencionadas. `schema_version` 15. |
| `20261016120000_menciones_e2.sql` | **Aplicada** (verificada en la base el 2026-10-06; v0.125; P.21, entrega 2, ME2; `Doc_Menciones.md`). `mention_candidates` suma las filas `has_access = false` (miembros activos que no ven la página) solo para el dueño y los admins que pueden compartirla, fuera de la papelera. `share_for_mention(página, persona)`: con esa misma condición, comparte con Comentar solo esa página (por `public.share`, con el reinicio de la privacidad de lo borrado); a quien ya la ve no le cambia nada (`{"shared": false}`); `page_in_trash`, `not_allowed`, `member_not_found`. `schema_version` 16. |
| `20261009120000_papelera_lectores.sql` | **Aplicada (2026-10-02, v0.102).** La papelera de páginas ya no se lee con Ver: `private.user_page_level` da 0 sobre una página en la papelera (o que cuelga de una) a quien tiene menos de 3 y a los invitados, y la política de lectura de `pages` (`can_view_page_row`, que con un permiso sobre el proyecto entero dejaba ver cualquier fila) aplica la misma regla. Las dos pasan a PL/pgSQL con una sola pasada por la cadena de padres (más rápidas que antes). No cambia firmas ni sube `schema_version`. Ver "La papelera de páginas y quién la ve". |
| `20261017120000_asistente_politica_ventana.sql` | **Aplicada** (verificada en la base el 2026-10-06; A2 del asistente; `Doc_Asistente.md`, 7.3; no sube `schema_version`). `set_assistant_policy(p_policy)`: la única puerta para cambiar `workspace_settings.assistant_policy`, solo para el dueño y los admins (los demás reciben `not_allowed`; un valor que no es `on`, `local_only` u `off`, `invalid_policy`). Toca solo esa columna. |
| `20261019120000_compactar_leer.sql` | **Aplicada** (verificada en la base el 2026-10-06; `Doc_Compactar.md`, entrega 1; `schema_version` 17; los snapshots quedan **apagados**: `snapshot_min_version` nulo). La tabla `page_snapshots`, el estado por página (`pages.snapshot_seq` y `content_epoch`, y `page_compaction`), `pull_page_content` y las funciones de quien compacta. Ninguna fila de `page_updates` se borra ni se modifica. Ver "Compactar: los snapshots". |
| `20261020120000_compactar_crear.sql` | **Aplicada** (verificada en la base el 2026-10-06; `Doc_Compactar.md`, entrega 2, v0.133; no sube `schema_version`). `invalidate_page_snapshot` pide ver lo borrado (`private.sees_deleted`), como las demás funciones de compactar: un invitado con Editar ya no invalida una cadena. No toca datos ni tablas. |
| `20261023120000_clave_sincronizada.sql` | **Aplicada** (verificada en la base el 2026-10-06; `Doc_Clave_Sincronizada.md`, entrega S1; no sube `schema_version`). La tabla `assistant_key_sync`: una fila por persona con la clave del asistente cifrada en el dispositivo. La lee, la crea, la cambia y la borra solo ella, con una sesión de la app; `generation` la sube un trigger. Fuera de Realtime. Ver "La clave del asistente sincronizada". |
| `20261025120000_compactar_prender.sql` | **Aplicada** (verificada en la base el 2026-10-06; `Doc_Compactar.md`, entrega 3; no sube `schema_version`; Compactar sigue **apagado**). `pull_page_content` sin versión deja de servir snapshots (solo filas con la época); la que lleva la versión de la app los sirve con su huella (`sha256`) a una versión permitida, y `pull_page_snapshot_checked` le da la base con su huella a quien compacta. No toca datos ni tablas. |
| `20261026120000_comentarios_archivo.sql` | **Aplicada** (verificada en la base el 2026-10-06; P.22, entrega 3; `Doc_Exportar.md`; `schema_version` 18). `comments.imported_from` acepta `'shotdocs'` además de `'coda'`: los comentarios que vuelven de un archivo exportado entran con `import_comment`. La función, los permisos y las vistas no cambian. Ver "Comentarios que vuelven de un archivo exportado". |
| `20261027120000_mcp_plan_b.sql` | **Aplicada** (verificada en la base el 2026-10-06; paso 2 del MCP, `Doc_Asistente.md`, "Pasos reales"; no sube `schema_version`). El token de un asistente (con `client_id`) solo llega a `/rpc/mcp_*`: `private.mcp_pre_request()` conectada como `pgrst.db_pre_request` del rol `authenticator`, las cuatro políticas de Storage de `authenticated` con `client_id is null` y `public.mcp_ping()`. Ver "El MCP: plan B". |
| `20261028120000_link_editar.sql` | **Aplicada** (verificada en la base el 2026-10-06; P.19, entrega 2a, v0.151; `Doc_Link_Publico.md`; `schema_version` 19; el interruptor `link_edit_min_version` está en 0.151). El link público con *Can edit*: lo que escribe un visitante va a una sala de espera (`public_link_updates`, con topes por bytes) y el dispositivo de un editor lo admite a `page_updates` o lo aparta con su motivo (`link_admit`). Nada se borra. Ver "Link público, entrega 2a: *Can edit*". |
| `20261029120000_link_apartado.sql` | **Aplicada** (verificada en la base el 2026-10-06; P.19, entrega 2c; `Doc_Link_Publico.md`, "Cómo quedó la 2c"; `schema_version` 20). `public_link_aside()`: lo apartado de los links en las páginas que quien pregunta ve con lo borrado (para Share, el historial y el ícono del árbol), sin bytes. El orden de la admisión pasa a ser por página, link y dispositivo: una fila que nadie decide ya no traba a los demás visitantes. Ver "Link público, entrega 2c: lo apartado a la vista". |
| `20261030120000_link_archivos.sql` | **Aplicada (v0.164)** (P.19, entrega 2b; `Doc_Link_Publico.md`, "Cómo quedó la 2b"). Un link *Can edit* sube fotos, videos y archivos al Drive del dueño: `files.plink_id`, `plink_register_file` (con los topes de E2.5, nunca un id ajeno, sin carpetas), `plink_set_file_drive`, `plink_set_file_thumb`, la política `thumbs_insert_link`, `plink_media_file` con `mine` y `project_mark`, `link_media_allowed` con lo registrado, `public_link_json` con `files` y `public_link_files` (la lista de *Share*). Sube `schema_version` a 21 (`LINK_FILES_SCHEMA_VERSION`). Detalle en la sección "Link público, entrega 2b". |
| `20261031120000_access_requests.sql` | **Aplicada** (v0.166) (P.30, entrega 2; `Doc_Links_PDF.md`, "Cómo quedó la entrega 2"). *Request access*: la tabla `access_requests` (RLS sin políticas y `revoke all`: solo la tocan las funciones), `request_access` (miembro con sesión permitida; `sent` exista o no el archivo, `has_access`, `rate_limited` con 20 filas nuevas por día), `access_requests_pending` (los de 30 días que quien llama puede decidir, con solo sus páginas) y `decide_access_request` (aceptar explícito, LF20; `share()` solo si sube, LF11). Sube `schema_version` a 22 (`ACCESS_REQUESTS_SCHEMA_VERSION`). Detalle en la sección "Pedidos de acceso a un archivo". |
| `20261101120000_proyectos_purgar.sql` | **Aplicada** (v0.167) (P.14, entrega 3, *Delete forever*; `Doc_Proyectos_Borrar.md`, "Cómo quedó (entrega 3)"). Borrar un proyecto para siempre es una marca, no un borrado: `workspaces.purged_at` y `purged_by` (con `check`: solo un proyecto borrado; no se escriben desde la API) y `purge_project(p)` (security definer): solo dueño y admins que manejan el proyecto (`can_purge_project`), recién a los 30 días de borrado (`project_trash_not_due`), con la carpeta del proyecto ya en la papelera de Drive si tenía archivos subidos (`drive_trash_first`) y con la versión mínima; marca sus archivos subidos como mandados a la papelera de Drive (`project_files_purged`). `restore_project`, `request_project_drive_trash` y `project_drive_untrashed` rechazan uno así (`project_purged`), `trashed_projects` lo deja afuera (misma firma), `media_project` suma `purged_at`, y un archivo de otro proyecto que solo usaban sus páginas deja de estar frenado (`file_in_deleted_project`, `trashed_files`, `files_due_for_purge`). Ninguna fila se borra. Sube `schema_version` a 23 (`PROJECT_PURGE_SCHEMA_VERSION`); va después de la 22. |
| `20261102120000_access_requests_paginas.sql` | **Aplicada** (v0.169) (P.30, entrega 3; `Doc_Links_PDF.md`, "Cómo quedó la entrega 3"). *Request access* también para una página: `access_requests` suma `target_page_id` (sin clave foránea), `file_id` deja de ser obligatorio, `check` `access_requests_target` (uno de los dos) e índice único parcial por persona y página; `request_page_access(página)` con las reglas y el tope de `request_access` (compartido); `access_requests_pending()` se crea de nuevo con `target_page_id` al final y los pedidos de páginas que quien llama puede compartir; `decide_access_request` (misma firma) da el permiso solo sobre la página pedida. `request_access` no cambia. Sube `schema_version` a 24 (`ACCESS_REQUESTS_PAGES_SCHEMA_VERSION`); va después de la 23. Detalle en "Pedidos de acceso a una página". |
| `20261103120000_purgados_peso_link_total.sql` | **Aplicada** (v0.171) (restos de P.14 y P.30; `Doc_Proyectos_Borrar.md`, "Restos de la auditoría de la entrega 3", y `Doc_Link_Publico.md`, "El total exacto"). `project_sizes` (misma firma) deja de sumar lo nunca subido de un proyecto borrado para siempre (`purged_at`); lo mandado a la papelera de Drive cuenta ahí sus 30 días, como siempre. `public_link_files` se crea de nuevo con `total` al final (`count(*) over ()`, antes del `limit 500`): cuántos archivos registraron los links de la página; lista, orden y permisos iguales. Sube `schema_version` a 25; va después de la 24. Detalle en "El peso de lo purgado y el total de los links". |
| `20261104120000_ajustes_fusionar.sql` | **Aplicada** con la v0.214 (2026-10-06) (`Doc_Plantillas.md`, sección 8). Los ajustes de una página se fusionan por clave: `patch_page_settings(página, poner jsonb, sacar text[])` hace `settings = (settings || poner) - sacar` sobre lo que la fila tenga y devuelve cómo quedó, o `null` si no tocó ninguna fila. **No es `security definer`**: corre con los permisos de quien llama, así que el `update` de adentro pasa por las mismas políticas (editar: nivel 3), el mismo privilegio de columna, los mismos triggers y la misma política de la versión mínima que el `update` directo; no da ningún permiso nuevo ni toca otra columna. Lo que no es un objeto, `settings_invalid` (22023); el tope de 2000 caracteres vale para el resultado. Solo `authenticated` la ejecuta. No cambia tablas ni políticas y las versiones anteriores siguen subiendo el objeto entero por la tabla. No sube `schema_version` (la app prueba la función y, sin ella, sube el objeto entero). |
| `20261105120000_versiones_renombrar_rastro.sql` | **Aplicada** con la v0.214 (2026-10-06) (`Doc_Historial.md`, "Lo que quedó de las entregas", O3). Renombrar una versión con nombre deja el nombre anterior: la tabla `page_version_labels` (la versión, el nombre que tenía, `replaced_at` y `replaced_by`; sin acceso desde la API: RLS sin políticas y `revoke all`) y el trigger `page_versions_keep_label` (`after update of label`, solo si el nombre cambia), con `private.page_versions_keep_label()` (`security definer`, sin `execute` para nadie). `rename_page_version` no cambia (misma firma, mismo cuerpo, mismo resultado): la versión conserva su id y su dueño. Sacar el nombre y las marcas de restauración no dejan fila. No sube `schema_version` (la app no lo usa). |
| `20261106120000_version_minima_equipo.sql` | **Aplicada** con la v0.214 (2026-10-06) (B.17; `Doc_Sincronizacion.md`, "La versión mínima, el equipo y los permisos"). La versión mínima también frena compartir e invitar: seis triggers (`after insert` y `after update … when (old.* is distinct from new.*)`) en `grants`, `members` e `invitations`, con `private.team_write_version()`, que llama a `private.require_session_write_version()` (la regla del árbol y los comentarios: solo sesiones de la app, 503 `app_outdated`). Alcanza a `share`, `unshare`, `create_invitation`, `revoke_invitation`, `accept_invitations`, `set_member_role`, `remove_member`, `decide_access_request` y `share_for_mention` sin cambiar ninguna; corre después de sus permisos y solo cuando una fila se crea o cambia de verdad, y el rechazo deshace todo el pedido. La consola, la clave de servicio y los hooks de login no se frenan. No frena `purge_file` (lo llama el portero, sin la versión de la app). No da ningún permiso nuevo y no sube `schema_version`. |
| `20261107120000_link_paginas_quien_comparte.sql` | **Aplicada** con la v0.218 (2026-10-06) (`Doc_Link_Publico.md`, "La lista de páginas con link, solo para quien comparte"). `public_link_pages()` se crea de nuevo: lista solo las páginas con link vivo que la sesión **puede compartir** (`private.can_share`, la regla de `get_public_link`; antes, las que veía) y suma al final `level`, `created_by_name` y `alive` (lo que dice el ícono del árbol; nunca el token). Quien ve la página sin compartirla deja de recibir su fila; `anon` sigue sin ejecutarla. La app publicada lee solo `page_id` y recibe las páginas que ya terminaba mostrando. No sube `schema_version` (la app reconoce las columnas en la respuesta). |
| `20261108120000_papelera_archivos_todos.sql` | **Aplicada** con la v0.218 (2026-10-06) (`Doc_Proyectos_Borrar.md`, "Cómo quedó: una sola papelera"). `trashed_files_all()` (`security definer`, `stable`, `search_path` vacío, sin `anon`): la papelera de archivos de todos los proyectos en un pedido. De cada proyecto sin borrar que pasa `private.can_see_file_trash` devuelve las filas de `trashed_files(proyecto)` (la llama: dan siempre lo mismo) con `project_id` adelante; de uno que ve y está vacío, una fila con solo el proyecto (`id` nulo); de los que no ve, nada. No cambia nada de lo que existe ni da permisos nuevos. No sube `schema_version` (la app la prueba y, sin ella, pide por proyecto). |
| `20261109120000_version_minima_papelera_archivos.sql` | **Aplicada** con la v0.218 (2026-10-06) (B.17; `Doc_Sincronizacion.md`, "La versión mínima y la papelera de archivos"). La versión mínima también frena `purge_file` (lo llama el portero, que desde esta versión le pasa en el header `x-shotdocs-version` la versión que le dijo la app): `private.require_file_trash_version()` rechaza con el 503 `app_outdated` un header menor que la mínima o ilegible, y **sin header deja pasar como antes salvo con una mínima de 0.218 o más** (la primera versión que lo manda; quien publica con otro número lo pone ahí, en la prueba SQL y en `TRASH_VERSION_SINCE`). `purge_file` conserva firma, resultado, errores y permisos; la regla corre después de ellos y solo si va a marcar; `media_purged` no se frena. No sube `schema_version`. |
| `20261110120000_papelera_archivos_por_clave.sql` | **Aplicada** con la v0.221 (2026-10-06) (`Doc_Proyectos_Borrar.md`, "La papelera de archivos, de a páginas por clave"). `trashed_files_page(p_project, p_after_project, p_after_trashed_at, p_after_id, p_limit)` (`security definer`, `stable`, `search_path` vacío, sin `anon`): la papelera de archivos pedida desde la última fila recibida, hasta 1000 filas por pedido, con las filas de `trashed_files_all()` y una fila sin proyecto cuando no queda nada. Con `p_project`, la de un proyecto. El cuerpo de `trashed_files` pasa a `private.trashed_files_rows` (sin permisos; no la ejecuta `anon` ni `authenticated`) y `trashed_files` la llama: misma firma, resultado, orden, errores y permisos, igual que `trashed_files_all()`. Ningún permiso nuevo. No sube `schema_version` (la app la prueba y, sin ella, pide como antes). |
| `20261111120000_link_paginas_sin_recorrer_todo.sql` | **Aplicada** con la v0.221 (2026-10-06) (`Doc_Link_Publico.md`, "La lista de páginas con link, sin recorrer todos los links"). `public_link_pages()` con el mismo resultado para cada sesión y menos trabajo: nada de entrada sin rol o para un invitado, solo los proyectos propios para quien no es dueño ni admin, y el permiso mirado una vez por proyecto (la página, solo cuando el proyecto no alcanza). Misma firma, columnas y permisos. No sube `schema_version`. |
| `20261112120000_link_nombre_sin_rotulo.sql` | **Aplicada** con la v0.221 (2026-10-06) (`Doc_Link_Publico.md`, "El nombre del visitante sin el rótulo, también en la base"). `private.plink_author_name` saca «(via link)» del nombre del visitante; la usan `plink_add_comment` y `plink_push_page_update`, que se crean de nuevo con ese único cambio. **Limpia, no rechaza** (solo el rótulo queda `-`): nada que antes se aceptara se rechaza. Misma firma, errores y permisos (`anon` con el token del link). `import_comment` no se toca. No sube `schema_version`. |
| `20261113120000_link_rotulo_comentarios.sql` | **Aplicada** con la v0.222 (2026-10-07) (`Doc_Link_Publico.md`, "De qué link vino cada comentario (v0.222)"). Función nueva `public_link_labels(p_ids uuid[])` (`stable`, `security definer`, solo `authenticated`): de cada link pedido por su id, `id`, `level`, `created_by_name`, `revoked`, `expired` y `alive`, **solo si la sesión puede compartir su página raíz** (`private.can_share`, la regla de `get_public_link`); de los demás, y de los que no existen, no hay fila ni error. El permiso se mira una vez por proyecto (como `public_link_pages()`): quien no comparte nada en un proyecto no hace mirar ninguna página, así que un link ajeno cuesta casi lo mismo que uno que no existe (menos de ~1,2 ms de diferencia con 200 ids). Nunca el token ni la página. Hasta 200 ids (`ids_invalid`, `22023`). Nada de lo que existe cambia. No sube `schema_version`. |
| `20261114120000_link_no_entro_por_clave.sql` | **Aplicada** con la v0.226 (2026-10-07) (`Doc_Link_Publico.md`, "Las listas del link, enteras (v0.226)"). Función nueva `public_link_updates_page(p_page_id, p_after, p_limit)` (`stable`, `security definer`, `search_path` vacío, solo `authenticated`): lo que no entró de un link en una página (apartado, retenido, esperando), con las filas, los valores y el orden de `public_link_updates_of`, pedido desde la última fila recibida (`p_after`, el `n` de llegada), hasta 1000 por pedido (500 si no se dice), con dos columnas más: `n` y `total` (cuántas quedaban desde `p_after`, contadas antes del límite). La misma regla de permisos (`private.sees_deleted` de la página; si no, `page_not_found`). `public_link_updates_of` no se toca (sigue cortando en 500). Ningún permiso nuevo. No sube `schema_version` (la app la prueba y, sin ella, pide como antes). |
| `20261115120000_comentario_edicion_base.sql` | **Aplicada** con la v0.227 (2026-10-07) (`Doc_Sincronizacion.md`, "Dos ediciones del mismo comentario"). Segunda firma `edit_comment(p_id uuid, p_body text, p_base text)` (devuelve `jsonb`; `security definer`, `search_path` vacío, solo `authenticated`: los atributos y los permisos de la de dos argumentos). Cambia el texto de un comentario propio **solo si el que tiene la base es `p_base`**, el texto que el dispositivo tenía cuando la persona empezó a editar; si ya es otro, no escribe y contesta `{"conflict": true, "body", "edited_at"}`. El mismo texto da bien sin escribir (el reintento), antes de mirar el permiso. Los rechazos de siempre (`comment_not_found`, `not_allowed`, `comment_denied`, `comment_deleted`) van antes de la comparación: a quien no puede editar el comentario la respuesta no le dice nada del texto. `base_invalid` (`22023`) con la base nula. **La firma de dos argumentos no se toca**: PostgREST elige por los nombres de los argumentos del pedido, y una app publicada sigue guardando lo que llega. No sube `schema_version`: la app nueva cae a la de dos argumentos con `PGRST202`. Prueba: `supabase/tests/comentario_edicion_base_permisos.sql`. |
| `20261117120000_proyecto_color.sql` | **Aplicada** con la v0.320 (2026-11-05). El color de cada proyecto (`Doc_Navegacion.md`, «Color del proyecto», D841): `workspaces.color` (`#rrggbb` en minúsculas o `null`, con el check `workspaces_color_hex`) y `grant update (color)` a `authenticated` (la política `workspaces_update` de nivel 4 de siempre decide qué fila). Sube `schema_version` a 27. Prueba: `supabase/tests/proyecto_color_permisos.sql`. |
| `20261118120000_compartir_escenas.sql` | **Aplicada** con la v0.323 (2026-11-06). *Share scenes* (`Doc_Compartir_Escenas.md`, D843): cuatro funciones nuevas (`security definer`, `search_path` vacío, `revoke` a `public` y `anon`, solo `authenticated`) y un trigger. `project_page_shares(p_project)`: quién tiene qué en el proyecto (permisos vivos de miembros activos sobre el proyecto o sobre páginas de él, las de la papelera con `in_trash`, y las páginas vivas o el proyecto de invitaciones vivas), solo para dueño o admin del workspace que además puede compartir el proyecto (`not_allowed`). `set_page_shares(p_project, p_email, p_add, p_remove, p_level)`, todo o nada: dueño o admin que puede compartir el proyecto; `clean_off` sin el interruptor de la privacidad de lo borrado; nivel `view` o `comment` (`level_invalid`); correo (`email_invalid`); hasta 200 páginas por llamada sin repetidas ni nulos ni en las dos listas (`too_many_pages`, `pages_invalid`); cada página existe, es del proyecto y quien llama la puede compartir, y si se agrega además está viva y tiene la marca de escena (si no, un único `page_invalid` que no dice cuál); sacar anda en la papelera; nada adentro de lo que se agrega marcado como escena, locación, día, decorado o carpeta que los guarda, ni lo que se agrega es una carpeta de entidades (`scene_contains_entities`). El candado por correo de `create_invitation` va antes de decidir. A un miembro activo: con una invitación viva para su correo, `invitation_exists`; agregar es un upsert propio solo si sube el nivel y que no baja la fila en una carrera (como `accept_invitations`), con `clean_reset`; sacar revoca solo un Ver o Comentar sobre esa misma página. A alguien que no es miembro, `create_invitation` de invitado (solo agregar: `invitation_remove`; la invitación viva de otra persona, `invitation_exists`; con otro rol, `invitation_role`; hasta 200 permisos por invitación). Devuelve `{"result": "member"|"invited", "pages": n}`. `pages_with_outside_readers(p_project)`: las páginas vivas del proyecto con un permiso de un invitado o de Ver o Comentar, o una invitación viva de ese tipo, y cuántos; para quien puede compartir el proyecto y no es invitado (la marca del árbol). `page_has_outside_readers(p_page)`: sí o no, para quien puede editar la página y no es invitado (a los demás, siempre no): si ella o una de arriba la ven de afuera. Trigger `pages_scene_share_guard` (antes de insertar y de cambiar `parent_id` o `settings`): al mover, `moved_into_shared_scene` si la escena compartida más cercana del destino (`nearest_shared_scene`: con la marca de escena y un permiso o una invitación de afuera) no es la del origen, sea lo que sea lo que se mueve (adentro de la misma o sacar, sí); `entity_in_shared_scene` si se crea o se marca adentro de una escena que ven personas de afuera una página marcada como escena, locación, día o decorado, o una carpeta de entidades (`holds` de texto no vacío o `dayReports`; lo que ya estaba se puede seguir cambiando); y la escena compartida no deja de ser escena ni pasa a carpeta, y una página que ven de afuera no pasa a escena con entidades adentro. No toca `share`, `create_invitation` ni la RLS. Sube `schema_version` a 28. Prueba: `supabase/tests/compartir_escenas_permisos.sql`. |
| `20261119120000_pedir_escena.sql` | **Aplicada** con la v0.324 (2026-11-06). Pedir una escena desde su link (`Doc_Compartir_Escenas.md`, B-2, D847): dos tablas nuevas, `scene_access_requests` (el pedido: el proyecto por id o por texto normalizado, la escena como vino, el estado y lo decidido) y `scene_access_calls` (el tope: una fila por persona), las dos con RLS sin políticas y `revoke all`. Tres funciones (`security definer`, `search_path` vacío, `revoke` a `public` y `anon`, solo `authenticated`): `request_scene_access(p_project, p_project_text, p_scene)` para cualquier miembro vivo con sesión permitida (también un invitado), que **nunca resuelve nada al pedir** y responde siempre `sent` (o `not_member`, `target_invalid` con lo mal formado, `rate_limited`): guarda el pedido sin repetirlo (persona, proyecto o texto, escena) y el tope cuenta **todas las llamadas**, 20 cada 24 horas por persona; un rechazo de hace menos de un día deja el pedido nuevo en `void`; nada de lo que decide quien decide cambia la respuesta (sin tope de abiertos al pedir), y al pedir se borran las propias creadas hace más de 30 días, en cualquier estado. `scene_access_requests_pending()`: solo dueño o admin del workspace; resuelve el texto al leer solo entre los proyectos sin borrar que quien mira puede compartir (`can_share`, antes de comparar el nombre entero; el nombre entero gana a la primera palabra, como `projectMatches`), de cada persona solo sus 20 pendientes más nuevos, y da una fila por proyecto con el texto del link y si salió por la primera palabra (`project_text`, `exact`), sin los de quien ya ve ese proyecto entero, de alguien sacado, los propios ni los de más de 30 días. `decide_scene_access_request(p_id, p_accept, p_project, p_page, p_level)`: dueño o admin que puede compartir un proyecto de los del pedido (si no, `request_not_found`, lo mismo que «no existe» o «ya decidido»); rechazar es explícito; dar acceso llama a `set_page_shares` con esa sola página (interruptor de lo borrado, `view`/`comment`, escena marcada y viva del proyecto, nada adentro, candado por correo, nunca baja) y a alguien sacado le da `member_not_found`. Piezas de adentro: `project_text_key`, `project_text_code`, `scene_request_projects`. Sube `schema_version` a 29. Prueba: `supabase/tests/pedir_escena_permisos.sql` (la versión de la auditoría corrió contra la base real en una transacción que se deshace; la de sus correcciones, todavía no). |

**Estado al 2026-10-07 (consultado en la base):** los 55 archivos de `supabase/migrations/` están aplicados (los 54 anteriores y el de la v0.227,
`20261115120000`, aplicado antes del push). No hay ninguna pendiente ni ninguna aplicada sin archivo. **Aplicada no es lo mismo que prendida:** varias funciones
tienen el esquema en la base y el interruptor apagado. `workspace_settings` hoy: `min_app_version` 0.227 (subida al publicar la v0.227),
`schema_version` 25, `clean_min_version` nulo (la privacidad de lo borrado, D14, apagada), `snapshot_min_version`
nulo (Compactar apagado), `link_edit_min_version` 0.151, `auto_purge_files` falso, `assistant_policy` `on` y
`link_limits` `{}`.

Reglas del esquema:

- Nada se borra desde la API: ni páginas (se mandan a la papelera con `deleted_at`) ni updates de
  contenido ni archivos ni comentarios (borrar un comentario lo marca con `deleted_at`). Dejar de usar un
  archivo marca su uso (`page_files.removed_at`), y mandarlo a la papelera de Drive deja la fila con
  `purged_at` y `drive_trashed_at`.
- Supabase Storage (`page-files`) guarda solo las imágenes pegadas en las páginas: JPEG, PNG, GIF, WebP,
  AVIF y HEIC/HEIF de hasta 25 MB, sin SVG. Los originales de fotos y videos van al Drive del dueño por el
  portero (`Doc_Portero.md`).
- `members`, `grants` e `invitations` se leen desde la API pero se escriben solo con las funciones del equipo
  (`create_invitation`, `revoke_invitation`, `accept_invitations`, `set_member_role`, `remove_member`,
  `share`, `unshare`). Tampoco se borran filas: un permiso o una invitación que dejan de valer quedan con
  `revoked_at`. Desde `20261106120000_version_minima_equipo.sql`, un trigger en cada una rechaza la escritura de una
  app más vieja que la mínima: una función nueva que las escriba no tiene que acordarse de nada.
- `pages.settings` se cambia por clave con `patch_page_settings` (desde `20261104120000_ajustes_fusionar.sql`), que
  corre con los permisos de quien llama; el `update` directo de la columna sigue andando (lo usan las versiones
  anteriores y los cambios que rehacen la fila entera).
- `comments` se escribe solo con `add_comment`, `edit_comment`, `delete_comment` y `resolve_thread`, y se lee
  sin la columna `body` (pedirla, o `*`, da error): la app lee los comentarios con `list_comments`, que da el
  texto salvo en los borrados (`comments_view` da lo mismo, más lento, y queda para compatibilidad).
- `page_updates` solo se escribe con `push_page_update()`. Cada update tiene un `seq` correlativo por
  página, asignado con la fila de la página bloqueada: bajar "lo posterior a `seq` N" nunca se saltea nada.
- Las funciones auxiliares de permisos viven en el esquema `private`, que la API no expone.
- Cada migración que crea una tabla hace `revoke all` sobre ella y da solo los permisos que hacen falta.
- `workspace_settings` se cambia solo desde el SQL Editor (o la Management API), nunca desde la app:
  `update public.workspace_settings set min_app_version = 0.021;` pide esa versión o más para subir
  contenido y, desde la migración de v0.090, para registrar archivos y mandar sus usos (las versiones anteriores
  a 0.090 quedan frenadas solo con una mínima de 0.090 o más); desde las de v0.099 y v0.214, también para el árbol,
  los comentarios, compartir e invitar; desde la de v0.218, para mandar archivos a la papelera de Drive (una app que no
  le dice su versión al portero queda frenada solo con una mínima de 0.218 o más, y el portero tiene que ser el de esa
  versión); `set generation = …` después de restaurar una copia (lo hace el script de restauración);
  `set media_url = 'https://…'` cuando se publica el portero; `set auto_purge_files = true` prende el borrado
  automático de la papelera de archivos a los 30 días (apagado hasta que Lega lo confirme; ver el paso 11 de
  `Plan_Workspaces.md`).

### La papelera de páginas y quién la ve

Una página en la papelera, o que cuelga de una que está, la ven **solo quienes pueden editarla (nivel 3 o 4) sin ser
invitados**, el dueño del proyecto incluido: así la encuentran en la Papelera (restaurar sigue pidiendo 4). Ver,
Comentar y los invitados (con cualquier nivel) no reciben nada de ella por ningún camino: la fila de `pages`, el
contenido, los comentarios, los archivos que solo usa ella, las miniaturas ni el portero. Restaurarla devuelve todo
(no se toca ningún permiso). Decisión del 2026-10-02 (migración `20261009120000_papelera_lectores.sql`); antes la
regla miraba solo si el proyecto estaba borrado y un cliente bajaba, por ejemplo, una nota interna que se mandó a la
papelera antes de compartirle la rama.

- **En la app:** la página sale del árbol del lector en la próxima sincronización, como cuando le sacan un permiso,
  sin errores. Lo que tenía sin subir no se pierde en silencio: un comentario queda rechazado con su texto
  (*The page is not on the server, or you can no longer see it.*) y el contenido de una invitada con Editar queda
  rechazado en el dispositivo (se puede bajar como archivo); restaurada la página, "reintentar" los sube
  (`src/sync/trashReaders.test.ts`).
- **Mandar a la papelera** sigue pidiendo 4, también a una invitada, que después deja de verla y no la puede
  restaurar (lo hace el dueño o quien edita y crea sin ser invitado).
- **Lo que no cubre:** lo que el dispositivo del lector ya había bajado sigue en su IndexedDB (la app no lo
  muestra: la búsqueda y la barra miran el árbol); un pase del portero ya entregado sirve hasta que vence (8 horas,
  igual que al sacar un permiso); el nombre del proyecto se sigue viendo; quien subió un archivo lo sigue viendo
  mientras pueda editar alguna página del proyecto.
- **Rendimiento** (base real, en una transacción deshecha, `explain analyze`, tres corridas): leer las 735 filas
  del árbol como dueño pasó de ~395 ms a ~107 ms; 700 filas de un proyecto como lector con Ver, de ~490 ms a
  ~125 ms; los comentarios de un proyecto como lector, de ~53 ms a ~14 ms; `page_level` de una hoja a 60 niveles,
  2 ms igual. La regla nueva necesita mirar los padres en cada fila, pero las dos funciones pasaron de SQL a
  PL/pgSQL (Postgres 17 vuelve a planificar en cada llamada una función SQL que no se puede expandir; PL/pgSQL guarda
  el plan en la sesión) y juntan permisos y papelera en una sola consulta.

### Lo borrado y quién lo recibe (bases limpias)

Migración `20261010120000_privacidad_borrado.sql` (aplicada el 2026-10-02, interruptor apagado; diseño y cómo quedó en `Doc_Privacidad_Borrado.md`).
Recibe lo borrado de una página quien ve su historial (`private.sees_deleted`: nivel 3 o más y no invitado). Con el
interruptor `workspace_settings.clean_min_version` prendido, a los demás (Ver, Comentar, invitados) `pull_page_updates`
les da solo la **base limpia** vigente (`page_clean_bases`, una por página, la arma y sube un editor con
`push_clean_base`; `clean_work` dice cuáles), o nada si no hay; apagado (`null`, como queda la migración), todos bajan
filas como siempre. `share`, `create_invitation` (con Ver, Comentar o a un invitado) y mover una página a una rama con
lectores ponen `clean_reset_seq = update_seq`: una base de antes no se sirve ni se acepta.

Valen desde que se aplica, con el interruptor apagado: la columna `update` de `page_updates` no se lee directo desde la
API (nadie: la app baja por funciones); un uso sacado de un archivo (`page_files.removed_at`) no da permiso a quien no
ve lo borrado de esa página (`can_view_file`, `file_level`, la política de `page_files`, y con ellas `files`, `thumbs`
y el portero); la papelera de archivos (`trashed_files`) no responde a invitados.

- **Prenderlo:** el script de restaurar del repo de copias tiene que vaciar `page_clean_bases` y dejar `clean_seq` en
  0 y `clean_reset_seq` en el `update_seq` restaurado; `min_app_version` en la versión que trae las bases; copia de
  seguridad; y `update public.workspace_settings set clean_min_version = <esa versión> where id`. El `check`
  `workspace_settings_clean_min_le_min_app` no deja prenderlo por encima de `min_app_version` (ni sin ella), ni bajar la
  mínima por debajo de él.
- **`clean_work`** junta solo páginas vivas de proyectos vivos alcanzadas por un permiso de lector, de los proyectos
  donde la sesión edita algo, y mira cada una (`sees_deleted`, `has_plain_readers`) antes de contarla en las 50.
- **Apagarlo** (`clean_min_version = null`) vuelve a servir filas a todos. No se borra nada en ningún sentido: las
  bases son copias derivadas.
- **Pruebas:** `supabase/tests/privacidad_borrado_permisos.sql` (corrida en `begin … rollback`).

### Comentarios que vuelven de un archivo exportado

Migración `20261026120000_comentarios_archivo.sql` (entrega 3 de `Doc_Exportar.md`; **aplicada**, verificada en la base el 2026-10-06; `schema_version`
18): `comments.imported_from` acepta `'shotdocs'` además de `'coda'` (la restricción, que se había creado sin nombre, se
reemplaza por `comments_imported_from`). La función, los permisos y las vistas no cambian. La app importa los comentarios
de un zip solo con la base en la 18 o más (`ARCHIVE_COMMENTS_SCHEMA_VERSION`); con una anterior los deja para seguir la
importación. Prueba: el bloque de `'shotdocs'` en `supabase/tests/comentarios_importados_permisos.sql` (se deshace solo).

### Link público, entrega 2a: *Can edit*

Migración `20261028120000_link_editar.sql` (`Doc_Link_Publico.md`, entrega 2a; **aplicada** con v0.151, `schema_version` 19; el interruptor `link_edit_min_version` está en 0.151).
La migración lo deja **apagado** (`workspace_settings.link_edit_min_version` nulo): *Can edit* no se elige (`edit_off`),
el visitante no escribe (`app_outdated`) y `plink_open` le da *Can view*. No toca `pull_page_updates`,
`pull_page_content`, `push_page_update`, `push_clean_base` ni compactar.

- **La sala** `public_link_updates` (sin políticas ni permisos): lo que escribe un link espera ahí con su autor, la
  huella del dispositivo y la versión. Nunca va directo a `page_updates`. Nada se borra: al admitir, los bytes se
  **mueven** a `page_updates` (`update` nulo en la sala); lo apartado y lo retenido guardan sus bytes.
- **El visitante** (`anon`, `VOLATILE`): `plink_push_page_update` (el nivel 3 de la rama, idempotente antes de cualquier
  tope, la versión con el interruptor, el nombre, 1 MB por subida, la guarda de la base, 20 MB esperando por link, 100 MB
  de por vida y los del día) y `plink_push_status` (cuenta como un pase). `plink_open` da el nivel que la versión puede
  usar (`level`) y el del link (`link_level`).
- **La admisión** (`authenticated`, quien ve lo borrado con la versión de los dos interruptores): `link_admit_pages`
  (sin bytes, filtra el permiso y el link por página y link antes del tope de 50), `link_admit_work` (los bytes solo de
  las páginas pedidas, hasta 20 y unos 4 MB) y `link_admit` (en orden; la fila de la página bloqueada; vuelve a mirar
  cada archivo; corta en la primera retenida y en la primera que decide distinto de lo pedido). Las filas admitidas van
  con `created_by` nulo, `plink_id`, `plink_author` y `plink_update_id`; `page_history` suma `plink_author` al final.
- **Lo que no entró:** `public_link_updates_of` (apartado, retenido, esperando) y `public_link_update_bytes`, solo para
  quien ve lo borrado. Revocar, *Reset* y `remove_member` apartan lo que esperaba (`link_revoked`); vencer, la
  papelera, la página afuera o *Can view* lo retienen (puede volver).
- **Quien comparte:** `create_public_link` y `set_public_link` aceptan `edit` con el interruptor (`public_link_level_ok`);
  `set_public_link` reinicia la rama al revivir un link vencido; `get_public_link` suma `edit_on` y `public_link_json`
  los números (`edits`) y el tope de subidas.
- **Prenderlo** (con la barrera de error de `PageEditor` publicada, R4): `update public.workspace_settings set
  link_edit_min_version = <versión> where id;` (con el de D14 prendido).
- **Pruebas:** `supabase/tests/link_editar_permisos.sql` (corrida en `begin … rollback`).

### Link público, entrega 2c: lo apartado a la vista

Migración `20261029120000_link_apartado.sql` (`Doc_Link_Publico.md`, "Cómo quedó la 2c"; **aplicada**, verificada en la base el 2026-10-06;
`schema_version` 20). Compatible con la versión publicada: las tres funciones de la admisión conservan nombre,
argumentos y respuesta.

- **`public_link_aside()`** (`authenticated`, `STABLE`): todo lo apartado de los links (también de uno reseteado o
  revocado) en las páginas que quien pregunta ve con lo borrado (`sees_deleted`, una vez por página), con la página raíz
  de su link (`link_page_id`, nula si quien pregunta no la ve), sin bytes, hasta 200 por página (las más nuevas; un
  *Reset* con miles de filas en una página no deja sin lista a las demás). Lo usan la lista de *Share*, el ícono del
  árbol y el historial; los bytes se siguen bajando de a uno con `public_link_update_bytes`. Las páginas con algo
  apartado y su permiso van `materialized`: sin eso el planificador evaluaba `sees_deleted` fila por fila y con 2000
  filas apartadas tardaba ~11 s, más que el tope de 8 s de `authenticated`; con eso, ~0,1 s con 3000.
- **El orden de la admisión, por (página, link, dispositivo)** (O3 de la auditoría de la 2a): `link_admit_pages`,
  `link_admit_work` y `link_admit` (`admit_out_of_order`) miran también `device_hash`, con el índice
  `plu_waiting_device_idx`. Una fila con una versión inventada traba solo lo que sigue de su dispositivo.
- **Pruebas:** `supabase/tests/link_apartado_permisos.sql` (corrida en `begin … rollback`).

### Link público, entrega 2b: archivos por un link

Migración `20261030120000_link_archivos.sql` (`Doc_Link_Publico.md`, "Cómo quedó la 2b"; **aplicada en v0.164**,
`schema_version` 21). Compatible con la versión publicada: `files.plink_id` es nulable y nada de lo que usa cambia de
firma ni de resultado (`public_link_json` y `plink_media_file` suman claves al final).

- **`files.plink_id`** (con `files_plink_no_author`: un archivo de un link no tiene cuenta, `created_by` nulo) y el
  índice parcial `files_plink_idx`.
- **`plink_register_file`** (`anon`, `VOLATILE`): un archivo nuevo en una página de la rama con nivel 3. Nunca vincula un
  id que ya existe y no es de ese link en esa página (`file_other_project`); idempotente con el mismo id, página y link
  (no cuenta otra vez, bajo un `pg_advisory_xact_lock` por id). Carpetas no (`folder_not_allowed`, LE7). Los topes de
  E2.5, en la misma transacción (lo rechazado no suma): `file_max_bytes` (500 MB, `file_too_big`), la guarda de la base,
  de por vida `life_files` (500) y `life_upload_bytes` (5 GB) en `public_links`, y del día `file` (100) y `upload_bytes`
  (1 GB) con `plink_count`; `link_rate_limited` con el tope en `detail`.
- **`plink_set_file_drive`** (el portero, con el header) y **`plink_set_file_thumb`** (la app): solo un archivo de ese
  link que la rama usa hoy con nivel 3; el Drive una sola vez (`file_already_uploaded`).
- **`plink_media_file`** suma `mine` (lo registró este link: el portero sube por un link solo eso) y `project_mark`
  (SHA-256 de `sdproject:<proyecto>`: la carpeta del proyecto sin decirle el proyecto al link, P10).
- **`link_media_allowed`** acepta además lo registrado por el link (LE9-B, la admisión).
- La política **`thumbs_insert_link`** (`anon`, con el header): la miniatura `<id>.jpg` de un archivo de ese link con
  nivel 3 (`private.plink_thumb_insertable`, `execute` solo para `anon`).
- **`public_link_json`**: `files` (cuántos, cuánto pesan y cuánto llegó al Drive, `drive_bytes`, de por vida) y
  `limited` cuenta los topes de archivos del día.
- **`public_link_files(página)`** (`authenticated`, `STABLE`, decisión de Lega del 2026-10-03): los archivos que
  registraron los links de esa página (también los reseteados o revocados), con nombre, tipo, peso, fecha, si llegó al
  Drive y si está en la papelera, sin bytes ni ids de Drive; solo a quien ve lo borrado de la página (`page_not_found`
  si no). Lo usa la lista de *Share*: lo de un link no se borra ni va solo a la papelera.
- **Pruebas:** `supabase/tests/link_archivos_permisos.sql` (corrida en `begin … rollback`); `link_publico_permisos.sql`
  y `archivos_permisos.sql` suman las funciones y la política nuevas.

### Pedidos de acceso a un archivo

Migración `20261031120000_access_requests.sql` (`Doc_Links_PDF.md`, secciones 5 y 7 y "Cómo quedó la entrega 2";
aplicada en v0.166, `schema_version` 22). Compatible con la versión publicada: no cambia nada de lo que usa.

- **`access_requests`**: quién (`user_id`, se borra con la cuenta), qué archivo (`file_id`, **sin clave foránea**: un id
  que no existe deja su fila `void`), `state` (`pending`, `accepted`, `declined`, `void`), cuántas veces y cuándo, quién y
  cuándo decidió, y al aceptar la página y el nivel dados. Un pedido abierto por persona y archivo (índice único
  parcial). RLS prendida sin políticas y `revoke all` a `public`, `anon` y `authenticated`.
- **`request_access(archivo)`**: miembro vivo con sesión permitida (`not_member`); `has_access` si ya lo ve; si no,
  `sent` siempre (renueva el abierto como mucho una vez por hora; uno nuevo `pending` si lo usa una página viva y no hubo
  un rechazo en 24 horas, `void` si no; un `void` de más de un día se vuelve a mirar). `rate_limited` con 20 filas nuevas
  en 24 horas, bajo un `pg_advisory_xact_lock` por persona.
- **`access_requests_pending()`**: los pendientes de 30 días de miembros vivos que todavía no ven el archivo, sobre
  archivos que no están en la papelera de Drive (`purged_at`) y usa una página viva que quien llama puede compartir (`private.user_can_share_page`), con el correo y el rol
  de quien pide y solo esas páginas. Un invitado o una sesión con contraseña, nada. Hasta 100.
- **`decide_access_request(pedido, aceptar, página, nivel)`**: `request_not_found` para «no existe», «ya decidido»,
  «no te toca», «de más de 30 días» y «el archivo está en la papelera de Drive» (la fila se bloquea con `for update`); `decision_invalid` con `aceptar` nulo; `level_invalid`,
  `page_invalid` (la página tiene que usar el archivo, estar viva y poder compartirse), `member_not_found`. Aceptar llama
  a `share()` solo si sube el nivel.
- **Pruebas:** `supabase/tests/access_requests_permisos.sql` (corrida en `begin … rollback` contra la base real, con la
  migración adelante).

### Pedidos de acceso a una página

Migración `20261102120000_access_requests_paginas.sql` (`Doc_Links_PDF.md`, sección 11 «E3» y "Cómo quedó la entrega 3";
**aplicada** en v0.169, `schema_version` 24). Compatible con la versión publicada: `request_access` no cambia y las filas de
páginas de la lista traen `file_id` nulo, que esa versión descarta.

- **`access_requests`**: `target_page_id` (la página pedida, **sin clave foránea**: una que no existe deja su fila
  `void`); `file_id` sin `not null`; `check (num_nonnulls(file_id, target_page_id) = 1)`; un pedido abierto por persona y
  página (índice único parcial `access_requests_open_page_key`). `page_id` sigue siendo «sobre qué página se dio el
  permiso».
- **`request_page_access(página)`**: las reglas de `request_access` con `page_level` (`has_access`) y
  `private.page_request_valid` (viva y sin un rechazo en 24 horas; si no, `void`). El tope de 20 filas nuevas por día y
  el candado son los mismos que los de los archivos: cuentan juntos.
- **`access_requests_pending()`**: la de la 22 más los pedidos de páginas que quien llama puede compartir
  (`user_can_share_page`, que cuenta un permiso sobre una de arriba), vivas, de miembros vivos que todavía no las ven,
  de 30 días; `pages` trae esa sola página y `target_page_id` (columna nueva, al final) la nombra.
- **`decide_access_request`**: para una página, `request_not_found` si no está viva o quien llama no la puede compartir,
  y `page_invalid` si la página elegida no es la pedida. Lo demás, como en la 22.
- **Pruebas:** `supabase/tests/access_requests_paginas_permisos.sql`; la de la 22 tiene que seguir pasando con la 24
  adelante (las dos corridas en `begin … rollback` contra la base real).

### El peso de lo purgado y el total de los links

Migración `20261103120000_purgados_peso_link_total.sql` (**aplicada**, `schema_version` 25). Compatible con la versión
publicada: `project_sizes` no cambia de firma y `public_link_files` suma una columna al final que esa versión no lee.

- **`project_sizes()`**: el cuerpo de la 10 (`20261005120000_proyectos_drive.sql`) con `purged_at` en la puerta; en un
  proyecto borrado para siempre, un archivo sin `drive_id` no tiene estado y no suma en ninguna columna. Lo subido de un
  proyecto así ya está marcado como mandado a la papelera de Drive (`purge_project` lo exige) y cuenta ahí 30 días.
- **`public_link_files(página)`**: se borra y se crea otra vez (cambiar las columnas de una función que devuelve una tabla
  lo pide; en la misma transacción) con `total bigint` al final. Mismos permisos (`sees_deleted`, sin `anon`).
- **Pruebas:** `supabase/tests/purgados_peso_link_total_permisos.sql` (el peso antes y después de purgar, uno borrado sin
  purgar, lo subido fuera de la papelera de Drive, los 30 días, la fila sin nombre de la dueña, quién no ve el peso, 503
  archivos en dos links con 500 filas y `total` 503, quién no lista, `anon`); `proyectos_purgar_permisos.sql` ajustada al
  peso nuevo. Las 34 pruebas SQL pasan con la 25 adelante, en `begin … rollback` contra la base real.

### Compactar: los snapshots

Migración `20261019120000_compactar_leer.sql` (entrega 1 de `Doc_Compactar.md`; **aplicada**, verificada en la base el 2026-10-06; `schema_version` 17).
Deja los snapshots **apagados** (`workspace_settings.snapshot_min_version` nulo): apagados, `pull_page_content` es
`pull_page_updates` con la época de la página, y nadie arma nada. No toca `page_updates`, `push_page_update` ni
`pull_page_updates`.

- `page_snapshots` (el contenido hasta `up_to_seq` en un solo update) y `page_compaction` (la reserva y el salteo): sin
  políticas ni permisos, todo por funciones. `pages.snapshot_seq` y `pages.content_epoch` se leen con el árbol.
- Un snapshot se sirve solo confirmado, no invalidado, con su fila final con el mismo `id`, sin pasar de `update_seq`,
  con su cadena de una versión permitida (`chain_min_version >= snapshot_min_version`) y **solo a quien ve lo
  borrado** (`private.sees_deleted`).
- **Invalidar a mano** un snapshot que salió mal (toda su cadena; los dispositivos que lo usaron vuelven a bajar la
  página): `select public.invalidate_page_snapshot('<id>', '<motivo>')` con una sesión que edita la página, o desde el
  SQL Editor `select private.invalidate_snapshot_chain(page_id, chain_id, '<motivo>') from public.page_snapshots where
  id = '<id>'`. **Apagar todo:** `snapshot_min_version = null`.
- **Prenderlos** (entrega 3, listo desde v0.137): el script de restaurar del repo de copias ya los anula y los vacía
  (D142). Después de la prueba de punta a punta y la medición en el iPhone, el SQL de "Cómo quedó la entrega 3" en
  `Doc_Compactar.md` (sube `snapshot_min_version` y `min_app_version` a esa versión).
- **Pruebas:** `supabase/tests/snapshots_permisos.sql` (corrida en `begin … rollback`).
- **Entrega 2** (`20261020120000_compactar_crear.sql`, aplicada en v0.133, no sube `schema_version`): la app arma los
  snapshots con las mismas funciones; la migración solo hace que `invalidate_page_snapshot` pida ver lo borrado
  (`sees_deleted`), como las demás: un invitado con Editar ya no invalida. Invalidar a mano sigue igual, con una sesión
  que ve lo borrado o desde el SQL Editor.
- **Entrega 3** (`20261025120000_compactar_prender.sql`, **aplicada** (verificada en la base el 2026-10-06; Compactar sigue **apagado**: `snapshot_min_version` es nulo), no sube `schema_version`): `pull_page_content`
  sin versión (v0.127 a v0.133) ya no sirve snapshots, solo filas con la época; la de con versión
  (`p_app_version`) los sirve con su huella (`sha256`, hex) a una versión permitida, y `pull_page_snapshot_checked`
  le da a quien compacta la base con su huella. Sin la migración, la app baja filas.

### La clave del asistente sincronizada (`assistant_key_sync`)

- `20261023120000_clave_sincronizada.sql` (entrega S1 de `Doc_Clave_Sincronizada.md`; **aplicada**, verificada en la base el 2026-10-06;
  **no sube `schema_version`**): una fila por persona con el bloque cifrado en el dispositivo (versión, sal, iv
  y cifrado, de largos fijos). La lee, la crea, la cambia y la borra solo la persona, con una sesión de la app (sin
  contraseña) y sin `client_id` en el token; el id lo pone la base y `generation` la sube un trigger. Fuera de Realtime.
  El dueño la ve desde el panel de Supabase (es su base), cifrada.
- Sin la migración, la app dice *This workspace's database needs an update to sync your key.* y la clave local sigue.
- **Pruebas:** `supabase/tests/clave_sincronizada_permisos.sql` (corrida en `begin … rollback`).

### El MCP: plan B (`20261027120000_mcp_plan_b.sql`)

Un cliente MCP recibe del servidor OAuth de Supabase un token de la persona con `client_id` y rol `authenticated`: sin
esto valdría como una sesión de la app. La migración (**aplicada**, verificada en la base el 2026-10-06; **no sube `schema_version`**, la app no depende de
nada nuevo):

- **`private.mcp_pre_request()`**, la función que PostgREST corre antes de cada pedido (`db_pre_request`), después de
  cambiar al rol del pedido y cargar `request.jwt.claims` y `request.path` (la ruta sin `/rest/v1`: `/rpc/share`,
  `/pages`). Si los claims no dicen `client_id`, vuelve sin convertir nada (toda sesión de la app, `anon` con o sin el
  header del link público, `service_role`). Si lo dicen, lee el JSON: con `client_id` arriba de todo (también vacío o
  null) o si no se puede leer, pasa solo una ruta `^/rpc/mcp_[a-z0-9_]+$`; lo demás (también `/rpc/graphql`, otra
  mayúscula, `../`, sin ruta) corta con `42501 mcp_route_not_allowed` (403). Es `stable` y no lee tablas.
- **Corre en cada pedido de la app a PostgREST:** si fallara, la app entera dejaría de andar. Por eso la ejecutan
  `anon`, `authenticated` y `service_role` (a `service_role` se le suma `usage` en `private`, que no tenía), nunca
  `PUBLIC`, y en una sesión normal no hace nada que pueda tirar un error. `authenticator` no la necesita (PostgREST la
  llama con el rol ya cambiado).
- **Conectada** con `alter role authenticator set pgrst.db_pre_request = 'private.mcp_pre_request'` y `notify pgrst,
  'reload config'` (llega al hacer commit, cuando la función ya existe).
- **Storage** no pasa por PostgREST: `page_files_select`, `page_files_insert`, `thumbs_select` y `thumbs_insert` suman
  `and (auth.jwt() ->> 'client_id') is null` con `alter policy` (el resto igual; no hay un momento sin política).
  `thumbs_select_link` (`anon`) no cambia. Realtime: la app no lo usa y no tiene políticas.
- **`public.mcp_ping()`** devuelve `auth.uid()` (solo `authenticated`): con un token de asistente prueba que llega a
  `/rpc/mcp_ping` y a nada más.
- **Volver atrás** (nunca con una sesión OAuth viva: un cliente que siga renovando tendría toda la base):

  ```sql
  alter role authenticator reset pgrst.db_pre_request;
  notify pgrst, 'reload config';
  alter policy page_files_select on storage.objects using (bucket_id = 'page-files'
    and private.can_view_page(private.try_uuid((storage.foldername(name))[1])));
  alter policy page_files_insert on storage.objects with check (bucket_id = 'page-files'
    and private.can_edit_page(private.try_uuid((storage.foldername(name))[1])));
  alter policy thumbs_select on storage.objects using (bucket_id = 'thumbs'
    and private.file_level(private.thumb_file_id(name)) >= 1);
  alter policy thumbs_insert on storage.objects with check (bucket_id = 'thumbs'
    and private.file_level(private.thumb_file_id(name)) >= 3);
  ```

  La función y `mcp_ping` pueden quedar (sin la configuración, PostgREST no la llama).
- **Control después de aplicar (antes de prender el servidor OAuth):** que PostgREST tomó el pre-request. Si no lo
  tomara, la app andaría igual y el token de un asistente tendría toda la base. Usar la app un minuto y, en el SQL Editor:

  ```sql
  select coalesce(sum(calls), 0) from extensions.pg_stat_statements
  where query ~* '^\s*select\s+"?private"?\s*\.\s*"?mcp_pre_request"?\s*\(\s*\)\s*;?\s*$';
  ```

  Tiene que dar más que 0 (la llamada que hace PostgREST antes de cada pedido; antes de aplicar da 0). Si da 0,
  `notify pgrst, 'reload config';`, usar la app y volver a mirar; si sigue en 0, no prender el servidor OAuth.
- Se puede volver a aplicar (`create or replace`). `alter policy` toma un instante un lock exclusivo de
  `storage.objects`: aplicarla sin subidas en curso.
- **Pruebas:** `supabase/tests/mcp_plan_b_permisos.sql` (corrida en `begin … rollback` con la migración adelante; 9 de 9
  mutantes mueren, también `thumbs_insert` sin la condición, con un segundo archivo `.jpg`). `link_publico_permisos.sql` suma `private.mcp_pre_request` a lo que `anon` puede ejecutar.

### Aplicar las migraciones

Con un token personal de Supabase (supabase.com → Account → Access Tokens):

```sh
SUPABASE_URL=https://<ref>.supabase.co SUPABASE_ACCESS_TOKEN=sbp_... npm run db:migrate
```

El script aplica solo lo que falta y lo registra en `supabase_migrations.schema_migrations`, la misma tabla
que usa el CLI de Supabase, así que después también sirve `supabase db push`. Sin token, se puede pegar
cada archivo en el SQL Editor del proyecto, en orden.

**Las migraciones van antes de publicar la app.** La app se publica sola con cada push a `main`: si una
versión nueva usa una columna o una tabla que la base todavía no tiene, esa parte no funciona hasta
aplicar la migración. La app lo tolera sin perder nada (por ejemplo, sin `pages.settings` sigue bajando
el árbol y los cambios de ajustes quedan como rechazados en el dispositivo; después de migrar, la app lo
nota en unos minutos y se pueden reintentar), pero el
orden correcto es: migrar, probar (`npm run db:test`) y recién después hacer push.

### Pruebas de permisos

`npm run db:test` aplica lo pendiente y corre `supabase/tests/*.sql`. Cada prueba crea usuarios y datos
dentro de una transacción que se deshace al final: no deja nada en el proyecto. Si algo falla, corta con
un error que dice qué; si todo pasa, devuelve una fila con `result = 'ok'`.

| Prueba | Qué verifica |
|---|---|
| `fase1_permisos.sql` | Páginas, contenido y archivos: un usuario no ve ni cambia (título, papelera, posición, upsert con el mismo id) las páginas, el contenido ni los archivos de otro; no se pueden borrar páginas, updates ni archivos; no se arman ciclos; `update_seq` no se edita; reintentar un update no lo duplica, y sin sesión no se lee nada. |
| `ajustes_permisos.sql` | Los ajustes por rama (`pages.settings`: solo objetos, con tope de tamaño) y las preferencias de cada cuenta (`user_settings`): cada uno ve y cambia solo las suyas, no las crea a nombre de otro ni les cambia el dueño, y no se borran desde la API. |
| `proyectos_permisos.sql` | Proyectos: crear uno con el id del dispositivo y reintentarlo, que el dueño sea siempre quien lo crea y no se cambie, que no se borre desde la API, que una página no pase a otro proyecto ni cuelgue de una página de otro, y que otro usuario no los vea ni se los quede reusando el id. |
| `workspace_settings_permisos.sql` | `workspace_settings`: todos la leen y nadie la cambia desde la API; la subida de contenido según la versión de la app (sin mínimo sube; con mínimo, se rechaza la función vieja, una versión menor, ilegible o ausente con `app_outdated`); `media_whoami()` dice bien quién es el dueño, nadie se hace dueño ni cambia la dirección del portero, y `media_url` no acepta `http`. |
| `miembros_permisos.sql` | Miembros, permisos e invitaciones: cada uno ve solo su fila y sus permisos, el dueño y los admins ven todo, alguien sacado no (y sus permisos no cuentan), y nadie escribe en las tres tablas desde la API; el permiso sobre una página con permisos en el proyecto, en la página y en una de arriba (vale hacia abajo, no hacia arriba, y gana el más alto); `ensure_workspace()` no crea proyectos y da nada a quien no tiene nada; crean proyectos solo el dueño y los admins (también reintentando el mismo id), y un miembro con un proyecto propio no crea otro; alguien sacado pierde también lo que creó, y ve solo su fila. |
| `archivos_permisos.sql` | Archivos: el dueño de un proyecto registra un archivo y lo ve; reintentar `register_file`, `link_page_file` y `set_file_drive` no cambia nada, y un id en Drive ya puesto no se cambia; entre proyectos, `link_page_file` y `register_file` no cambian el proyecto del archivo (guardan un uso de afuera y devuelven `'file_other_project'`); `media_file` da el json esperado al dueño y nada a quien no ve el archivo; otro usuario no ve, registra ni linkea los archivos ajenos; los permisos por página (ver, editar) y el piso de quien creó el archivo, que se pierde al dejar de editar el proyecto o al ser sacado; datos con forma inválida; nadie escribe ni borra en `files` y `page_files` desde la API; el bucket `thumbs`: nombres válidos, subir solo con permiso de edición, leer con permiso de ver, sin cambiar ni borrar, y sin sesión nada. |
| `equipo_permisos.sql` | Equipo: cada nivel sobre una página (ver y bajar; comentar; editar: contenido, título, ícono, ajustes, imágenes y archivos; editar y crear páginas: crear adentro, mover, papelera y restaurar), hacia abajo sí y hacia arriba no, y gana el más alto; mover entre ramas pide permiso en las dos (y reordenar, en el padre) y no arma ciclos; los roles: el dueño y los admins crean proyectos privados, nadie ve los privados de otros (tampoco el dueño), un miembro o una invitada no crean proyectos, quien tiene editar y crear sobre un proyecto lo renombra; `ensure_workspace` en cada caso; invitaciones (correo en minúsculas, solo el dueño invita admins, permisos solo sobre lo que quien invita tiene con 4, quien la hizo suma a la suya sin cambiar `invited_by`, nadie toca una ajena, `list_invitations` da solo las vivas, `revoke_invitation` la marca y la puede hacer el dueño o quien la hizo) y `accept_invitations` (con el correo verificado; no baja un rol ni cambia al dueño; saltea los permisos sobre lo que quien invitó ya no tiene con 4; alguien sacado vuelve sin sus permisos de antes, que quedan marcados); el hook acepta a los invitados y rechaza con `{"error": {"http_code": 403, "message"}}` al resto (sin invitación, vencida, usada, revocada, de una admin sacada, sin correo); el hook de token deja pasar código, link y renovaciones y rechaza la contraseña; `supabase_auth_admin` ejecuta solo los dos hooks y ninguna tabla; una sesión con contraseña (también con un segundo factor) no ve ni puede nada, y con código o link todo sigue igual; `list_members`, `set_member_role`, `share`, `unshare` (marca, y compartir de nuevo lo reactiva) y `list_access` con sus reglas; sacar a alguien (pierde todo al instante, su proyecto compartido pasa a la admin con `edit_pages` sobre el proyecto, los que solo tienen permisos sobre páginas sueltas quedan sin heredero y se informan (la dueña con "ver" sobre una página no hereda), el privado no lo ve nadie y nada se borra); nadie escribe en `members`, `grants` ni `invitations` desde la API, y sin sesión nada. |
| `comentarios_permisos.sql` | Comentarios: ver y comentar según el nivel sobre la página (ver no comenta ni resuelve; comentar, editar y editar y crear sí), hacia abajo sí y hacia arriba no; hilos (la respuesta toma el bloque del hilo; en otra página, a una respuesta, a un hilo que no existe o en otro bloque, rechazado); texto y bloque con forma inválida; reintentar el alta no duplica ni cambia nada y con otro contenido, en otra página o de otra persona es `comment_conflict`; los reintentos exactos de un alta, una edición o un borrado propios dan bien con el permiso ya bajado (o después de que la saquen) y los que no son exactos no; editar solo el autor (el mismo texto no cambia `edited_at`, un borrado no se edita, el autor que pasa a ver no edita ni borra); borrar el autor o quien tiene editar y crear, dos veces no cambia nada y el texto queda en la base pero la vista no lo da; resolver y volver a abrir; alguien sacado no ve ni escribe, tampoco lo suyo; una invitada con comentar ve solo lo compartido, comenta, responde y resuelve pero no edita la página ni sube archivos, y con editar sube archivos pero no crea páginas; `comment_authors` da a la invitada los correos de quienes aparecen en esa página y nada de otras; `list_comments` da lo mismo que la vista más `updated_at`, y con una fecha solo el alta, la edición, el borrado o el cambio de resuelto posteriores (lo que no cambia no toca `updated_at`); una sesión abierta con contraseña no ve ni comenta; nadie escribe directo en `comments` ni en `comments_view`, ni lee el texto en la tabla, y sin sesión nada (tampoco `list_comments` ni `private.comment_body`). |
| `papelera_archivos_permisos.sql` | Papelera de archivos: un archivo entra al dejar de usarse en su única página y sale al volver a usarse (`link_page_file` y `register_file` reactivan el uso), también al mandar a la papelera la página (o una de arriba) y restaurarla, y al mover la página adentro o afuera de una que está en la papelera; un archivo que otra página viva usa no entra; la fecha de entrada no cambia mientras sigue adentro; `unlink_page_file` pide editar y reintentarlo no cambia nada, y uno viejo (con un `p_seen_seq` menor que el `update_seq` de la página) devuelve false y no marca nada; `trashed_files` dice si lo usa una página en la papelera de páginas y su título (un uso marcado no cuenta); un archivo cortado de un proyecto y pegado en otro: el uso de afuera queda marcado, no deja entrar el archivo a la papelera mientras esa página viva lo use (ni mandarlo a Drive, tampoco a una admin sin acceso a ese proyecto), entra si esa página va a la papelera de páginas (sin mostrarle el título a quien no la ve y fuera de los vencidos), `unlink_page_file` lo marca y volver a pegarlo lo saca; quien solo edita la página de afuera no ve el archivo, la fila, la miniatura ni `media_file`, y no puede linkearlo, registrarlo ni mandarlo; la papelera la ven la dueña, la admin con permiso sobre el proyecto y el miembro con editar y crear páginas, y no el miembro con editar, la invitada, la admin sin permiso sobre ese proyecto privado ni la sacada; `files_due_for_purge` vacío con el interruptor apagado (y que la app no lo prende) y, prendido, sin los que usa una página en la papelera de páginas; mandar a Drive solo la dueña y las admins, nunca algo en uso, confirmar también quien edita (no quien solo ve), pedirlo y confirmarlo dos veces no cambia nada, lo pedido no sale aunque se vuelva a usar y lo confirmado sale de la lista; ninguna fila de `files` ni de `page_files` se borra; nadie escribe el estado directo; sin sesión nada. |
| `peso_proyectos_permisos.sql` | Peso de los proyectos (`project_sizes`): con un archivo en cada estado (en uso, en uso y además en otro proyecto, en la papelera de la app subido y pedido a Drive sin subir, en la papelera de Drive hoy, hace 40 días y sin haberse subido, subido después de ir a la papelera de Drive, sin subir), que cada uno cuente en su lugar y el uso de afuera no sume dos veces; un proyecto sin archivos en cero; que la papelera de la app coincida con `trashed_files`; las sumas son `bigint` (un archivo de 5 GB); ven el peso la dueña, la admin con ver y el miembro con editar y crear páginas, y no el miembro con editar, la invitada, la sacada ni la dueña con una sesión de contraseña; la admin sin permiso sobre el proyecto ve solo los suyos; la fila sin proyecto solo para la dueña, con un proyecto privado de otra y uno donde ella tiene permiso solo sobre una página (sumados a lo que ya había en la base); sin sesión nada; llamarla no cambia ninguna fila; la dueña sigue viendo y editando todo. |
| `proyectos_borrar_permisos.sql` | Archivar y borrar proyectos (P.14, `Doc_Proyectos_Borrar.md`): quién archiva, borra y restaura (quien comparte el proyecto entero; el miembro con editar y crear, la admin con ver, la invitada y la sacada no; la admin sin permiso ni se entera de que existe); archivar no cambia permisos y `ensure_workspace` prefiere los no archivados (también uno compartido a uno propio archivado); con el proyecto borrado nadie lo ve ni lo escribe por ningún camino, también su creadora (niveles, filas, contenido, comentarios, archivos, buckets y portero en 0, para seis personas, y de vuelta iguales al restaurar); la papelera de archivos y el peso mientras tanto; un archivo de otro proyecto usado solo en el borrado no se manda a Drive (`file_in_deleted_project`); la ventana da los mismos números con el proyecto borrado; una invitación aceptada en el medio vale al restaurar; la huella de todas las filas es la misma antes y después; las marcas no se escriben desde la API y nada se borra; sin sesión nada. |
| `comentarios_importados_permisos.sql` | Comentarios importados: `import_comment` pide editar y crear páginas (ver, comentar y editar no; sin membresía o en la página de arriba, `page_not_found`); el autor de afuera queda sin autor de la app, con el nombre recortado y el correo en minúsculas, la fecha original, `updated_at` del momento, resuelto sin quién e `imported_by`; una respuesta sin nombre queda a nombre de quien importa y toma el bloque del hilo; reintentar lo mismo no duplica; importarlo de nuevo con otro bloque pasa el hilo y su respuesta al bloque nuevo sin cambiar el texto, y un hilo borrado no se mueve; con otra fecha, otro autor, otra persona o sobre un comentario normal es `comment_conflict`; fechas futuras, anteriores a 2000 o ausentes, respuesta resuelta, a una respuesta, en otro bloque, a un hilo que no existe, otro origen, bloque, texto o nombre con forma inválida, rechazados; el de afuera no se edita y con editar no se borra, lo propio sí se edita, quien comenta responde y reabre, quien tiene 4 lo borra; `list_comments`, la vista, la tabla y `comment_authors` dan lo importado a quien ve; las restricciones de la tabla; nadie lo cambia directo y sin sesión no se importa. |
| `historial_permisos.sql` | El historial: quien edita (nivel 3 y 4) ve las filas en orden con autor, hora e id y los correos; Ver, Comentar, un invitado con Editar, sin permiso y sacado reciben `page_not_found` (y `pull_page_updates` les sigue andando); una página en la papelera o adentro de una, `page_in_trash`; un proyecto borrado, nada; desde la API, `created_by` y `created_at` dan 42501 y el contenido se lee como antes; las funciones auxiliares y anon, 42501; nada escribe. |
| `asistente_politica_permisos.sql` | La política del asistente: arranca en `on` (también la fila que ya existía), acepta solo `on`, `local_only` y `off` (ni otro valor ni null), un miembro la lee con el resto de la fila y no la cambia, y anon no la lee. |
| `asistente_politica_ventana_permisos.sql` | Quién cambia la política del asistente (`set_assistant_policy`, entrega A2): el dueño y un admin la cambian a los tres valores; un valor desconocido o `null` no cambia nada; la fila sigue sin poder escribirse directo; un miembro, un invitado, un admin sacado, alguien que no es miembro, una sesión con contraseña y `anon`, no; solo `authenticated` la ejecuta y es `security definer`. |
| `clave_sincronizada_permisos.sql` | La clave del asistente sincronizada (`assistant_key_sync`, `Doc_Clave_Sincronizada.md`, entrega S1): la persona crea, lee, cambia y borra su fila; el id lo pone la base y la generación arranca en 1 y la sube el trigger; una escritura con la generación vieja no cambia nada; no se escriben a mano la generación, la hora ni el id (tampoco al crear); los largos fijos y la versión; otro miembro, un admin y el dueño con su sesión de la app no ven, cambian ni borran la fila ajena; un token con `client_id` y una sesión con contraseña, ni la suya; `anon`, nada; borrar la cuenta borra la fila; fuera de Realtime. Con 12 mutantes de la migración, los 12 detectados; sacar `user_id = auth.uid()` solo del `with check` es equivalente (los permisos por columna y el trigger ya impiden escribir `user_id`): es una defensa más, no se saca. |
| `link_publico_permisos.sql` | El link público (`Doc_Link_Publico.md`, 6.1), con el rol `anon` y los headers como la app: crear pide `can_share` (sin permiso, con Editar, un miembro común con 4, un invitado y Comentar, no; en la papelera, `page_in_trash`; `edit`, vencido o con la app vieja, no) y el interruptor (`clean_off`, D33); uno vivo por página; el nivel solo en la página y lo de abajo (nunca arriba, al costado, la papelera ni otro proyecto); tokens malos, todos `link_not_found`; anon no lee ninguna tabla ni llama a las funciones de siempre ni a `private` salvo `plink_token` y `plink_thumbs`, y authenticated no llama a `plink_*`; las que cuentan son `VOLATILE`; `plink_open` y `plink_tree` sin nombres del proyecto ni correos, columnas exactas, la raíz sin padre y con su formato, sin cambios no cuenta; `plink_pull_page` solo la base (nunca filas), contada, nada con el interruptor apagado; mover, la papelera y el proyecto borrado; los pases y la política de `thumbs` (sin fotos sacadas, ajenas, de arriba ni de la papelera; sin header, nada); comentarios con nombre, ningún correo, los propios por link y dispositivo, el equipo con 4 los borra y Editar no; cada tope (aperturas, pases de todos, bajadas por link, de todos y del mes, comentarios por cantidad, bytes del día y de por vida, la guarda de la base, que mide todas las bases) y lo rechazado no suma; vencer, cambiar, *Reset* (idempotente) y revocar; el creador sin rol, sin permiso, invitado, dueño del proyecto pasado a invitado, y sacado (no revive); `has_plain_readers`, `clean_work` y mover adentro reinician. Con 48 mutantes de la migración (45 detectados; los 3 que no, equivalentes). |
| `link_archivos_permisos.sql` | Los archivos por un link (`Doc_Link_Publico.md`, entrega 2b): registrar solo en la rama con nivel 3 (arriba, al costado, otro proyecto, la papelera, Can view, sin header o con un token al azar, no), con la versión y el interruptor, sin carpetas, entre 1 byte y `file_max_bytes`; el archivo queda del link, sin cuenta, del proyecto y con su uso; idempotente sin contar; un id del equipo, de afuera, de otro proyecto o de otro link nunca se cuelga; cada tope (de por vida en archivos y bytes, del día en archivos y bytes, el tamaño ajustable y la guarda de la base) y lo rechazado no suma; `plink_media_file` con `mine` y la huella del proyecto, sin el proyecto; `plink_set_file_drive` y `plink_set_file_thumb` solo de lo suyo con nivel 3 (no del equipo, ni de otro link, ni en Can view, ni sacado), el Drive una vez; la miniatura en `thumbs` igual; `link_media_allowed` con lo registrado; Share con los archivos y el tope del día; después de *Reset link* el viejo no registra ni confirma y el nuevo no toma lo del viejo, que sigue entero; `anon` y `authenticated`, `VOLATILE`, `schema_version` 21. Con 25 mutantes de la migración: 24 detectados y 1 equivalente (sacar `level = 'edit'` de la política: el nivel 3 ya lo exige). |
| `access_requests_permisos.sql` | *Request access* (`Doc_Links_PDF.md`, entrega 2): la tabla con RLS y sin políticas, sin privilegios para `authenticated` ni `anon` (leer, insertar y cambiar, `permission denied`, también lo propio); `anon` no llama a ninguna función ni a `media_file`; las cuatro `SECURITY DEFINER` con `search_path` vacío; sin `sub`, sin membresía y con contraseña no se pide ni se lista; pedir un archivo real, uno inexistente, uno de una página en la papelera y uno de un proyecto borrado da `sent` (los tres últimos `void`) y repetir en la hora no suma; quién ve la lista (la dueña sin el proyecto de un miembro común, el miembro común dueño de su proyecto con el rol de quien pide, un admin con 4 en una sola de dos páginas con solo esa, un admin sin nada, un invitado y un miembro, vacía); decidir: no le toca, un id al azar y un `void` dan `request_not_found`, `decision_invalid`, `page_invalid` (sin página, una que no comparte, la de arriba, una sin el archivo), `level_invalid`; aceptar da el permiso de `share()` con quién lo dio y decidir dos veces no; un invitado con *Edit and create pages*; nunca baja; el rechazo (el mismo día `void`, antes de las 24 h renovar no lo trae, después vuelve), un `void` que pasa a pendiente a las 24 h; la papelera (sale y vuelve al restaurar), el miembro sacado, 30 días y la renovación por hora; el tope de 20 (repetir uno abierto con el tope lleno no cuenta; al día siguiente vuelve); `schema_version` 22. Desde la ronda 1, también un archivo en la papelera de Drive en una página viva (pedir deja `void`, sale de la lista, no se decide, vuelve al restaurarse) y decidir uno de más de 30 días (`request_not_found`). Con 24 mutantes de la migración: 21 detectados y 3 equivalentes (ver `Doc_Links_PDF.md`, sección 17). |
| `proyectos_purgar_permisos.sql` | Borrar un proyecto para siempre (`Doc_Proyectos_Borrar.md`, entrega 3), con la preparación de `proyectos_borrar_permisos.sql`: solo un proyecto borrado (`project_not_deleted`, también para quien no puede: antes `not_allowed`), recién a los 30 días (con el borde de un segundo, y `days_left` y `can_purge` en la papelera); no pueden el miembro con editar y crear, la admin que solo lo ve, la invitada de una página, el creador miembro (sí restaura), y para quien no lo veía (miembro sin permiso, admin sin permiso, sacada, sin fila, sesión con contraseña) no existe; `anon` no llama; la marca no se escribe desde la API y el `check` la exige borrado; la carpeta antes (sin pedir, pedida sin confirmar, un archivo subido después del pedido), la versión mínima; después: idempotente (también para la dueña), fuera de la papelera para todos, `project_purged` al restaurar (con y sin Drive), pedir y traer la carpeta, `project_deleted` al archivar, `delete_project` sin cambiar la fecha, `media_project` con `purged_at`, el peso, el archivo de otro proyecto que solo usaba se manda desde su papelera (y entra a la purga automática), los archivos subidos marcados y el sin subir no, y **ninguna fila borrada** (cuentas de ocho tablas y el texto igual). Con 17 mutantes de la migración, los 17 detectados. |
| `link_apartado_permisos.sql` | Lo apartado a la vista (`Doc_Link_Publico.md`, entrega 2c): una fila con la versión `'9999'` de un dispositivo no esconde ni traba lo de otro dispositivo del mismo link en `link_admit_pages`, `link_admit_work` y `link_admit`, y lo que sigue del suyo queda trabado (`admit_out_of_order`); `public_link_aside` trae lo apartado de la página y de una de adentro con la raíz del link, sin bytes, también lo del link reseteado (`link_revoked`), a quien ve lo borrado y a quien comparte, y nada al invitado con Editar, a quien comenta, a quien edita solo al costado ni con la página en la papelera; los bytes se siguen bajando de a uno; 250 filas apartadas en una página dan 200 y no le quitan la lista a otra; quien edita solo una página de adentro ve lo suyo sin la raíz del link; con ~3250 filas apartadas tarda menos de 1 s; `anon` no la llama; `STABLE` y `SECURITY DEFINER`; `schema_version` 20. Con 12 mutantes de la migración: 11 detectados y 1 equivalente (sacar la guarda del rol: `sees_deleted` ya la cubre). |
| `link_editar_permisos.sql` | El link público con *Can edit* (`Doc_Link_Publico.md`, entrega 2a, E2.14.1), con el rol `anon` y los headers como la app: el interruptor (apagado, `edit_off` al crear y al cambiar; `plink_open` da *Can view* apagado o a una versión más vieja que él); escribir va a la sala y nunca a `page_updates` ni a `update_seq`, devuelve 0, guarda el autor, el dispositivo y la versión; cada rechazo (versión vieja o sin el interruptor, arriba, al costado, otro proyecto, otro link, la papelera, *Can view*, token al azar o sin token, sin nombre, con controles o largo, 1 MB + 1, vacío o nulo) y cada tope (cantidad y bytes del día, todos los links, de por vida, la guarda de la base, lo que espera y el de una subida), sin sumar nada; el mismo pedido otra vez devuelve 0 sin contar, también con el tope lleno; `plink_push_status` por dispositivo, cuenta como pase y respeta su tope; quién admite (Comentar, el invitado con Editar y crear, sin permiso y Editar en otra página, nada; una versión más vieja que la fila, ni la ve ni la decide; sin los interruptores, nada) y `anon` no llama a ninguna ni lee la sala; el trabajo solo de las páginas pedidas y en orden, 21 páginas no; fuera de orden, la fila de otra página; una foto de arriba, sacada, de otro proyecto o mal formada, apartada aunque el editor diga que sí, y la base corta ahí; la segunda decisión devuelve la primera y corta si es distinta; al admitir, el `seq` correlativo, `created_by` nulo, el nombre, los bytes de la sala y la sala sin bytes; lo apartado conserva los suyos; `page_history` con el nombre; `public_link_updates_of` y los bytes solo para quien ve lo borrado; los números de *Share*; lo retenido (vencido, *Can view*, la papelera) no aparece, no se baja y vuelve con el link, y revivirlo reinicia la rama; `waiting_bytes` no cuenta lo retenido de una página que salió de la rama; 2000 retenidas en la página que ordena primero no traban a las demás (B1); *Reset*, revocar y `remove_member` apartan con `link_revoked` (2000 filas) sin perder bytes; nada queda sin decidir de un link revocado y ninguna fila del link llega a la página sin admitirse; `schema_version` 19. Desde las correcciones de la auditoría, también: `link_admit` con la app vieja en el header, un uso de afuera (`is_foreign`) que no da permiso y el creador que pierde el permiso de compartir (lo suyo, retenido; vuelve con él). Con 30 mutantes de la migración, todos detectados. |
| `menciones_permisos.sql` | Las menciones (`Doc_Menciones.md`, 8.1): un miembro con Comentar menciona a quien ve la página y la campana de la mencionada da 1 con el texto, el título y quién; a quien no la ve, descartado; un invitado menciona a quien participa, a quien le compartió y a quien lo invitó (`invitations.invited_by`), y no a un miembro que no participa ni a otra invitada; un miembro a una invitada solo si ya comentó, el dueño y un admin a cualquiera que vea la página; la lista del `@` de cada uno (invitado, miembro, dueño, admin, el miembro común dueño de un proyecto con su lista vacía en su página; desde la entrega 2, filas sin acceso solo para la dueña, que puede compartir; Ver, `comment_denied`; sin acceso, `page_not_found`); comentario ajeno, borrado o inexistente, 21 personas, formas y rótulos malos (`mentions_invalid`, nunca 23514), uno mismo descartado; el mismo conjunto no toca la fila ni el comentario (por `ctid`) y sumar a otra no toca a la que estaba; el reintento con el permiso ya bajado; sacar y volver con `read_at` intacto; permiso sacado, página movida, papelera (Ver e invitada no; quien edita sí) y sacada del workspace; borrar el comentario; el tope de 10 y de 50 filas; leídas solo las propias; nadie lee ni escribe la tabla y anon no llama a nada; `list_comments` termina en `plink_id`, `plink_author`, `mentions`; sin header, `app_outdated` salvo el reintento idéntico; importar no menciona; una sesión con contraseña no ve nada. `comments_view` da lo mismo que `list_comments` y quien no ve la página no recibe menciones por su función. Los rótulos con caracteres invisibles (ancho cero, cambio de dirección) dan `mentions_invalid`, la tabla tampoco los acepta y el rótulo propuesto los saca. Con 30 mutantes de la migración, todos detectados. |
| `menciones_e2_permisos.sql` | La entrega 2 de las menciones (`Doc_Menciones.md`, ME2): las filas sin acceso de la lista del `@` le llegan solo al dueño y a un admin que puede compartir la página (exactamente quienes no la ven: ni uno mismo ni quien sacaron del workspace; las con acceso primero); no a un admin que solo edita, ni a un miembro, ni a un miembro dueño de otro proyecto (tampoco en su página), ni a una invitada, ni en la papelera, ni con una sesión de contraseña. `share_for_mention`: los mismos no pueden (`not_allowed`, también con alguien que ya ve la página), ni en la papelera, ni con quien no es del workspace, y anon no la llama; la dueña comparte con Comentar solo esa página (la de abajo sí, la de arriba, la de al lado y el proyecto no), con el reinicio de lo borrado en la rama, y la mención pasa; repetir, o pedirlo para quien ya ve la página (Ver, Comentar, Editar y crear, uno mismo, la de abajo), no toca ningún permiso (por `ctid`); un permiso quitado vuelve con Comentar; un admin a una invitada. Con 19 mutantes de la migración, 18 detectados (el otro, equivalente). |
| `snapshots_permisos.sql` | Los snapshots de compactar (`Doc_Compactar.md`, entregas 1 y 2; desde la 2, el invitado con Editar no invalida): apagados, y prendidos sin snapshots, `pull_page_content` devuelve lo mismo que `pull_page_updates` (con la época) para Ver, Comentar, un invitado, Editar, Editar y crear y el dueño; nadie lee `page_snapshots` ni `page_compaction`, ni llama a lo de `private`, ni cambia `snapshot_seq` o `content_epoch`, y anon no llama a nada; reservar (ver lo borrado, versión, papelera, 100 filas, 64 KB, la reserva de otro que vence a los 10 minutos, el salteo de 24 horas); subir (quién, versión, huella, tamaño, base64, la fila final con otro id, más allá de `update_seq`, base vieja, reintento, `snapshot_mismatch` que invalida la cadena del otro y `snapshot_exists` con otra versión); bajar la vuelta y confirmar (solo quien lo subió, con su huella, sobre la base vigente); quien no ve lo borrado nunca recibe el snapshot, tampoco con la privacidad de lo borrado prendida; el snapshot y las filas siguientes, el lote, cuándo conviene por peso; la cadena (hereda `chain_id` y la versión más vieja) e invalidarla entera con la época que sube; subir `snapshot_min_version`; una fila final con otro id y `update_seq` menor; la limpieza al confirmar; un proyecto borrado; ninguna fila de `page_updates` cambia; `schema_version` 17. Con 60 mutantes de la migración (56 detectados; los 4 que no, equivalentes). |
| `versiones_con_nombre_permisos.sql` | Las versiones con nombre: Editar nombra (el nombre sin espacios de más; reintentar devuelve el mismo; el mismo id para otra versión o página, `version_conflict`; dos nombres vigentes para la misma versión, `version_named`; una fila que no existe, un nombre vacío o de más de 100, rechazados); el creador y Editar y crear lo ven; Ver, Comentar, un invitado con Editar y sin permiso no listan, nombran, marcan, renombran ni sacan (`page_not_found`); con Editar solo sobre la de abajo, nada en la de arriba y sí en la suya; con Editar arriba, la de abajo hereda; renombrar y sacar uno ajeno con Editar, `not_allowed`, con nivel 4 sí (también el de una cuenta borrada); sacar no borra la fila y deja quién; después de sacarlo se puede volver a nombrar; la marca de restauración solo sobre una fila propia y de una versión anterior, no se renombra ni se saca; en la papelera (la página o una de arriba), `page_in_trash` para quien edita y nada para quien ve; sin header o con una versión vieja (mínima 0.099), nombrar, renombrar, sacar y marcar dan el 503 `app_outdated` sin escribir, y leer y repetir lo ya hecho andan; con la fila de ese `seq` cambiada (copia restaurada), el nombre deja de mostrarse; la tabla no se lee ni se escribe directo, lo de `private` no se llama y anon no llama a nada; un proyecto borrado, nada; `page_history` y `pull_page_updates` no cambian; `schema_version` 13. |
| `version_minima_archivos_permisos.sql` | La versión mínima en la cola de archivos: sin mínima anda todo; con una mínima menor a 0.090, las funciones con versión comparan y las de siempre andan; con 0.090 o más, las de siempre y las versiones menores, ilegibles o ausentes dan `app_outdated` sin escribir nada; el permiso va antes que la versión; anon no llama a nada. |
| `version_minima_arbol_permisos.sql` | La versión mínima en el árbol y los comentarios: sin mínima anda todo; con una mínima menor a 0.099, sin header anda y con un header menor se rechaza; con 0.099 o más, sin header, vacío, ilegible o menor, crear (también reintentar una que ya está), renombrar, mover, papelera, ícono y formato, crear y renombrar proyectos, comentar, responder, editar, borrar, resolver e importar, y archivar, borrar y restaurar proyectos dan el 503 `app_outdated` sin escribir nada (repetir lo ya hecho anda), y leer sigue andando; la mínima y las mayores escriben todo sin duplicar; el permiso va antes; la consola no se frena; anon no llama a nada. |
| `papelera_lectores_permisos.sql` | La papelera de páginas para quien solo ve: con una página en la papelera, su hija y una raíz en la papelera compartida sola, Ver (sobre el proyecto, sobre la raíz de arriba y sobre la página misma), Comentar y una invitada con Editar no ven la fila ni el contenido (`pull_page_updates` y la tabla), los comentarios (`list_comments`, la tabla, `comment_authors`, comentar), el archivo que solo usa esa página (`file_level`, `media_file` del portero, `files`) ni su uso de un archivo compartido, y la invitada no escribe ni renombra; Editar, una admin con Editar y el dueño sí (Editar no restaura: pide 4); el dueño crea adentro de una página de la papelera; Editar solo sobre la hija ve la hija y no la madre; una invitada con crear que reintenta un alta con el id de una página de la papelera no la ve ni la pisa; una invitada con crear manda una página a la papelera, deja de verla y no la restaura; al restaurar, Ver ve todo de nuevo con contenido, comentarios y archivo, la invitada escribe y quien comenta comenta. |
| `mcp_plan_b_permisos.sql` | El plan B del MCP (`20261027120000_mcp_plan_b.sql`): la configuración de PostgREST y los permisos de la función (`anon`, `authenticated` y `service_role` sí; `PUBLIC` no); imitando a PostgREST, la sesión de la app pasa a todo (también sin ruta y con `client_id` en sus metadatos), `anon` sin JWT, el link público y `service_role` pasan; el token con `client_id` pasa solo a `/rpc/mcp_*` y no a `/pages`, `/rpc/share`, `/rpc/graphql`, `MCP_`, `../`, `mcp-`, con barra de más, sin ruta, con `client_id` vacío o null, ni con unos claims rotos; `mcp_ping` da la persona y `anon` no la ejecuta; en Storage la app sube y ve fotos y miniaturas y el token de asistente no; las cuatro políticas con la condición y lo de antes igual, la del link sin tocar. |
| `ajustes_fusionar_permisos.sql` | `patch_page_settings`: poner una clave deja las demás (también cuando la pone otra persona que no vio el cambio anterior), reemplaza entera la que ya estaba, sacar deja las demás, poner y sacar a la vez, `false` como valor, repetir no cambia nada, nulos; lo que no es un objeto (lista, texto, número, null de JSON), `settings_invalid`; el tope de tamaño sobre el resultado de la fusión; una página que no existe, `null`; **para cada persona y cada página, la función cambia si y solo si el `update` directo de la tabla cambia** (quien creó el proyecto, Editar, una invitada con Editar, Editar solo abajo, Comentar, Ver, una invitada con Ver, sin permiso, sacada, una sesión con contraseña; la página, la de abajo, la de la papelera y la de otro proyecto; un proyecto borrado); quien no puede recibe `null` y la fila queda igual; no toca otra columna; la versión mínima (sin header, menor o ilegible: 503 sin escribir; el permiso va antes; la mínima escribe); `anon` no la ejecuta, tampoco con el header de un link; no es `security definer` y fija `search_path`. Con 7 mutantes de la migración: 6 detectados y 1 equivalente en esta base (sin el `revoke` de `anon`, que acá no recibe privilegios por defecto). |
| `versiones_renombrar_rastro_permisos.sql` | El rastro de los renombres: nombrar no deja fila; cada renombre deja el nombre anterior con quién lo cambió (también cuando renombra otra persona con nivel 4, y el nombre sigue siendo de quien lo puso); `rename_page_version` devuelve lo mismo que antes; el mismo nombre (también con espacios de más) y un nombre que no entra no dejan fila; Editar sobre el de otra persona, Ver, una invitada con Editar, sin permiso y una app vieja (503) no renombran ni dejan fila; sacar el nombre y marcar una restauración no dejan fila y el rastro de un nombre sacado sigue; desde la consola queda sin persona, y con la sesión de una cuenta que no existe también (no falla por la clave foránea); la tabla con RLS, sin políticas y sin privilegios (leer, insertar, cambiar y borrar dan 42501, también a quien creó el proyecto y a `anon`); el trigger no lo llama nadie. Con 9 mutantes de la migración: 7 detectados y 2 equivalentes en esta base (sin `revoke` y sin `enable row level security`: acá las tablas nuevas nacen sin privilegios y con RLS). |
| `link_paginas_quien_comparte_permisos.sql` | La lista de páginas con link: quien creó el proyecto y un admin con Editar y crear reciben sus páginas con link vivo (también la que está en la papelera, que ven), con el nivel, quién lo creó y si anda (no anda el de quien ya no puede compartir ni el de una cuenta borrada), sin el vencido ni el revocado; **para cada persona la lista coincide con lo que `get_public_link` contesta página por página**; la dueña del workspace no recibe lo de un proyecto privado de otra persona; un admin que solo ve, un miembro con Editar y crear, un invitado con Editar y crear, Comentar, Ver, sin permiso, sacada, una sesión con contraseña y una sin persona, nada (y siguen viendo la página); `anon` no la ejecuta, tampoco con el header de un link; las cuatro columnas en ese orden, nunca el token; pedir solo `page_id` anda; cambios de rol, vencer, revocar y el proyecto borrado. Con 16 mutantes de la migración, los 16 detectados. |
| `papelera_archivos_todos_permisos.sql` | `trashed_files_all`: **para cada persona da lo mismo que `trashed_files` proyecto por proyecto** (las filas enteras), la fila con solo el proyecto si y solo si ve esa papelera y está vacía, y nada de un proyecto donde `trashed_files` responde `not_allowed`; la dueña (sin el privado de la admin ni el borrado, con el archivado), la admin (el suyo y el que ve), el miembro con Editar y crear; el admin sin permisos, el miembro con Editar, el invitado con Editar y crear, el miembro sin permisos, la sacada, una sesión con contraseña y una sin persona, nada; `anon` no la ejecuta; las columnas son `project_id` más las de `trashed_files`, en orden y con sus tipos (si `trashed_files` suma una, falla); el peso de más de 4 GB, los días, lo pedido y la página de la papelera que lo usa; llamarla no cambia nada; pedida de a páginas con el orden que manda la app (proyecto; adentro, lo último primero; el id), las páginas juntas dan cada fila una sola vez; un proyecto que se vacía, uno restaurado y permisos que suben y bajan. Con 15 mutantes de la migración: 14 detectados y 1 equivalente (sin el filtro de proyectos borrados: `can_see_file_trash` ya da falso). |
| `version_minima_papelera_archivos_permisos.sql` | La versión mínima en `purge_file`: sin mínima pasa todo; con una mínima menor que la primera versión que manda el header, sin header (o vacío) pasa y con uno menor, ilegible o con una forma que la base no lee da el 503 `app_outdated` **sin cambiar nada** (la huella de los archivos, igual); con la mínima en esa versión o más, sin header tampoco pasa; la mínima y las mayores marcan; el permiso y el estado del archivo van antes (un miembro, quien no lo ve, un archivo que no existe y uno en uso reciben su error de siempre); repetir lo ya pedido y confirmar (`media_purged`) andan con una versión vieja y sin header; `anon` no llama; la regla no la ejecuta nadie de afuera y `purge_file` conserva sus permisos. Con 19 mutantes de la migración: 18 detectados y 1 equivalente (la regla después de marcar: el rechazo deshace la marca). |
| `version_minima_equipo_permisos.sql` | La versión mínima en compartir e invitar: los seis triggers y su función; sin mínima anda todo, con y sin header; con una mínima menor a 0.099, con un header más viejo se rechaza y sin header anda; con 0.099 o más, sin header, con un header menor, ilegible o vacío, compartir (una página, el proyecto, cambiar un permiso), sacar un permiso, invitar, sumar a la invitación propia, revocarla, cambiar un rol, sacar a alguien y aceptar una invitación dan el 503 `app_outdated` **sin cambiar nada** (la huella de las tres tablas y el reinicio de las páginas, iguales); repetir lo ya hecho (el mismo permiso, revocar lo revocado, el mismo rol, aceptar sin invitaciones) y leer (`list_members`, `list_invitations`, `list_access`) andan; el permiso va antes (un miembro que comparte, invita o saca a alguien, y una admin que nombra admins o revoca la invitación de otra, reciben su error de siempre); la mínima y las mayores escriben todo; la consola y la clave de servicio no se frenan; `anon` no llama a nada y una sesión no escribe las tablas directo. Con 13 mutantes de la migración: 12 detectados y 1 equivalente (el `when` del trigger de update de `invitations`: sus funciones ya no escriben si no cambia nada). El trigger de alta de `members` lo detecta solo la cuenta de triggers (aceptar una invitación escribe además las otras dos tablas). |
| `papelera_archivos_por_clave_permisos.sql` | `trashed_files_page` (la papelera de archivos de a páginas por clave): recorrida página por página desde la última fila recibida, da a cada persona exactamente las filas de `trashed_files_all()` (y, con un proyecto, las de `trashed_files`), cada una una sola vez y en su orden, con cualquier tamaño de página y aunque la API recorte cada página; termina con la fila sin proyecto; lo que cambia entre dos páginas no corre ni saltea las demás filas; y `trashed_files` sigue dando lo mismo que antes. |
| `link_paginas_sin_recorrer_todo_permisos.sql` | `public_link_pages()` con el permiso mirado una vez por proyecto: a cada sesión le da exactamente las filas de la regla de siempre mirada link por link (`private.can_share` de la página y, para si anda, `private.user_can_share_page` de quien lo creó), en los casos donde el atajo podría equivocarse (el permiso dado página por página, una página de la papelera, un proyecto borrado, un invitado, quien creó el link y ya no comparte), para trece personas y en cinco momentos; y cuenta los permisos de página que se miran: ninguno para quien no puede recibir nada. |
| `link_nombre_sin_rotulo_permisos.sql` | El nombre del visitante sin el rótulo: la base saca «(via link)» del nombre con que un link comenta (`plink_add_comment`) y escribe (`plink_push_page_update`), sin rechazar nada que antes aceptara; un nombre sin el rótulo se guarda exactamente como antes; lo que no admitía (vacío, largo, controles, marcas de dirección) lo sigue rechazando; y las dos funciones siguen siendo de quien eran. |
| `link_rotulo_comentarios_permisos.sql` | `public_link_labels` (de qué link vino un comentario): la creadora del proyecto y un admin con Editar y crear reciben el nivel, quién creó cada link y cómo está (vivo, vencido, apagado y su reemplazo, en la papelera, de quien ya no comparte, de una cuenta borrada, de una rama); un admin con el permiso solo sobre una rama o una hoja (también si además tiene Editar sobre el proyecto entero), solo el de ahí; la dueña del workspace, un miembro que creó otro proyecto y un admin con el permiso sobre una página de otro proyecto, solo lo suyo. **Para cada persona coincide con la regla mirada link por link** (`private.user_can_share_page`) **y con lo que contesta `get_public_link`** de cada página. Nada para un admin que solo ve o con Editar sobre el proyecto entero, un miembro con Editar y crear (sobre el proyecto, una rama o una página), Editar, Comentar, Ver, sin permiso, un invitado (tampoco el que creó un proyecto), alguien sacado, una sesión con contraseña o sin persona; un link que existe y uno que no se contestan igual; `anon` no la ejecuta, tampoco con el header de un link. Solo lo pedido (repetidos y nulos no cuentan), 200 ids sí y 201 `ids_invalid` con el código `22023`, nunca el token ni la página. Cambios de rol, quien lo creó sacada del workspace, vencer, apagar, la rama a la papelera, el proyecto borrado y el purgado. **Cuenta los permisos de página que se miran:** ninguno para quien no comparte nada en el proyecto de los links pedidos (existan o no), 6 para quien comparte el proyecto entero (solo quien creó cada link que anda) y 9 para el admin de una rama. Con 27 mutantes de la función, todos detectados. |
| `compartir_escenas_permisos.sql` | *Share scenes* (`Doc_Compartir_Escenas.md`, B-1): `anon` no ejecuta ninguna de las cuatro funciones, las cuatro son `security definer` con `search_path` vacío y el trigger no lo ejecuta nadie. Solo la dueña o un admin que puede compartir el proyecto lista y comparte: no un miembro que creó el proyecto, un invitado (tampoco uno dueño de un proyecto, que tampoco pide la marca), una cuenta sin membresía, una sesión con contraseña, un admin sin nada en el proyecto o con permiso solo sobre una escena, ni sobre un proyecto ajeno, borrado o inexistente. Sin el interruptor de lo borrado, `clean_off` sin escribir nada. Nivel, correo, listas vacías, repetidas, con nulos o en las dos, 201 páginas. Cada página que no vale da el mismo `page_invalid`, sola o junto a escenas que valen, y no deja permisos, invitaciones ni reinicios; una escena con una locación, un día en la papelera, una carpeta de locaciones o (un episodio) otra escena adentro da `scene_contains_entities`. A un miembro: agrega y reinicia la base de la rama, no baja un Comentar, un Editar revocado vuelve como Ver, no toca un Editar ni el permiso del proyecto, sacar deja la fila revocada, sacar en la papelera (también con un ancestro en la papelera), y con una invitación viva para su correo, `invitation_exists`. A alguien nuevo: una invitación de invitado que se suma sin bajar niveles, sacar da `invitation_remove`, la de otra persona y la de otro rol no cambian, el tope de 200 por invitación. **Un invitado con dos escenas ve solo esas y la ficha de adentro**: ni la tercera, ni la locación, ni el día, ni la carpeta o el episodio de arriba, ni sus filas de `page_updates`, `pull_page_updates` (sin base limpia no baja nada), comentarios (tabla y `list_comments`) ni archivos. `project_page_shares` lista solo este proyecto, los permisos en la papelera con `in_trash`, miembros activos e invitaciones vivas. `pages_with_outside_readers` cuenta invitados, Ver y Comentar (no un Ver tapado por un Editar de arriba, ni la papelera ni otro proyecto). `page_has_outside_readers`: sí a quien edita, no a quien solo ve, a un invitado, con contraseña, sin página o de otro proyecto. El trigger: crear, mover (también una carpeta que lleva un día) y marcar adentro de una escena compartida, no, también como postgres; adentro de una página sin marca o sin lectores, sí; lo que ya estaba se puede seguir cambiando; una carpeta compartida con *Share* sigue recibiendo locaciones. |
| `pedir_escena_permisos.sql` | Pedir una escena desde su link (`Doc_Compartir_Escenas.md`, B-2): las dos tablas con RLS, sin políticas y sin permisos; `anon` no ejecuta ninguna función y `authenticated` no llama a las piezas de adentro; la normalización del texto (tildes, eñe, espacios, la primera palabra). Pedir: sin membresía o con contraseña, `not_member`; un proyecto que existe, uno que no, uno borrado, un texto que nombra uno, uno que no y una escena que no existe dan todos `sent` y dejan su fila; lo mal formado, `target_invalid` sin fila; un repetido (otra forma del texto, la escena en minúsculas) no deja otra fila y renueva como mucho una vez por hora; **la llamada 21 da `rate_limited` exista o no lo pedido**, sin contar de más ni dejar filas, el tope es por persona y la ventana vuelve a empezar a las 24 horas. La lista: la dueña ve el id, «faro» resuelto al proyecto que se llama así entero (no al que empieza con esa palabra), el nombre entero, «mor» en dos filas; un admin con el proyecto, solo ese; un admin sin el proyecto, un miembro que creó otro, un invitado, una sesión con contraseña y alguien sin membresía, nada; ni el de quien ya ve el proyecto entero, ni el de alguien sacado, ni el de más de 30 días. Decidir: sin el interruptor, `clean_off` y sigue pendiente; quien no puede (admin sin el proyecto, miembro que creó el otro, invitado, contraseña, un proyecto que no es del pedido, de más de 30 días) da `request_not_found` sin tocarlo; sin decisión, Editar, sin página, una página sin marca, la carpeta, la ficha, una escena en la papelera o de otro proyecto (`page_invalid`), una escena con una locación adentro (`scene_contains_entities`); dar Ver, una vez, sin dar nada más; nunca baja un Comentar; «mor» se da desde uno y sale de los dos; alguien sacado, `member_not_found` sin invitación; rechazar y el `void` del día. |

**Pruebas de punta a punta** (no están en el repo): crean sus usuarios con la API de administración
(`auth.admin.createUser`, que no pasa por el hook *Before User Created*) y les insertan un proyecto por SQL.
Desde `20260930160000_equipo.sql`, quien creó un proyecto tiene permiso sobre él solo si es miembro activo,
así que cada usuario de prueba necesita además su fila en `members`, en el mismo SQL que crea el proyecto:

```sql
insert into public.members (user_id, role) values ('<id del usuario de prueba>', 'member')
on conflict (user_id) do update set removed_at = null;
```

Con `member` alcanza para todo lo de su proyecto. Si la prueba crea proyectos desde la app, el rol tiene que
ser `admin`.

Dos casos no tienen prueba automática en el repo y se verificaron a mano contra el proyecto real el
2026-09-29: que la API de Storage no deja borrar un archivo, y que dos movimientos simultáneos que juntos
arman un ciclo terminan con el segundo rechazado.

## Preparar un workspace nuevo

`scripts/setup-workspace.mjs` (paso 12 de `Plan_Workspaces.md`) prepara el Supabase de un workspace **nuevo**
con el token personal de su dueño (Management API, `https://api.supabase.com/v1/projects/<ref>/...`). Node 22
o más, sin dependencias (no hace falta `npm install`). La salida es en inglés porque la lee quien sigue la
guía. La lógica está en `scripts/lib/setup.mjs`; lo común con `db-migrate.mjs` (el cliente de la Management
API y las migraciones), en `scripts/lib/management.mjs` y `scripts/lib/migrations.mjs`.

```sh
SUPABASE_ACCESS_TOKEN=sbp_... node scripts/setup-workspace.mjs --ref <ref> --owner-email <correo del dueño> \
  --app-url https://shotdocs.lega.com.ar --smtp-from shotdocs@<dominio> --name "<nombre>" [--dry-run]
```

Opciones: `--ref` (obligatorio, siempre explícito: no se toma de `SUPABASE_URL`, que en esta carpeta apunta a
Wanka), `--owner-email`, `--app-url` (solo el origen, https), `--smtp-from` (remitente del dominio verificado
en Resend), `--name`, `--media-url` (el portero, solo el origen), `--redirect-url` (otra dirección permitida;
se repite), `--smtp-sender-name` (`LGA Shot Docs`), `--smtp-host` (`smtp.resend.com`), `--smtp-port` (`465`),
`--smtp-user` (`resend`), `--new-smtp-password`, `--dry-run`, `--open-invite-signup` y `--help`.
`npm run workspace:setup -- …` es lo mismo.

Qué hace, en orden, y solo lo que falta (se puede correr dos veces sin cambiar nada):

1. **Lee el estado**, sin escribir: `GET /config/auth` (los secretos se descartan apenas llegan: de la
   contraseña SMTP queda solo si hay una guardada) y consultas de una sola sentencia `select` envueltas en
   `begin read only; …; rollback;` (migraciones aplicadas, `workspace_settings`, la cuenta del dueño por su
   correo en `auth.users`, el dueño activo en `members`, los permisos de la función del hook).
2. **Seguros.** No escribe nada si el ref es el de Wanka (`znlvpuddswymxpffgvbz`) ni si el proyecto ya tiene
   `workspace_settings.owner_id` y su correo no es `--owner-email` (o si `members` ya tiene otro dueño
   activo): correrlo pisaría el SMTP (y su contraseña), las plantillas, el registro cerrado y la Site URL de
   ese workspace. En `--dry-run` los muestra y sigue mostrando el plan.
3. **Muestra el plan:** migraciones pendientes, un diff de la configuración de login actual contra la
   deseada (campo por campo; de las plantillas, solo el largo), de dónde sale la contraseña SMTP, si la
   cuenta del dueño existe o se lo invita, y qué cambia en `workspace_settings` y `members`. Con `--dry-run`
   termina acá.
4. **La contraseña SMTP** (la API key de Resend), antes de escribir nada: de `SMTP_PASSWORD`, o se pide por
   la terminal sin mostrarla. Si ya hay una guardada, no la pide ni la reescribe, aunque esté
   `SMTP_PASSWORD` (así correrlo de nuevo no cambia nada), salvo `--new-smtp-password`. Nunca se acepta como
   opción (quedaría en el historial) ni se imprime; un argumento que no es una opción tampoco se repite en el
   error (podría ser una clave pegada).
5. **Migraciones** pendientes, con `applyPending` (lo mismo que `db:migrate`).
6. **Login:** un `PATCH /config/auth` solo con los campos que difieren (más `smtp_pass` si hay una nueva), y
   después vuelve a leer y compara. Los valores son los de Wanka ("Login", abajo) con las direcciones y el
   remitente de este workspace: código de 8 dígitos que vence en 1 hora; plantillas *Magic Link*, *Confirm
   signup* (el mismo HTML que *Magic Link*, con el código) e *Invite* con sus asuntos; límites; SMTP;
   `site_url` = `--app-url`; `uri_allow_list` suma `--app-url/**` y cada `--redirect-url/**` a las que ya
   estaban (no saca ninguna); todo otro proveedor apagado; **registro cerrado** (`disable_signup: true`),
   salvo que ya esté abierto para invitados con el hook conectado (no lo vuelve a cerrar). Si estaba abierto
   **sin** el hook, lo cierra. Nunca toca los campos del hook.
7. **El dueño:** busca su cuenta por correo; si no existe, lo invita (`POST /auth/v1/invite` del proyecto, con
   la clave secreta que lee de `GET /v1/projects/<ref>/api-keys?reveal=true`, que no se guarda ni se
   imprime). Llega el mail de *Invite*: sirve para ver que el correo anda; el dueño entra después con el
   código. Si el hook ya está conectado, no invita (el hook rechazaría el alta) y pide crear la cuenta desde
   el panel.
8. **`workspace_settings` y `members`,** en una transacción: `name` si se pasó `--name`, `local_key` nueva y
   aleatoria (`ws_` y 20 letras y números) **solo si está vacía**, `owner_id` solo si está vacío, `media_url`
   si se pasó `--media-url`, y la fila del dueño en `members` como `owner` (si ya estaba, vuelve a `owner`
   activo). Adentro de la transacción vuelve a mirar que el dueño sea el esperado; si no, no escribe nada.
9. Imprime la dirección del proyecto y la clave publicable (`sb_publishable_…`, para la app y el portero). La
   `anon` vieja (un JWT) no la imprime: si es la única, avisa que hay que crear la publicable en el panel.

Si las migraciones están pendientes, parte del plan de `workspace_settings` depende de ellas (la de miembros,
por ejemplo, carga nombre y clave local en una instalación que ya tiene dueño): el dry-run lo dice, y la
corrida de verdad vuelve a leer después de migrar.

**`--dry-run` no escribe nada.** Además de que todas las ramas que escriben están después del corte, el
cliente (`lib/management.mjs`) frena cualquier pedido que no sea un `GET` o un `POST` a `/database/query` con
una consulta de solo lectura (`begin read only;`, una sola sentencia `select`/`with` sin `;`, `rollback;`):
Postgres rechaza cualquier escritura dentro de esa transacción, y el cliente corta antes de llegar a la red.
**Contra Wanka, solo `--dry-run`** (`Plan_Workspaces.md`, paso 12): de verdad, los seguros no lo dejan. Nunca
se crean proyectos de Supabase para probarlo; las pruebas usan un Supabase falso en memoria.

**Tope de tiempo por pedido (v0.224).** Si la Management API acepta un pedido y no contesta nunca, `setup-workspace`
y `db:migrate` esperaban para siempre. Ahora cada pedido tiene su tope (`AbortSignal.timeout` en
`lib/management.mjs`, como el del portero): **un minuto** las lecturas y los ajustes, y **diez minutos** el SQL
(`/database/query`). El SQL es un pedido que tarda lo que tarde la consulta, así que una migración o una prueba larga
que está respondiendo no se corta: la API corta por su cuenta cerca de los 100 segundos, y los diez minutos solo
terminan un pedido que ya no va a contestar. Al vencer, el comando dice qué pedido fue; con SQL avisa que la consulta
pudo haber corrido igual y que hay que mirar la base antes de repetirla. Se cambian desde la terminal, en segundos:
`SUPABASE_API_TIMEOUT` y `SUPABASE_QUERY_TIMEOUT` (D320).

**`--open-invite-signup`** es un paso aparte (no hace el resto): abre el registro solo para invitados, como
"Abrir el registro solo para invitados" (abajo), pasos 4, 5 y 7 (no conecta el hook opcional *Custom Access
Token* del paso 6: si fallara, no entraría nadie, y se prueba a mano). Pide que ya esté todo lo anterior (migraciones
al día, la función del hook con sus permisos `t`, `t`, `f`, dueño, SMTP y las plantillas con el código);
conecta el hook con el registro todavía cerrado, verifica que quedó conectado y que la función rechaza con
403 un correo sin invitación (una consulta de solo lectura), y **recién después** abre el registro. Si al
abrir el hook no quedó prendido, vuelve a cerrar el registro. Si ya está abierto con el hook, no hace nada.
La prueba desde la app (un correo sin invitación y uno invitado) queda a mano.

**Lo que mira sin cambiar (desde v0.221).** Dos cosas que la app supone de un workspace y que el comando solo avisa
(una línea *Note* en lo que imprime, también con `--dry-run`): (1) el **tope de filas por pedido** de la API
(`GET /postgrest` de la Management API, `max_rows`; de la respuesta, que trae un secreto, se usa solo ese número, y
se pide **una vez por corrida**): si es menor que 1000, las listas largas (el árbol, los comentarios de una página, los
usos de archivos) llegarían cortadas, porque la app toma una página con menos de 1000 filas por la última; la papelera
de archivos ya no depende de eso. Si no se puede leer, lo dice (sin el error de la API) y pide mirarlo a mano. El aviso
nombra el ajuste (*Max rows*, en los ajustes de la Data API del proyecto) sin dar el camino del panel, que no está
verificado y cambia. (2) el **CORS del portero**, cuando el workspace ya tiene su dirección (`--media-url` o la
guardada): le hace la consulta previa que haría el navegador (`OPTIONS /pass`, sin sesión, con un tope de 10 segundos:
un portero que no contesta se avisa y no frena el comando) y avisa si no acepta la dirección de la app
(`APP_ORIGINS`) o alguno de los headers que la app manda (`GATEWAY_HEADERS` en `scripts/lib/setup.mjs`, que una prueba
compara con el `cors` de `portero/src/core.ts`): es un portero anterior a la app, y se arregla sincronizando el fork.
Queda sin tope de tiempo todo lo que el comando le pide a la Management API de Supabase (`scripts/lib/management.mjs`),
incluida esa lectura: si la API acepta el pedido y no contesta, el comando espera lo que espere Node. Mismo arreglo
que el del portero (una señal con plazo); pendiente.

Pruebas: `scripts/setup-workspace.test.mjs` (entra en `npm test`): la configuración deseada, el diff, que los
secretos no salen, los seguros, que la clave local y el dueño no se pisan, que dry-run no escribe (con un
`fetch` falso que falla ante cualquier pedido que no sea `GET` o una consulta de solo lectura, también contra
un "Wanka" de mentira), que una corrida de verdad deja todo y la segunda no cambia nada (tampoco la
contraseña SMTP con `SMTP_PASSWORD` puesta), que no se imprime la clave `anon` vieja, que las migraciones se
encuentran desde una carpeta con espacios, y el orden del registro para invitados.

## Login

La configuración de login vive en el panel de Supabase (Authentication), no en la base: no entra en las
migraciones ni en las copias de seguridad. Esta sección tiene todo lo necesario para rearmar un proyecto
igual. Los valores son los de Wanka, leídos del proyecto el 2026-09-30; cada uno lleva dónde está en el
panel y su nombre en la Management API (`/v1/projects/<ref>/config/auth`). Si se cambia algo en el panel,
se actualiza acá (y el HTML en `supabase/templates/` si es una plantilla).

Cómo entra la gente:

- La app manda el mail con `signInWithOtp`. Se entra con el **código** (escrito en la app) o con el
  **link** del mail. En el iPhone hace falta el código: el link abre Safari, no la app instalada.
- **Registro abierto solo para invitados** (D-09; en Wanka desde el 2026-10-20, D768): el hook *Before User
  Created* conectado a `private.hook_before_user_created` rechaza los correos sin una invitación viva en
  `invitations` (la app muestra el aviso de pedir una invitación), y una persona invitada desde *Members* crea
  su cuenta al pedir el código. Hasta ese día el registro estaba cerrado (`disable_signup: true`) y un
  invitado sin cuenta previa veía ese mismo aviso: Supabase corta el pedido antes de mirar la invitación.
  Orden obligatorio al rearmarlo: **primero** el hook conectado y probado, **después** el registro abierto.
  Al revés, el registro quedaría abierto para cualquiera. Paso a paso: "Abrir el registro solo para
  invitados", abajo.

### Proveedores y registro

*Authentication → Sign In / Providers*:

- **Email** prendido (`external_email_enabled: true`).
- Todo lo demás apagado: teléfono (`external_phone_enabled`), usuarios anónimos
  (`external_anonymous_users_enabled`), Google, Apple, GitHub y el resto de los `external_*_enabled`,
  Web3, SAML (`saml_enabled`), passkeys (`passkey_enabled`) y el servidor OAuth (`oauth_server_enabled`).
- **Allow new users to sign up** prendido desde el 2026-10-20 (`disable_signup: false`), con el hook
  *Before User Created* conectado, que deja crear cuenta solo a los correos invitados. Antes, apagado.
- **Confirm email** prendido (`mailer_autoconfirm: false`): una cuenta nueva confirma su correo antes de
  entrar, y no se entra con un correo sin verificar (`mailer_allow_unverified_email_sign_ins: false`).
- **Secure email change** prendido (`mailer_secure_email_change_enabled: true`, la doble confirmación):
  para cambiar el correo de una cuenta hay que confirmar desde la dirección vieja y desde la nueva.
- **Código de 8 dígitos** que **vence en 1 hora** (*Email → Email OTP Length / Expiration*,
  `mailer_otp_length: 8` y `mailer_otp_exp: 3600`). Supabase trae 6; la app acepta de 6 a 10
  (`src/ui/Login.tsx`).
- Contraseñas: la app no las usa y la base no las acepta: una sesión abierta con contraseña no ve ni puede
  nada (`private.session_allowed`, ver "Abrir el registro solo para invitados"). Desde el 2026-10-03 (paso 1 del MCP,
  `Doc_Asistente.md`): cambiar la contraseña pide la actual (`security_update_password_require_current_password: true`)
  y, en una sesión de más de 24 horas, un código por correo (`security_update_password_require_reauthentication: true`).
  El resto, de fábrica (`password_min_length: 6`, sin chequeo de contraseñas filtradas).
- Verificación en dos pasos: desde el 2026-10-03 no se pueden agregar códigos de app autenticadora
  (`mfa_totp_enroll_enabled: false`; `mfa_totp_verify_enabled` sigue de fábrica); la app no los ofrece. Por teléfono
  y WebAuthn, apagados.
- Hooks: *Custom Access Token* **conectado desde el 2026-10-03** (`hook_custom_access_token_enabled: true`,
  `hook_custom_access_token_uri: "pg-functions://postgres/private/hook_custom_access_token"`; paso 1 del MCP).
  *Before User Created* **conectado desde el 2026-10-20** (`hook_before_user_created_enabled: true`,
  `hook_before_user_created_uri: "pg-functions://postgres/private/hook_before_user_created"`; ver "Abrir el
  registro solo para invitados"). Los demás apagados (`hook_*_enabled: false`). Captcha apagado
  (`security_captcha_enabled: false`).

### Abrir el registro solo para invitados

**Hecho en Wanka el 2026-10-20** (D768; lo destapó la primera invitación real: el invitado veía «No hay ninguna
cuenta con este correo»). La función del hook viene con `20260930160000_equipo.sql`, pero conectarla es
configuración de login: se hace a mano, por la Management API, **en este orden y nunca al revés**. En un
workspace nuevo, los pasos 4, 5 (una verificación automática; la prueba desde el panel queda a mano) y 7 los
hace `setup-workspace.mjs --open-invite-signup` ("Preparar un workspace nuevo"); el hook opcional del paso 6
no lo toca. En Wanka, todo a mano (el script se niega contra Wanka a propósito). La prueba del paso 5 se hizo
sin el panel: `POST /auth/v1/invite` con la clave secreta y un correo sin invitación dio 403 «Signups not
allowed for this email…» sin crear usuario; con el registro abierto, `POST /auth/v1/otp` con la clave
publicable y ese correo dio lo mismo (la configuración tarda ~1 minuto en propagarse: hasta entonces sigue
contestando `signup_disabled`). Qué hace
Supabase (documentación *Before User Created Hook* y código de Supabase Auth): antes de crear una cuenta
(registro con código o link, invitación desde el panel, proveedores externos, anónimos) llama a
`select "private"."hook_before_user_created"(evento)` como `supabase_auth_admin`, con el evento
`{"metadata": {...}, "user": {"email": ..., ...}}`. Si la función devuelve `{}`, sigue; si devuelve
`{"error": {"http_code": 403, "message": "..."}}`, no crea la cuenta y la app recibe ese mensaje (empieza
con "Signups not allowed", así que la app muestra el aviso de pedir una invitación). Crear usuarios con la
API de administración (`auth.admin.createUser`) no pasa por el hook. Con el registro cerrado, el registro
por código corta antes de llegar al hook; la invitación desde el panel no.

1. **La migración aplicada.** Control en el SQL Editor (tiene que dar `t`, `t`, `f`):

   ```sql
   select has_function_privilege('supabase_auth_admin', 'private.hook_before_user_created(jsonb)', 'execute'),
          has_schema_privilege('supabase_auth_admin', 'private', 'usage'),
          has_function_privilege('authenticated', 'private.hook_before_user_created(jsonb)', 'execute');
   ```
2. **La plantilla de alta con el código.** Una cuenta nueva que pide código no recibe *Magic Link* sino
   *Confirm signup* (`mailer_templates_confirmation_content`, asunto `mailer_subjects_confirmation`), y la
   de fábrica trae solo el link: en el iPhone no se podría entrar. Antes de abrir, cargarle el mismo
   contenido que a *Magic Link* (con `{{ .Token }}` y `{{ .ConfirmationURL }}`), por ejemplo con el `jq` de
   "Rearmar la configuración" (paso 3) sumando
   `mailer_templates_confirmation_content: $magic` y `mailer_subjects_confirmation: "Your Shot Docs code: {{ .Token }}"`.
3. **Una invitación de prueba** (con la sesión del dueño desde la app, o en el SQL Editor):

   ```sql
   insert into public.invitations (email, role, invited_by)
   values ('prueba@dominio-del-duenio', 'guest', (select owner_id from public.workspace_settings));
   ```
4. **Conectar el hook**, con el registro todavía cerrado. Guardar como `hook.json`:

   ```json
   {
     "hook_before_user_created_enabled": true,
     "hook_before_user_created_uri": "pg-functions://postgres/private/hook_before_user_created"
   }
   ```

   ```sh
   curl -sS -X PATCH "https://api.supabase.com/v1/projects/<ref>/config/auth" \
     -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" \
     --data @hook.json |
   jq '{hook_before_user_created_enabled, hook_before_user_created_uri, disable_signup}'
   ```

   Tiene que mostrar el hook prendido, la dirección de arriba y `disable_signup: true`.
5. **Probar el hook** desde el panel (*Authentication → Users → Invite user*, que pasa por el hook aunque el
   registro esté cerrado): un correo sin invitación tiene que dar el error "Signups not allowed for this
   email…" y no aparecer en la lista; el de la invitación de prueba tiene que crearse. Si algo falla, se
   apaga con `{"hook_before_user_created_enabled": false}` y el registro sigue cerrado. Desde que el hook
   está prendido, invitar desde el panel pide una invitación en `invitations` antes.
6. **Contraseñas: ya cubierto en la base, y opcionalmente también en el login.** Con el registro abierto
   Supabase no deja apagar el alta con contraseña del proveedor Email. Alguien que sepa un correo invitado
   podría crear esa cuenta con una contraseña suya (`POST /auth/v1/signup` con correo y contraseña: el hook
   la deja pasar porque el correo está invitado); cuando el invitado entra con el código, confirma esa misma
   cuenta, que conserva la contraseña. Por eso la base no acepta sesiones abiertas con contraseña: si el
   token trae en `amr` un `method` `password` (sigue ahí al renovarlo, aunque después haya un segundo
   factor), `workspace_role()` da null, todos los niveles dan 0, no se ve ni `members` ni `grants`,
   `media_whoami` no da dueño y `accept_invitations` responde `session_not_allowed`. La app entra solo con
   código o link (`otp`, `magiclink`, `email/signup`), que no cambian. Esto no depende de ningún hook.
   Además, si se quiere que esas sesiones ni siquiera reciban un token, está el hook *Custom Access Token*
   (gratis) con `private.hook_custom_access_token`: rechaza el ingreso con contraseña y la renovación de una
   sesión que se abrió así, y deja pasar todo lo demás sin tocar los claims. Corre en cada ingreso y en cada
   renovación de todos: si fallara, no entraría nadie. Se conecta igual que el otro, probándolo antes de
   abrir (entrar y salir con código en la app):

   ```json
   {
     "hook_custom_access_token_enabled": true,
     "hook_custom_access_token_uri": "pg-functions://postgres/private/hook_custom_access_token"
   }
   ```

   Se apaga con `{"hook_custom_access_token_enabled": false}`. **En Wanka está conectado desde el 2026-10-03** (paso 1
   del MCP, `Doc_Asistente.md`).
7. **Recién ahora, abrir el registro.** `signup.json`:

   ```json
   { "disable_signup": false }
   ```

   ```sh
   curl -sS -X PATCH "https://api.supabase.com/v1/projects/<ref>/config/auth" \
     -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" \
     --data @signup.json |
   jq '{hook_before_user_created_enabled, hook_before_user_created_uri, disable_signup}'
   ```
8. **Probar en la app:** pedir un código con un correo sin invitación (tiene que verse el aviso de pedir una
   invitación y no crearse la cuenta) y con uno invitado (llega el código, entra y la app aplica la
   invitación con `accept_invitations()`).
9. Actualizar esta sección y `login.json` de "Rearmar la configuración" (`disable_signup: false` y los
   campos de los hooks; al rearmar, igual van en `PATCH` separados y en este orden).

Para cerrar de nuevo, al revés: primero `{"disable_signup": true}`, después apagar el hook. Nunca el hook
apagado con el registro abierto.

### Direcciones permitidas

*Authentication → URL Configuration*:

- **Site URL**: `https://shotdocs.lega.com.ar` (`site_url`).
- **Redirect URLs** (`uri_allow_list`, una sola cadena separada por comas):
  - `https://shotdocs.lega.com.ar/**`
  - `https://shotdocs.cold-salad-d599.workers.dev/**` (la dirección del hosting)
  - `http://localhost:5173/**` y `http://localhost:4173/**` (desarrollo y vista previa)
- Un link de login que pide volver a una dirección que no está en la lista termina en la Site URL. Otro
  workspace pone acá sus propias direcciones.

### Sesiones

*Authentication → Sessions* (la duración del token está en la configuración de JWT del proyecto):

- El token de acceso dura **1 hora** (`jwt_exp: 3600`); la app lo renueva sola.
- **Rotación del refresh token** prendida (`refresh_token_rotation_enabled: true`), con **10 segundos**
  para reusar el anterior (`security_refresh_token_reuse_interval: 10`): cubre dos pestañas que renuevan
  a la vez.
- Sin vencimiento de sesión por tiempo ni por inactividad (`sessions_timebox: 0`,
  `sessions_inactivity_timeout: 0`) y con varias sesiones por cuenta (`sessions_single_per_user: false`):
  quien entró sigue adentro en cada dispositivo hasta que sale.

### Límites

*Authentication → Rate Limits* (y *Emails → SMTP Settings* para el último):

| Campo | Valor | Qué limita |
|---|---|---|
| `rate_limit_email_sent` | 30 | Mails por hora, en todo el proyecto. |
| `rate_limit_otp` | 30 | Pedidos de ingreso (mails de código) cada 5 minutos, por IP. |
| `rate_limit_verify` | 30 | Códigos o links verificados cada 5 minutos, por IP. |
| `rate_limit_token_refresh` | 150 | Renovaciones de sesión cada 5 minutos, por IP. |
| `rate_limit_anonymous_users` | 30 | Ingresos anónimos por hora, por IP (están apagados). |
| `rate_limit_sms_sent` | 30 | SMS por hora (no se usan). |
| `rate_limit_web3` | 30 | Ingresos Web3 cada 5 minutos, por IP (no se usan). |
| `smtp_max_frequency` | 60 | Segundos mínimos entre dos mails a la misma dirección: pedir otro código antes da error. |

### Plantillas

*Authentication → Emails → Templates*. Hay dos personalizadas; el HTML está en el repo:

| Plantilla | Asunto (`mailer_subjects_*`) | Cuerpo (`mailer_templates_*_content`) |
|---|---|---|
| *Magic Link* (`magic_link`) | `Your Shot Docs code: {{ .Token }}` | `supabase/templates/magic_link.html`: el código grande y un botón con el link; avisa que los dos vencen en 1 hora y sirven una vez. |
| *Invite* (`invite`) | `You are invited to LGA Shot Docs` | `supabase/templates/invite.html`: la del mail que llega al invitar desde el panel, con un botón para aceptar y crear la cuenta. |

- Las variables `{{ .Token }}` (el código) y `{{ .ConfirmationURL }}` (el link) las completa Supabase.
- Un workspace nuevo preparado con `setup-workspace.mjs` trae además *Confirm signup* con el HTML de
  `magic_link.html` y el asunto del código (hace falta para abrir el registro a invitados); en Wanka todavía no.
- Las demás plantillas quedan como vienen de fábrica, con sus asuntos de fábrica: *Confirm signup*
  (`Confirm your email address`), *Change email* (`Confirm your new email address`), *Reset password*
  (`Reset your password`) y *Reauthentication* (`{{ .Token }} is your verification code`).
- Los avisos de seguridad (correo, contraseña o teléfono cambiados, métodos de ingreso o de verificación
  agregados o quitados) están apagados (`mailer_notifications_*_enabled: false`).

### Correo propio (SMTP)

Sin SMTP propio, Supabase manda unos pocos mails por hora, solo a miembros del proyecto, y no deja cambiar
las plantillas: el mail trae el link pero no el código. Para usar la app hace falta un SMTP. Wanka usa
[Resend](https://resend.com) (gratis hasta 3000 mails por mes):

1. En Resend, agregar el dominio propio (por ejemplo `ejemplo.com`) con el *return-path* `send` y **sin
   seguimiento de clicks ni de aperturas** (reescribir los links rompe el de login). Cargar los registros
   DNS que pide (un TXT de DKIM y los de `send`; no tocan el correo que ya tenga el dominio) y esperar a que
   figure como verificado.
2. Crear una API key solo de envío para ese dominio.
3. En Supabase → Authentication → Emails → **SMTP Settings**: host `smtp.resend.com` (`smtp_host`),
   puerto `465` (`smtp_port`), usuario `resend` (`smtp_user`), contraseña = la API key (`smtp_pass`), y
   un remitente del dominio con su nombre (`smtp_admin_email` y `smtp_sender_name`). En Wanka el
   remitente es `shotdocs@lega.com.ar`, con nombre `LGA Shot Docs`. La clave se carga solo ahí: nunca va
   al repo ni a un archivo.
4. Cargar el resto de la configuración (ver "Rearmar la configuración", abajo).

El SMTP de Gmail o Google Workspace también sirve, pero exige verificación en 2 pasos y una contraseña de
aplicación en la cuenta que manda.

### Rearmar la configuración

En un workspace nuevo lo hace `setup-workspace.mjs` ("Preparar un workspace nuevo"), también para rearmarlo:
se vuelve a correr con las mismas opciones. A mano, con un token personal de Supabase (el mismo de las
migraciones), en este orden:

1. **El dueño carga el SMTP completo a mano**, con la contraseña, como dice "Correo propio" (paso 3).
2. **Los valores**, con un `PATCH`. Es un cambio parcial: lo que no va en el JSON no se toca, así que la
   contraseña SMTP del paso 1 queda. Guardar esto como `login.json` (no lleva secretos), con las
   direcciones y el remitente del workspace que se arma:

   ```json
   {
     "site_url": "https://shotdocs.lega.com.ar",
     "uri_allow_list": "https://shotdocs.lega.com.ar/**,https://shotdocs.cold-salad-d599.workers.dev/**,http://localhost:5173/**,http://localhost:4173/**",
     "disable_signup": true,
     "external_email_enabled": true,
     "external_phone_enabled": false,
     "external_anonymous_users_enabled": false,
     "mailer_autoconfirm": false,
     "mailer_allow_unverified_email_sign_ins": false,
     "mailer_secure_email_change_enabled": true,
     "mailer_notifications_email_changed_enabled": false,
     "mailer_notifications_identity_linked_enabled": false,
     "mailer_notifications_identity_unlinked_enabled": false,
     "mailer_notifications_mfa_factor_enrolled_enabled": false,
     "mailer_notifications_mfa_factor_unenrolled_enabled": false,
     "mailer_notifications_password_changed_enabled": false,
     "mailer_notifications_phone_changed_enabled": false,
     "mfa_totp_enroll_enabled": true,
     "mfa_totp_verify_enabled": true,
     "mfa_phone_enroll_enabled": false,
     "mfa_phone_verify_enabled": false,
     "mfa_web_authn_enroll_enabled": false,
     "mfa_web_authn_verify_enabled": false,
     "password_min_length": 6,
     "sessions_timebox": 0,
     "sessions_inactivity_timeout": 0,
     "sessions_single_per_user": false,
     "mailer_otp_length": 8,
     "mailer_otp_exp": 3600,
     "jwt_exp": 3600,
     "refresh_token_rotation_enabled": true,
     "security_refresh_token_reuse_interval": 10,
     "rate_limit_email_sent": 30,
     "rate_limit_otp": 30,
     "rate_limit_verify": 30,
     "rate_limit_token_refresh": 150,
     "smtp_host": "smtp.resend.com",
     "smtp_port": "465",
     "smtp_user": "resend",
     "smtp_admin_email": "shotdocs@lega.com.ar",
     "smtp_sender_name": "LGA Shot Docs",
     "smtp_max_frequency": 60,
     "mailer_subjects_magic_link": "Your Shot Docs code: {{ .Token }}",
     "mailer_subjects_invite": "You are invited to LGA Shot Docs"
   }
   ```

   ```sh
   curl -sS -X PATCH "https://api.supabase.com/v1/projects/<ref>/config/auth" \
     -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" \
     --data @login.json
   ```

   Los otros proveedores ya vienen apagados en un proyecto nuevo; si no, se suman al JSON con `false`.
3. **Las plantillas**, leyendo los HTML del repo:

   ```sh
   jq -n --rawfile magic supabase/templates/magic_link.html --rawfile invite supabase/templates/invite.html \
     '{mailer_templates_magic_link_content: $magic, mailer_templates_invite_content: $invite}' |
   curl -sS -X PATCH "https://api.supabase.com/v1/projects/<ref>/config/auth" \
     -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" --data @-
   ```
4. **Control**: leer la configuración y mirar solo algunos campos. La respuesta del `GET` trae secretos
   (entre ellos la contraseña SMTP): siempre filtrada, nunca guardada entera ni pegada en ningún lado.

   ```sh
   curl -sS "https://api.supabase.com/v1/projects/<ref>/config/auth" \
     -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" |
   jq '{site_url, uri_allow_list, disable_signup, mailer_otp_length, mailer_otp_exp, rate_limit_email_sent, smtp_host, smtp_admin_email}'
   ```
5. Probar: pedir un código con una cuenta invitada, ver que llega con el asunto y el código de 8 dígitos,
   y que un correo sin cuenta recibe el aviso de pedir una invitación.

**Nunca `supabase config push` contra Wanka.** Ese comando sube la configuración de login de un
`supabase/config.toml` al proyecto y pisa lo que haya: se llevaría el SMTP (y su contraseña), las
plantillas y el registro cerrado. El repo no tiene `config.toml` a propósito; si alguna vez se escribe
uno, es solo de referencia.
