-- ============================================================================
-- Verificaciones extra: vencen a los 90 días (14/12/2026)
-- ============================================================================
-- Mijael: las verificaciones extra tienen una vigencia de 90 días, y la
-- pantalla la muestra. Desde el 01/12/2026 no vencían
-- (`20261201140000_antecedentes_con_cupo_del_mes`).
--
--   · Cada paquete vence `verificaciones_paquete_dias` días después de
--     comprarlo, en el día del edificio. El parámetro existía desde octubre
--     (180 días) y estaba sin uso; vuelve a mandar, con 90.
--   · El saldo es por paquete: lo que queda de los que no han vencido. Una
--     verificación extra se descuenta del paquete que vence antes, así lo que
--     está por vencer se usa primero.
--   · `vencimiento_suplementarias` vuelve a decir algo: el día en que vence el
--     próximo paquete que todavía tiene saldo.
--   · Los paquetes comprados antes de hoy no tienen fecha (`vence_en` nulo) y
--     siguen sin vencer: se compraron con esa promesa. Hoy no hay ninguno.
--
-- Las funciones se recrean con la misma firma.

update public.configuracion_plataforma
   set valor = '90',
       valor_por_defecto = '90',
       es_publico = true,
       descripcion = 'Días que dura un paquete extra de verificaciones de antecedentes desde que se compra. Lo que no se usó en ese plazo vence. Toca el cobro.'
 where clave = 'verificaciones_paquete_dias';

update public.configuracion_plataforma
   set descripcion = 'Verificaciones que trae cada paquete extra que compra el anfitrión. Vencen a los verificaciones_paquete_dias días. Toca el cobro.'
 where clave = 'verificaciones_paquete_tamano';


-- Los paquetes de una vivienda que todavía no vencen, con lo usado de cada uno.
create or replace function public.paquetes_vigentes_de(p_unidad_id uuid)
returns table(id uuid, cantidad integer, usadas integer, vence_en date, comprado_en timestamptz)
language sql
stable security definer
set search_path to 'public', 'pg_temp'
as $function$
  select p.id, p.cantidad,
         (select count(*)::int
            from public.verificacion_antecedentes v
           where v.paquete_id = p.id
             and v.origen = 'paquete_complementario'
             and v.resultado <> 'error_proveedor'),
         p.vence_en, p.comprado_en
    from public.paquete_verificaciones p
   where p.unidad_id = p_unidad_id
     and (p.vence_en is null or p.vence_en >= public.hoy_en_la_unidad(p_unidad_id));
$function$;

comment on function public.paquetes_vigentes_de(uuid) is
  'Interna: los paquetes extra de verificaciones de una vivienda que no han vencido, con cuántas se usaron de cada uno (14/12/2026).';

revoke all on function public.paquetes_vigentes_de(uuid) from public, anon, authenticated;
grant execute on function public.paquetes_vigentes_de(uuid) to service_role;


create or replace function public.consumo_verificaciones_de(p_unidad_id uuid)
returns table(incluidas integer, suscritas_usadas integer, suplementarias integer,
              suplementarias_usadas integer, vencimiento_suplementarias date)
language sql
stable security definer
set search_path to 'public', 'pg_temp'
as $function$
  select
    coalesce(s.verificaciones_base, 0),
    -- Las del cupo, solo las de este mes.
    (select count(*)::int
       from public.verificacion_antecedentes v
      where v.unidad_id = p_unidad_id
        and v.origen = 'paquete_base'
        and v.resultado <> 'error_proveedor'
        and date_trunc('month', v.ejecutada_en at time zone
              public.zona_horaria_del_condominio(public.condominio_de_unidad(p_unidad_id)))
          = date_trunc('month', public.hoy_en_la_unidad(p_unidad_id)::timestamp)),
    -- Los extra que no han vencido.
    coalesce((select sum(pv.cantidad)::int from public.paquetes_vigentes_de(p_unidad_id) pv), 0),
    coalesce((select sum(least(pv.usadas, pv.cantidad))::int from public.paquetes_vigentes_de(p_unidad_id) pv), 0),
    -- El próximo que vence y todavía tiene saldo.
    (select min(pv.vence_en) from public.paquetes_vigentes_de(p_unidad_id) pv
      where pv.usadas < pv.cantidad)
  from public.suscripcion_renta_corta s
  where s.unidad_id = p_unidad_id;
