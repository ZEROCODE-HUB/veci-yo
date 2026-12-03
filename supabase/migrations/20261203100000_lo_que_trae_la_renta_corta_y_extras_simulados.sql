-- ============================================================================
-- Lo que trae la renta corta, a la vista al suscribirse, y extras simulados
-- (03/12/2026)
-- ============================================================================
-- Mijael: al suscribirse a Huéspedes Temporales no se ve cuántas TRA, SIRE y
-- verificaciones de antecedentes trae el plan. Los ajustes que lo dicen
-- (`tra_incluidas`, `sire_incluidas`, `verificaciones_incluidas` y los
-- tamaños de paquete) no son públicos, así que la app no los podía leer antes
-- de tener la suscripción.
--
--   · `lo_que_trae_la_renta_corta`: el cupo del mes de cada cosa y el paquete
--     extra con su precio. Con suscripción, el cupo es el suyo; sin ella, el
--     que traería una nueva. TRA y SIRE solo en Colombia.
--   · Comprar extras sin pasarela es una simulación, y la decide la base: sin
--     `url_pago_suscripcion` la compra se anota como simulada; con pasarela,
--     la app no puede crearla (la creará quien confirme el pago, con la clave
--     de servicio).
--   · `comprar_paquete_verificaciones` ya no acepta cualquier cantidad del
--     cliente: el paquete es de `verificaciones_paquete_tamano`, y exige
--     suscripción, como el de TRA y SIRE.
--
-- Aditivo: dos columnas con valor por defecto y tres funciones. Las firmas de
-- las dos compras no cambian.

alter table public.paquete_reportes
  add column if not exists simulado boolean not null default false;
comment on column public.paquete_reportes.simulado is
  'Comprado en modo de pruebas, sin pasarela: no se cobró nada (03/12/2026).';

alter table public.paquete_verificaciones
  add column if not exists simulado boolean not null default false;
comment on column public.paquete_verificaciones.simulado is
  'Comprado en modo de pruebas, sin pasarela: no se cobró nada (03/12/2026).';

-- Sin pasarela configurada, todo cobro de la app es una simulación.
create or replace function public.pago_simulado()
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select coalesce(btrim(public.parametro('url_pago_suscripcion')), '') = '';
$$;
comment on function public.pago_simulado() is
  'Si los cobros de la app son simulados: no hay url_pago_suscripcion. Interna (03/12/2026).';
revoke execute on function public.pago_simulado() from public, anon, authenticated;
grant execute on function public.pago_simulado() to service_role;

-- Quien llama es una persona desde la app, no un proceso con la clave de servicio.
create or replace function public.llama_una_persona()
returns boolean
language sql
stable
set search_path to 'public', 'pg_temp'
as $$
  select coalesce(auth.jwt() ->> 'role', '') <> 'service_role';
$$;
comment on function public.llama_una_persona() is
  'Si la llamada viene de una sesión de la app y no de la clave de servicio. Interna (03/12/2026).';
revoke execute on function public.llama_una_persona() from public, anon, authenticated;
grant execute on function public.llama_una_persona() to service_role;

-- ---------------------------------------------------------------------------
-- Lo que trae el plan
-- ---------------------------------------------------------------------------
create or replace function public.lo_que_trae_la_renta_corta(p_unidad_id uuid)
returns table(
  antecedentes_al_mes integer, antecedentes_paquete integer,
  antecedentes_precio numeric, antecedentes_moneda character,
  con_tra_y_sire boolean,
  tra_al_mes integer, tra_paquete integer, tra_precio numeric, tra_moneda character,
  sire_al_mes integer, sire_paquete integer, sire_precio numeric, sire_moneda character
)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with u as (
    select public.condominio_de_unidad(p_unidad_id) as condominio
  ), s as (
    select x.verificaciones_base, x.tra_base, x.sire_base
    from public.suscripcion_renta_corta x where x.unidad_id = p_unidad_id
  ), tam as (
    select public.parametro_entero('verificaciones_paquete_tamano') as ant,
           public.parametro_entero('tra_paquete_tamano') as tra,
           public.parametro_entero('sire_paquete_tamano') as sire
  )
  select
    coalesce((select verificaciones_base from s), public.parametro_entero('verificaciones_incluidas')),
    tam.ant, pa.monto * tam.ant, pa.moneda,
    exists (select 1 from public.condominio k where k.id = u.condominio and k.pais = 'CO'),
    coalesce((select tra_base from s), public.parametro_entero('tra_incluidas')),
    tam.tra, pt.monto * tam.tra, pt.moneda,
    coalesce((select sire_base from s), public.parametro_entero('sire_incluidas')),
    tam.sire, ps.monto * tam.sire, ps.moneda
  from u
  cross join tam
  left join lateral public.precio_del_plan('paquete_verificaciones', u.condominio) pa on true
  left join lateral public.precio_del_plan('paquete_tra', u.condominio) pt on true
  left join lateral public.precio_del_plan('paquete_sire', u.condominio) ps on true
  where public.puede_configurar_alojamiento(p_unidad_id);
