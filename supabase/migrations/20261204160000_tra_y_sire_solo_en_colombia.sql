-- ============================================================================
-- TRA y SIRE, solo en Colombia (04/12/2026)
-- ============================================================================
-- La TRA (MinCIT) y el SIRE (Migración Colombia) son trámites de Colombia.
-- Hasta hoy solo `lo_que_trae_la_renta_corta` y la función `reportar-sire`
-- miraban el país; todo lo demás --la conexión con la TRA, su vista previa,
-- su envío, «Ya hice TRA/SIRE» y los pasos del recorrido del huésped-- salía
-- y funcionaba igual en un edificio de Perú.
--
-- Desde aquí la base decide, en un solo sitio (`reporta_tra_y_sire_en`):
--
--   · `lo_que_trae_la_renta_corta` pregunta a esa regla en vez de repetirla,
--     y su `tra_y_sire_ilimitados` es lo que la app lee para enseñar o
--     esconder todo lo de TRA/SIRE;
--   · fuera de Colombia se rechazan: los datos que leen `reportar-tra` y
--     `reportar-sire`, ajustar los datos de la TRA, guardar el token, armar
--     el envío real, anotar «Ya hice TRA/SIRE» (`reporte_tra`) y escribir un
--     reporte (`reporte_legal`).
--
-- Aditivo: no se borra nada y en Colombia todo sigue igual. Las funciones
-- que se redefinen son copia de lo que hay en producción el 04/12/2026 con
-- la comprobación del país añadida.
--
-- Para deshacerla: volver a crear las siete funciones que se redefinen sin
-- la llamada a la regla (`lo_que_trae_la_renta_corta` con su `exists` de
-- antes y `tra_no_se_arma_sin_token` como `security invoker`); después `drop
-- trigger reporte_legal_solo_en_colombia` y `drop function` de
-- `reporte_legal_solo_en_colombia`, `exigir_tra_y_sire_en` y
-- `reporta_tra_y_sire_en`, en ese orden.

