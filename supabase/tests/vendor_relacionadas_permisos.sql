-- Pruebas de lo relacionado con las escenas de un vendor y de las secciones (20261221120000_vendor_relacionadas.sql,
-- Docs/Doc_Compartir_Escenas.md, sección 14, D857): las puertas (anon, la tabla cerrada, security definer, las piezas de
-- adentro no se ejecutan); quién publica relaciones (dueña y quien edita el proyecto entero; con Comentar, un invitado
-- que edita, quien edita una sola página, con contraseña o con el interruptor apagado, no) y quién lee el resumen y la
-- lista; el filtro de páginas (una carpeta, una escena, algo con una escena adentro, sin tipo, «None of these», otro
-- tipo, en la papelera, de otro proyecto, una escena que no lo es) y la forma del pedido; el resumen; el vendor ve la
-- relacionada y lo de adentro con Ver, y **no** una hermana, ni la carpeta, ni su contenido; las secciones (solo las de
-- arriba, con los ajustes reducidos; nada para quien ve todo o nada); la lista de vendors cuenta lo relacionado y la
-- ventana vieja no lo muestra; sacar la relación, la escena o el correo saca el permiso; los artistas; una invitación
-- pendiente que se acepta; quien ya ve más no recibe nada; un permiso relacionado que *Share* toca deja de serlo; **un
-- permiso relacionado vale solo para su página** (un decorado ajeno adentro de una locación relacionada, lo que se mueve
-- o se crea adentro, y su contenido, comentarios y archivos: nada se ve); una página que pasa a ser carpeta deja de
-- darse; y la papelera (la escena o una de arriba va y vuelve: lo relacionado se va y vuelve en el mismo cambio, y la
-- lista dice lo que el vendor ve). Corre dentro de una transacción que se deshace al final. Si todo pasa, devuelve 'ok'.

begin;

update public.workspace_settings set clean_min_version = null where id;

create function pg_temp.u(s text) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-8000-00000000' || s)::uuid;
$$;

create function pg_temp.as_user(s text, method text default 'otp') returns void language sql as $$
  select set_config('role', 'authenticated', true),
         set_config('request.jwt.claims',
                    json_build_object('sub', pg_temp.u(s), 'role', 'authenticated',
                                      'amr', json_build_array(json_build_object('method', method, 'timestamp', 1)))::text, true),
         set_config('request.headers', json_build_object('x-shotdocs-version', '9.999')::text, true);
$$;

create function pg_temp.as_postgres() returns void language sql as $$
  select set_config('role', 'postgres', true),
         set_config('request.jwt.claims', '', true),
         set_config('request.headers', '', true);
$$;

create function pg_temp.val(stmt text) returns text language plpgsql as $$
declare
  v text;
begin
  execute stmt into v;
  return coalesce(v, '<null>');
exception when others then
  return 'error:' || sqlerrm;
end;
$$;

create function pg_temp.check(got text, want text, what text) returns void language plpgsql as $$
begin
  if got is distinct from want then
    raise exception 'FALLA: % (dio %, se esperaba %)', what, got, want;
  end if;
end;
$$;

create function pg_temp.run_as(who text, stmt text, method text default 'otp') returns text language plpgsql as $$
declare
  r text;
begin
  perform pg_temp.as_user(who, method);
  r := pg_temp.val(stmt);
  perform pg_temp.as_postgres();
  return r;
end;
$$;

-- `set_scene_links` sobre PR (o `proj`) como `who`: la respuesta en texto. `scenes` y `links` son listas de sufijos:
-- 'f2b2,f2b3' y 'f2b2>f2bc:day,f2b2>f2b6:location'.
create function pg_temp.links_json(links text) returns jsonb language sql as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'scene', pg_temp.u(split_part(x, '>', 1)),
           'page', pg_temp.u(split_part(split_part(x, '>', 2), ':', 1)),
           'kind', split_part(x, ':', 2))), '[]'::jsonb)
  from unnest(string_to_array(nullif(links, ''), ',')) x;
$$;
create function pg_temp.sl(who text, scenes text, links text, method text default 'otp', proj text default 'f2e0')
returns text language sql as $$
  select pg_temp.run_as(who, format('select public.set_scene_links(%L, %L::uuid[], %L::jsonb)::text', pg_temp.u(proj),
    (select coalesce(array_agg(pg_temp.u(x)), '{}') from unnest(string_to_array(nullif(scenes, ''), ',')) x),
    pg_temp.links_json(links)), method);
$$;

-- `save_scene_vendors` (el proyecto) y `save_vendor_team` (el equipo) sobre PR: 'ok' o el error.
create function pg_temp.sv(who text, ops text) returns text language sql as $$
  select case when r like 'error:%' then r else 'ok' end
  from pg_temp.run_as(who, format('select public.save_scene_vendors(%L, %L::jsonb)::text', pg_temp.u('f2e0'), ops)) r;
$$;
create function pg_temp.st(who text, ops text) returns text language sql as $$
  select case when r like 'error:%' then r else 'ok' end
  from pg_temp.run_as(who, format('select public.save_vendor_team(%L, %L::jsonb)::text', pg_temp.u('f2e0'), ops)) r;
$$;

-- El id de un vendor o artista vivo de PR por su nombre.
create function pg_temp.vid(name text) returns uuid language sql as $$
  select id from public.scene_vendors where project_id = pg_temp.u('f2e0') and name = $1 and deleted_at is null;
$$;

-- Los permisos vivos de `who` sobre páginas: «sufijo:nivel:vendor» y una `r` al final si es relacionado; o '(ninguno)'.
create function pg_temp.grants_of(who text) returns text language sql as $$
  select coalesce(string_agg(right(g.page_id::text, 4) || ':' || g.level || ':' || coalesce(v.name, '-')
                             || case when g.related then ':r' else '' end, ',' order by g.page_id), '(ninguno)')
  from public.grants g left join public.scene_vendors v on v.id = g.vendor_id
  where g.user_id = pg_temp.u(who) and g.page_id is not null and g.revoked_at is null;
$$;

-- Las relaciones guardadas de PR: «escena>página:tipo», ordenadas.
create function pg_temp.links() returns text language sql as $$
  select coalesce(string_agg(right(l.scene_id::text, 4) || '>' || right(l.page_id::text, 4) || ':' || l.kind, ','
                             order by l.scene_id, l.page_id), '(ninguna)')
  from public.scene_links l where l.project_id = pg_temp.u('f2e0');
$$;

-- ¿`who` ve la página? (la RLS de `pages`): '1' o '0'.
create function pg_temp.sees(who text, page text) returns text language sql as $$
  select pg_temp.run_as(who, format('select count(*)::text from public.pages where id = %L', pg_temp.u(page)));
$$;

