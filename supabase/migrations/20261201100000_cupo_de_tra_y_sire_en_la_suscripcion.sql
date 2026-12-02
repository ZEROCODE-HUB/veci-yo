-- ============================================================================
-- La suscripción de renta corta trae un cupo de TRA y otro de SIRE (01/12/2026)
-- ============================================================================
-- El cliente: «al suscribirse a Renta Corta debe tener una cantidad de
-- verificaciones X de TRA y otra cantidad X de SIRE, configurable desde el
-- superadmin, oculto igual que el resto de parámetros».
--
-- Igual que `verificaciones_incluidas`: el ajuste dice cuántas trae una
-- suscripción NUEVA y cada una conserva las suyas.
--
--   · cuenta personas, no envíos: reintentar no gasta otra, y la entrada y la
--     salida de un mismo huésped en el SIRE son una;
--   · se renueva el día 1 de cada mes, a la hora del edificio (KT: el paquete
--     base «se resetea cada mes»);
--   · lo simulado solo cuenta mientras se esté en simulación: el día que se
--     encienda el envío real, las pruebas no habrán gastado el cupo de nadie.
--
-- Aditivo: dos ajustes, dos columnas, una función, y la guarda que ya existía
-- ahora también cuida las dos columnas nuevas.

insert into public.configuracion_plataforma
  (clave, valor, valor_por_defecto, tipo, unidad, minimo, maximo, ambito, categoria, riesgo, es_publico, descripcion)
values
  ('tra_incluidas', '20', '20', 'entero', 'huéspedes', 0, 1000, 'plataforma', 'renta_corta', 'alto', false,
   'Huéspedes que se pueden reportar a la TRA por mes, incluidos en una suscripción de renta corta nueva. Toca el cobro.'),
  ('sire_incluidas', '20', '20', 'entero', 'huéspedes', 0, 1000, 'plataforma', 'renta_corta', 'alto', false,
   'Huéspedes extranjeros que se pueden reportar al SIRE por mes, incluidos en una suscripción de renta corta nueva. Toca el cobro.')
on conflict (clave) do nothing;

alter table public.suscripcion_renta_corta
  add column if not exists tra_base integer not null default public.parametro_entero('tra_incluidas'),
  add column if not exists sire_base integer not null default public.parametro_entero('sire_incluidas');
alter table public.suscripcion_renta_corta
  drop constraint if exists suscripcion_cupos_no_negativos;
alter table public.suscripcion_renta_corta
  add constraint suscripcion_cupos_no_negativos check (tra_base >= 0 and sire_base >= 0);
comment on column public.suscripcion_renta_corta.tra_base is
  'Huéspedes que esta suscripción puede reportar a la TRA cada mes. Nace del ajuste tra_incluidas y el anfitrión no la puede cambiar.';
comment on column public.suscripcion_renta_corta.sire_base is
  'Huéspedes extranjeros que esta suscripción puede reportar al SIRE cada mes. Nace del ajuste sire_incluidas y el anfitrión no la puede cambiar.';

-- El edificio de las pruebas automáticas, con el mismo cupo amplio que ya
-- tiene en antecedentes.
update public.suscripcion_renta_corta s
   set tra_base = 1000, sire_base = 1000
  from public.unidad u
 where u.id = s.unidad_id
   and u.condominio_id = '11111111-1111-1111-1111-111111111111';

create or replace function public.cuota_de_suscripcion_solo_por_su_funcion()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
declare
  v_defecto text;
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    select pg_get_expr(d.adbin, d.adrelid) into v_defecto
    from pg_attrdef d
    join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
    where d.adrelid = 'public.suscripcion_renta_corta'::regclass
      and a.attname = 'verificaciones_base';
    execute 'select (' || v_defecto || ')::integer' into new.verificaciones_base;
    new.tra_base := public.parametro_entero('tra_incluidas');
    new.sire_base := public.parametro_entero('sire_incluidas');
    new.verificada_en := null;
    new.verificada_por := null;
    return new;
  end if;
  if (new.verificaciones_base, new.tra_base, new.sire_base, new.verificada_en, new.verificada_por)
     is distinct from
     (old.verificaciones_base, old.tra_base, old.sire_base, old.verificada_en, old.verificada_por) then
    raise exception 'La cuota de verificaciones no se cambia a mano'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

-- Cuántos quedan este mes y cuántos de los que se van a reportar son nuevos.
-- Interna: la llaman `reportar-tra` y `reportar-sire` con la clave de
-- servicio, después de que la base confirmó que la estancia es de quien pide.
-- Sin fila: la vivienda no tiene suscripción.
create or replace function public.cupo_de_reporte(
  p_visita_id uuid, p_tipo public.tipo_reporte_legal, p_invitados uuid[], p_simulado boolean
)
returns table(incluidos integer, usados integer, por_usar integer)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with estancia as (
    select v.unidad_id, v.condominio_id from public.visita v where v.id = p_visita_id
  ), reportados as (
    select r.invitado_id,
           min(coalesce(r.enviado_en, r.created_at))
             at time zone public.zona_horaria_del_condominio((select condominio_id from estancia)) as cuando
    from public.reporte_legal r
    join public.invitado i on i.id = r.invitado_id
    join public.visita v on v.id = i.visita_id
    where v.unidad_id = (select unidad_id from estancia)
      and r.tipo = p_tipo
      and (r.estado = 'enviado' or (p_simulado and r.estado = 'simulado'))
    group by r.invitado_id
  )
  select
    case p_tipo when 'tra' then s.tra_base else s.sire_base end,
    (select count(*)::int from reportados
      where date_trunc('month', cuando)
          = date_trunc('month', public.hoy_en_el_edificio(e.condominio_id)::timestamp)),
    (select count(distinct x)::int from unnest(p_invitados) x
      where x not in (select invitado_id from reportados))
  from estancia e
  join public.suscripcion_renta_corta s on s.unidad_id = e.unidad_id;
$$;
comment on function public.cupo_de_reporte(uuid, public.tipo_reporte_legal, uuid[], boolean) is
  'Cupo mensual de TRA o SIRE de la vivienda de una estancia: incluidos, usados este mes y cuántos gastaría reportar a esas personas. Interna (01/12/2026).';
revoke execute on function public.cupo_de_reporte(uuid, public.tipo_reporte_legal, uuid[], boolean) from public, anon, authenticated;
grant execute on function public.cupo_de_reporte(uuid, public.tipo_reporte_legal, uuid[], boolean) to service_role;

notify pgrst, 'reload schema';
