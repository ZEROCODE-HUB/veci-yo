-- ============================================================================
-- Prueba en transacción deshecha de 20261203200000_tra_y_sire_sin_limite.sql
-- ============================================================================
-- Se pega DESPUÉS del texto de la migración, todo entre `begin;` y `commit;`,
-- y se manda en una sola consulta (API de administración de Supabase). Termina
-- SIEMPRE con una excepción: si todo va bien dice «TODO OK (se deshace)», y la
-- excepción deshace la migración y lo que la prueba escribió. No queda nada.
--
-- Sin la migración delante, falla en «FALLA 1» (el control: el disparador de
-- antes todavía descuenta). Usa la 102 del edificio de pruebas y las cuentas
-- vecino@ y propietario@ veciyo.test.
do $$
declare
  u102 constant uuid := '44444444-4444-4444-4444-444444444443';
  anfitriona uuid := (select id from auth.users where email = 'vecino@veciyo.test');
  ajeno uuid := (select id from auth.users where email = 'propietario@veciyo.test');
  inv uuid;
  r record;
  n int;
  msg text;
  res text[] := '{}';
  paquete uuid;
begin
  insert into public.visita (condominio_id, unidad_id, tipo, fecha_desde, fecha_hasta)
  values ('11111111-1111-1111-1111-111111111111', u102, 'huesped_temporal', hoy_en_el_edificio('11111111-1111-1111-1111-111111111111'), hoy_en_el_edificio('11111111-1111-1111-1111-111111111111') + 2)
  returning id into paquete;
  insert into public.invitado (visita_id, nombre, es_titular) values (paquete, '[prueba] tx TRA', true) returning id into inv;

  -- Cupo de TRA en cero: antes, el siguiente reporte se marcaba como de los extra.
  update public.suscripcion_renta_corta set tra_base = 0, sire_base = 0 where unidad_id = u102;
  delete from public.reporte_legal where invitado_id = inv;
  insert into public.reporte_legal (invitado_id, tipo, momento, estado) values (inv, 'tra', 'entrada', 'simulado') returning * into r;
  if r.de_extra is distinct from false then raise exception 'FALLA 1: reporte nuevo marcado de_extra'; end if;
  res := array_append(res, ('reporte nuevo con cupo 0 no sale de los extra')::text);

  -- Lo ya anotado no se reescribe.
  alter table public.reporte_legal disable trigger reporte_legal_gasta_cupo;
  insert into public.reporte_legal (invitado_id, tipo, momento, estado, de_extra) values (inv, 'sire', 'entrada', 'pendiente', true) returning * into r;
  alter table public.reporte_legal enable trigger reporte_legal_gasta_cupo;
  update public.reporte_legal set estado = 'simulado' where id = r.id returning * into r;
  if r.de_extra is distinct from true then raise exception 'FALLA 2: historial de_extra reescrito'; end if;
  update public.reporte_legal set de_extra = false where id = r.id returning * into r;
  if r.de_extra is distinct from true then raise exception 'FALLA 2b: quien escribe cambia de_extra'; end if;
  res := array_append(res, ('de_extra anotado se conserva')::text);

  -- Como la anfitriona.
  perform set_config('request.jwt.claims', json_build_object('sub', anfitriona, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select * into r from public.lo_que_trae_la_renta_corta(u102);
  if r.antecedentes_al_mes is null or r.tra_y_sire_ilimitados is distinct from true then
    raise exception 'FALLA 3: lo_que_trae % / %', r.antecedentes_al_mes, r.tra_y_sire_ilimitados; end if;
  res := array_append(res, (format('lo_que_trae: %s antecedentes/mes, paquete %s, ilimitados %s', r.antecedentes_al_mes, r.antecedentes_paquete, r.tra_y_sire_ilimitados))::text);

  select count(*) into n from public.mis_cupos_de_reporte(u102);
  if n <> 0 then raise exception 'FALLA 4: mis_cupos devuelve % filas', n; end if;
  res := array_append(res, ('mis_cupos_de_reporte sin filas')::text);

  begin
    perform public.comprar_paquete_de_reportes(u102, 'tra');
    raise exception 'FALLA 5: se pudo comprar TRA';
  exception when check_violation then
    get stacked diagnostics msg = message_text;
    res := array_append(res, (('comprar TRA rechazado: ' || msg))::text);
  end;

  select count(*) into n from public.precio_del_plan('paquete_tra', '11111111-1111-1111-1111-111111111111');
  if n <> 0 then raise exception 'FALLA 6: paquete_tra sigue con precio'; end if;
  res := array_append(res, ('paquete_tra sin precio (inactivo)')::text);

  -- Antecedentes siguen vendiéndose (control positivo).
  paquete := public.comprar_paquete_verificaciones(u102, public.parametro_entero('verificaciones_paquete_tamano'));
  if paquete is null then raise exception 'FALLA 7: no compra antecedentes'; end if;
  res := array_append(res, ('comprar antecedentes sigue funcionando')::text);

  -- Un ajeno no ve lo que trae la vivienda.
  perform set_config('request.jwt.claims', json_build_object('sub', ajeno, 'role', 'authenticated')::text, true);
  select count(*) into n from public.lo_que_trae_la_renta_corta(u102);
  if n <> 0 then raise exception 'FALLA 8: un ajeno lee lo que trae'; end if;
  res := array_append(res, ('ajeno: lo_que_trae sin filas')::text);

  reset role;
  select count(*) into n from public.plan_suscripcion where clave in ('paquete_tra','paquete_sire') and activo;
  if n <> 0 then raise exception 'FALLA 9'; end if;
  select count(*) into n from public.configuracion_plataforma where clave in ('tra_incluidas','sire_incluidas','tra_paquete_tamano','sire_paquete_tamano') and descripcion like 'Sin uso desde el 03/12/2026%';
  if n <> 4 then raise exception 'FALLA 10: % descripciones', n; end if;
  res := array_append(res, ('planes inactivos y 4 ajustes marcados')::text);

  raise exception 'TODO OK (se deshace): %', array_to_string(res, ' | ');
end;
$$;
