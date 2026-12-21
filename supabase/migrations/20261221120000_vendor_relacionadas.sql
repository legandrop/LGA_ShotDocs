-- LGA Shot Docs · Lo relacionado con las escenas de un vendor y las secciones del proyecto
-- (Docs/Doc_Compartir_Escenas.md, sección 14, D857).
--
-- Hasta la versión 32, un vendor veía sus escenas y nada más: una lista plana, sin los días que las ruedan, sin sus
-- locaciones y sin las carpetas de arriba. Ahora:
--
-- - **La base conoce la relación escena ↔ página** (`scene_links`): qué día, plan, scouting, prueba, locación o decorado
--   tiene que ver con cada escena. Hasta acá vivía solo en el dispositivo. La publica sola la app de quien **edita el
--   proyecto entero** (`set_scene_links`), y la base filtra: el dispositivo no decide qué se comparte.
-- - **Un vendor (o artista) ve, además de sus escenas, las páginas relacionadas con ellas**: un permiso `view` con
--   `vendor_id` y `grants.related`, que arma y saca el mismo camino que arma las escenas (`vendor_sync_email`,
--   `accept_invitations`). Siempre Ver, aunque el vendor comente sus escenas.
-- - **Las secciones** (`visible_skeleton`): quien ve un proyecto en parte recibe, de las carpetas de arriba de lo que ve,
--   solo el título, el ícono, el orden y tres ajustes. Nada de su contenido ni de sus otras páginas.
--
-- **Un permiso relacionado vale solo para su página, nunca para lo de abajo** (`private.user_page_level`,
-- `private.can_view_page_row`): los demás permisos siguen valiendo para la página y todo lo de adentro. Así, de una
-- locación relacionada el vendor ve la locación y no los decorados que cuelgan de ella (salvo los que son, ellos
-- mismos, relacionados de una escena suya), y nada que se mueva o se cree adentro de una página relacionada queda a la
-- vista. Además, una página relacionada nunca es una carpeta ni una escena.
--
-- Compatible con las versiones publicadas: solo suma una tabla, una columna y funciones; las que cambian conservan firma
-- y resultado (`scene_vendors_list` suma una clave). Una app vieja no publica relaciones ni pide las secciones: sus
-- vendors ven la lista plana de siempre, más las páginas relacionadas sueltas. Sube `schema_version` a 33.

-- ---------------------------------------------------------------------------------------------------
-- 0. La tabla y la columna
-- ---------------------------------------------------------------------------------------------------
create table public.scene_links (
  project_id  uuid not null references public.workspaces (id) on delete cascade,
  -- La página de la escena.
  scene_id    uuid not null references public.pages (id) on delete cascade,
  -- La página relacionada con ella.
  page_id     uuid not null references public.pages (id) on delete cascade,
  kind        text not null check (kind in ('day', 'plan', 'scouting', 'test', 'location', 'set')),
  reported_by uuid references auth.users (id) on delete set null,
  reported_at timestamptz not null default now(),
  primary key (scene_id, page_id),
  constraint scene_links_not_itself check (scene_id <> page_id)
);
create index scene_links_project_idx on public.scene_links (project_id);
create index scene_links_page_idx on public.scene_links (page_id);

-- Cerrada, como las tres de vendors: solo la tocan las funciones de abajo.
alter table public.scene_links enable row level security;
revoke all on public.scene_links from public, anon, authenticated;

-- Escribirla pide la versión de la app, como `grants` y las de vendors.
create trigger scene_links_write_version after insert or delete on public.scene_links
  for each row execute function private.team_write_version();

-- El permiso es de una página relacionada con una escena del vendor (y no de una escena suya). Siempre con `vendor_id`
-- y nivel `view`; deja de serlo junto con el `vendor_id` (ver `grants_vendor_guard`).
alter table public.grants
  add column related boolean not null default false;

-- ---------------------------------------------------------------------------------------------------
-- 1. Un permiso de vendor deja de serlo si otro camino lo toca: también deja de ser «relacionado»
-- ---------------------------------------------------------------------------------------------------
-- Como en 20261121120000_vendors.sql, más `related`: un permiso relacionado que *Share* revoca, revive o sube de nivel
-- pasa a ser un permiso propio de la persona (el vendor ya no lo saca ni lo cuenta).
create or replace function private.grants_vendor_guard()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if coalesce(current_setting('shotdocs.vendor_sync', true), '') = 'on' then
    return new;
  end if;
  if new.revoked_at is distinct from old.revoked_at then
    new.share_scenes := false;
    new.vendor_id := null;
    new.related := false;
  elsif new.level is distinct from old.level then
    new.vendor_id := null;
    new.related := false;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 1b. Un permiso relacionado vale solo para su página
-- ---------------------------------------------------------------------------------------------------
-- Las dos funciones que deciden quién ve una página (`user_page_level`, de la que salen `page_level`,
-- `can_view_page`, `can_edit_page` y todo lo que las usa: contenido, comentarios, archivos, miniaturas, historial; y
-- `can_view_page_row`, la política de lectura de `pages`), tal como están en 20261009120000_papelera_lectores.sql, con
-- **un solo cambio**: un permiso con `related` cuenta únicamente cuando es sobre la página misma, no sobre una de
-- arriba. La consulta es la misma (la cadena hacia arriba una vez, los permisos de la persona por su índice): se suma
-- una condición sobre filas que ya se leían.
create or replace function private.user_page_level(p uuid, uid uuid)
returns int
language plpgsql stable security definer set search_path = ''
as $$
declare
  member_role  text;
  proj_deleted boolean;
  is_owner     boolean;
  granted      int;
  in_trash     boolean;
  lvl          int;
