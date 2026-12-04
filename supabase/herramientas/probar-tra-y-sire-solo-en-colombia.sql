-- ============================================================================
-- Prueba en transacción deshecha de 20261204160000_tra_y_sire_solo_en_colombia.sql
-- ============================================================================
-- Se pega DESPUÉS del texto de la migración y se manda en una sola consulta
-- (API de administración de Supabase). Termina SIEMPRE con una excepción: si
-- todo va bien dice «TODO OK (se deshace)», y la excepción deshace la
-- migración y todo lo que la prueba escribió. No queda nada.
--
-- Monta dentro de la transacción un edificio de Perú con una vivienda en
-- renta corta de vecino@veciyo.test, y compara con la 102 de «Las
-- Barranqueras 246» (Colombia), que es de la misma persona. Así cada caso
-- tiene su control: lo mismo, con la misma cuenta, en Colombia sí funciona.
--
-- Sin la migración delante, falla en «FALLA 0» (se escribe un reporte de Perú).
do $$
declare
  co_edificio constant uuid := '11111111-1111-1111-1111-111111111111';
  co_unidad constant uuid := '44444444-4444-4444-4444-444444444443';
  anfitriona uuid := (select id from auth.users where email = 'vecino@veciyo.test');
  ajeno uuid := (select id from auth.users where email = 'propietario@veciyo.test');
  pe_edificio uuid := gen_random_uuid();
  pe_torre uuid := gen_random_uuid();
  pe_unidad uuid := gen_random_uuid();
  pe_visita uuid;
  co_visita uuid;
  pe_inv uuid;
  co_inv uuid;
  r record;
  n int;
  msg text;
  res text[] := '{}';
  colombia constant text := 'La TRA y el SIRE son trámites de Colombia: este edificio no los reporta';
