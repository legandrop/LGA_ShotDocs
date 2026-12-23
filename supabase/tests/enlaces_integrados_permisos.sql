-- Pruebas de los links a páginas integradas para quien solo lee (20261223120000_enlaces_integrados.sql,
-- Docs/Doc_Relaciones.md, sección 20.1, D858): las puertas; quien edita el proyecto entero no recibe nada (ya tiene la
-- papelera); quien lee recibe solo lo que lleva a una página viva que ve, y solo `id`, `into` y `block`; de lo que lleva a
-- una escena que no ve no sale nada, ni que exista; una ficha de una escena que no ve sale si termina en una que sí ve; un
-- puntero mal escrito, en círculo, a otro proyecto, a algo de la papelera o en una página viva se saltea; una unión que
-- siguió a otra llega al final, hasta cinco pasos; lo relacionado no alcanza a lo de abajo; un admin sin permisos, alguien
-- sacado del workspace y un proyecto borrado, nada; la firma; y la papelera sigue sin verse. Corre dentro de una
-- transacción que se deshace al final. Si todo pasa, devuelve 'ok'.

begin;

update public.workspace_settings set clean_min_version = null where id;

create function pg_temp.u(s text) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-8000-00000000' || s)::uuid;
$$;

create function pg_temp.check(got text, want text, what text) returns void language plpgsql as $$
begin
  if got is distinct from want then
    raise exception 'FALLA: % (dio %, se esperaba %)', what, got, want;
  end if;
end;
$$;

-- Corre `stmt` con la sesión de `who` y devuelve su resultado en texto (o el error).
create function pg_temp.run_as(who text, stmt text, method text default 'otp') returns text language plpgsql as $$
declare
  r text;
begin
  perform set_config('role', 'authenticated', true),
          set_config('request.jwt.claims',
                     json_build_object('sub', pg_temp.u(who), 'role', 'authenticated',
                                       'amr', json_build_array(json_build_object('method', method, 'timestamp', 1)))::text, true),
          set_config('request.headers', json_build_object('x-shotdocs-version', '9.999')::text, true);
  begin
    execute stmt into r;
  exception when others then
    r := 'error:' || sqlerrm;
  end;
  perform set_config('role', 'postgres', true), set_config('request.jwt.claims', '', true), set_config('request.headers', '', true);
  return coalesce(r, '<null>');
end;
$$;

