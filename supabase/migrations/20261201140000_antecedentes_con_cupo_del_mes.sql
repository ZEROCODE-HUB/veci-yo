-- ============================================================================
-- Verificaciones de antecedentes: cupo del mes y extra que no vencen (01/12/2026)
-- ============================================================================
-- El cliente: «lo de Tus Datos, o sea verificación de antecedentes, que igual
-- tenga un cupo como los otros» (como la TRA y el SIRE).
--
--   · las incluidas en la suscripción son **por mes**: se renuevan el día 1
--     (en la hora del edificio). Hasta hoy se contaban desde siempre, así que
--     una vivienda que gastaba sus 20 no volvía a tener más;
--   · primero se gasta el cupo del mes; agotado, los extra;
--   · los extra **no vencen** y pasan al mes siguiente. Hasta hoy vencían a
--     los 180 días (`verificaciones_paquete_dias`); los ya comprados dejan de
--     vencer también;
--   · una consulta que falló en el proveedor (`error_proveedor`) no gasta: se
--     vuelve a intentar con otra fila, y antes contaban las dos.
--
-- Aditivo: las funciones se recrean con la misma firma.
-- `vencimiento_suplementarias` se queda (siempre vacío) para no romper a quien
-- lo lee.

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
    -- Todo lo comprado: los extra no vencen.
    coalesce((select sum(p.cantidad)::int
       from public.paquete_verificaciones p
      where p.unidad_id = p_unidad_id), 0),
    (select count(*)::int
       from public.verificacion_antecedentes v
      where v.unidad_id = p_unidad_id
        and v.origen = 'paquete_complementario'
        and v.resultado <> 'error_proveedor'),
    null::date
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
  v_paq      int;
  v_usadas_p int;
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
  select incluidas, suscritas_usadas, suplementarias, suplementarias_usadas
    into v_base, v_usadas_b, v_paq, v_usadas_p
  from public.consumo_verificaciones_de(v_unidad);

  if v_base is null then
    raise exception 'Esta vivienda no tiene suscripcion de renta corta';
  end if;

  -- Primero el cupo del mes; agotado, los extra.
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
  elsif coalesce(v_usadas_p, 0) < coalesce(v_paq, 0) then
    v_origen := 'paquete_complementario';
    -- De qué paquete sale es solo una referencia: el saldo es la suma.
    select p.id into v_paquete
    from public.paquete_verificaciones p
    where p.unidad_id = v_unidad
    order by p.comprado_en limit 1;
  else
    raise exception 'No quedan verificaciones disponibles. Compra un paquete.'
      using errcode = 'check_violation';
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
  p_unidad_id uuid, p_cantidad integer, p_referencia text default null::text)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_condominio uuid;
  v_monto  numeric(12,2);
  v_moneda char(3);
  v_id     uuid;
begin
  if not public.puede_configurar_alojamiento(p_unidad_id) then
    raise exception 'No podes comprar verificaciones para esta vivienda';
  end if;

  if p_cantidad is null or p_cantidad <= 0 then
    raise exception 'El paquete necesita una cantidad';
  end if;

  v_condominio := public.condominio_de_unidad(p_unidad_id);

  select p.monto, p.moneda into v_monto, v_moneda
  from public.precio_del_plan('paquete_verificaciones', v_condominio) p;

  -- Sin vencimiento (01/12/2026).
  insert into public.paquete_verificaciones
    (unidad_id, cantidad, vence_en, comprado_por, monto, moneda, referencia)
  values
    (p_unidad_id, p_cantidad, null, auth.uid(),
     case when v_monto is null then null else v_monto * p_cantidad end,
     v_moneda,
     nullif(btrim(coalesce(p_referencia, '')), ''))
  returning id into v_id;

  return v_id;
end;
$function$;

-- Los ya comprados tampoco vencen.
update public.paquete_verificaciones set vence_en = null where vence_en is not null;

comment on column public.paquete_verificaciones.vence_en is
  'Sin uso desde el 01/12/2026: los paquetes extra no vencen.';

update public.configuracion_plataforma
   set descripcion = 'Sin uso desde el 01/12/2026: los paquetes extra de verificaciones ya no vencen.'
 where clave = 'verificaciones_paquete_dias';

update public.configuracion_plataforma
   set descripcion = 'Sin uso desde el 01/12/2026: la compra de paquetes se ofrece siempre.'
 where clave = 'verificaciones_aviso_quedan';

update public.configuracion_plataforma
   set descripcion = 'Verificaciones de antecedentes incluidas por mes en una suscripción de renta corta nueva. Se renuevan el día 1. Toca el cobro.'
 where clave = 'verificaciones_incluidas';

update public.configuracion_plataforma
   set descripcion = 'Verificaciones que trae cada paquete extra que compra el anfitrión. No vencen. Toca el cobro.'
 where clave = 'verificaciones_paquete_tamano';