begin
  -- Un edificio de Perú con una vivienda en renta corta de la anfitriona.
  insert into public.condominio (id, nombre, direccion, pais, moneda, zona_horaria)
  values (pe_edificio, 'tx Perú', 'Av. Prueba 123', 'PE', 'PEN', 'America/Lima');
  insert into public.torre (id, condominio_id, numero, nombre) values (pe_torre, pe_edificio, 1, 'Torre A');
  insert into public.unidad (id, condominio_id, torre_id, codigo, piso, estado)
  values (pe_unidad, pe_edificio, pe_torre, '101', 1, 'aceptado');
  insert into public.membresia_unidad (unidad_id, usuario_id, nombre, rol, es_anfitrion_primario, es_residente, puede_acceder, activo)
  values (pe_unidad, anfitriona, 'tx Anfitriona', 'propietario', true, false, true, true);
  insert into public.suscripcion_renta_corta (unidad_id, estado, iniciada_en, rnt)
  values (pe_unidad, 'activa', hoy_en_el_edificio(pe_edificio), 'RNT-TX');

  -- Una estancia con su huésped ya dentro, en cada edificio. La de la 102,
  -- lejos de hoy: la vivienda se alquila de verdad y dos estancias no se pisan.
  insert into public.visita (condominio_id, unidad_id, tipo, fecha_desde, fecha_hasta, ingreso_en)
  values (pe_edificio, pe_unidad, 'huesped_temporal', hoy_en_el_edificio(pe_edificio), hoy_en_el_edificio(pe_edificio) + 2, now())
  returning id into pe_visita;
  insert into public.invitado (visita_id, nombre, es_titular, llego, ingreso_en)
  values (pe_visita, 'tx Huésped Perú', true, true, now()) returning id into pe_inv;
  insert into public.visita (condominio_id, unidad_id, tipo, fecha_desde, fecha_hasta, ingreso_en)
  values (co_edificio, co_unidad, 'huesped_temporal', hoy_en_el_edificio(co_edificio) + 400, hoy_en_el_edificio(co_edificio) + 402, now())
  returning id into co_visita;
  insert into public.invitado (visita_id, nombre, es_titular, llego, ingreso_en)
  values (co_visita, 'tx Huésped Colombia', true, true, now()) returning id into co_inv;

  -- Lo que escriben las funciones con la clave de servicio.
  begin
    insert into public.reporte_legal (invitado_id, tipo, momento, estado) values (pe_inv, 'sire', 'entrada', 'simulado');
    raise exception 'FALLA 0: se escribió un reporte_legal en Perú';
  exception when check_violation then
    get stacked diagnostics msg = message_text;
    if msg <> colombia then raise exception 'FALLA 0b: %', msg; end if;
  end;
  insert into public.reporte_legal (invitado_id, tipo, momento, estado) values (co_inv, 'sire', 'entrada', 'simulado');
  res := array_append(res, 'reporte_legal: Perú rechazado, Colombia escrito'::text);

  -- Como la anfitriona.
  perform set_config('request.jwt.claims', json_build_object('sub', anfitriona, 'role', 'authenticated')::text, true);
  set local role authenticated;

  begin
    perform * from public.datos_para_la_tra(pe_visita);
    raise exception 'FALLA 1: datos_para_la_tra de Perú se leyó';
  exception when check_violation then
    get stacked diagnostics msg = message_text;
    if msg <> colombia then raise exception 'FALLA 1b: %', msg; end if;
  end;
  select count(*) into n from public.datos_para_la_tra(co_visita);
  if n <> 1 then raise exception 'FALLA 1c: datos_para_la_tra de Colombia da % filas', n; end if;
  res := array_append(res, 'datos_para_la_tra: Perú rechazado, Colombia 1 fila'::text);

  begin
    perform * from public.datos_para_el_sire(pe_visita);
    raise exception 'FALLA 2: datos_para_el_sire de Perú se leyó';
  exception when check_violation then null;
  end;
  select count(*) into n from public.datos_para_el_sire(co_visita);
  if n <> 1 then raise exception 'FALLA 2c: datos_para_el_sire de Colombia da % filas', n; end if;
  res := array_append(res, 'datos_para_el_sire: Perú rechazado, Colombia 1 fila'::text);

  begin
    perform public.ajustar_datos_de_la_tra(pe_visita, 100, null, '[]'::jsonb);
    raise exception 'FALLA 3: se ajustó la TRA de Perú';
  exception when check_violation then null;
  end;
  perform public.ajustar_datos_de_la_tra(co_visita, 100, null, '[]'::jsonb);
  res := array_append(res, 'ajustar_datos_de_la_tra: Perú rechazado, Colombia ajustado'::text);

  begin
    perform public.guardar_token_tra(pe_unidad, 'token-de-prueba');
    raise exception 'FALLA 4: se guardó un token de la TRA en Perú';
  exception when check_violation then null;
  end;
  perform public.guardar_token_tra(pe_unidad, '');
  res := array_append(res, 'guardar_token_tra: Perú rechazado; desconectar se puede'::text);

  begin
    update public.suscripcion_renta_corta set tra_armado = true where unidad_id = pe_unidad;
    raise exception 'FALLA 5: se armó la TRA en Perú';
  exception when check_violation then
    get stacked diagnostics msg = message_text;
    if msg <> colombia then raise exception 'FALLA 5b: %', msg; end if;
  end;
  update public.suscripcion_renta_corta set tra_armado = true where unidad_id = co_unidad and tra_token_secret is not null;
  get diagnostics n = row_count;
  res := array_append(res, format('armar la TRA: Perú rechazado, Colombia armada (%s fila)', n));

  begin
    insert into public.reporte_tra (invitado_id, movimiento, rnt) values (pe_inv, 'entrada', '');
    raise exception 'FALLA 6: «Ya hice TRA/SIRE» se anotó en Perú';
  exception when check_violation then
    get stacked diagnostics msg = message_text;
    if msg <> colombia then raise exception 'FALLA 6b: %', msg; end if;
  end;
  insert into public.reporte_tra (invitado_id, movimiento, rnt) values (co_inv, 'entrada', '');
  res := array_append(res, 'reporte_tra: Perú rechazado, Colombia anotado'::text);

  select * into r from public.lo_que_trae_la_renta_corta(pe_unidad);
  if r.tra_y_sire_ilimitados is distinct from false or r.antecedentes_al_mes is null then
    raise exception 'FALLA 8: lo_que_trae Perú % / %', r.tra_y_sire_ilimitados, r.antecedentes_al_mes; end if;
  select * into r from public.lo_que_trae_la_renta_corta(co_unidad);
  if r.tra_y_sire_ilimitados is distinct from true then raise exception 'FALLA 8b: lo_que_trae Colombia'; end if;
  res := array_append(res, 'lo_que_trae_la_renta_corta: Perú sin TRA/SIRE, Colombia ilimitados'::text);

  -- Alguien que no tiene que ver con la vivienda no sabe nada.
  perform set_config('request.jwt.claims', json_build_object('sub', ajeno, 'role', 'authenticated')::text, true);
  select count(*) into n from public.lo_que_trae_la_renta_corta(co_unidad);
  if n <> 0 then raise exception 'FALLA 9: un ajeno lee lo que trae (% filas)', n; end if;
  res := array_append(res, 'ajeno: lo_que_trae sin filas'::text);

  begin
    perform public.reporta_tra_y_sire_en(co_edificio);
    raise exception 'FALLA 10: la regla interna se puede llamar desde la app';
  exception when insufficient_privilege then null;
  end;
  res := array_append(res, 'reporta_tra_y_sire_en: cerrada a authenticated'::text);

  reset role;
  raise exception 'TODO OK (se deshace): %', array_to_string(res, ' | ');
end;
$$;