begin
  if uid is null then
    return 0;
  end if;
  member_role := private.workspace_role(uid);
  if member_role is null then
    return 0;
  end if;

  -- La página y las de arriba, una sola vez: los permisos por página y si alguna está en la papelera.
  with recursive chain (id, parent_id, deleted_at, depth) as (
    select pg.id, pg.parent_id, pg.deleted_at, 0 from public.pages pg where pg.id = p
    union all
    select pg.id, pg.parent_id, pg.deleted_at, c.depth + 1
    from public.pages pg
    join chain c on pg.id = c.parent_id
    where c.depth < 10000
  )
  select w.deleted_at is not null,
         w.owner_id = uid,
         (select max(private.grant_level_value(g.level))
          from public.grants g
          where g.user_id = uid and g.revoked_at is null
            and (g.project_id = pg.workspace_id
                 or (g.page_id in (select c.id from chain c) and (not g.related or g.page_id = p)))),
         exists (select 1 from chain c where c.deleted_at is not null)
  into proj_deleted, is_owner, granted, in_trash
  from public.pages pg
  join public.workspaces w on w.id = pg.workspace_id
  where pg.id = p;

  -- Sin la página, o con el proyecto borrado (migración de archivar y borrar proyectos): 0.
  if not found or proj_deleted then
    return 0;
  end if;
  lvl := greatest(case when is_owner then 4 else 0 end, coalesce(granted, 0));
  -- En la papelera (ella o una de arriba): solo quien puede editar y no es invitado.
  if lvl > 0 and in_trash and (lvl < 3 or member_role = 'guest') then
    return 0;
  end if;
  return lvl;
end;
$$;

create or replace function private.can_view_page_row(p_id uuid, p_workspace_id uuid, p_parent_id uuid)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  uid          uuid := auth.uid();
  member_role  text;
  proj_deleted boolean;
  is_owner     boolean;
  granted      int;
  in_trash     boolean;
  lvl          int;
begin
  if uid is null then
    return false;
  end if;
  member_role := private.workspace_role(uid);
  if member_role is null then
    return false;
  end if;

  with recursive up (id, parent_id, deleted_at, depth) as (
    select p_id, p_parent_id, (select pg.deleted_at from public.pages pg where pg.id = p_id), 0
    union all
    select pg.id, pg.parent_id, pg.deleted_at, u.depth + 1
    from public.pages pg
    join up u on pg.id = u.parent_id
    where u.depth < 10000
  )
  select w.deleted_at is not null,
         w.owner_id = uid,
         (select max(private.grant_level_value(g.level))
          from public.grants g
          where g.user_id = uid and g.revoked_at is null
            and (g.project_id = p_workspace_id
                 or (g.page_id in (select u.id from up u) and (not g.related or g.page_id = p_id)))),
         exists (select 1 from up u where u.deleted_at is not null)
  into proj_deleted, is_owner, granted, in_trash
  from public.workspaces w
  where w.id = p_workspace_id;

  if not found or proj_deleted then
    return false;
  end if;
  lvl := greatest(case when is_owner then 4 else 0 end, coalesce(granted, 0));
  if lvl = 0 then
    return false;
  end if;
  -- La misma regla que `user_page_level`.
  return not (in_trash and (lvl < 3 or member_role = 'guest'));
end;
$$;

-- «¿La ven de afuera?» para lo de adentro: como `page_outside_readers` (20261121120000_vendors.sql), sin los permisos
-- relacionados, que no alcanzan a lo de abajo.
create function private.page_outside_readers_below(p uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
           select 1
           from public.grants g
           join public.members m on m.user_id = g.user_id and m.removed_at is null
           where g.page_id = p and g.revoked_at is null and not g.related
             and (m.role = 'guest' or private.user_page_level(p, g.user_id) between 1 and 2))
      or exists (
           select 1
           from public.invitations i
           cross join lateral jsonb_array_elements(i.grants) el
           where i.vendor_id is null and private.invitation_live(i)
             and el ->> 'page_id' = p::text
             and (i.role = 'guest' or el ->> 'level' in ('view', 'comment')))
      or exists (
           select 1
           from public.scene_vendor_scenes s
           join public.invitations i on i.vendor_id = s.vendor_id
           where s.page_id = p and private.invitation_live(i));
$$;

revoke all on function private.page_outside_readers_below(uuid) from public, anon, authenticated;

-- Como en 20261118120000_compartir_escenas.sql: la página cuenta con todos sus permisos; las de arriba, sin los
-- relacionados (`page_has_outside_readers` ya no dice que sí por un día relacionado de arriba).
create or replace function private.chain_outside_readers(p uuid, only_scenes boolean)
returns boolean
language sql stable security definer set search_path = ''
as $$
  with recursive chain (id, parent_id, settings, depth) as (
    select pg.id, pg.parent_id, pg.settings, 0 from public.pages pg where pg.id = p
    union all
    select pg.id, pg.parent_id, pg.settings, c.depth + 1
    from public.pages pg
    join chain c on pg.id = c.parent_id
    where c.depth < 10000
  )
  select exists (
    select 1 from chain c
    where (not only_scenes or coalesce(c.settings -> 'entity' ->> 'kind', '') = 'scene')
      and case when c.depth = 0 then private.page_outside_readers(c.id)
               else private.page_outside_readers_below(c.id) end);
$$;

-- `list_access` como en 20261121120000_vendors.sql: quién tiene acceso a una página no cuenta un permiso relacionado
-- puesto sobre una de arriba.
create or replace function public.list_access(p_project uuid, p_page uuid)
returns table (user_id uuid, email text, role text, level text, source text, grant_id uuid,
               project_id uuid, page_id uuid, share_scenes boolean)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  ws uuid;
