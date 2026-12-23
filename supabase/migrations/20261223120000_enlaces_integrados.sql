-- LGA Shot Docs · Links a páginas integradas, para quien solo lee (Docs/Doc_Relaciones.md, sección 20.1, D858).
--
-- Una ficha que entró como plano en la página de su escena (D785), o una página unida a otra (*Merge*, D641), queda en la
-- papelera con un puntero (`settings.merged`), y los links que la nombran no se reescriben. Quien edita recibe la papelera
-- y la app lo lleva a donde quedó el contenido. Quien solo lee (un vendor, un invitado) no la recibe: el link le decía
-- «esta página no existe».
--
-- `merged_links(p_project, p_sig)` le dice a dónde llevan **solo** los links cuyo destino ya ve: por cada página de la
-- papelera que la sesión no ve, con un puntero que termina en una página viva **que la sesión sí ve**, su id, el id del
-- destino y el del bloque. Nada más: ni el título, ni el padre, ni las fechas, ni el resto de los ajustes. De una página
-- integrada en algo que la persona no ve no sale nada, y la respuesta tampoco dice que la haya. No da ningún permiso:
-- `pages`, el contenido, los comentarios y los archivos siguen con la RLS de siempre, y la papelera sigue sin mandarse.
--
-- El puntero lo escribe cualquiera que edita la página, y la base no confía en él: se valida la forma y el destino se mira
-- con los permisos de quien pregunta. Uno mal escrito se saltea.
--
-- La respuesta lleva una firma (`sig`): si la app manda la que tiene y nada cambió, vuelve sola, sin la lista. La app
-- pregunta con la cadencia de las listas (una vez por minuto).
--
-- Solo suma una función: una app anterior no la llama, y la app nueva con la base anterior tampoco.

create function public.merged_links(p_project uuid, p_sig text default null)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_links jsonb := '[]'::jsonb;
  v_sig   text;
begin
  -- Quien edita el proyecto entero (y no es invitado) ya recibe la papelera: no le falta nada.
  if auth.uid() is not null and p_project is not null and private.workspace_role() is not null
     and not (private.project_level(p_project) >= 3 and private.workspace_role() <> 'guest') then
    with recursive gone as materialized (
      -- Lo que está en la papelera (la página misma, no por una carpeta) con un puntero bien formado.
      select pg.id,
             case when pg.settings -> 'merged' ->> 'into' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
                  then (pg.settings -> 'merged' ->> 'into')::uuid end as into_id,
             case when jsonb_typeof(pg.settings -> 'merged' -> 'block') = 'string'
                   and length(pg.settings -> 'merged' ->> 'block') between 1 and 100
                  then pg.settings -> 'merged' ->> 'block' end as block
      from public.pages pg
      where pg.workspace_id = p_project and pg.deleted_at is not null
        and jsonb_typeof(pg.settings -> 'merged' -> 'into') = 'string'
        and jsonb_typeof(pg.settings -> 'merged' -> 'seq') = 'number'
    ), hop (id, block, into_id, seen) as (
      select g.id, g.block, g.into_id, array[g.id]
      from gone g
      where g.into_id is not null and g.into_id <> g.id
      union all
      -- El destino también se unió a otra: se sigue, hasta cinco (`MAX_CHAIN` en src/relations/merge.ts).
      select h.id, h.block, g.into_id, h.seen || g.id
      from hop h
      join gone g on g.id = h.into_id
      where g.into_id is not null and g.into_id <> g.id and not (g.into_id = any (h.seen))
        and cardinality(h.seen) < 5
    ), dest as materialized (
      -- Los destinos vivos, del mismo proyecto, que la sesión ve.
      select pg.id
      from public.pages pg
      where pg.id in (select h.into_id from hop h) and pg.workspace_id = p_project
        and private.page_alive(pg.id) and private.page_level(pg.id) >= 1
    ), found as materialized (
      select h.id, h.into_id, h.block from hop h join dest d on d.id = h.into_id
    )
    select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', f.id, 'into', f.into_id, 'block', f.block))
                              order by f.id), '[]'::jsonb)
    into v_links
    from found f
    where private.page_level(f.id) < 1;
  end if;
  v_sig := md5(v_links::text);
  if v_sig = p_sig then
    return jsonb_build_object('sig', v_sig);
  end if;
  return jsonb_build_object('sig', v_sig, 'links', v_links);
end;
$$;

revoke all on function public.merged_links(uuid, text) from public, anon;
grant execute on function public.merged_links(uuid, text) to authenticated;

-- Versión de la base: la app pregunta desde la 34.
update public.workspace_settings set schema_version = 34 where id and schema_version < 34;

notify pgrst, 'reload schema';