$function$;


create or replace function public.anotar_verificacion(
  p_invitado_id uuid,
  p_proveedor text default null::text,
  p_referencia text default null::text,
  p_resultado public.resultado_verificacion default 'aprobada'::public.resultado_verificacion,
  p_respuesta jsonb default null::jsonb)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_unidad   uuid;
  v_base     int;
  v_usadas_b int;
  v_origen   public.origen_verificacion;
  v_paquete  uuid;
  v_periodo  uuid;
  v_id       uuid;
begin
  select v.unidad_id into v_unidad
  from public.invitado i
  join public.visita v on v.id = i.visita_id
  where i.id = p_invitado_id;
  if v_unidad is null then
    raise exception 'Ese huesped no existe';
  end if;
  if exists (select 1 from public.verificacion_antecedentes va
             where va.invitado_id = p_invitado_id
               and va.resultado <> 'error_proveedor') then
    raise exception 'Ese huesped ya tiene una verificacion'
      using errcode = 'unique_violation';
  end if;
  -- La interna: esta funcion la llama tambien el precheckin, donde no hay
  -- sesion.
  select incluidas, suscritas_usadas
    into v_base, v_usadas_b
  from public.consumo_verificaciones_de(v_unidad);
  if v_base is null then
    raise exception 'Esta vivienda no tiene suscripcion de renta corta';
  end if;
  -- Primero el cupo del mes; agotado, el paquete extra que vence antes.
  if coalesce(v_usadas_b, 0) < coalesce(v_base, 0) then
    v_origen := 'paquete_base';
    select ps.id into v_periodo
    from public.periodo_suscripcion ps
    join public.suscripcion_renta_corta s on s.id = ps.suscripcion_id
    where s.unidad_id = v_unidad
    order by ps.desde desc limit 1;
    if v_periodo is null then
      raise exception 'Esta suscripcion no tiene ningun periodo abierto: no hay de donde descontar la verificacion'
        using errcode = 'check_violation';
    end if;
  else
    select pv.id into v_paquete
    from public.paquetes_vigentes_de(v_unidad) pv
    where pv.usadas < pv.cantidad
    order by pv.vence_en nulls last, pv.comprado_en
    limit 1;
    if v_paquete is null then
      raise exception 'No quedan verificaciones disponibles. Compra un paquete.'
        using errcode = 'check_violation';
    end if;
    v_origen := 'paquete_complementario';
  end if;
  insert into public.verificacion_antecedentes (
    invitado_id, unidad_id, origen, periodo_id, paquete_id,
    proveedor, resultado, referencia_externa, respuesta, ejecutada_en
  )
  values (
    p_invitado_id, v_unidad, v_origen, v_periodo, v_paquete,
    coalesce(nullif(btrim(coalesce(p_proveedor, '')), ''), 'simulado'),
    p_resultado, p_referencia, p_respuesta, now()
  )
  returning id into v_id;
  return v_id;
end;
$function$;


create or replace function public.comprar_paquete_verificaciones(
  p_unidad_id uuid,
  p_cantidad integer,
  p_referencia text default null::text)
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
  -- Vence a los `verificaciones_paquete_dias` días, en el día del edificio (14/12/2026).
  insert into public.paquete_verificaciones
    (unidad_id, cantidad, vence_en, comprado_por, monto, moneda, referencia, simulado)
  values
    (p_unidad_id, p_cantidad,
     public.hoy_en_la_unidad(p_unidad_id) + public.parametro_entero('verificaciones_paquete_dias'),
     auth.uid(),
     case when v_monto is null then null else v_monto * p_cantidad end,
     v_moneda,
     case when v_simulado then null else nullif(btrim(coalesce(p_referencia, '')), '') end,
     v_simulado)
  returning id into v_id;
  return v_id;
end;
$function$;