-- ---------------------------------------------------------------------------
-- La regla, en un solo sitio
-- ---------------------------------------------------------------------------
create or replace function public.reporta_tra_y_sire_en(p_condominio_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select exists (select 1 from public.condominio k where k.id = p_condominio_id and k.pais = 'CO');
$$;
comment on function public.reporta_tra_y_sire_en(uuid) is
  'Si un edificio reporta a la TRA y al SIRE: solo en Colombia (04/12/2026). Uso interno.';
revoke execute on function public.reporta_tra_y_sire_en(uuid) from public, anon, authenticated;
grant execute on function public.reporta_tra_y_sire_en(uuid) to service_role;

create or replace function public.exigir_tra_y_sire_en(p_condominio_id uuid)
returns void
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if not public.reporta_tra_y_sire_en(p_condominio_id) then
    raise exception 'La TRA y el SIRE son trámites de Colombia: este edificio no los reporta'
      using errcode = 'check_violation';
  end if;
end;
$$;
comment on function public.exigir_tra_y_sire_en(uuid) is
  'Corta con un error si el edificio no reporta a la TRA ni al SIRE (fuera de Colombia). Uso interno.';
revoke execute on function public.exigir_tra_y_sire_en(uuid) from public, anon, authenticated;
grant execute on function public.exigir_tra_y_sire_en(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Lo que lee la app: `tra_y_sire_ilimitados` de lo que trae el plan
-- ---------------------------------------------------------------------------
-- La app enseña o esconde todo lo de TRA/SIRE con ese campo, que ya existía
-- y ya lo leía «Mi plan»; ahora pregunta a la regla de arriba.
create or replace function public.lo_que_trae_la_renta_corta(p_unidad_id uuid)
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
    public.reporta_tra_y_sire_en(u.condominio)
  from u
  cross join tam
  left join lateral public.precio_del_plan('paquete_verificaciones', u.condominio) pa on true
  where public.puede_configurar_alojamiento(p_unidad_id);
$$;

-- ---------------------------------------------------------------------------
-- Lo que leen `reportar-tra` y `reportar-sire`
-- ---------------------------------------------------------------------------
create or replace function public.datos_para_la_tra(p_visita_id uuid)
returns table(
  invitado_id uuid, es_titular boolean, nombres text, apellidos text, tipo_documento text,
  documento text, ciudad_residencia text, ciudad_procedencia text, numero_habitacion text,
  check_in date, check_out date, motivo text, tipo_acomodacion text, costo numeric,
  nombre_establecimiento text, rnt text, tiene_token boolean
)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_unidad uuid;
  v_condominio uuid;
begin
  select v.unidad_id, v.condominio_id into v_unidad, v_condominio from public.visita v where v.id = p_visita_id;

  if v_unidad is null then
    raise exception 'Esa estancia no existe';
  end if;

  /*
    Reportar a la TRA es un acto del **anfitrion**: es su RNT el que queda
    declarado y es el quien responde ante el ministerio. Por eso se pregunta por
    la vivienda y no por el condominio: la administracion del edificio no
    reporta las estancias de nadie.
  */
  if not public.puede_operar_unidad(v_unidad) then
    raise exception 'Esa vivienda no es tuya';
  end if;

  perform public.exigir_tra_y_sire_en(v_condominio);

  return query
  select
    i.id,
    i.es_titular,
    i.nombre,
    i.apellidos,
    i.tipo_documento::text,
    i.documento_numero,
    i.ciudad_residencia,
    i.ciudad_procedencia,
    u.codigo,
    v.fecha_desde,
    v.fecha_hasta,
    i.motivo::text,
    -- El ministerio pide el tipo de alojamiento en texto libre: la tipologia
    -- de la vivienda, o «Apartamento», que es lo que es un piso de un edificio.
    coalesce(t.nombre, 'Apartamento'),
    v.costo_estancia,
    c.nombre,
    s.rnt,
    -- Tener token no basta para salir a internet: tiene que estar armado
    -- (20261009140000_el_anfitrion_arma_su_tra.sql).
    s.tra_token_secret is not null and coalesce(s.tra_armado, false)
  from public.invitado i
  join public.visita v on v.id = i.visita_id
  join public.unidad u on u.id = v.unidad_id
  join public.condominio c on c.id = v.condominio_id
  left join public.tipologia t on t.id = u.tipologia_id
  left join public.suscripcion_renta_corta s on s.unidad_id = v.unidad_id
  where i.visita_id = p_visita_id
  -- El titular primero: su reporte devuelve el codigo que agrupa a los demas.
  order by i.es_titular desc, i.orden;
end;
$$;

create or replace function public.datos_para_el_sire(p_visita_id uuid)
returns table(
  invitado_id uuid, nombres text, apellidos text, tipo_documento text, documento text,
  fecha_nacimiento date, nacionalidad text, direccion_en_colombia text,
  pais_del_alojamiento text, check_in date, check_out date
)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_unidad uuid;
  v_condominio uuid;
begin
  select v.unidad_id, v.condominio_id into v_unidad, v_condominio from public.visita v where v.id = p_visita_id;

  if v_unidad is null then
    raise exception 'Esa estancia no existe';
  end if;

  -- Lo mismo que con la TRA: reportar es un acto del anfitrion, no de la
  -- administracion del edificio.
  if not public.puede_operar_unidad(v_unidad) then
    raise exception 'Esa vivienda no es tuya';
  end if;

  perform public.exigir_tra_y_sire_en(v_condominio);

  return query
  select
    i.id,
    i.nombre,
    i.apellidos,
    i.tipo_documento::text,
    i.documento_numero,
    i.fecha_nacimiento,
    i.nacionalidad::text,
    -- La direccion en Colombia es la del edificio: es donde se aloja.
    c.direccion,
    c.pais::text,
    v.fecha_desde,
    v.fecha_hasta
  from public.invitado i
  join public.visita v on v.id = i.visita_id
  join public.condominio c on c.id = v.condominio_id
  where i.visita_id = p_visita_id
  order by i.es_titular desc, i.orden;
end;
$$;

-- ---------------------------------------------------------------------------
-- Ajustar los datos de la TRA antes de enviarla
-- ---------------------------------------------------------------------------
create or replace function public.ajustar_datos_de_la_tra(
  p_visita_id uuid, p_costo numeric, p_motivo public.motivo_estancia, p_personas jsonb default '[]'::jsonb
)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_unidad uuid;
  v_condominio uuid;
  v_persona jsonb;
  v_tocadas int;
begin
  select v.unidad_id, v.condominio_id into v_unidad, v_condominio from public.visita v where v.id = p_visita_id;
  if v_unidad is null then
    raise exception 'Esa estancia no existe';
  end if;

  -- Escribe quien responde por la vivienda ante el ministerio: su propietario
  -- o el inquilino que la lleva. No la porteria ni la administracion.
  if not public.gestiona_la_vivienda(v_unidad) then
    raise exception 'Esa vivienda no es tuya';
  end if;

  perform public.exigir_tra_y_sire_en(v_condominio);

  if p_costo is null then
    raise exception 'Falta el costo de la estancia en pesos colombianos';
  end if;
  if p_costo < 0 then
    raise exception 'El costo no puede ser negativo';
  end if;

  -- El ministerio lo pide en pesos: confirmado por el anfitrión, queda en COP.
  update public.visita
     set costo_estancia = p_costo,
         moneda_costo   = 'COP'
   where id = p_visita_id;

  -- El motivo se declara una vez, en el huésped principal.
  if p_motivo is not null then
    update public.invitado
       set motivo = p_motivo
     where visita_id = p_visita_id and es_titular;
  end if;

  if jsonb_typeof(coalesce(p_personas, '[]'::jsonb)) <> 'array' then
    raise exception 'Las personas van en una lista';
  end if;

  for v_persona in select * from jsonb_array_elements(coalesce(p_personas, '[]'::jsonb))
  loop
    update public.invitado
       set ciudad_residencia  = nullif(btrim(coalesce(v_persona->>'ciudad_residencia', '')), ''),
           ciudad_procedencia = nullif(btrim(coalesce(v_persona->>'ciudad_procedencia', '')), '')
     where id = (v_persona->>'invitado_id')::uuid
       and visita_id = p_visita_id;
    get diagnostics v_tocadas = row_count;
    -- Alguien de otra estancia no se toca, y se dice en vez de callarlo.
    if v_tocadas = 0 then
      raise exception 'Esa persona no es de esta estancia';
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- La conexión con la TRA: guardar el token y armar el envío real
-- ---------------------------------------------------------------------------
create or replace function public.guardar_token_tra(p_unidad_id uuid, p_token text)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp', 'extensions'
as $$
declare
  v_nombre text := 'tra_' || p_unidad_id::text;
  v_id     uuid;
  v_token  text := nullif(btrim(coalesce(p_token, '')), '');
begin
  if not public.puede_configurar_alojamiento(p_unidad_id) then
    raise exception 'Esa vivienda no es tuya';
  end if;

  -- Vaciarlo es desconectar la TRA: se suelta la referencia **y se desarma**.
  -- Desconectar se puede siempre, también fuera de Colombia.
  if v_token is null then
    update public.suscripcion_renta_corta
       set tra_token_secret = null,
           tra_armado       = false,
           tra_error        = null,
           updated_at       = now()
     where unidad_id = p_unidad_id;
    return;
  end if;

  perform public.exigir_tra_y_sire_en(public.condominio_de_unidad(p_unidad_id));

  select id into v_id from vault.secrets where name = v_nombre;

  if v_id is null then
    v_id := vault.create_secret(v_token, v_nombre, 'Token TRA del alojamiento');
  else
    perform vault.update_secret(v_id, v_token, v_nombre, 'Token TRA del alojamiento');
  end if;

  -- Guardar un token no arma nada: tener la credencial no es querer usarla.
  update public.suscripcion_renta_corta
     set tra_token_secret = v_id, tra_error = null, updated_at = now()
   where unidad_id = p_unidad_id;
end;
$$;

-- `security definer` desde hoy: pregunta por el edificio, que quien arma no
-- tiene por qué poder leer.
create or replace function public.tra_no_se_arma_sin_token()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if new.tra_armado and (tg_op = 'INSERT' or not coalesce(old.tra_armado, false)) then
    perform public.exigir_tra_y_sire_en(public.condominio_de_unidad(new.unidad_id));
  end if;
  if new.tra_armado and new.tra_token_secret is null then
    raise exception
      'No se puede activar el reporte a la TRA sin haber guardado el token';
  end if;
  return new;
end;
$$;
revoke execute on function public.tra_no_se_arma_sin_token() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- «Ya hice TRA/SIRE» (`reporte_tra`)
-- ---------------------------------------------------------------------------
create or replace function public.puede_reportar_tra()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_inv     record;
  v_unidad  uuid;
  v_rnt     text;
  v_vence   date;
begin
  select i.llego, i.ingreso_en, i.salida_en, v.unidad_id, v.condominio_id
    into v_inv
  from public.invitado i
  join public.visita v on v.id = i.visita_id
  where i.id = new.invitado_id;

  if not found then
    raise exception 'Ese huesped no existe';
  end if;

  perform public.exigir_tra_y_sire_en(v_inv.condominio_id);

  v_unidad := v_inv.unidad_id;

  -- "Nunca antes": un reporte de entrada sin ingreso confirmado por Seguridad
  -- es un dato falso enviado a una autoridad.
  if new.movimiento = 'entrada' and not coalesce(v_inv.llego, false) then
    raise exception 'El reporte de entrada necesita que la porteria haya confirmado el ingreso'
      using errcode = 'check_violation';
  end if;

  if new.movimiento = 'salida' and v_inv.salida_en is null then
    raise exception 'El reporte de salida necesita que la salida este registrada'
      using errcode = 'check_violation';
  end if;

  -- El registro con vigencia manda.
  select rt.numero, rt.vence_en into v_rnt, v_vence
  from public.registro_turismo rt
  where rt.unidad_id = v_unidad
  order by rt.emitido_en desc nulls last
  limit 1;

  -- Y si no lo hay, el numero suelto que la suscripcion guarda. Sin fecha no
  -- se puede comprobar la caducidad: se reporta, pero no se finge que se
  -- comprobo algo que no se sabe.
  if v_rnt is null then
    select s.rnt into v_rnt
    from public.suscripcion_renta_corta s
    where s.unidad_id = v_unidad
      and nullif(btrim(coalesce(s.rnt, '')), '') is not null;
  end if;

  if v_rnt is null then
    raise exception 'Esta vivienda no tiene RNT cargado, y sin RNT no se puede referenciar el reporte'
      using errcode = 'check_violation';
  end if;

  if v_vence is not null and v_vence < public.hoy_en_la_unidad(v_unidad) then
    raise exception 'El RNT de esta vivienda esta vencido'
      using errcode = 'check_violation';
  end if;

  new.rnt := v_rnt;
  new.reportado_por := coalesce(new.reportado_por, auth.uid());

  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Lo que escriben `reportar-tra` y `reportar-sire` (`reporte_legal`)
-- ---------------------------------------------------------------------------
-- Lo escriben con la clave de servicio, así que la regla va en la tabla: ni
-- siquiera una función nueva que se salte `datos_para_*` deja un reporte de
-- un edificio fuera de Colombia.
create or replace function public.reporte_legal_solo_en_colombia()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_condominio uuid;
begin
  select v.condominio_id into v_condominio
  from public.invitado i
  join public.visita v on v.id = i.visita_id
  where i.id = new.invitado_id;

  if not found then
    raise exception 'Ese huesped no existe';
  end if;

  perform public.exigir_tra_y_sire_en(v_condominio);
  return new;
end;
$$;
comment on function public.reporte_legal_solo_en_colombia() is
  'Un reporte a la TRA o al SIRE solo se escribe para una estancia en un edificio de Colombia (04/12/2026).';
revoke execute on function public.reporte_legal_solo_en_colombia() from public, anon, authenticated;

drop trigger if exists reporte_legal_solo_en_colombia on public.reporte_legal;
create trigger reporte_legal_solo_en_colombia
  before insert or update of invitado_id on public.reporte_legal
  for each row execute function public.reporte_legal_solo_en_colombia();

-- `reporte_legal_cambio` y `reporte_tra_cambio` dejan editar la fila: pasar un
-- reporte a un huésped de otro edificio también pasa por la regla.
drop trigger if exists reporte_tra_comprobar on public.reporte_tra;
create trigger reporte_tra_comprobar
  before insert or update of invitado_id on public.reporte_tra
  for each row execute function public.puede_reportar_tra();

-- ---------------------------------------------------------------------------
-- Lo que lee la pantalla de la estancia: cualquiera de la vivienda
-- ---------------------------------------------------------------------------
-- `lo_que_trae_la_renta_corta` es del plan y solo responde a quien configura
-- el alojamiento; los pasos de TRA/SIRE los ve también el resto de la
-- vivienda y la administración.
create or replace function public.reporta_tra_y_sire_de_la_unidad(p_unidad_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select public.reporta_tra_y_sire_en(public.condominio_de_unidad(p_unidad_id))
     and (public.es_miembro_unidad(p_unidad_id)
          or public.es_admin_condominio(public.condominio_de_unidad(p_unidad_id)));
$$;
comment on function public.reporta_tra_y_sire_de_la_unidad(uuid) is
  'Si la vivienda reporta a la TRA y al SIRE (solo Colombia). Responde a los miembros de la vivienda y a la administración; al resto, false (04/12/2026).';
revoke execute on function public.reporta_tra_y_sire_de_la_unidad(uuid) from public, anon;
grant execute on function public.reporta_tra_y_sire_de_la_unidad(uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
