-- ============================================================================
-- Eliminar varias viviendas de una vez (22/12/2026, FigJam #9 y #15)
-- ============================================================================
-- La dueña creó 260 departamentos de más y solo podía borrarlos de a uno, y
-- borrar solo los escondía: su número seguía ocupado, así que rehacer la torre
-- fallaba con «Ya hay viviendas con esos números».
--
-- Decisión de Mijael (22/12/2026):
--   · una vivienda con residentes o propietario ACTUALES no se elimina;
--   · una que NUNCA tuvo nada --residentes, invitaciones, visitas, pagos,
--     reservas, correspondencia, llamadas…-- se borra de verdad y su número
--     queda libre;
--   · una que tuvo historia se oculta como hasta hoy (`deleted_at`), para no
--     perder ese historial.
--
-- «Tuvo historia» se mira en TODA tabla con llave foránea a `unidad`, leída del
-- catálogo, para que una tabla nueva cuente sola. Quedan fuera `deposito` y
-- `estacionamiento`: son la configuración de la vivienda, no su historia, y al
-- borrarla su llave pasa a vacía (`on delete set null`): quedan libres.
--
-- Es `security definer` para poder leer esas tablas sin depender de RLS, y por
-- eso comprueba ella misma que quien llama administra el edificio. Nunca
-- confía en lo que diga la app.

create or replace function public.eliminar_viviendas(p_unidades uuid[])
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_pedidas uuid[];
  v_condominios uuid[];
  v_vivas uuid[];
  v_con_gente text[];
  v_sin_gente uuid[];
  v_con_historia uuid[] := '{}';
  v_ids uuid[];
  v_ocultas integer;
  v_borradas integer;
  r record;
begin
  select coalesce(array_agg(distinct x), '{}') into v_pedidas
    from unnest(coalesce(p_unidades, '{}')) as x
   where x is not null;

  if cardinality(v_pedidas) = 0 then
    raise exception 'No elegiste ninguna vivienda.' using errcode = 'invalid_parameter_value';
  end if;
  if cardinality(v_pedidas) > 2000 then
    raise exception 'Son demasiadas viviendas de una vez (máximo 2000).' using errcode = 'invalid_parameter_value';
  end if;

  select coalesce(array_agg(distinct u.condominio_id), '{}') into v_condominios
    from public.unidad u
   where u.id = any(v_pedidas);

  if cardinality(v_condominios) <> 1
     or (select count(*) from public.unidad u where u.id = any(v_pedidas)) <> cardinality(v_pedidas) then
    raise exception 'Las viviendas tienen que existir y ser de un mismo edificio.'
      using errcode = 'invalid_parameter_value';
  end if;

  if not public.es_admin_condominio(v_condominios[1]) then
    raise exception 'No tienes permiso para eliminar viviendas de este edificio.'
      using errcode = 'insufficient_privilege';
  end if;

  -- Las ya ocultas no se tocan otra vez. Se bloquean para que nadie entre a vivir mientras tanto.
  perform 1 from public.unidad u where u.id = any(v_pedidas) for update;

  select coalesce(array_agg(u.id), '{}') into v_vivas
    from public.unidad u
   where u.id = any(v_pedidas) and u.deleted_at is null;

  select coalesce(array_agg(u.codigo order by u.codigo), '{}') into v_con_gente
    from public.unidad u
   where u.id = any(v_vivas)
     and exists (
       select 1 from public.membresia_unidad m where m.unidad_id = u.id and m.activo
     );

  select coalesce(array_agg(u.id), '{}') into v_sin_gente
    from public.unidad u
   where u.id = any(v_vivas) and not (u.codigo = any(v_con_gente));

  for r in
    select k.conrelid::regclass as tabla, a.attname as columna
      from pg_constraint k
      join pg_attribute a on a.attrelid = k.conrelid and a.attnum = any(k.conkey)
     where k.contype = 'f'
       and k.confrelid = 'public.unidad'::regclass
       and k.conrelid not in ('public.deposito'::regclass, 'public.estacionamiento'::regclass)
  loop
    execute format(
      'select coalesce(array_agg(distinct %1$I), ''{}'') from %2$s where %1$I = any($1)',
      r.columna, r.tabla
    ) into v_ids using v_sin_gente;
    v_con_historia := v_con_historia || v_ids;
  end loop;

  update public.unidad
     set deleted_at = now()
   where id = any(v_sin_gente) and id = any(v_con_historia);
  get diagnostics v_ocultas = row_count;

  delete from public.unidad
   where id = any(v_sin_gente) and not (id = any(v_con_historia));
  get diagnostics v_borradas = row_count;

  return jsonb_build_object(
    'borradas', v_borradas,
    'ocultas', v_ocultas,
    'con_residentes', to_jsonb(v_con_gente)
  );
end;
$fn$;

comment on function public.eliminar_viviendas(uuid[]) is
  'Elimina viviendas de un edificio que la persona administra (22/12/2026). Con residentes o propietario actuales no se tocan; sin historia se borran (el número queda libre); con historia se ocultan. Devuelve {borradas, ocultas, con_residentes[]}.';

revoke all on function public.eliminar_viviendas(uuid[]) from public, anon;
grant execute on function public.eliminar_viviendas(uuid[]) to authenticated;