$$;
comment on function public.lo_que_trae_la_renta_corta(uuid) is
  'Lo que trae la renta corta de una vivienda: verificaciones, TRA y SIRE del mes y el paquete extra de cada una con su precio. Sin suscripción, lo que traería una nueva (03/12/2026).';
revoke execute on function public.lo_que_trae_la_renta_corta(uuid) from public, anon;
grant execute on function public.lo_que_trae_la_renta_corta(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Las compras
-- ---------------------------------------------------------------------------
create or replace function public.comprar_paquete_de_reportes(
  p_unidad_id uuid, p_tipo public.tipo_reporte_legal, p_referencia text default null
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_cantidad integer := public.parametro_entero(p_tipo::text || '_paquete_tamano');
  v_simulado boolean := public.pago_simulado();
  v_monto numeric(12,2);
  v_moneda char(3);
  v_id uuid;
begin
  if not public.puede_configurar_alojamiento(p_unidad_id) then
    raise exception 'No puedes comprar verificaciones para esta vivienda' using errcode = '42501';
  end if;
  if not exists (select 1 from public.suscripcion_renta_corta s where s.unidad_id = p_unidad_id) then
    raise exception 'Esta vivienda no tiene suscripción de renta corta' using errcode = 'check_violation';
  end if;
  if public.llama_una_persona() and not v_simulado then
    raise exception 'Los extra se pagan en la web' using errcode = '42501';
  end if;

  select p.monto, p.moneda into v_monto, v_moneda
  from public.precio_del_plan(('paquete_' || p_tipo::text)::public.clave_plan,
                              public.condominio_de_unidad(p_unidad_id)) p;

  insert into public.paquete_reportes (unidad_id, tipo, cantidad, comprado_por, monto, moneda, referencia, simulado)
  values (p_unidad_id, p_tipo, v_cantidad, auth.uid(), v_monto * v_cantidad, v_moneda,
          case when v_simulado then null else nullif(btrim(coalesce(p_referencia, '')), '') end,
          v_simulado)
  returning id into v_id;
  return v_id;
end;
$$;
comment on function public.comprar_paquete_de_reportes(uuid, public.tipo_reporte_legal, text) is
  'El anfitrión compra un paquete extra de TRA o de SIRE; cuántos trae y cuánto cuesta lo dicen los ajustes. Sin pasarela, la compra es simulada (03/12/2026).';
revoke execute on function public.comprar_paquete_de_reportes(uuid, public.tipo_reporte_legal, text) from public, anon;
grant execute on function public.comprar_paquete_de_reportes(uuid, public.tipo_reporte_legal, text) to authenticated, service_role;

create or replace function public.comprar_paquete_verificaciones(
  p_unidad_id uuid, p_cantidad integer, p_referencia text default null::text)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_tamano integer := public.parametro_entero('verificaciones_paquete_tamano');
  v_simulado boolean := public.pago_simulado();
  v_condominio uuid;
  v_monto  numeric(12,2);
  v_moneda char(3);
  v_id     uuid;
begin
  if not public.puede_configurar_alojamiento(p_unidad_id) then
    raise exception 'No podes comprar verificaciones para esta vivienda';
  end if;
  if not exists (select 1 from public.suscripcion_renta_corta s where s.unidad_id = p_unidad_id) then
    raise exception 'Esta vivienda no tiene suscripción de renta corta' using errcode = 'check_violation';
  end if;
  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'El paquete necesita una cantidad';
  end if;
  if public.llama_una_persona() then
    -- El tamaño lo dice el ajuste, no la pantalla.
    if p_cantidad <> v_tamano then
      raise exception 'El paquete es de % verificaciones', v_tamano using errcode = 'check_violation';
    end if;
    if not v_simulado then
      raise exception 'Los extra se pagan en la web' using errcode = '42501';
    end if;
  end if;

  v_condominio := public.condominio_de_unidad(p_unidad_id);

  select p.monto, p.moneda into v_monto, v_moneda
  from public.precio_del_plan('paquete_verificaciones', v_condominio) p;

  -- Sin vencimiento (01/12/2026).
  insert into public.paquete_verificaciones
    (unidad_id, cantidad, vence_en, comprado_por, monto, moneda, referencia, simulado)
  values
    (p_unidad_id, p_cantidad, null, auth.uid(),
     case when v_monto is null then null else v_monto * p_cantidad end,
     v_moneda,
     case when v_simulado then null else nullif(btrim(coalesce(p_referencia, '')), '') end,
     v_simulado)
  returning id into v_id;

  return v_id;
end;
$function$;
comment on function public.comprar_paquete_verificaciones(uuid, integer, text) is
  'El anfitrión compra un paquete extra de verificaciones de antecedentes, del tamaño del ajuste. No vencen. Sin pasarela, la compra es simulada (03/12/2026).';

notify pgrst, 'reload schema';