begin
  if (p_project is null) = (p_page is null) then
    raise exception 'target_invalid' using errcode = '22023';
  end if;
  if not private.can_share(p_project, p_page) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  ws := coalesce(p_project, (select pg.workspace_id from public.pages pg where pg.id = p_page));

  return query
    with recursive chain (id, parent_id, depth) as (
      select pg.id, pg.parent_id, 0 from public.pages pg where pg.id = p_page
      union all
      select pg.id, pg.parent_id, c.depth + 1
      from public.pages pg
      join chain c on pg.id = c.parent_id
      where c.depth < 10000
    ),
    access (uid, lvl, src, gid, prj, pag, ss) as (
      select w.owner_id, 'edit_pages'::text, 'creator'::text, null::uuid, w.id, null::uuid, false
      from public.workspaces w where w.id = ws
      union all
      select g.user_id, g.level, 'project', g.id, g.project_id, null, g.share_scenes
      from public.grants g where g.project_id = ws and g.revoked_at is null
      union all
      select g.user_id, g.level, case when g.page_id = p_page then 'page' else 'parent_page' end, g.id, null, g.page_id, false
      from public.grants g where g.page_id in (select c.id from chain c) and g.revoked_at is null
        and (not g.related or g.page_id = p_page)
    )
    select a.uid, u.email::text, m.role, a.lvl, a.src, a.gid, a.prj, a.pag, a.ss
    from access a
    join public.members m on m.user_id = a.uid and m.removed_at is null
    join auth.users u on u.id = a.uid
    order by u.email, private.grant_level_value(a.lvl) desc, a.src;
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 2. Qué página puede ser «relacionada»
-- ---------------------------------------------------------------------------------------------------
-- ¿Quién publica las relaciones de un proyecto? Un miembro activo que no es invitado, con Editar o más sobre el
-- proyecto entero (`project_level` ya da 0 con el proyecto borrado; `workspace_role()` pide una sesión permitida).
create function private.scene_links_writer(p_project uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null and p_project is not null
     and coalesce(private.workspace_role(), 'guest') <> 'guest'
     and private.project_level(p_project) >= 3;
$$;

-- El tipo real de una página, para las relaciones: su propia marca (`settings.entity.kind`) o, si no tiene, lo que dice
-- lo más cercano hacia arriba: una carpeta de reportes del día (`dayReports`: `day`), una carpeta marcada (`holds`), o
-- un documento marcado (un scouting, una prueba o un plan: lo de adentro es parte de ese documento). `null`: no es nada
-- (sin tipo, «None of these» en la página, o es parte de una escena, una locación, un día o un decorado).
create function private.scene_link_kind(p_page uuid)
returns text
language plpgsql stable security definer set search_path = ''
as $$
declare
  r record;
  v_kind text;
begin
  for r in
    with recursive chain (id, parent_id, settings, depth) as (
      select pg.id, pg.parent_id, pg.settings, 0 from public.pages pg where pg.id = p_page
      union all
      select pg.id, pg.parent_id, pg.settings, c.depth + 1
      from public.pages pg
      join chain c on pg.id = c.parent_id
      where c.depth < 10000
    )
    select c.depth, c.settings from chain c order by c.depth
  loop
    v_kind := coalesce(r.settings -> 'entity' ->> 'kind', '');
    if r.depth = 0 then
      -- «None of these» (`entity: false`) gana sobre la carpeta.
      if jsonb_typeof(r.settings -> 'entity') = 'boolean' then
        return null;
      end if;
      if v_kind <> '' then
        return v_kind;
      end if;
      continue;
    end if;
    if jsonb_typeof(r.settings -> 'dayReports') = 'object' then
      return 'day';
    end if;
    if jsonb_typeof(r.settings -> 'holds') = 'string' and r.settings ->> 'holds' <> '' then
      return r.settings ->> 'holds';
    end if;
    if v_kind <> '' then
      return case when v_kind in ('scouting', 'test', 'plan') then v_kind end;
    end if;
  end loop;
  return null;
end;
$$;

-- ¿Puede esta página ser la relacionada de una escena? Viva; **no es una escena**; **no es una carpeta** (`holds` o
-- `dayReports`); y su tipo real es uno de los seis. Lo de adentro no importa: el permiso relacionado no lo alcanza. Con `p_kind`, además coincide con él (una página sin marca
-- propia bajo una carpeta de reportes del día vale como `day` o como `plan`: un plan escrito a mano todavía no tiene su
-- marca). Se mira al publicar y otra vez cada vez que se arma el acceso: una página que dejó de cumplirlo no se da.
create function private.scene_link_page_ok(p_page uuid, p_kind text)
returns boolean
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_settings jsonb;
  v_own      text;
  v_kind     text;
begin
  select pg.settings into v_settings from public.pages pg where pg.id = p_page;
  if not found or not private.page_alive(p_page) then
    return false;
  end if;
  v_own := coalesce(v_settings -> 'entity' ->> 'kind', '');
  if v_own = 'scene' then
    return false;
  end if;
  if private.folder_marked(v_settings) then
    return false;
  end if;
  v_kind := private.scene_link_kind(p_page);
  if v_kind is null or v_kind not in ('day', 'plan', 'scouting', 'test', 'location', 'set') then
    return false;
  end if;
  return p_kind is null or p_kind = v_kind or (v_own = '' and v_kind = 'day' and p_kind = 'plan');
end;
$$;

-- Las páginas relacionadas que ve un vendor (o artista) vivo: las de sus escenas que hoy se le pueden dar
-- (`vendor_scene_ok`), que hoy pueden ser relacionadas (`scene_link_page_ok`).
create function private.vendor_related_pages(p_vendor uuid)
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  with scenes as materialized (
    select s.page_id, v.project_id
    from public.scene_vendor_scenes s
    join public.scene_vendors v on v.id = s.vendor_id
    where s.vendor_id = p_vendor and v.deleted_at is null and private.vendor_scene_ok(s.page_id)
  ), cand as materialized (
    select distinct l.page_id, l.kind
    from public.scene_links l
    join scenes sc on sc.page_id = l.scene_id and sc.project_id = l.project_id
  )
  select distinct c.page_id from cand c where private.scene_link_page_ok(c.page_id, c.kind);
$$;

revoke all on function private.scene_links_writer(uuid) from public, anon, authenticated;
revoke all on function private.scene_link_kind(uuid) from public, anon, authenticated;
revoke all on function private.scene_link_page_ok(uuid, text) from public, anon, authenticated;
revoke all on function private.vendor_related_pages(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------
-- 3. Armar lo relacionado de una persona
-- ---------------------------------------------------------------------------------------------------
-- Las tres corren con `shotdocs.vendor_sync` prendido por quien las llama (escriben permisos de vendor).
--
-- Saca los permisos relacionados vivos de la persona en los vendors del proyecto que ya no le corresponden: de otro
-- vendor (o ninguno: `p_vendor` nulo), o de una página que ya no es relacionada de sus escenas (la relación
-- desapareció, la escena salió del vendor o dejó de poder darse, o la página dejó de poder ser relacionada).
create function private.vendor_related_revoke(p_project uuid, p_vendor uuid, p_uid uuid, p_actor uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_pages uuid[] := '{}';
begin
  if p_vendor is not null then
    select coalesce(array_agg(x), '{}') into v_pages from private.vendor_related_pages(p_vendor) x;
  end if;
  update public.grants g
  set revoked_at = now(), revoked_by = p_actor
  where g.user_id = p_uid and g.revoked_at is null and g.related
    and g.vendor_id in (select x.id from public.scene_vendors x where x.project_id = p_project)
    and (p_vendor is null or g.vendor_id <> p_vendor or not (g.page_id = any (v_pages)));
end;
$$;

-- Le da a la persona un permiso `view` del vendor sobre cada página relacionada que todavía no ve. **Nada a quien ya la
-- ve con Ver o más por otro camino**, y un permiso vivo propio no se toca (solo se revive uno revocado). Lo que empieza
-- a verse se reinicia (la base limpia, como al compartir) y se devuelve.
create function private.vendor_related_grant(p_vendor uuid, p_uid uuid, p_actor uuid)
returns uuid[]
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_page uuid;
  v_new  uuid[] := '{}';
begin
  for v_page in select x from private.vendor_related_pages(p_vendor) x order by x loop
    continue when private.user_page_level(v_page, p_uid) >= 1;
    insert into public.grants as g (user_id, page_id, level, granted_by, vendor_id, related)
    values (p_uid, v_page, 'view', p_actor, p_vendor, true)
    on conflict (user_id, page_id) where page_id is not null
    do update set level = excluded.level, granted_by = excluded.granted_by, revoked_at = null, revoked_by = null,
                  vendor_id = excluded.vendor_id, related = true
    where g.revoked_at is not null;
    continue when not found;
    perform private.clean_reset(null, v_page);
    v_new := v_new || v_page;
  end loop;
  return v_new;
end;
$$;

-- Lo relacionado de un correo, cuando cambian las relaciones (`set_scene_links`). Solo para un miembro activo: a
-- alguien de afuera se le da al aceptar su invitación, y **acá no se crea ni se renueva ninguna invitación** (las
-- relaciones las publica sola la app de cualquiera que edite; invitar es de quien maneja los vendors). Toma el candado
-- del correo, el de `vendor_sync_email` y `accept_invitations`, salvo que lo llame el trigger de la papelera
-- (`p_lock` falso: un cambio en el árbol nunca espera ni falla por un candado de invitaciones).
create function private.vendor_related_sync(p_project uuid, p_email text, p_actor uuid, p_lock boolean default true)
returns uuid[]
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_vendor uuid;
  v_uid    uuid;
begin
  if p_lock then
    perform pg_advisory_xact_lock(hashtextextended('invitation:' || p_email, 0));
  end if;

  select x.id into v_vendor
  from public.scene_vendors x
  join public.scene_vendor_emails e on e.vendor_id = x.id and e.email = p_email
  where x.project_id = p_project and x.deleted_at is null
  order by x.created_at, x.id
  limit 1;

  select u.id into v_uid
  from auth.users u
  where lower(u.email::text) = p_email and private.workspace_role(u.id) is not null
  order by u.created_at, u.id
  limit 1;
  if v_uid is null then
    return '{}';
  end if;

  perform private.vendor_related_revoke(p_project, v_vendor, v_uid, p_actor);
  if v_vendor is null then
    return '{}';
  end if;
  return private.vendor_related_grant(v_vendor, v_uid, p_actor);
end;
$$;

revoke all on function private.vendor_related_revoke(uuid, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function private.vendor_related_grant(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function private.vendor_related_sync(uuid, text, uuid, boolean) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------
-- 4. Armar el acceso de un correo: ahora también lo relacionado
-- ---------------------------------------------------------------------------------------------------
-- Como en 20261121120000_vendors.sql, con esto para un miembro activo:
-- - primero se saca lo relacionado que ya no le corresponde (antes de mirar las escenas: un permiso relacionado que
--   dejó de valer no tapa una escena que hay que darle);
-- - lo de las escenas no toca los permisos relacionados (ni los saca por «no es una escena del vendor», ni les pone el
--   nivel del vendor: lo relacionado es siempre Ver), y un permiso que vuelve a ser de una escena deja de ser relacionado;
-- - al final se da lo relacionado que falta.
-- Para alguien de afuera no cambia nada: lo relacionado se da al aceptar.
create or replace function private.vendor_sync_email(p_project uuid, p_email text, p_actor uuid)
returns uuid[]
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_vendor public.scene_vendors;
  v_level  int;
  v_uid    uuid;
  v_inv    uuid;
  v_page   uuid;
  v_new    uuid[] := '{}';
  v_ids    uuid[];
begin
  perform pg_advisory_xact_lock(hashtextextended('invitation:' || p_email, 0));
  perform set_config('shotdocs.vendor_sync', 'on', true);

  select x.* into v_vendor
  from public.scene_vendors x
  join public.scene_vendor_emails e on e.vendor_id = x.id and e.email = p_email
  where x.project_id = p_project and x.deleted_at is null
  order by x.created_at, x.id
  limit 1;
  v_level := case when v_vendor.id is null then 0 else private.grant_level_value(v_vendor.level) end;
  -- Los vendors del proyecto, también los borrados: sus permisos e invitaciones se sacan.
  select coalesce(array_agg(x.id), '{}') into v_ids from public.scene_vendors x where x.project_id = p_project;

  select u.id into v_uid
  from auth.users u
  where lower(u.email::text) = p_email and private.workspace_role(u.id) is not null
  order by u.created_at, u.id
  limit 1;

  if v_uid is not null then
    perform private.vendor_related_revoke(p_project, v_vendor.id, v_uid, p_actor);
    update public.grants g
    set revoked_at = now(), revoked_by = p_actor
    where g.user_id = v_uid and g.revoked_at is null and g.vendor_id = any (v_ids) and not g.related
      and (v_vendor.id is null or g.vendor_id <> v_vendor.id
           or not exists (select 1 from public.scene_vendor_scenes s
                          where s.vendor_id = v_vendor.id and s.page_id = g.page_id)
           or not private.vendor_scene_ok(g.page_id));
    if v_vendor.id is not null then
      update public.grants g
      set level = v_vendor.level, granted_by = p_actor
      where g.user_id = v_uid and g.revoked_at is null and g.vendor_id = v_vendor.id and not g.related
        and g.level <> v_vendor.level;
      for v_page in
        select s.page_id from public.scene_vendor_scenes s where s.vendor_id = v_vendor.id order by s.page_id
      loop
        continue when not private.vendor_scene_ok(v_page);
        continue when private.user_page_level(v_page, v_uid) >= v_level;
        -- Un permiso vivo que no es de un vendor (de *Share*, de un pedido) no se toma: si lo tomara, sacar el correo
        -- del vendor se lo revocaría entero. Queda como estaba (la persona sigue con su nivel de antes en esa escena).
        insert into public.grants as g (user_id, page_id, level, granted_by, vendor_id)
        values (v_uid, v_page, v_vendor.level, p_actor, v_vendor.id)
        on conflict (user_id, page_id) where page_id is not null
        do update set level = excluded.level, granted_by = excluded.granted_by, revoked_at = null, revoked_by = null,
                      vendor_id = excluded.vendor_id, related = false
        where g.revoked_at is not null
           or (g.vendor_id is not null
               and private.grant_level_value(excluded.level) > private.grant_level_value(g.level));
        continue when not found;
        perform private.clean_reset(null, v_page);
        v_new := v_new || v_page;
      end loop;
      v_new := v_new || private.vendor_related_grant(v_vendor.id, v_uid, p_actor);
    end if;
    update public.invitations i
    set revoked_at = now(), revoked_by = p_actor
    where i.email = p_email and i.vendor_id = any (v_ids) and i.used_at is null and i.revoked_at is null;
    perform set_config('shotdocs.vendor_sync', 'off', true);
    return v_new;
  end if;

  update public.invitations i
  set revoked_at = now(), revoked_by = p_actor
  where i.email = p_email and i.vendor_id = any (v_ids) and i.used_at is null and i.revoked_at is null
    and (v_vendor.id is null or i.vendor_id <> v_vendor.id);
  if v_vendor.id is not null then
    select i.id into v_inv
    from public.invitations i
    where i.email = p_email and i.vendor_id = v_vendor.id and i.used_at is null and i.revoked_at is null
      and i.expires_at > now()
    order by i.created_at desc, i.id
    limit 1;
    if v_inv is null then
      insert into public.invitations (email, role, grants, invited_by, vendor_id)
      values (p_email, 'guest', '[]'::jsonb, p_actor, v_vendor.id);
      for v_page in
        select s.page_id from public.scene_vendor_scenes s where s.vendor_id = v_vendor.id order by s.page_id
      loop
        continue when not private.vendor_scene_ok(v_page);
        perform private.clean_reset(null, v_page);
        v_new := v_new || v_page;
      end loop;
    else
      update public.invitations set expires_at = now() + interval '30 days' where id = v_inv;
    end if;
  end if;
  perform set_config('shotdocs.vendor_sync', 'off', true);
  return v_new;
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 5. Aceptar una invitación de vendor: también lo relacionado
-- ---------------------------------------------------------------------------------------------------
-- Como en 20261121120000_vendors.sql, más: con las escenas que el vendor (o artista) tiene **ahora**, las páginas
-- relacionadas con ellas, con Ver (`vendor_related_grant`, que reinicia lo que empieza a verse).
create or replace function public.accept_invitations()
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  em  text;
  inv public.invitations;
  cur public.members;
  el  jsonb;
  tgt uuid;
  ven public.scene_vendors;
  n   int := 0;
begin
  if uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.session_allowed() then
    raise exception 'session_not_allowed' using errcode = '42501',
      hint = 'Sign in with the code sent by email.';
  end if;
  select lower(u.email) into em from auth.users u where u.id = uid and u.email_confirmed_at is not null;
  if em is null then
    return 0;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('invitation:' || em, 0));

  for inv in select * from private.live_invitations(em) i order by i.created_at, i.id loop
    select * into cur from public.members m where m.user_id = uid for update;
    if not found then
      insert into public.members (user_id, role, added_by) values (uid, inv.role, inv.invited_by);
    elsif cur.removed_at is not null then
      update public.grants set revoked_at = now(), revoked_by = inv.invited_by
      where user_id = uid and revoked_at is null;
      update public.members set role = inv.role, removed_at = null, added_by = inv.invited_by
      where user_id = uid;
    elsif cur.role <> 'owner' and private.role_rank(inv.role) > private.role_rank(cur.role) then
      update public.members set role = inv.role where user_id = uid;
    end if;

    for el in select * from jsonb_array_elements(inv.grants) loop
      if el ? 'project_id' then
        tgt := (el ->> 'project_id')::uuid;
        continue when private.user_project_level_any(tgt, inv.invited_by) < 4;
        insert into public.grants as g (user_id, project_id, level, granted_by)
        values (uid, tgt, el ->> 'level', inv.invited_by)
        on conflict (user_id, project_id) where project_id is not null
        do update set level = excluded.level, granted_by = excluded.granted_by, revoked_at = null, revoked_by = null
        where g.revoked_at is not null
           or private.grant_level_value(excluded.level) > private.grant_level_value(g.level);
      else
        tgt := (el ->> 'page_id')::uuid;
        continue when private.user_page_level_any(tgt, inv.invited_by) < 4;
        insert into public.grants as g (user_id, page_id, level, granted_by)
        values (uid, tgt, el ->> 'level', inv.invited_by)
        on conflict (user_id, page_id) where page_id is not null
        do update set level = excluded.level, granted_by = excluded.granted_by, revoked_at = null, revoked_by = null
        where g.revoked_at is not null
           or private.grant_level_value(excluded.level) > private.grant_level_value(g.level);
      end if;
    end loop;

    update public.invitations set used_at = now(), used_by = uid where id = inv.id;
    n := n + 1;
  end loop;

  for inv in select * from private.live_vendor_invitations(em) i order by i.created_at, i.id loop
    select * into cur from public.members m where m.user_id = uid for update;
    if not found then
      insert into public.members (user_id, role, added_by) values (uid, 'guest', inv.invited_by);
    elsif cur.removed_at is not null then
      update public.grants set revoked_at = now(), revoked_by = inv.invited_by
      where user_id = uid and revoked_at is null;
      update public.members set role = 'guest', removed_at = null, added_by = inv.invited_by
      where user_id = uid;
    end if;

    select * into ven from public.scene_vendors v where v.id = inv.vendor_id;
    perform set_config('shotdocs.vendor_sync', 'on', true);
    for tgt in select s.page_id from public.scene_vendor_scenes s where s.vendor_id = ven.id order by s.page_id loop
      continue when not private.vendor_scene_ok(tgt);
      continue when private.user_page_level(tgt, uid) >= private.grant_level_value(ven.level);
      insert into public.grants as g (user_id, page_id, level, granted_by, vendor_id)
      values (uid, tgt, ven.level, inv.invited_by, ven.id)
      on conflict (user_id, page_id) where page_id is not null
      do update set level = excluded.level, granted_by = excluded.granted_by, revoked_at = null, revoked_by = null,
                    vendor_id = excluded.vendor_id, related = false
      where g.revoked_at is not null
         or (g.vendor_id is not null
             and private.grant_level_value(excluded.level) > private.grant_level_value(g.level));
    end loop;
    -- Lo relacionado con esas escenas, con Ver.
    perform private.vendor_related_grant(ven.id, uid, inv.invited_by);
    perform set_config('shotdocs.vendor_sync', 'off', true);

    update public.invitations set used_at = now(), used_by = uid where id = inv.id;
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 6. Publicar las relaciones de unas escenas, todo o nada
-- ---------------------------------------------------------------------------------------------------
-- Reemplaza las relaciones de **las escenas de `p_scenes`** por las de `p_links`: una lista de
-- `{"scene": uuid, "page": uuid, "kind": text}`, con toda `scene` en `p_scenes`. Devuelve
-- `{"ok": true, "added": n, "removed": n, "skipped": n}` o `{"error": …}` (sin escribir nada):
-- - `forbidden`: quien llama no es un miembro activo no invitado con Editar o más sobre el proyecto entero;
-- - `clean_off`: sin el interruptor de lo borrado, como todo lo que comparte con quien solo ve;
-- - `invalid`: la forma (una lista que no lo es, un elemento sin `scene`, `page` o `kind`, un uuid mal escrito, un nulo
--   en `p_scenes`, o una `scene` que no está en `p_scenes`);
-- - `too_many`: más de 300 escenas o de 6000 relaciones.
-- **La base filtra; el dispositivo no decide qué se comparte.** Una relación se guarda solo si la escena es del
-- proyecto, está viva y tiene la marca de escena, y si la página es del proyecto y puede ser relacionada
-- (`scene_link_page_ok`: viva, ni escena ni carpeta, y del tipo que dice). Lo que no cumple
-- se descarta sin fallar y se cuenta en `skipped` (también una repetida). Una escena que ya no existe, que está en la
-- papelera o que es de otro proyecto se acepta en `p_scenes` solo para borrar: de este proyecto, lo suyo.
-- Después, con el candado del proyecto (el de `save_scene_vendors`) todavía tomado, arma lo relacionado de cada correo
-- de los vendors y artistas vivos que tienen alguna de esas escenas.
create function public.set_scene_links(p_project uuid, p_scenes uuid[], p_links jsonb)
returns jsonb
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_uid     uuid := auth.uid();
  v_scenes  uuid[] := coalesce(p_scenes, '{}'::uuid[]);
  v_valid   jsonb;
  v_added   int;
  v_removed int;
  v_email   text;
  v_uuid    constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if v_uid is null or not private.scene_links_writer(p_project) then
    return jsonb_build_object('error', 'forbidden');
  end if;
  if private.clean_min_version() is null then
    return jsonb_build_object('error', 'clean_off');
  end if;
  if p_links is null or jsonb_typeof(p_links) <> 'array'
     or exists (select 1 from unnest(v_scenes) x where x is null) then
    return jsonb_build_object('error', 'invalid');
  end if;
  if cardinality(v_scenes) > 300 or jsonb_array_length(p_links) > 6000 then
    return jsonb_build_object('error', 'too_many');
  end if;
  -- Cada elemento, bien formado (antes de tocar nada). Con `case`, que mira en orden.
  if exists (
    select 1
    from jsonb_array_elements(p_links) el
    where case
            when jsonb_typeof(el) <> 'object' then true
            when jsonb_typeof(el -> 'scene') is distinct from 'string'
              or jsonb_typeof(el -> 'page') is distinct from 'string'
              or jsonb_typeof(el -> 'kind') is distinct from 'string' then true
            when lower(el ->> 'scene') !~ v_uuid or lower(el ->> 'page') !~ v_uuid then true
            else not ((el ->> 'scene')::uuid = any (v_scenes))
          end) then
    return jsonb_build_object('error', 'invalid');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('vendors:' || p_project::text, 0));

  -- Lo que pasa el filtro: una fila por (escena, página).
  with input as (
    select distinct (el ->> 'scene')::uuid as scene, (el ->> 'page')::uuid as page, el ->> 'kind' as kind
    from jsonb_array_elements(p_links) el
  ), good_scenes as materialized (
    select x.id
    from (select distinct i.scene as id from input i) x
    where exists (select 1 from public.pages pg
                  where pg.id = x.id and pg.workspace_id = p_project
                    and coalesce(pg.settings -> 'entity' ->> 'kind', '') = 'scene')
      and private.page_alive(x.id)
  ), good_pages as materialized (
    select x.page, x.kind
    from (select distinct i.page, i.kind from input i) x
    where exists (select 1 from public.pages pg where pg.id = x.page and pg.workspace_id = p_project)
      and private.scene_link_page_ok(x.page, x.kind)
  ), kept as (
    select distinct on (i.scene, i.page) i.scene, i.page, i.kind
    from input i
    join good_scenes gs on gs.id = i.scene
    join good_pages gp on gp.page = i.page and gp.kind = i.kind
    where i.scene <> i.page
    order by i.scene, i.page, i.kind
  )
  select coalesce(jsonb_agg(jsonb_build_object('s', k.scene, 'p', k.page, 'k', k.kind)), '[]'::jsonb)
  into v_valid
  from kept k;

  with valid as (
    select x.s, x.p, x.k from jsonb_to_recordset(v_valid) as x(s uuid, p uuid, k text)
  ), gone as (
    delete from public.scene_links l
    where l.project_id = p_project and l.scene_id = any (v_scenes)
      and not exists (select 1 from valid v where v.s = l.scene_id and v.p = l.page_id and v.k = l.kind)
    returning 1
  )
  select count(*)::int into v_removed from gone;

  with fresh as (
    insert into public.scene_links (project_id, scene_id, page_id, kind, reported_by)
    select p_project, x.s, x.p, x.k, v_uid
    from jsonb_to_recordset(v_valid) as x(s uuid, p uuid, k text)
    on conflict (scene_id, page_id) do nothing
    returning 1
  )
  select count(*)::int into v_added from fresh;

  -- Lo que ve cada correo de los vendors y artistas vivos que tienen alguna de esas escenas, en orden.
  perform set_config('shotdocs.vendor_sync', 'on', true);
  for v_email in
    select distinct e.email
    from public.scene_vendor_scenes s
    join public.scene_vendors v on v.id = s.vendor_id and v.project_id = p_project and v.deleted_at is null
    join public.scene_vendor_emails e on e.vendor_id = v.id
    where s.page_id = any (v_scenes)
    order by e.email
  loop
    perform private.vendor_related_sync(p_project, v_email, v_uid);
  end loop;
  perform set_config('shotdocs.vendor_sync', 'off', true);

  return jsonb_build_object('ok', true, 'added', v_added, 'removed', v_removed,
                            'skipped', jsonb_array_length(p_links) - jsonb_array_length(v_valid));
end;
$$;

-- El resumen de las relaciones de un proyecto, para quien las publica (si no, `null`): el `md5` del texto
-- `scene_id|page_id|kind` de cada una, ordenadas por `scene_id, page_id` y unidas con un salto de línea; sin
-- relaciones, `md5('')`. La app calcula lo mismo con lo suyo y solo publica cuando difiere.
create function public.scene_links_digest(p_project uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select case when private.scene_links_writer(p_project) then
    md5(coalesce((
      select string_agg(l.scene_id::text || '|' || l.page_id::text || '|' || l.kind, E'\n' order by l.scene_id, l.page_id)
      from public.scene_links l where l.project_id = p_project), ''))
  end;
$$;

-- Todas las relaciones de un proyecto, para quien las publica (si no, `null`): la app la pide solo cuando el resumen
-- difiere, para mandar únicamente las escenas que cambiaron.
create function public.scene_links_list(p_project uuid)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select case when private.scene_links_writer(p_project) then
    coalesce((
      select jsonb_agg(jsonb_build_object('scene', l.scene_id, 'page', l.page_id, 'kind', l.kind)
                       order by l.scene_id, l.page_id)
      from public.scene_links l where l.project_id = p_project), '[]'::jsonb)
  end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 7. La papelera: lo relacionado de una escena se va y vuelve con ella
-- ---------------------------------------------------------------------------------------------------
-- Lo relacionado se da por escenas que hoy se pueden dar (`vendor_scene_ok`: vivas). Cuando una escena, o una página
-- de arriba, va a la papelera o vuelve, lo de sus vendors y artistas se rearma **en ese mismo cambio**: en la papelera,
-- el vendor deja de ver los días y las locaciones que solo eran de esa escena; al restaurarla, vuelven. Así
-- `scene_vendors_list.related` (que cuenta por escenas vivas) coincide siempre con lo que el vendor ve.
-- Solo miembros activos (`vendor_related_sync`), sin el candado del correo. No frena nada ni le muestra un error a quien
-- borra o restaura. Costo: lo de abajo de la página una vez; sin escenas de vendors adentro, nada más.
-- Borrar del todo no hace falta mirarlo: solo se purga lo que ya está en la papelera.
create function private.pages_trash_related()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_email text;
  v_prev  text := coalesce(current_setting('shotdocs.vendor_sync', true), '');
begin
  for v_email in
    with recursive sub (id, depth) as (
      select new.id, 0
      union all
      select pg.id, s.depth + 1
      from public.pages pg
      join sub s on pg.parent_id = s.id
      where s.depth < 10000
    )
    select distinct e.email
    from sub
    join public.scene_vendor_scenes s on s.page_id = sub.id
    join public.scene_vendors v on v.id = s.vendor_id and v.project_id = new.workspace_id and v.deleted_at is null
    join public.scene_vendor_emails e on e.vendor_id = v.id
    order by e.email
  loop
    perform set_config('shotdocs.vendor_sync', 'on', true);
    perform private.vendor_related_sync(new.workspace_id, v_email, (select auth.uid()), false);
  end loop;
  perform set_config('shotdocs.vendor_sync', case when v_prev = 'on' then 'on' else 'off' end, true);
  return null;
end;
$$;

revoke all on function private.pages_trash_related() from public, anon, authenticated;

create trigger pages_trash_related
after update of deleted_at on public.pages
for each row
when (new.deleted_at is distinct from old.deleted_at)
execute function private.pages_trash_related();

-- ---------------------------------------------------------------------------------------------------
-- 8. Las secciones: las carpetas de arriba de lo que uno ve, solo con su título
-- ---------------------------------------------------------------------------------------------------
-- Para quien ve un proyecto en parte (un vendor, o alguien con una página compartida): las páginas **de arriba** de las
-- que ve, que no ve, vivas. De cada una, `id`, `parent_id`, `title`, `icon`, `sort_key` y `settings` reducido a
-- `holds`, `dayReports` y `graph` (lo que la app necesita para saber el tipo por carpeta). **Nunca una hermana, nunca
-- algo de abajo de una sección y nunca contenido**: no da ningún permiso, así que `page_updates`, archivos y
-- comentarios de esas páginas siguen cerrados por la RLS de siempre. Quien ve el proyecto entero, o nada: `[]`.
-- Lo que alguien ve sin un permiso sobre el proyecto sale de sus permisos por página (y, si no son relacionados, lo de
-- abajo de ellas): las de arriba de todo lo que ve son las de arriba de esas páginas. Una página de arriba que no se ve
-- es una sección aunque de abajo se vea algo por un permiso relacionado (la locación ajena de un decorado propio):
-- `page_level` no hereda lo relacionado.
create function public.visible_skeleton(p_project uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or p_project is null or private.workspace_role() is null
     or private.project_level(p_project) >= 1 then
    return '[]'::jsonb;
  end if;
  return coalesce((
    with recursive seeds as materialized (
      select g.page_id as id
      from public.grants g
      join public.pages pg on pg.id = g.page_id
      where g.user_id = v_uid and g.revoked_at is null and pg.workspace_id = p_project
        and private.page_alive(g.page_id)
        and private.page_level(g.page_id) >= 1
    ), up (id) as (
      select pg.parent_id
      from seeds s
      join public.pages pg on pg.id = s.id
      where pg.parent_id is not null
      union
      select pg.parent_id
      from up u
      join public.pages pg on pg.id = u.id
      where pg.parent_id is not null
    )
    select jsonb_agg(jsonb_build_object(
             'id', pg.id, 'parent_id', pg.parent_id, 'title', pg.title, 'icon', pg.icon, 'sort_key', pg.sort_key,
             'settings', jsonb_strip_nulls(jsonb_build_object(
               'holds', pg.settings -> 'holds',
               'dayReports', pg.settings -> 'dayReports',
               'graph', pg.settings -> 'graph')))
           order by pg.sort_key, pg.id)
    from up a
    join public.pages pg on pg.id = a.id
    where pg.workspace_id = p_project and pg.deleted_at is null
      and private.page_level(pg.id) < 1), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 9. Los vendors de un proyecto: cuántas páginas relacionadas ve cada uno
-- ---------------------------------------------------------------------------------------------------
-- Como en 20261122120000_vendor_artistas.sql, más `related` en cada vendor: cuántas páginas distintas ve por estar
-- relacionadas con sus escenas (las que se le dan hoy; no depende de que sus correos ya hayan entrado).
create or replace function public.scene_vendors_list(p_project uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_cap int := private.vendor_cap(p_project);
begin
  if v_cap = 0 then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'cap', v_cap,
    'admin', coalesce(private.workspace_role() in ('owner', 'admin') and private.can_share(p_project, null), false),
    'vendors', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', v.id, 'name', v.name, 'code', v.code, 'color', v.color, 'level', v.level,
               'created_at', v.created_at,
               'emails', private.vendor_emails_json(v.id),
               'scenes', private.vendor_scenes_json(v.id),
               'related', (select count(*)::int from private.vendor_related_pages(v.id)),
               'artists', private.vendor_artists_json(v.id))
             order by v.created_at, v.id)
      from public.scene_vendors v
      where v.project_id = p_project and v.parent_id is null and v.deleted_at is null), '[]'::jsonb),
    'others', coalesce((
      with direct (pid, who) as (
        select g.page_id, 'u:' || g.user_id::text
        from public.grants g
        join public.pages pg on pg.id = g.page_id
        join public.members m on m.user_id = g.user_id and m.removed_at is null
        where g.revoked_at is null and g.vendor_id is null and pg.workspace_id = p_project
          and (m.role = 'guest' or private.user_page_level(g.page_id, g.user_id) between 1 and 2)
        union
        select (el ->> 'page_id')::uuid, 'i:' || i.id::text
        from public.invitations i
        cross join lateral jsonb_array_elements(i.grants) el
        where i.vendor_id is null and private.invitation_live(i)
          and el ? 'page_id'
          and (i.role = 'guest' or el ->> 'level' in ('view', 'comment'))
          and exists (select 1 from public.pages pg
                      where pg.id = (el ->> 'page_id')::uuid and pg.workspace_id = p_project)
      )
      select jsonb_agg(jsonb_build_object('page_id', x.pid, 'readers', x.n) order by x.pid)
      from (select d.pid, count(distinct d.who)::int as n from direct d
            where private.page_alive(d.pid) group by d.pid) x), '[]'::jsonb));
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- 10. `project_page_shares` (la ventana de la v0.330 y anteriores): lo relacionado no es una escena compartida
-- ---------------------------------------------------------------------------------------------------
-- Como en 20261121120000_vendors.sql, sin las filas de permisos relacionados (esa ventana las mostraría como escenas
-- compartidas a mano y dejaría sacarlas de a una).
create or replace function public.project_page_shares(p_project uuid)
returns table (row_key text, email text, user_id uuid, role text, page_id uuid, level text, grant_id uuid,
               invitation_id uuid, in_trash boolean)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if p_project is null
     or not coalesce(private.workspace_role() in ('owner', 'admin'), false)
     or not private.can_share(p_project, null) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  return query
    select 'g:' || g.id::text, u.email::text, g.user_id, m.role, null::uuid, g.level, g.id, null::uuid, false
    from public.grants g
    join public.members m on m.user_id = g.user_id and m.removed_at is null
    join auth.users u on u.id = g.user_id
    where g.revoked_at is null and g.project_id = p_project
    union all
    select 'g:' || g.id::text, u.email::text, g.user_id, m.role, g.page_id, g.level, g.id, null::uuid,
           not private.page_alive(g.page_id)
    from public.grants g
    join public.pages pg on pg.id = g.page_id
    join public.members m on m.user_id = g.user_id and m.removed_at is null
    join auth.users u on u.id = g.user_id
    where g.revoked_at is null and pg.workspace_id = p_project and not g.related
    union all
    select 'i:' || i.id::text || ':' || coalesce(el ->> 'page_id', 'project'), i.email, null::uuid, i.role,
           (el ->> 'page_id')::uuid, el ->> 'level', null::uuid, i.id, false
    from public.invitations i
    cross join lateral jsonb_array_elements(i.grants) el
    where i.vendor_id is null and private.invitation_live(i)
      and ((el ? 'project_id' and el ->> 'project_id' = p_project::text)
           or (el ? 'page_id'
               and exists (select 1 from public.pages pg
                           where pg.id = (el ->> 'page_id')::uuid and pg.workspace_id = p_project)
               and private.page_alive((el ->> 'page_id')::uuid)))
    union all
    select 'i:' || i.id::text || ':' || s.page_id::text, i.email, null::uuid, 'guest', s.page_id, v.level, null::uuid,
           i.id, false
    from public.scene_vendors v
    join public.scene_vendor_scenes s on s.vendor_id = v.id
    join public.invitations i on i.vendor_id = v.id
    where v.project_id = p_project and private.invitation_live(i) and private.vendor_scene_ok(s.page_id);
end;
$$;

revoke all on function public.set_scene_links(uuid, uuid[], jsonb) from public, anon;
revoke all on function public.scene_links_digest(uuid) from public, anon;
revoke all on function public.scene_links_list(uuid) from public, anon;
revoke all on function public.visible_skeleton(uuid) from public, anon;
grant execute on function public.set_scene_links(uuid, uuid[], jsonb) to authenticated;
grant execute on function public.scene_links_digest(uuid) to authenticated;
grant execute on function public.scene_links_list(uuid) to authenticated;
grant execute on function public.visible_skeleton(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------------
-- 11. Versión de la base: la app publica relaciones y pide las secciones desde la 33.
-- ---------------------------------------------------------------------------------------------------
update public.workspace_settings set schema_version = 33 where id and schema_version < 33;

notify pgrst, 'reload schema';