-- Las secciones de PR para `who`: los títulos, en orden; o el error.
create function pg_temp.skel(who text, method text default 'otp') returns text language sql as $$
  select pg_temp.run_as(who, format(
    'select coalesce(string_agg(x ->> ''title'', '','' order by x ->> ''title''), ''(ninguna)'')
     from jsonb_array_elements(public.visible_skeleton(%L)) x', pg_temp.u('f2e0')), method);
$$;

create function pg_temp.vinv(p_email text) returns text language sql security definer as $$
  select coalesce(string_agg(v.name, ',' order by v.name), '(ninguna)')
  from private.live_vendor_invitations(p_email) i join public.scene_vendors v on v.id = i.vendor_id;
$$;

-- ---------------------------------------------------------------------------------------------------
-- Datos
-- ---------------------------------------------------------------------------------------------------
-- o (dueña); e (miembro con Editar sobre PR: su app publica); c (miembro con Comentar sobre PR); g (invitado con Editar
-- y crear páginas sobre PR); v (invitado: el vendor Norte); s (invitada: artista); n (cuenta nueva, sin membresía);
-- m (miembro con Comentar sobre el día D1, por *Share*); p (miembro con Editar sobre una sola página, PRE).
update public.members set removed_at = now() where role = 'owner' and removed_at is null;
insert into auth.users (id, email, aud, role, email_confirmed_at) values
  (pg_temp.u('f2a0'), 'vr-o@test.invalid', 'authenticated', 'authenticated', now()),
  (pg_temp.u('f2a1'), 'vr-e@test.invalid', 'authenticated', 'authenticated', now()),
  (pg_temp.u('f2a2'), 'vr-c@test.invalid', 'authenticated', 'authenticated', now()),
  (pg_temp.u('f2a3'), 'vr-g@test.invalid', 'authenticated', 'authenticated', now()),
  (pg_temp.u('f2a4'), 'vr-v@test.invalid', 'authenticated', 'authenticated', now()),
  (pg_temp.u('f2a5'), 'vr-s@test.invalid', 'authenticated', 'authenticated', now()),
  (pg_temp.u('f2a6'), 'vr-n@test.invalid', 'authenticated', 'authenticated', now()),
  (pg_temp.u('f2a7'), 'vr-m@test.invalid', 'authenticated', 'authenticated', now()),
  (pg_temp.u('f2a8'), 'vr-p@test.invalid', 'authenticated', 'authenticated', now());
insert into public.members (user_id, role) values
  (pg_temp.u('f2a0'), 'owner'), (pg_temp.u('f2a1'), 'member'), (pg_temp.u('f2a2'), 'member'), (pg_temp.u('f2a3'), 'guest'),
  (pg_temp.u('f2a4'), 'guest'), (pg_temp.u('f2a5'), 'guest'), (pg_temp.u('f2a7'), 'member'), (pg_temp.u('f2a8'), 'member');
insert into public.workspaces (id, owner_id, name) values
  (pg_temp.u('f2e0'), pg_temp.u('f2a0'), 'PR'),
  (pg_temp.u('f2e1'), pg_temp.u('f2a0'), 'Q');
-- PR:
--   PRE › ESC (carpeta de escenas) › S1, S2, S3
--       › LOCS (carpeta de locaciones) › L1 (sin marca: locación por la carpeta), L2 (locación › S9, una escena adentro),
--                                        L3 (locación, de nadie), NO («None of these»), TR (locación, en la papelera),
--                                        LSUB (una carpeta de locaciones adentro de la carpeta: por arriba sería locación)
--   ROD › SEM (carpeta de reportes del día, con un ajuste de más) › D1 (día › F, sus fotos), D2 (sin marca), P1 (plan),
--                                                                  D3 (día, de nadie)
--   SCO (carpeta de scoutings) › SC1 (sin marca)
--   TST (carpeta de pruebas) › T1 (prueba)
--   X (una página suelta, sin tipo)
-- Q: QS (escena), QD (día).
insert into public.pages (id, workspace_id, parent_id, title, sort_key, settings) values
  (pg_temp.u('f2b0'), pg_temp.u('f2e0'), null, 'PRE', 'a0', '{}'),
  (pg_temp.u('f2b1'), pg_temp.u('f2e0'), pg_temp.u('f2b0'), 'ESC', 'a0', '{"holds": "scene"}'),
  (pg_temp.u('f2b2'), pg_temp.u('f2e0'), pg_temp.u('f2b1'), 'S1', 'a0', '{"entity": {"kind": "scene", "code": "101"}}'),
  (pg_temp.u('f2b3'), pg_temp.u('f2e0'), pg_temp.u('f2b1'), 'S2', 'a1', '{"entity": {"kind": "scene", "code": "102"}}'),
  (pg_temp.u('f2b4'), pg_temp.u('f2e0'), pg_temp.u('f2b1'), 'S3', 'a2', '{"entity": {"kind": "scene", "code": "103"}}'),
  (pg_temp.u('f2b5'), pg_temp.u('f2e0'), pg_temp.u('f2b0'), 'LOCS', 'a1', '{"holds": "location"}'),
  (pg_temp.u('f2b6'), pg_temp.u('f2e0'), pg_temp.u('f2b5'), 'L1', 'a0', '{}'),
  (pg_temp.u('f2b7'), pg_temp.u('f2e0'), pg_temp.u('f2b5'), 'L2', 'a1', '{"entity": {"kind": "location"}}'),
  (pg_temp.u('f2b8'), pg_temp.u('f2e0'), pg_temp.u('f2b7'), 'S9', 'a0', '{"entity": {"kind": "scene", "code": "109"}}'),
  (pg_temp.u('f2b9'), pg_temp.u('f2e0'), pg_temp.u('f2b5'), 'L3', 'a2', '{"entity": {"kind": "location"}}'),
  (pg_temp.u('f2c5'), pg_temp.u('f2e0'), pg_temp.u('f2b5'), 'NO', 'a3', '{"entity": false}'),
  (pg_temp.u('f2c6'), pg_temp.u('f2e0'), pg_temp.u('f2b5'), 'TR', 'a4', '{"entity": {"kind": "location"}}'),
  (pg_temp.u('f2c9'), pg_temp.u('f2e0'), pg_temp.u('f2b5'), 'LSUB', 'a5', '{"holds": "location"}'),
  (pg_temp.u('f2ba'), pg_temp.u('f2e0'), null, 'ROD', 'a1', '{}'),
  (pg_temp.u('f2bb'), pg_temp.u('f2e0'), pg_temp.u('f2ba'), 'SEM', 'a0',
     '{"dayReports": {"template": "x"}, "graph": false, "header": {"secreto": "no sale"}, "format": "a4"}'),
  (pg_temp.u('f2bc'), pg_temp.u('f2e0'), pg_temp.u('f2bb'), 'D1', 'a0', '{"entity": {"kind": "day"}}'),
  (pg_temp.u('f2c7'), pg_temp.u('f2e0'), pg_temp.u('f2bc'), 'F', 'a0', '{}'),
  (pg_temp.u('f2bd'), pg_temp.u('f2e0'), pg_temp.u('f2bb'), 'D2', 'a1', '{}'),
  (pg_temp.u('f2be'), pg_temp.u('f2e0'), pg_temp.u('f2bb'), 'P1', 'a2', '{"entity": {"kind": "plan"}}'),
  (pg_temp.u('f2bf'), pg_temp.u('f2e0'), pg_temp.u('f2bb'), 'D3', 'a3', '{"entity": {"kind": "day"}}'),
  (pg_temp.u('f2c0'), pg_temp.u('f2e0'), null, 'SCO', 'a2', '{"holds": "scouting"}'),
  (pg_temp.u('f2c1'), pg_temp.u('f2e0'), pg_temp.u('f2c0'), 'SC1', 'a0', '{}'),
  (pg_temp.u('f2c2'), pg_temp.u('f2e0'), null, 'TST', 'a3', '{"holds": "test"}'),
  (pg_temp.u('f2c3'), pg_temp.u('f2e0'), pg_temp.u('f2c2'), 'T1', 'a0', '{"entity": {"kind": "test"}}'),
  (pg_temp.u('f2c4'), pg_temp.u('f2e0'), null, 'X', 'a4', '{}'),
  (pg_temp.u('f2d0'), pg_temp.u('f2e1'), null, 'QS', 'a0', '{"entity": {"kind": "scene", "code": "201"}}'),
  (pg_temp.u('f2d1'), pg_temp.u('f2e1'), null, 'QD', 'a1', '{"entity": {"kind": "day"}}');
update public.pages set deleted_at = now() where id = pg_temp.u('f2c6');
-- Contenido de la carpeta SEM y de la hermana D3: nadie de afuera lo tiene que ver.
insert into public.page_updates (page_id, seq, client_update_id, "update") values
  (pg_temp.u('f2bb'), 1, pg_temp.u('f2f1'), '\x00'),
  (pg_temp.u('f2bf'), 1, pg_temp.u('f2f2'), '\x00'),
  (pg_temp.u('f2bc'), 1, pg_temp.u('f2f3'), '\x00');
insert into public.grants (user_id, project_id, level) values
  (pg_temp.u('f2a1'), pg_temp.u('f2e0'), 'edit'),
  (pg_temp.u('f2a2'), pg_temp.u('f2e0'), 'comment'),
  (pg_temp.u('f2a3'), pg_temp.u('f2e0'), 'edit_pages');
insert into public.grants (user_id, page_id, level) values
  (pg_temp.u('f2a7'), pg_temp.u('f2bc'), 'comment'),
  (pg_temp.u('f2a8'), pg_temp.u('f2b0'), 'edit'),
  -- p ve PRE entera y además tiene un permiso sobre S1, adentro: lo de arriba de S1 ya lo ve y no es una sección.
  (pg_temp.u('f2a8'), pg_temp.u('f2b2'), 'view');

-- ---------------------------------------------------------------------------------------------------
-- 1. Las puertas
-- ---------------------------------------------------------------------------------------------------
do $$
begin
  assert not has_function_privilege('anon', 'public.set_scene_links(uuid, uuid[], jsonb)', 'execute'), 'anon publica';
  assert not has_function_privilege('anon', 'public.scene_links_digest(uuid)', 'execute'), 'anon, el resumen';
  assert not has_function_privilege('anon', 'public.scene_links_list(uuid)', 'execute'), 'anon, la lista';
  assert not has_function_privilege('anon', 'public.visible_skeleton(uuid)', 'execute'), 'anon, las secciones';
  assert not has_function_privilege('public', 'public.set_scene_links(uuid, uuid[], jsonb)', 'execute'), 'public publica';
  assert not has_function_privilege('public', 'public.visible_skeleton(uuid)', 'execute'), 'public, las secciones';
  assert has_function_privilege('authenticated', 'public.set_scene_links(uuid, uuid[], jsonb)', 'execute'), 'authenticated no publica';
  assert has_function_privilege('authenticated', 'public.scene_links_digest(uuid)', 'execute'), 'authenticated, el resumen';
  assert has_function_privilege('authenticated', 'public.scene_links_list(uuid)', 'execute'), 'authenticated, la lista';
  assert has_function_privilege('authenticated', 'public.visible_skeleton(uuid)', 'execute'), 'authenticated, las secciones';
  assert not has_function_privilege('authenticated', 'private.scene_links_writer(uuid)', 'execute'), 'writer';
  assert not has_function_privilege('authenticated', 'private.scene_link_kind(uuid)', 'execute'), 'kind';
  assert not has_function_privilege('authenticated', 'private.scene_link_page_ok(uuid, text)', 'execute'), 'page_ok';
  assert not has_function_privilege('authenticated', 'private.page_outside_readers_below(uuid)', 'execute'), 'outside_below';
  assert not has_function_privilege('authenticated', 'private.user_page_level(uuid, uuid)', 'execute'), 'user_page_level';
  assert has_function_privilege('authenticated', 'private.can_view_page_row(uuid, uuid, uuid)', 'execute'), 'la política de pages';
  assert not has_function_privilege('anon', 'private.can_view_page_row(uuid, uuid, uuid)', 'execute'), 'anon, la política de pages';
  assert not has_function_privilege('authenticated', 'private.vendor_related_pages(uuid)', 'execute'), 'related_pages';
  assert not has_function_privilege('authenticated', 'private.vendor_related_revoke(uuid, uuid, uuid, uuid)', 'execute'), 'related_revoke';
  assert not has_function_privilege('authenticated', 'private.vendor_related_grant(uuid, uuid, uuid)', 'execute'), 'related_grant';
  assert not has_function_privilege('authenticated', 'private.vendor_related_sync(uuid, text, uuid, boolean)', 'execute'), 'related_sync';
  assert not has_function_privilege('authenticated', 'private.vendor_sync_email(uuid, text, uuid)', 'execute'), 'sync_email';
  assert not has_function_privilege('authenticated', 'private.pages_trash_related()', 'execute'), 'el trigger';
  assert not has_function_privilege('anon', 'public.list_access(uuid, uuid)', 'execute'), 'anon, list_access';
  assert (select count(*) = 4 and bool_and(p.prosecdef and p.proconfig @> array['search_path=""'])
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'private'
            and p.proname in ('user_page_level', 'can_view_page_row', 'chain_outside_readers', 'page_outside_readers_below')),
    'una pieza de adentro sin SECURITY DEFINER o sin search_path vacío';
  assert (select count(*) = 7 and bool_and(p.prosecdef and p.proconfig @> array['search_path=""'])
          from pg_proc p join pg_namespace n on n.oid = p.pronamespace
          where n.nspname = 'public'
            and p.proname in ('set_scene_links', 'scene_links_digest', 'scene_links_list', 'visible_skeleton',
                              'scene_vendors_list', 'project_page_shares', 'accept_invitations')),
    'una función sin SECURITY DEFINER o sin search_path vacío';
  -- La tabla, cerrada: con RLS, sin políticas y sin permisos.
  assert (select c.relrowsecurity from pg_class c where c.oid = 'public.scene_links'::regclass), 'scene_links sin RLS';
  assert not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'scene_links'), 'una política';
  assert not has_table_privilege('authenticated', 'public.scene_links', 'select'), 'authenticated lee la tabla';
  assert not has_table_privilege('authenticated', 'public.scene_links', 'insert'), 'authenticated escribe la tabla';
  assert not has_table_privilege('anon', 'public.scene_links', 'select'), 'anon lee la tabla';
  assert (select schema_version >= 33 from public.workspace_settings where id), 'la versión del esquema';
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 2. Quién publica
-- ---------------------------------------------------------------------------------------------------
do $$
begin
  -- Con el interruptor de lo borrado apagado, nadie.
  perform pg_temp.check(pg_temp.sl('f2a0', 'f2b2', 'f2b2>f2bc:day'), '{"error": "clean_off"}', 'con el interruptor apagado');
  update public.workspace_settings set clean_min_version = '0.1' where id;

  perform pg_temp.check(pg_temp.sl('f2a2', 'f2b2', 'f2b2>f2bc:day'), '{"error": "forbidden"}', 'con Comentar sobre el proyecto, no');
  perform pg_temp.check(pg_temp.sl('f2a3', 'f2b2', 'f2b2>f2bc:day'), '{"error": "forbidden"}', 'un invitado que edita, no');
  perform pg_temp.check(pg_temp.sl('f2a8', 'f2b2', 'f2b2>f2bc:day'), '{"error": "forbidden"}', 'quien edita una sola página, no');
  perform pg_temp.check(pg_temp.sl('f2a4', 'f2b2', 'f2b2>f2bc:day'), '{"error": "forbidden"}', 'un invitado sin nada, no');
  perform pg_temp.check(pg_temp.sl('f2a6', 'f2b2', 'f2b2>f2bc:day'), '{"error": "forbidden"}', 'sin membresía, no');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b2', 'f2b2>f2bc:day', 'password'), '{"error": "forbidden"}', 'con contraseña, no');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2d0', 'f2d0>f2d1:day', 'otp', 'f2e1'), '{"error": "forbidden"}', 'e no edita Q');
  perform pg_temp.check(pg_temp.links(), '(ninguna)', 'nadie guardó nada');

  -- El resumen y la lista: solo para quien publica.
  perform pg_temp.check(pg_temp.run_as('f2a2', format('select public.scene_links_digest(%L)', pg_temp.u('f2e0'))), '<null>', 'c no lee el resumen');
  perform pg_temp.check(pg_temp.run_as('f2a3', format('select public.scene_links_digest(%L)', pg_temp.u('f2e0'))), '<null>', 'g no lee el resumen');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select public.scene_links_list(%L)::text', pg_temp.u('f2e0'))), '<null>', 'v no lee la lista');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.scene_links_digest(%L)', pg_temp.u('f2e0')), 'password'), '<null>', 'con contraseña, no');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.scene_links_digest(%L)', pg_temp.u('f2e0'))), md5(''), 'sin relaciones, md5 de nada');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.scene_links_list(%L)::text', pg_temp.u('f2e0'))), '[]', 'la lista vacía');
  perform pg_temp.check(pg_temp.run_as('f2a4', 'select count(*)::text from public.scene_links'), 'error:permission denied for table scene_links',
    'la tabla no se lee');

  -- La forma del pedido.
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b2', 'f2b3>f2bc:day'), '{"error": "invalid"}', 'una escena que no está en p_scenes');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.set_scene_links(%L, %L::uuid[], %L::jsonb)::text',
    pg_temp.u('f2e0'), array[pg_temp.u('f2b2')], '{"scene": 1}')), '{"error": "invalid"}', 'no es una lista');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.set_scene_links(%L, %L::uuid[], %L::jsonb)::text',
    pg_temp.u('f2e0'), array[pg_temp.u('f2b2')], format('[{"scene": "%s", "page": "no-es-uuid", "kind": "day"}]', pg_temp.u('f2b2')))),
    '{"error": "invalid"}', 'un uuid mal escrito');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.set_scene_links(%L, %L::uuid[], %L::jsonb)::text',
    pg_temp.u('f2e0'), array[pg_temp.u('f2b2')], format('[{"scene": "%s", "page": "%s"}]', pg_temp.u('f2b2'), pg_temp.u('f2bc')))),
    '{"error": "invalid"}', 'sin kind');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.set_scene_links(%L, %L::uuid[], %L::jsonb)::text',
    pg_temp.u('f2e0'), array[pg_temp.u('f2b2'), null]::uuid[], '[]')), '{"error": "invalid"}', 'un nulo en p_scenes');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.set_scene_links(%L, %L::uuid[], %L::jsonb)::text',
    pg_temp.u('f2e0'), (select array_agg(gen_random_uuid()) from generate_series(1, 301)), '[]')), '{"error": "too_many"}', '301 escenas');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.set_scene_links(%L, %L::uuid[], %L::jsonb)::text',
    pg_temp.u('f2e0'), array[pg_temp.u('f2b2')],
    (select jsonb_agg(jsonb_build_object('scene', pg_temp.u('f2b2'), 'page', pg_temp.u('f2bc'), 'kind', 'day')) from generate_series(1, 6001)))),
    '{"error": "too_many"}', '6001 relaciones');
  perform pg_temp.check(pg_temp.links(), '(ninguna)', 'nada de eso guardó');
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 3. El filtro de páginas: la base decide qué puede ser relacionada
-- ---------------------------------------------------------------------------------------------------
do $$
declare
  r jsonb;