-- Lo que recibe `who` del proyecto: «id>destino:bloque», en orden; o '(nada)'.
create function pg_temp.links(who text, method text default 'otp', proj text default 'e3e0') returns text language sql as $$
  select pg_temp.run_as(who, format(
    'select coalesce(string_agg(right(x ->> ''id'', 4) || ''>'' || right(x ->> ''into'', 4) || coalesce('':'' || (x ->> ''block''), ''''), '',''
                                order by x ->> ''id''), ''(nada)'')
     from jsonb_array_elements(public.merged_links(%L) -> ''links'') x', pg_temp.u(proj)), method);
$$;

-- o (dueña), e (miembro, Editar el proyecto), g (invitado, Editar el proyecto), c (miembro, Comentar el proyecto), v
-- (invitado, Ver la escena S1), r (invitado, S1 y LOC solo como páginas relacionadas), p (miembro, Editar la rama de S1), n (sin membresía), d (admin sin permisos).
update public.members set removed_at = now() where role = 'owner' and removed_at is null;
insert into auth.users (id, email, aud, role, email_confirmed_at)
select pg_temp.u(x), 'ei-' || x || '@test.invalid', 'authenticated', 'authenticated', now()
from unnest(array['e3a0', 'e3a1', 'e3a2', 'e3a3', 'e3a4', 'e3a5', 'e3a6', 'e3a7', 'e3a8']) x;
insert into public.members (user_id, role) values
  (pg_temp.u('e3a0'), 'owner'), (pg_temp.u('e3a1'), 'member'), (pg_temp.u('e3a2'), 'guest'), (pg_temp.u('e3a3'), 'member'),
  (pg_temp.u('e3a4'), 'guest'), (pg_temp.u('e3a5'), 'guest'), (pg_temp.u('e3a6'), 'member'),
  (pg_temp.u('e3a8'), 'admin');
insert into public.workspaces (id, owner_id, name) values
  (pg_temp.u('e3e0'), pg_temp.u('e3a0'), 'PR'), (pg_temp.u('e3e1'), pg_temp.u('e3a0'), 'Q');
-- S1 (escena) › F1 (integrada), C1 (integrada en M1, que después se unió a S1); S2 (escena) › F2 (integrada).
-- D (carpeta en la papelera) › DX. LOC (locación) › DECO. Q: QS, una página de otro proyecto, que v también ve.
insert into public.pages (id, workspace_id, parent_id, title, sort_key, settings) values
  (pg_temp.u('e3b1'), pg_temp.u('e3e0'), null, 'S1', 'a0', '{"entity": {"kind": "scene", "code": "101"}}'),
  (pg_temp.u('e3b2'), pg_temp.u('e3e0'), null, 'S2', 'a1', '{"entity": {"kind": "scene", "code": "102"}}'),
  (pg_temp.u('e3b3'), pg_temp.u('e3e0'), null, 'D', 'a2', '{}'),
  (pg_temp.u('e3b4'), pg_temp.u('e3e0'), null, 'LOC', 'a3', '{}'),
  (pg_temp.u('e3b5'), pg_temp.u('e3e0'), pg_temp.u('e3b4'), 'DECO', 'a0', '{}'),
  (pg_temp.u('e3d0'), pg_temp.u('e3e1'), null, 'QS', 'a0', '{}');
create function pg_temp.gone(s text, parent text, merged jsonb) returns void language sql as $$
  insert into public.pages (id, workspace_id, parent_id, title, sort_key, settings)
  values (pg_temp.u(s), pg_temp.u('e3e0'), pg_temp.u(parent), 'secreto ' || s, 'b' || s, jsonb_build_object('merged', merged, 'format', 'a4'));
$$;
create function pg_temp.ptr(s text, block text default null) returns jsonb language sql as $$
  select jsonb_strip_nulls(jsonb_build_object('into', pg_temp.u(s), 'seq', 3, 'at', '2026-01-01T00:00:00Z', 'block', block));
$$;
do $$
begin
  perform pg_temp.gone('e3c1', 'e3b1', pg_temp.ptr('e3b1', 'plano-1'));
  perform pg_temp.gone('e3c2', 'e3b2', pg_temp.ptr('e3b2', 'plano-2'));
  -- Una unión que siguió a otra: C1 → M1 → S1.
  perform pg_temp.gone('e3c3', 'e3b1', pg_temp.ptr('e3b1'));
  perform pg_temp.gone('e3c4', 'e3b1', pg_temp.ptr('e3c3', 'plano-4'));
  -- Lo que se saltea: un destino que no es un uuid, ella misma, sin `seq`, de otro proyecto, algo de la papelera sin
  -- puntero, un círculo de dos, una página que no existe, y un puntero que no es un objeto.
  perform pg_temp.gone('e3c5', 'e3b1', '{"into": "no-es-un-id", "seq": 1}');
  perform pg_temp.gone('e3c6', 'e3b1', pg_temp.ptr('e3c6'));
  perform pg_temp.gone('e3c7', 'e3b1', pg_temp.ptr('e3b1') - 'seq');
  perform pg_temp.gone('e3c8', 'e3b1', pg_temp.ptr('e3d0'));
  perform pg_temp.gone('e3c9', 'e3b1', pg_temp.ptr('e3b3'));
  perform pg_temp.gone('e3ca', 'e3b1', pg_temp.ptr('e3cb'));
  perform pg_temp.gone('e3cb', 'e3b1', pg_temp.ptr('e3ca'));
  perform pg_temp.gone('e3cc', 'e3b1', pg_temp.ptr('ffff'));
  perform pg_temp.gone('e3cd', 'e3b1', '"texto"');
  -- Un bloque que no es un texto: el link vale, sin bloque.
  perform pg_temp.gone('e3ce', 'e3b1', pg_temp.ptr('e3b1') || '{"block": 7}');
  -- Adentro de una carpeta de la papelera, con puntero, pero ella no está en la papelera.
  perform pg_temp.gone('e3cf', 'e3b3', pg_temp.ptr('e3b1', 'no'));
  -- Una cadena de siete (d1 → d2 → … → d7 → S1): se siguen cinco pasos, así que llegan las cinco últimas.
  for i in 1..7 loop
    perform pg_temp.gone('e3d' || i, 'e3b1', pg_temp.ptr(case when i = 7 then 'e3b1' else 'e3d' || (i + 1) end));
  end loop;
  -- Fichas de S2 que terminan en S1: una directa y una que pasa por otra ficha de S2.
  perform pg_temp.gone('e3d8', 'e3b2', pg_temp.ptr('e3b1', 'plano-8'));
  perform pg_temp.gone('e3d9', 'e3b2', pg_temp.ptr('e3da'));
  perform pg_temp.gone('e3da', 'e3b2', pg_temp.ptr('e3b1'));
  -- Una que lleva a DECO, adentro de LOC.
  perform pg_temp.gone('e3db', 'e3b4', pg_temp.ptr('e3b5'));
end;
$$;
update public.pages set deleted_at = now() where workspace_id = pg_temp.u('e3e0') and settings ? 'merged' and id <> pg_temp.u('e3cf');
update public.pages set deleted_at = now() where id = pg_temp.u('e3b3');
-- De otro proyecto hacia S1.
insert into public.pages (id, workspace_id, parent_id, title, sort_key, settings, deleted_at) values
  (pg_temp.u('e3dc'), pg_temp.u('e3e1'), null, 'secreto de Q', 'b0', jsonb_build_object('merged', pg_temp.ptr('e3b1', 'no')), now());
-- Y una página viva con un puntero viejo (una versión anterior la restauró).
insert into public.pages (id, workspace_id, parent_id, title, sort_key, settings) values
  (pg_temp.u('e3bf'), pg_temp.u('e3e0'), pg_temp.u('e3b1'), 'viva', 'c0', jsonb_build_object('merged', pg_temp.ptr('e3b1', 'no')));
insert into public.grants (user_id, project_id, level) values
  (pg_temp.u('e3a1'), pg_temp.u('e3e0'), 'edit'), (pg_temp.u('e3a2'), pg_temp.u('e3e0'), 'edit'),
  (pg_temp.u('e3a3'), pg_temp.u('e3e0'), 'comment');
insert into public.scene_vendors (id, project_id, name, code, color, level) values
  (pg_temp.u('e3f0'), pg_temp.u('e3e0'), 'Vendor', 'VE', '#2e5a8e', 'comment');
insert into public.grants (user_id, page_id, level, vendor_id, related) values
  (pg_temp.u('e3a4'), pg_temp.u('e3b1'), 'view', null, false),
  -- v también ve QS, de otro proyecto: el puntero de P que va ahí no vale igual.
  (pg_temp.u('e3a4'), pg_temp.u('e3d0'), 'view', null, false),
  (pg_temp.u('e3a5'), pg_temp.u('e3b1'), 'view', pg_temp.u('e3f0'), true),
  (pg_temp.u('e3a5'), pg_temp.u('e3b4'), 'view', pg_temp.u('e3f0'), true),
  (pg_temp.u('e3a6'), pg_temp.u('e3b1'), 'edit', null, false);

do $$
declare
  -- Lo de la cadena de siete y las tres fichas de S2 que terminan en S1.
  s2s1 constant text := 'e3d8>e3b1:plano-8,e3d9>e3b1,e3da>e3b1';
  fin  constant text := 'e3c3>e3b1,e3c4>e3b1:plano-4,e3ce>e3b1,e3d3>e3b1,e3d4>e3b1,e3d5>e3b1,e3d6>e3b1,e3d7>e3b1,' || s2s1;
  s1   constant text := 'e3c1>e3b1:plano-1,' || fin;
  todo constant text := 'e3c1>e3b1:plano-1,e3c2>e3b2:plano-2,' || fin || ',e3db>e3b5';
  a jsonb;
  f constant text := format('select public.merged_links(%L)::text', pg_temp.u('e3e0'));
begin
  -- Las puertas.
  assert not has_function_privilege('anon', 'public.merged_links(uuid, text)', 'execute'), 'anon pregunta';
  assert not has_function_privilege('public', 'public.merged_links(uuid, text)', 'execute'), 'public pregunta';
  assert has_function_privilege('authenticated', 'public.merged_links(uuid, text)', 'execute'), 'authenticated no pregunta';
  assert (select schema_version >= 34 from public.workspace_settings), 'la versión de la base';

  -- Quien edita el proyecto entero ya recibe la papelera.
  perform pg_temp.check(pg_temp.links('e3a0'), '(nada)', 'la dueña');
  perform pg_temp.check(pg_temp.links('e3a1'), '(nada)', 'quien edita el proyecto');
  -- Quien lo lee entero, y un invitado aunque edite (no recibe la papelera).
  perform pg_temp.check(pg_temp.links('e3a3'), todo, 'quien comenta el proyecto entero');
  perform pg_temp.check(pg_temp.links('e3a2'), todo, 'un invitado que edita');
  -- Quien ve una sola escena, por un permiso propio o por uno relacionado.
  perform pg_temp.check(pg_temp.links('e3a4'), s1, 'quien ve S1');
  -- Lo relacionado vale solo para su página: ve LOC, no DECO, y lo que lleva a DECO no sale.
  perform pg_temp.check(pg_temp.links('e3a5'), s1, 'quien ve S1 y LOC como relacionadas');
  -- Quien edita esa rama sin ser invitado ve su papelera; no se le repite. Las que cuelgan de S2 no las recibe.
  perform pg_temp.check(pg_temp.links('e3a6'), s2s1, 'quien edita la rama de S1');
  -- Un admin sin permisos sobre el proyecto no ve sus páginas.
  perform pg_temp.check(pg_temp.links('e3a8'), '(nada)', 'un admin sin permisos');
  -- Sin membresía, con una contraseña o de otro proyecto: nada, igual que un proyecto que no existe.
  perform pg_temp.check(pg_temp.run_as('e3a7', f), pg_temp.run_as('e3a7', replace(f, 'e3e0', 'eeee')), 'sin membresía');
  perform pg_temp.check(pg_temp.links('e3a7'), '(nada)', 'sin membresía, nada');
  perform pg_temp.check(pg_temp.links('e3a4', 'password'), '(nada)', 'con contraseña, nada');
  perform pg_temp.check(pg_temp.links('e3a4', 'otp', 'e3e1'), '(nada)', 'de otro proyecto, nada');

  -- Solo las tres claves; ni un título, ni nada de S2.
  a := pg_temp.run_as('e3a4', f)::jsonb;
  perform pg_temp.check((select string_agg(distinct k, ',' order by k) from jsonb_array_elements(a -> 'links') x, jsonb_object_keys(x) k),
    'block,id,into', 'las claves');
  perform pg_temp.check((a::text ~ 'secreto|e3b2|e3c2|plano-2|format|title')::text, 'false', 'nada de más');
  -- Y la papelera sigue sin verse.
  perform pg_temp.check(pg_temp.run_as('e3a4', 'select count(*)::text from public.pages where deleted_at is not null'), '0', 'la papelera no se ve');

  -- La firma: con la de antes, vuelve sola; con otra, la lista.
  perform pg_temp.check(pg_temp.run_as('e3a4', format('select public.merged_links(%L, %L)::text', pg_temp.u('e3e0'), a ->> 'sig')),
    jsonb_build_object('sig', a ->> 'sig')::text, 'sin cambios, la firma sola');
  perform pg_temp.check((pg_temp.run_as('e3a4', format('select public.merged_links(%L, %L)::text', pg_temp.u('e3e0'), 'vieja'))::jsonb = a)::text,
    'true', 'con otra firma, la lista');

  -- Restaurada, deja de estar; la escena a la papelera, no queda ninguna; sin el permiso, tampoco.
  update public.pages set deleted_at = null where id = pg_temp.u('e3c1');
  perform pg_temp.check(pg_temp.links('e3a4'), fin, 'F1 restaurada');
  update public.pages set deleted_at = now() where id = pg_temp.u('e3c1');
  update public.pages set deleted_at = now() where id = pg_temp.u('e3b1');
  perform pg_temp.check(pg_temp.links('e3a3'), 'e3c2>e3b2:plano-2,e3db>e3b5', 'S1 en la papelera');
  update public.pages set deleted_at = null where id = pg_temp.u('e3b1');
  update public.grants set revoked_at = now() where user_id = pg_temp.u('e3a4');
  perform pg_temp.check(pg_temp.links('e3a4'), '(nada)', 'sin el permiso');

  -- Sacada del workspace, nada, aunque su permiso siga; y con el proyecto borrado, nada para nadie.
  update public.members set removed_at = now() where user_id = pg_temp.u('e3a5');
  perform pg_temp.check(pg_temp.links('e3a5'), '(nada)', 'sacada del workspace');
  update public.members set removed_at = null where user_id = pg_temp.u('e3a5');
  perform pg_temp.check(pg_temp.links('e3a5'), s1, 'de vuelta en el workspace');
  update public.workspaces set deleted_at = now() where id = pg_temp.u('e3e0');
  perform pg_temp.check(pg_temp.links('e3a5') || pg_temp.links('e3a3') || pg_temp.links('e3a0'), '(nada)(nada)(nada)', 'el proyecto borrado');
end;
$$;

rollback;
select 'ok' as result;
