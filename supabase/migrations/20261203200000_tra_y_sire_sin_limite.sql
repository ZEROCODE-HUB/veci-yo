-- ============================================================================
-- TRA y SIRE sin límite: el plan solo cuenta antecedentes (03/12/2026)
-- ============================================================================
-- El cliente, por Mijael: «el plan solo cuenta verificaciones de antecedentes.
-- TRA y SIRE pasan a ser sin límite». Reportar al ministerio o a Migración
-- es una obligación legal del anfitrión: no tiene sentido que la app se la
-- corte por cupo.
--
--   · `reporte_gasta_cupo` deja de descontar: un reporte nuevo nunca sale de
--     los extra; lo ya anotado (`de_extra`) no se toca.
--   · `lo_que_trae_la_renta_corta` ya no da cupos de TRA ni de SIRE: dice si
--     son ilimitados (solo en Colombia, como antes).
--   · `mis_cupos_de_reporte` ya no da filas: la llaman las apps hasta la
--     actualización 163, que así esconden los cupos sin romperse.
--   · `comprar_paquete_de_reportes` ya no vende: lo explica.
--   · Los planes `paquete_tra` y `paquete_sire` quedan inactivos y los cuatro
--     ajustes dicen que no se usan.
--
-- Aditivo: no se borra ninguna tabla, columna ni fila. `tra_base`,
-- `sire_base`, `paquete_reportes` y `reporte_legal.de_extra` quedan como
-- historial; `cupo_de_reporte` y `cuenta_de_reportes` siguen igual, porque
-- las funciones `reportar-tra`/`reportar-sire` anteriores los leen hasta que
-- se despliegan las nuevas, que ya no los llaman.
--
-- Para deshacerla: volver a crear las cuatro funciones desde
-- 20261201120000_extras_de_tra_y_sire.sql (`reporte_gasta_cupo`,
-- `mis_cupos_de_reporte`) y 20261203100000_lo_que_trae_la_renta_corta_y_extras_simulados.sql
-- (`lo_que_trae_la_renta_corta` con `drop function` antes, y
-- `comprar_paquete_de_reportes`), poner `activo = true` a los dos planes y
-- quitar el prefijo «Sin uso…» de las cuatro descripciones.

-- ---------------------------------------------------------------------------
-- Reportar ya no gasta nada
-- ---------------------------------------------------------------------------
create or replace function public.reporte_gasta_cupo()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  -- Sin límite desde el 03/12/2026: lo nuevo no sale de los extra, y quien
  -- escribe no reescribe lo que ya quedó anotado.
  new.de_extra := case when tg_op = 'UPDATE' then old.de_extra else false end;
  return new;
end;
$$;
comment on function public.reporte_gasta_cupo() is
  'Desde el 03/12/2026 TRA y SIRE no tienen límite: ningún reporte nuevo sale de los extra y `de_extra` no se reescribe.';
revoke execute on function public.reporte_gasta_cupo() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Lo que trae el plan: antecedentes con cupo; TRA y SIRE, ilimitados
-- ---------------------------------------------------------------------------
drop function if exists public.lo_que_trae_la_renta_corta(uuid);
create function public.lo_que_trae_la_renta_corta(p_unidad_id uuid)
returns table(
  antecedentes_al_mes integer, antecedentes_paquete integer,
  antecedentes_precio numeric, antecedentes_moneda character,
  tra_y_sire_ilimitados boolean
)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with u as (
    select public.condominio_de_unidad(p_unidad_id) as condominio
  ), tam as (
    select public.parametro_entero('verificaciones_paquete_tamano') as ant
  )
  select
    coalesce((select s.verificaciones_base from public.suscripcion_renta_corta s where s.unidad_id = p_unidad_id),
             public.parametro_entero('verificaciones_incluidas')),
    tam.ant, pa.monto * tam.ant, pa.moneda,
    -- TRA y SIRE son trámites de Colombia.
    exists (select 1 from public.condominio k where k.id = u.condominio and k.pais = 'CO')
  from u
  cross join tam
  left join lateral public.precio_del_plan('paquete_verificaciones', u.condominio) pa on true
  where public.puede_configurar_alojamiento(p_unidad_id);
$$;
comment on function public.lo_que_trae_la_renta_corta(uuid) is
  'Lo que trae la renta corta de una vivienda: verificaciones de antecedentes del mes y su paquete extra con precio, y si incluye TRA y SIRE ilimitados (Colombia). Sin suscripción, lo que traería una nueva (03/12/2026).';
revoke execute on function public.lo_que_trae_la_renta_corta(uuid) from public, anon;
grant execute on function public.lo_que_trae_la_renta_corta(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Lo que leían y compraban las apps anteriores
-- ---------------------------------------------------------------------------
create or replace function public.mis_cupos_de_reporte(p_unidad_id uuid)
returns table(
  tipo public.tipo_reporte_legal, incluidos integer, usados integer, extras integer, extras_usados integer,
  paquete integer, precio numeric, moneda character
)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  -- Sin cupos que enseñar: una app anterior a la actualización 164 esconde
  -- así la TRA y el SIRE de «Tu plan».
  select null::public.tipo_reporte_legal, null::integer, null::integer, null::integer, null::integer,
         null::integer, null::numeric, null::character
  where false and p_unidad_id is not null;
$$;
comment on function public.mis_cupos_de_reporte(uuid) is
  'Sin filas desde el 03/12/2026: TRA y SIRE no tienen límite. Queda para las apps hasta la actualización 163, que la llaman.';
revoke execute on function public.mis_cupos_de_reporte(uuid) from public, anon;
grant execute on function public.mis_cupos_de_reporte(uuid) to authenticated, service_role;

create or replace function public.comprar_paquete_de_reportes(
  p_unidad_id uuid, p_tipo public.tipo_reporte_legal, p_referencia text default null
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  raise exception 'Los reportes a la TRA y al SIRE ya no tienen límite: no hace falta comprar más'
    using errcode = 'check_violation';
end;
$$;
comment on function public.comprar_paquete_de_reportes(uuid, public.tipo_reporte_legal, text) is
  'No vende desde el 03/12/2026: TRA y SIRE no tienen límite. Los paquetes ya comprados quedan en paquete_reportes como historial.';
revoke execute on function public.comprar_paquete_de_reportes(uuid, public.tipo_reporte_legal, text) from public, anon;
grant execute on function public.comprar_paquete_de_reportes(uuid, public.tipo_reporte_legal, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Planes y ajustes que ya no se usan
-- ---------------------------------------------------------------------------
update public.plan_suscripcion
   set activo = false
 where clave in ('paquete_tra', 'paquete_sire');

update public.configuracion_plataforma
   set descripcion = 'Sin uso desde el 03/12/2026: TRA y SIRE no tienen límite. ' || descripcion
 where clave in ('tra_incluidas', 'sire_incluidas', 'tra_paquete_tamano', 'sire_paquete_tamano')
   and descripcion not like 'Sin uso desde el 03/12/2026%';

-- Las tres columnas de `paquete_reportes` que nacieron sin descripción
-- (las pide `los-parametros-se-explican-solos`).
comment on column public.paquete_reportes.id is 'Identificador del paquete.';
comment on column public.paquete_reportes.created_at is 'Cuándo se creó la fila.';
comment on column public.paquete_reportes.updated_at is 'Cuándo se cambió la fila por última vez.';

notify pgrst, 'reload schema';