begin
  -- La dueña arma Norte (S1 y S2, Comentar) con v, antes de que haya relaciones.
  perform pg_temp.check(pg_temp.sv('f2a0', format(
    '[{"op":"create","name":"Norte","code":"RJ","color":"#8e2e5a","level":"comment","add_scenes":["%s","%s"],"add_emails":["vr-v@test.invalid"]}]',
    pg_temp.u('f2b2'), pg_temp.u('f2b3'))), 'ok', 'la dueña arma Norte');
  perform pg_temp.check(pg_temp.grants_of('f2a4'), 'f2b2:comment:Norte,f2b3:comment:Norte', 'v ve sus dos escenas');
  perform pg_temp.check(pg_temp.skel('f2a4'), 'ESC,PRE', 'las secciones de sus escenas');

  -- e publica. Buenas: S1 → D1 (día), D2 (sin marca bajo reportes: vale como plan), P1 (plan), L1 (locación por la
  -- carpeta), SC1 (scouting por la carpeta), T1 (prueba); S2 → D1.
  -- Malas (se descartan, 13): LOCS y SEM (carpetas), S2 (una escena), PRE (sin tipo), X (sin tipo), NO («None of these»), TR (en la papelera), QD (de otro proyecto), una que no
  -- existe, P1 como día (otro tipo), T1 con un tipo que no existe, X como escena con D1 (X no es una escena), y QS con
  -- D1 (una escena de otro proyecto).
  r := pg_temp.sl('f2a1', 'f2b2,f2b3,f2c4,f2d0',
    'f2b2>f2bc:day,f2b2>f2bd:plan,f2b2>f2be:plan,f2b2>f2b6:location,f2b2>f2c1:scouting,f2b2>f2c3:test,f2b3>f2bc:day,'
    || 'f2b2>f2b5:location,f2b2>f2bb:day,f2b2>f2b3:location,f2b2>f2b0:location,f2b2>f2c4:location,'
    || 'f2b2>f2c5:location,f2b2>f2c6:location,f2b2>f2d1:day,f2b2>ffff:day,f2b3>f2be:day,f2b3>f2c3:prueba,'
    || 'f2c4>f2bc:day,f2d0>f2bc:day')::jsonb;
  perform pg_temp.check(r::text, '{"ok": true, "added": 7, "removed": 0, "skipped": 13}', 'siete entran, trece no');
  perform pg_temp.check(pg_temp.links(),
    'f2b2>f2b6:location,f2b2>f2bc:day,f2b2>f2bd:plan,f2b2>f2be:plan,f2b2>f2c1:scouting,f2b2>f2c3:test,f2b3>f2bc:day',
    'lo guardado');
  perform pg_temp.check((select count(*)::text from public.scene_links where reported_by = pg_temp.u('f2a1')), '7', 'quién las publicó');

  -- Una por una, las que más importan (un permiso vale para todo lo de abajo).
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2b5:location') ::jsonb ->> 'skipped', '1', 'una carpeta, nunca');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2bb:day')::jsonb ->> 'skipped', '1', 'la carpeta de reportes, nunca');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2c9:location')::jsonb ->> 'skipped', '1',
    'una carpeta adentro de una carpeta de locaciones, tampoco');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2b2:location')::jsonb ->> 'skipped', '1', 'una escena, nunca');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2b2:scene')::jsonb ->> 'skipped', '1', 'una escena como escena, tampoco');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2b7:location')::jsonb ->> 'added', '1',
    'una locación con una escena adentro entra: el permiso no alcanza a lo de adentro');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2b0:location')::jsonb ->> 'skipped', '1', 'una página sin tipo arriba de las escenas, no');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2b1:location')::jsonb ->> 'skipped', '1', 'la carpeta de escenas, nunca');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2c4:day')::jsonb ->> 'skipped', '1', 'una página sin tipo');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2d1:day')::jsonb ->> 'skipped', '1', 'una página de otro proyecto');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2bc:plan')::jsonb ->> 'skipped', '1', 'un día marcado no es un plan');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2b4:day')::jsonb ->> 'skipped', '1', 'la escena misma');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', 'f2b4>f2bd:day')::jsonb ->> 'added', '1', 'sin marca bajo reportes vale como día');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b4', '')::jsonb ->> 'removed', '1', 'y se saca');

  -- El resumen: lo mismo que calcula la app.
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.scene_links_digest(%L)', pg_temp.u('f2e0'))),
    md5(pg_temp.u('f2b2') || '|' || pg_temp.u('f2b6') || '|location' || E'\n'
        || pg_temp.u('f2b2') || '|' || pg_temp.u('f2bc') || '|day' || E'\n'
        || pg_temp.u('f2b2') || '|' || pg_temp.u('f2bd') || '|plan' || E'\n'
        || pg_temp.u('f2b2') || '|' || pg_temp.u('f2be') || '|plan' || E'\n'
        || pg_temp.u('f2b2') || '|' || pg_temp.u('f2c1') || '|scouting' || E'\n'
        || pg_temp.u('f2b2') || '|' || pg_temp.u('f2c3') || '|test' || E'\n'
        || pg_temp.u('f2b3') || '|' || pg_temp.u('f2bc') || '|day'), 'el resumen');
  perform pg_temp.check(pg_temp.run_as('f2a0', format('select jsonb_array_length(public.scene_links_list(%L))::text', pg_temp.u('f2e0'))),
    '7', 'la dueña lee la lista');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.scene_links_list(%L) -> 0', pg_temp.u('f2e0')))::jsonb ->> 'kind',
    'location', 'la lista, en orden');
  -- Publicar lo mismo no cambia nada.
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b3', 'f2b3>f2bc:day'), '{"ok": true, "added": 0, "removed": 0, "skipped": 0}', 'lo mismo');
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 4. Lo que ve el vendor: la relacionada y lo de adentro; ni la hermana, ni la carpeta, ni su contenido
-- ---------------------------------------------------------------------------------------------------
do $$
declare
  l jsonb;
  k jsonb;
begin
  -- Publicar armó lo de v: sus escenas con el nivel del vendor y lo relacionado con Ver.
  perform pg_temp.check(pg_temp.grants_of('f2a4'),
    'f2b2:comment:Norte,f2b3:comment:Norte,f2b6:view:Norte:r,f2bc:view:Norte:r,f2bd:view:Norte:r,f2be:view:Norte:r,f2c1:view:Norte:r,f2c3:view:Norte:r',
    'v ve sus escenas y lo relacionado, con Ver');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2bc'), '1', 'v ve el día D1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2c7'), '0', 'pero no lo de adentro de D1: lo relacionado vale solo para su página');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b6'), '1', 'y la locación L1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2bf'), '0', 'no la hermana D3');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b9'), '0', 'ni la locación L3');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b7'), '0', 'ni L2, que tiene una escena adentro');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b8'), '0', 'ni esa escena');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b4'), '0', 'ni la escena S3, de nadie');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2bb'), '0', 'ni la carpeta SEM');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b5'), '0', 'ni la carpeta LOCS');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b0'), '0', 'ni PRE');
  -- El contenido: el de D1 sí (lo ve); el de la carpeta y el de la hermana, no.
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select count(*)::text from public.page_updates where page_id = %L', pg_temp.u('f2bc'))),
    '1', 'v llega al contenido de D1');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select count(*)::text from public.page_updates where page_id = %L', pg_temp.u('f2bb'))),
    '0', 'no al de la carpeta SEM');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select count(*)::text from public.page_updates where page_id = %L', pg_temp.u('f2bf'))),
    '0', 'ni al de la hermana D3');

  -- Las secciones: solo las de arriba de lo que ve.
  perform pg_temp.check(pg_temp.skel('f2a4'), 'ESC,LOCS,PRE,ROD,SCO,SEM,TST', 'las secciones de v');
  perform pg_temp.as_user('f2a4');
  k := public.visible_skeleton(pg_temp.u('f2e0'));
  perform pg_temp.as_postgres();
  perform pg_temp.check((k::text ~ 'D3|L3|L2|S3|S9|"X"|secreto|format|header')::text, 'false', 'ninguna hermana ni ajuste de más');
  perform pg_temp.check((select x -> 'settings' from jsonb_array_elements(k) x where x ->> 'title' = 'SEM')::text,
    '{"graph": false, "dayReports": {"template": "x"}}', 'los ajustes, reducidos');
  perform pg_temp.check((select x -> 'settings' from jsonb_array_elements(k) x where x ->> 'title' = 'LOCS')::text,
    '{"holds": "location"}', 'holds');
  perform pg_temp.check((select x -> 'settings' from jsonb_array_elements(k) x where x ->> 'title' = 'PRE')::text, '{}', 'sin nada');
  perform pg_temp.check((select (x ->> 'parent_id') || '|' || (x ->> 'sort_key') || '|' || coalesce(x ->> 'icon', '-')
                         from jsonb_array_elements(k) x where x ->> 'title' = 'SEM'),
    pg_temp.u('f2ba') || '|a0|-', 'el padre y el orden reales');
  perform pg_temp.check((select string_agg(key, ',' order by key) from jsonb_object_keys(k -> 0) key),
    'icon,id,parent_id,settings,sort_key,title', 'las claves de una sección');
  -- Quien ve todo, o nada, no recibe secciones.
  perform pg_temp.check(pg_temp.skel('f2a0'), '(ninguna)', 'la dueña ve todo');
  perform pg_temp.check(pg_temp.skel('f2a2'), '(ninguna)', 'c ve todo el proyecto');
  perform pg_temp.check(pg_temp.skel('f2a5'), '(ninguna)', 's todavía no ve nada');
  perform pg_temp.check(pg_temp.skel('f2a6'), '(ninguna)', 'n no es miembro');
  perform pg_temp.check(pg_temp.skel('f2a4', 'password'), '(ninguna)', 'con contraseña, nada');
  perform pg_temp.check(pg_temp.skel('f2a8'), '(ninguna)', 'p ve PRE entera: lo de arriba de S1 ya lo ve');
  perform pg_temp.check(pg_temp.skel('f2a7'), 'ROD,SEM', 'm, con D1 por Share, ve sus secciones');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select public.visible_skeleton(%L)::text', pg_temp.u('f2e1'))), '[]', 'de otro proyecto, nada');

  -- La lista de vendors cuenta lo relacionado; la ventana vieja no lo muestra como escenas compartidas.
  perform pg_temp.as_user('f2a0');
  l := public.scene_vendors_list(pg_temp.u('f2e0'));
  perform pg_temp.as_postgres();
  perform pg_temp.check((select v ->> 'related' from jsonb_array_elements(l -> 'vendors') v where v ->> 'name' = 'Norte'), '6',
    'Norte ve seis páginas relacionadas');
  perform pg_temp.check(jsonb_array_length((select v -> 'scenes' from jsonb_array_elements(l -> 'vendors') v where v ->> 'name' = 'Norte'))::text,
    '2', 'y sigue teniendo dos escenas');
  perform pg_temp.check(pg_temp.run_as('f2a0', format(
    'select string_agg(right(page_id::text, 4), '','' order by page_id) from public.project_page_shares(%L) where user_id = %L',
    pg_temp.u('f2e0'), pg_temp.u('f2a4'))), 'f2b2,f2b3', 'project_page_shares: solo las escenas');
  -- La marca del árbol sí: son permisos.
  perform pg_temp.check(pg_temp.run_as('f2a0', format(
    'select count(*)::text from public.pages_with_outside_readers(%L) where page_id = %L', pg_temp.u('f2e0'), pg_temp.u('f2bc'))),
    '1', 'el ojo en D1');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.page_has_outside_readers(%L)::text', pg_temp.u('f2bc'))),
    'true', 'y para quien edita, en D1');
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 5. Sacar la relación, la escena o el correo saca el permiso
-- ---------------------------------------------------------------------------------------------------
do $$
begin
  -- S1 pierde el plan P1.
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b2', 'f2b2>f2bc:day,f2b2>f2bd:plan,f2b2>f2b6:location,f2b2>f2c1:scouting,f2b2>f2c3:test'),
    '{"ok": true, "added": 0, "removed": 1, "skipped": 0}', 'S1 sin P1');
  perform pg_temp.check(pg_temp.grants_of('f2a4'),
    'f2b2:comment:Norte,f2b3:comment:Norte,f2b6:view:Norte:r,f2bc:view:Norte:r,f2bd:view:Norte:r,f2c1:view:Norte:r,f2c3:view:Norte:r',
    'v ya no ve P1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2be'), '0', 'no ve P1');

  -- Norte pierde S1: se va lo que era solo de S1; D1 queda por S2.
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","remove_scenes":["%s"]}]', pg_temp.vid('Norte'), pg_temp.u('f2b2'))),
    'ok', 'Norte sin S1');
  perform pg_temp.check(pg_temp.grants_of('f2a4'), 'f2b3:comment:Norte,f2bc:view:Norte:r', 'v: S2 y D1');
  perform pg_temp.check(pg_temp.skel('f2a4'), 'ESC,PRE,ROD,SEM', 'y sus secciones, sin las vacías');
  -- Bajar el vendor a Ver no toca lo relacionado (ya era Ver); subirlo tampoco lo sube.
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","level":"view"}]', pg_temp.vid('Norte'))), 'ok', 'Norte a Ver');
  perform pg_temp.check(pg_temp.grants_of('f2a4'), 'f2b3:view:Norte,f2bc:view:Norte:r', 'todo con Ver');
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","level":"comment","add_scenes":["%s"]}]', pg_temp.vid('Norte'), pg_temp.u('f2b2'))),
    'ok', 'Norte a Comentar, con S1 otra vez');
  perform pg_temp.check(pg_temp.grants_of('f2a4'),
    'f2b2:comment:Norte,f2b3:comment:Norte,f2b6:view:Norte:r,f2bc:view:Norte:r,f2bd:view:Norte:r,f2c1:view:Norte:r,f2c3:view:Norte:r',
    'las escenas con Comentar, lo relacionado con Ver');

  -- Sacar el correo saca todo; volver a ponerlo lo devuelve.
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","remove_emails":["vr-v@test.invalid"]}]', pg_temp.vid('Norte'))),
    'ok', 'v sale de Norte');
  perform pg_temp.check(pg_temp.grants_of('f2a4'), '(ninguno)', 'v sin nada');
  perform pg_temp.check(pg_temp.skel('f2a4'), '(ninguna)', 'ni secciones');
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","add_emails":["vr-v@test.invalid"]}]', pg_temp.vid('Norte'))),
    'ok', 'v vuelve');
  perform pg_temp.check(pg_temp.grants_of('f2a4'),
    'f2b2:comment:Norte,f2b3:comment:Norte,f2b6:view:Norte:r,f2bc:view:Norte:r,f2bd:view:Norte:r,f2c1:view:Norte:r,f2c3:view:Norte:r',
    'y vuelve a ver todo');
  -- Volver a armar lo de alguien que ya tiene todo no saca ni reinicia nada.
  perform pg_temp.check(pg_temp.run_as('f2a0', format('select public.save_scene_vendors(%L, %L::jsonb) ->> ''reset''', pg_temp.u('f2e0'),
    format('[{"op":"update","id":"%s","reinvite":["vr-v@test.invalid"]}]', pg_temp.vid('Norte')))), '[]', 'armar de nuevo no reinicia nada');

  -- Una escena que ya no existe o está en la papelera: solo para borrar lo suyo.
  update public.pages set deleted_at = now() where id = pg_temp.u('f2b3');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b3', 'f2b3>f2bc:day'), '{"ok": true, "added": 0, "removed": 1, "skipped": 1}',
    'S2 en la papelera: su relación se borra y no entra otra');
  update public.pages set deleted_at = null where id = pg_temp.u('f2b3');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b3', 'f2b3>f2bc:day')::jsonb ->> 'added', '1', 'restaurada, vuelve');
  -- Una escena de otro proyecto en p_scenes no borra nada de acá ni de allá.
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2d0', ''), '{"ok": true, "added": 0, "removed": 0, "skipped": 0}', 'una escena de Q');
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 6. Artistas, una invitación pendiente que se acepta, y quien ya ve más
-- ---------------------------------------------------------------------------------------------------
do $$
begin
  -- v (del equipo de Norte) arma a Sofi con S2 y s: ve S2 y lo relacionado con S2 (D1), no lo de S1.
  perform pg_temp.check(pg_temp.st('f2a4', format(
    '[{"op":"create","name":"Sofi","code":"SC","color":"#8e4a2e","level":"view","add_scenes":["%s"],"add_emails":["vr-s@test.invalid"]}]',
    pg_temp.u('f2b3'))), 'ok', 'v crea a Sofi');
  perform pg_temp.check(pg_temp.grants_of('f2a5'), 'f2b3:view:Sofi,f2bc:view:Sofi:r', 's ve S2 y el día de S2');
  perform pg_temp.check(pg_temp.sees('f2a5', 'f2b6'), '0', 's no ve la locación de S1');
  perform pg_temp.check(pg_temp.skel('f2a5'), 'ESC,PRE,ROD,SEM', 'las secciones de s');
  -- Una relación nueva de S2 le llega también a la artista.
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b3', 'f2b3>f2bc:day,f2b3>f2be:plan')::jsonb ->> 'added', '1', 'S2 suma P1');
  perform pg_temp.check(pg_temp.grants_of('f2a5'), 'f2b3:view:Sofi,f2bc:view:Sofi:r,f2be:view:Sofi:r', 's ve P1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2be'), '1', 'y v también');
  -- Sacarle S2 a Norte se la saca a Sofi, con lo relacionado.
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","remove_scenes":["%s"]}]', pg_temp.vid('Norte'), pg_temp.u('f2b3'))),
    'ok', 'Norte sin S2');
  perform pg_temp.check(pg_temp.grants_of('f2a5'), '(ninguno)', 's sin nada');
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","add_scenes":["%s"]}]', pg_temp.vid('Norte'), pg_temp.u('f2b3'))),
    'ok', 'Norte con S2 otra vez');

  -- n, alguien de afuera: una invitación del vendor. Publicar relaciones no le crea ni le cambia nada.
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","add_emails":["vr-n@test.invalid"]}]', pg_temp.vid('Norte'))),
    'ok', 'n en Norte');
  perform pg_temp.check(pg_temp.vinv('vr-n@test.invalid'), 'Norte', 'n invitado');
  perform pg_temp.check((select count(*)::text from public.invitations where email = 'vr-n@test.invalid'), '1', 'una invitación');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b3', 'f2b3>f2bc:day')::jsonb ->> 'removed', '1', 'S2 sin P1');
  perform pg_temp.check((select count(*)::text from public.invitations where email = 'vr-n@test.invalid'), '1', 'sigue una sola');
  perform pg_temp.check(pg_temp.grants_of('f2a6'), '(ninguno)', 'n todavía no tiene nada');
  -- La acepta: las escenas del vendor con su nivel y lo relacionado de ese momento, con Ver.
  perform pg_temp.check(pg_temp.run_as('f2a6', 'select public.accept_invitations()::text'), '1', 'n acepta');
  perform pg_temp.check(pg_temp.grants_of('f2a6'),
    'f2b2:comment:Norte,f2b3:comment:Norte,f2b6:view:Norte:r,f2bc:view:Norte:r,f2bd:view:Norte:r,f2c1:view:Norte:r,f2c3:view:Norte:r',
    'n entra con las escenas y lo relacionado');
  perform pg_temp.check(pg_temp.sees('f2a6', 'f2bf'), '0', 'n no ve la hermana D3');
  perform pg_temp.check(pg_temp.skel('f2a6'), 'ESC,LOCS,PRE,ROD,SCO,SEM,TST', 'las secciones de n');

  -- m ya ve D1 con Comentar por *Share*: en Norte no recibe nada sobre D1 y su permiso no se toca.
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","add_emails":["vr-m@test.invalid"]}]', pg_temp.vid('Norte'))),
    'ok', 'm en Norte');
  perform pg_temp.check(pg_temp.grants_of('f2a7'),
    'f2b2:comment:Norte,f2b3:comment:Norte,f2b6:view:Norte:r,f2bc:comment:-,f2bd:view:Norte:r,f2c1:view:Norte:r,f2c3:view:Norte:r',
    'm: D1 sigue siendo suyo');
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","remove_emails":["vr-m@test.invalid"]}]', pg_temp.vid('Norte'))),
    'ok', 'm sale de Norte');
  perform pg_temp.check(pg_temp.grants_of('f2a7'), 'f2bc:comment:-', 'y conserva su D1');
  -- c ve todo el proyecto con Comentar: en un vendor no recibe ningún permiso.
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","add_emails":["vr-c@test.invalid"]}]', pg_temp.vid('Norte'))),
    'ok', 'c en Norte');
  perform pg_temp.check(pg_temp.grants_of('f2a2'), '(ninguno)', 'c no recibe nada');
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","remove_emails":["vr-c@test.invalid"]}]', pg_temp.vid('Norte'))),
    'ok', 'c sale');
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 7. Un permiso relacionado que otro camino toca deja de serlo
-- ---------------------------------------------------------------------------------------------------
do $$
begin
  -- *Share* le sube a v el scouting SC1 a Comentar: pasa a ser un permiso propio, que el vendor ya no saca.
  perform pg_temp.check(
    (select case when r like 'error:%' then r else 'ok' end
     from pg_temp.run_as('f2a0', format('select public.share(%L, null, %L, %L)::text', pg_temp.u('f2a4'), pg_temp.u('f2c1'), 'comment')) r),
    'ok', 'la dueña le comparte SC1 a v');
  perform pg_temp.check((select level || ':' || coalesce(vendor_id::text, '-') || ':' || related::text from public.grants
                         where user_id = pg_temp.u('f2a4') and page_id = pg_temp.u('f2c1')), 'comment:-:false', 'ya no es del vendor');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b2', 'f2b2>f2bc:day,f2b2>f2bd:plan,f2b2>f2b6:location,f2b2>f2c3:test')::jsonb ->> 'removed',
    '1', 'S1 sin SC1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2c1'), '1', 'v conserva SC1: es suyo');
  perform pg_temp.check(pg_temp.sees('f2a6', 'f2c1'), '0', 'n lo pierde: era del vendor');

end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 8. Un permiso relacionado vale solo para su página
-- ---------------------------------------------------------------------------------------------------
-- Adentro de L1 (la locación de S1): SET1 (decorado de S1) y SET2 (decorado de otra escena). Adentro de L3 (de nadie):
-- SET3 (decorado de S2). H, una página creada adentro del día D1. LC, una locación adentro de la carpeta LSUB.
insert into public.pages (id, workspace_id, parent_id, title, sort_key, settings) values
  (pg_temp.u('f2ca'), pg_temp.u('f2e0'), pg_temp.u('f2b6'), 'SET1', 'a0', '{"entity": {"kind": "set"}}'),
  (pg_temp.u('f2cb'), pg_temp.u('f2e0'), pg_temp.u('f2b6'), 'SET2', 'a1', '{"entity": {"kind": "set"}}'),
  (pg_temp.u('f2cc'), pg_temp.u('f2e0'), pg_temp.u('f2b9'), 'SET3', 'a0', '{"entity": {"kind": "set"}}'),
  (pg_temp.u('f2cd'), pg_temp.u('f2e0'), pg_temp.u('f2bc'), 'H', 'a1', '{}'),
  (pg_temp.u('f2ce'), pg_temp.u('f2e0'), pg_temp.u('f2c9'), 'LC', 'a0', '{"entity": {"kind": "location"}}');
-- Contenido, comentarios y archivos de F (adentro de D1) y de D1.
insert into public.page_updates (page_id, seq, client_update_id, "update") values (pg_temp.u('f2c7'), 1, pg_temp.u('f2f4'), '\x00');
insert into public.comments (id, page_id, body, author_id) values
  (pg_temp.u('f2f5'), pg_temp.u('f2c7'), 'nota de F', pg_temp.u('f2a0')),
  (pg_temp.u('f2f6'), pg_temp.u('f2bc'), 'nota de D1', pg_temp.u('f2a0'));
insert into public.files (id, project_id, name, mime, size, created_by) values
  (pg_temp.u('f2f7'), pg_temp.u('f2e0'), 'f.jpg', 'image/jpeg', 10, pg_temp.u('f2a0')),
  (pg_temp.u('f2f8'), pg_temp.u('f2e0'), 'd1.jpg', 'image/jpeg', 10, pg_temp.u('f2a0'));
insert into public.page_files (page_id, file_id) values
  (pg_temp.u('f2c7'), pg_temp.u('f2f7')), (pg_temp.u('f2bc'), pg_temp.u('f2f8'));

-- Cuántas páginas relacionadas dice la lista que ve Norte, y cuántas ve v de verdad (permisos relacionados sobre páginas
-- que la RLS le deja leer).
create function pg_temp.rel_list() returns text language sql as $$
  select pg_temp.run_as('f2a0', format(
    'select v ->> ''related'' from jsonb_array_elements(public.scene_vendors_list(%L) -> ''vendors'') v where v ->> ''name'' = ''Norte''',
    pg_temp.u('f2e0')));
$$;
create function pg_temp.rel_seen(who text) returns text language sql as $$
  select (select count(*) from public.grants g
          where g.user_id = pg_temp.u(who) and g.revoked_at is null and g.related
            and pg_temp.sees(who, right(g.page_id::text, 4)) = '1')::text;
$$;

do $$
begin
  -- El decorado ajeno adentro de la locación relacionada no se ve; tampoco el propio mientras no sea una relación.
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b6'), '1', 'v ve L1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2cb'), '0', 'no el decorado ajeno SET2, adentro de L1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2ca'), '0', 'ni SET1 todavía');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.page_has_outside_readers(%L)::text', pg_temp.u('f2b6'))),
    'true', 'para quien edita, a L1 la ven de afuera');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.page_has_outside_readers(%L)::text', pg_temp.u('f2cb'))),
    'false', 'y a SET2, adentro, no');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b2,f2b3',
    'f2b2>f2bc:day,f2b2>f2bd:plan,f2b2>f2b6:location,f2b2>f2c3:test,f2b2>f2ca:set,f2b3>f2bc:day,f2b3>f2cc:set'),
    '{"ok": true, "added": 2, "removed": 0, "skipped": 0}', 'S1 suma su decorado SET1 y S2 el suyo, SET3');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2ca'), '1', 'v ve SET1: es una relación de su escena');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2cb'), '0', 'SET2 sigue sin verse');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2cc'), '1', 'v ve SET3');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b9'), '0', 'pero no su locación L3, que no es de sus escenas');
  -- Las secciones: L3 (arriba de SET3, no se ve) es una sección; L1 (arriba de SET1) no, porque se ve.
  perform pg_temp.check(pg_temp.skel('f2a4'), 'ESC,L3,LOCS,PRE,ROD,SCO,SEM,TST', 'L3 es una sección; L1 no');

  -- Lo que se mueve adentro de una página relacionada no queda a la vista.
  perform pg_temp.check(pg_temp.run_as('f2a0', format('update public.pages set parent_id = %L where id = %L returning ''ok''',
    pg_temp.u('f2b6'), pg_temp.u('f2b4'))), 'ok', 'la dueña mueve la escena S3 adentro de L1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b4'), '0', 'v no ve S3');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b6'), '1', 'y sigue viendo L1');
  perform pg_temp.check(pg_temp.run_as('f2a0', format('update public.pages set parent_id = %L where id = %L returning ''ok''',
    pg_temp.u('f2b6'), pg_temp.u('f2c9'))), 'ok', 'mueve la carpeta LSUB adentro de L1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2c9'), '0', 'v no ve la carpeta');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2ce'), '0', 'ni la locación de adentro');
  perform pg_temp.check(pg_temp.run_as('f2a0', format('update public.pages set parent_id = %L where id = %L returning ''ok''',
    pg_temp.u('f2bc'), pg_temp.u('f2bf'))), 'ok', 'mueve el día D3 adentro del día D1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2bf'), '0', 'v no ve D3');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select count(*)::text from public.page_updates where page_id = %L', pg_temp.u('f2bf'))),
    '0', 'ni su contenido');
  perform pg_temp.check(pg_temp.sees('f2a6', 'f2bf'), '0', 'n tampoco');
  -- Lo que se crea adentro, tampoco; ni su contenido, sus comentarios o sus archivos. Los de la página relacionada, sí.
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2cd'), '0', 'v no ve H, creada adentro de D1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2c7'), '0', 'ni F');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select count(*)::text from public.page_updates where page_id = %L', pg_temp.u('f2c7'))),
    '0', 'ni el contenido de F');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select count(*)::text from public.comments where page_id = %L', pg_temp.u('f2c7'))),
    '0', 'ni los comentarios de F');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select count(*)::text from public.page_files where page_id = %L', pg_temp.u('f2c7'))),
    '0', 'ni los archivos de F');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select count(*)::text from public.files where id = %L', pg_temp.u('f2f7'))),
    '0', 'ni el archivo mismo');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select count(*)::text from public.comments where page_id = %L', pg_temp.u('f2bc'))),
    '1', 'los comentarios de D1, sí');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select count(*)::text from public.page_files where page_id = %L', pg_temp.u('f2bc'))),
    '1', 'y sus archivos');
  perform pg_temp.check(pg_temp.run_as('f2a4', format('select count(*)::text from public.files where id = %L', pg_temp.u('f2f8'))),
    '1', 'y el archivo de D1');
  -- Quién tiene acceso: v figura en D1 y no en F.
  perform pg_temp.check(pg_temp.run_as('f2a0', format('select count(*)::text from public.list_access(null, %L) where user_id = %L',
    pg_temp.u('f2bc'), pg_temp.u('f2a4'))), '1', 'list_access de D1 nombra a v');
  perform pg_temp.check(pg_temp.run_as('f2a0', format('select count(*)::text from public.list_access(null, %L) where user_id = %L',
    pg_temp.u('f2c7'), pg_temp.u('f2a4'))), '0', 'list_access de F, no');
  -- Los demás permisos siguen valiendo para lo de adentro: m, con D1 por *Share*, ve F, H y D3.
  perform pg_temp.check(pg_temp.sees('f2a7', 'f2c7') || pg_temp.sees('f2a7', 'f2cd') || pg_temp.sees('f2a7', 'f2bf'), '111',
    'un permiso de Share sigue valiendo para lo de adentro');
  perform pg_temp.check(pg_temp.run_as('f2a1', format('select public.page_has_outside_readers(%L)::text', pg_temp.u('f2c7'))),
    'true', 'y por m, adentro de D1 sí llega alguien que solo comenta');

  -- El día D2 pasa a ser una carpeta: al armar de nuevo ya no se da.
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2bd'), '1', 'v ve D2');
  update public.pages set settings = '{"holds": "day"}' where id = pg_temp.u('f2bd');
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"update","id":"%s","reinvite":["vr-v@test.invalid"]}]', pg_temp.vid('Norte'))),
    'ok', 'se vuelve a armar lo de v');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2bd'), '0', 'D2 es una carpeta: ya no se da');
  perform pg_temp.check(pg_temp.sl('f2a1', 'f2b2', 'f2b2>f2bc:day,f2b2>f2bd:plan,f2b2>f2b6:location,f2b2>f2c3:test,f2b2>f2ca:set')::jsonb ->> 'skipped',
    '1', 'y al publicar de nuevo se descarta');
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 9. La papelera: lo relacionado se va y vuelve con la escena, y la lista dice lo que se ve
-- ---------------------------------------------------------------------------------------------------
do $$
begin
  -- S1: D1, L1, T1, SET1. S2: D1, SET3.
  perform pg_temp.check(pg_temp.grants_of('f2a4'),
    'f2b2:comment:Norte,f2b3:comment:Norte,f2b6:view:Norte:r,f2bc:view:Norte:r,f2c1:comment:-,f2c3:view:Norte:r,f2ca:view:Norte:r,f2cc:view:Norte:r',
    'lo de v antes');
  perform pg_temp.check(pg_temp.rel_list(), '5', 'la lista: cinco');
  perform pg_temp.check(pg_temp.rel_seen('f2a4'), '5', 'y v ve cinco');

  -- S1 a la papelera: se va lo que era solo de S1, en ese mismo cambio.
  perform pg_temp.check(pg_temp.run_as('f2a0', format('update public.pages set deleted_at = now() where id = %L returning ''ok''',
    pg_temp.u('f2b2'))), 'ok', 'la dueña manda S1 a la papelera');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b2'), '0', 'v no ve S1');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2b6') || pg_temp.sees('f2a4', 'f2c3') || pg_temp.sees('f2a4', 'f2ca'), '000',
    'ni su locación, su prueba y su decorado');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2bc') || pg_temp.sees('f2a4', 'f2cc'), '11', 'lo de S2 sigue');
  perform pg_temp.check(pg_temp.sees('f2a6', 'f2b6'), '0', 'n tampoco ve L1');
  perform pg_temp.check(pg_temp.rel_list(), '2', 'la lista: dos');
  perform pg_temp.check(pg_temp.rel_seen('f2a4'), '2', 'y v ve dos');
  perform pg_temp.check(pg_temp.skel('f2a4'), 'ESC,L3,LOCS,PRE,ROD,SCO,SEM', 'sin la sección que quedó vacía');
  -- Vuelve: vuelve todo.
  perform pg_temp.check(pg_temp.run_as('f2a0', format('update public.pages set deleted_at = null where id = %L returning ''ok''',
    pg_temp.u('f2b2'))), 'ok', 'la dueña restaura S1');
  perform pg_temp.check(pg_temp.grants_of('f2a4'),
    'f2b2:comment:Norte,f2b3:comment:Norte,f2b6:view:Norte:r,f2bc:view:Norte:r,f2c1:comment:-,f2c3:view:Norte:r,f2ca:view:Norte:r,f2cc:view:Norte:r',
    'lo de v, otra vez');
  perform pg_temp.check(pg_temp.rel_list() || '/' || pg_temp.rel_seen('f2a4'), '5/5', 'cinco y cinco');

  -- Una página de arriba (la carpeta de escenas) a la papelera: ninguna escena vale, nada relacionado.
  perform pg_temp.check(pg_temp.run_as('f2a0', format('update public.pages set deleted_at = now() where id = %L returning ''ok''',
    pg_temp.u('f2b1'))), 'ok', 'la carpeta ESC a la papelera');
  perform pg_temp.check(pg_temp.sees('f2a4', 'f2bc') || pg_temp.sees('f2a4', 'f2cc') || pg_temp.sees('f2a4', 'f2b6'), '000', 'v no ve nada relacionado');
  perform pg_temp.check(pg_temp.rel_list() || '/' || pg_temp.rel_seen('f2a4'), '0/0', 'cero y cero');
  perform pg_temp.check(pg_temp.skel('f2a4'), 'SCO', 'solo la sección de lo suyo');
  perform pg_temp.check(pg_temp.run_as('f2a0', format('update public.pages set deleted_at = null where id = %L returning ''ok''',
    pg_temp.u('f2b1'))), 'ok', 'ESC vuelve');
  perform pg_temp.check(pg_temp.rel_list() || '/' || pg_temp.rel_seen('f2a4'), '5/5', 'y vuelve todo');

  -- Una página relacionada a la papelera: no se ve ni se cuenta; al volver, sí.
  update public.pages set deleted_at = now() where id = pg_temp.u('f2c3');
  perform pg_temp.check(pg_temp.rel_list() || '/' || pg_temp.rel_seen('f2a4'), '4/4', 'T1 en la papelera: cuatro y cuatro');
  update public.pages set deleted_at = null where id = pg_temp.u('f2c3');
  perform pg_temp.check(pg_temp.rel_list() || '/' || pg_temp.rel_seen('f2a4'), '5/5', 'T1 vuelve');

  -- Borrar el vendor saca todo lo del vendor; lo propio queda.
  perform pg_temp.check(pg_temp.sv('f2a0', format('[{"op":"delete","id":"%s"}]', pg_temp.vid('Norte'))), 'ok', 'la dueña borra Norte');
  perform pg_temp.check(pg_temp.grants_of('f2a6'), '(ninguno)', 'n sin nada');
  perform pg_temp.check(pg_temp.grants_of('f2a5'), '(ninguno)', 's sin nada');
  perform pg_temp.check(pg_temp.grants_of('f2a4'), 'f2c1:comment:-', 'v conserva solo lo suyo');
  perform pg_temp.check(pg_temp.skel('f2a6'), '(ninguna)', 'n sin secciones');
end;
$$;

rollback;
select 'ok' as result;
