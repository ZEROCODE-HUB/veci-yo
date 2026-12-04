-- ============================================================================
-- Prueba en transacción deshecha de 20261204100000_huesped_no_verificado.sql y
-- 20261204110000_horario_de_salida.sql
-- ============================================================================
-- Se pega DESPUÉS del texto de las dos migraciones, todo en una sola consulta
-- (API de administración de Supabase). Termina SIEMPRE con una excepción: si
-- todo va bien dice «TODO OK (se deshace)», y la excepción deshace las
-- migraciones y lo que la prueba escribió. No queda nada.
--
-- Sin las migraciones delante falla en la primera línea que las usa. Usa la
-- 102 del edificio de pruebas y las cuentas vecino@ (anfitriona de la 102),
-- propietario@ (de la 101, ajeno a la 102) y guardia@ veciyo.test.
do $$
declare
  cond  constant uuid := '11111111-1111-1111-1111-111111111111';
  u101  uuid := (select id from public.unidad where condominio_id = '11111111-1111-1111-1111-111111111111' and codigo = '101');
  u102  constant uuid := '44444444-4444-4444-4444-444444444443';
  anfitriona uuid := (select id from auth.users where email = 'vecino@veciyo.test');
  ajeno      uuid := (select id from auth.users where email = 'propietario@veciyo.test');
  guardia    uuid := (select id from auth.users where email = 'guardia@veciyo.test');
  hoy  date := hoy_en_el_edificio(cond);
  vis  uuid;
  inv  uuid;
  inv2 uuid;
  r    record;
  ok   boolean;
  n    int;
  msg  text;
  res  text[] := '{}';
begin
  if anfitriona is null or ajeno is null or guardia is null then
    raise exception 'FALLA 0: faltan cuentas de prueba';
  end if;

  insert into public.visita (condominio_id, unidad_id, tipo, fecha_desde, fecha_hasta)
  values (cond, u102, 'huesped_temporal', hoy - 1, hoy)
  returning id into vis;
  insert into public.invitado (visita_id, orden, nombre, es_titular, tipo_documento, documento_numero)
  values (vis, 0, '[prueba] tx sin cupo', true, 'cedula_ciudadania', '1098765401') returning id into inv;
  insert into public.invitado (visita_id, orden, nombre, es_titular, tipo_documento, documento_numero)
  values (vis, 1, '[prueba] tx otra', false, 'cedula_ciudadania', '1098765402') returning id into inv2;
  -- La portería ya les vio el documento: así la única regla en juego es la de la salida.
  insert into public.verificacion_documento (invitado_id, estado, verificado_por, verificado_en)
  values (inv, 'verificado', guardia, now()), (inv2, 'verificado', guardia, now());

  -- ---------------------------------------------------------------- 1. sin cupo
  -- Control: con cupo no se anota «sin verificar».
  if public.anotar_sin_verificacion(inv) then
    raise exception 'FALLA 1: anotó sin verificar con cupo disponible';
  end if;
  res := array_append(res, 'con cupo no se anota sin verificar');

  -- Sin cupo del mes ni extras (los extras de la 102 se llevan a la 101 dentro
  -- de esta transacción).
  update public.suscripcion_renta_corta set verificaciones_base = 0 where unidad_id = u102;
  update public.paquete_verificaciones set unidad_id = u101 where unidad_id = u102;
  begin
    perform public.anotar_verificacion(inv);
    raise exception 'FALLA 2: anotar_verificacion descontó sin cupo';
  exception when check_violation then
    get stacked diagnostics msg = message_text;
  end;
  res := array_append(res, 'anotar_verificacion sigue fallando sin cupo: ' || msg);

  if not public.anotar_sin_verificacion(inv) then
    raise exception 'FALLA 3: sin cupo no anotó sin verificar';
  end if;
  select * into r from public.invitado where id = inv;
  if r.sin_verificacion is distinct from 'sin_cupo' or r.sin_verificacion_en is null then
    raise exception 'FALLA 3b: % / %', r.sin_verificacion, r.sin_verificacion_en;
  end if;
  -- Una segunda llamada no la vuelve a anotar ni manda otro aviso.
  if public.anotar_sin_verificacion(inv) then
    raise exception 'FALLA 3c: la segunda llamada volvió a anotar';
  end if;
  if not public.requiere_revision_manual(inv) then
    raise exception 'FALLA 4: sin verificar no pide revisión manual';
  end if;
  select count(*) into n from public.notificacion
   where entidad_id = vis and titulo = 'Huésped no verificado' and usuario_id = anfitriona;
  if n <> 1 then raise exception 'FALLA 5: % avisos a la anfitriona', n; end if;
  res := array_append(res, 'sin cupo: sin_cupo anotado, pide revisión y avisa');

  -- ------------------------------------------------- 2. quién NO puede aprobar
  set local role authenticated;

  -- Nadie con sesión escribe la columna, ni la anfitriona.
  perform set_config('request.jwt.claims', json_build_object('sub', anfitriona, 'role', 'authenticated')::text, true);
  begin
    update public.invitado set sin_verificacion = null, sin_verificacion_en = null where id = inv;
    raise exception 'FALLA 6: la anfitriona borró sin_verificacion';
  exception when raise_exception then
    get stacked diagnostics msg = message_text;
    if msg like 'FALLA%' then raise; end if;
  end;
  res := array_append(res, 'sesión no toca sin_verificacion: ' || msg);

  -- Ni al crear un invitado que ya nazca marcado.
  begin
    insert into public.invitado (visita_id, orden, nombre, sin_verificacion, sin_verificacion_en)
    values (vis, 2, '[prueba] tx nace marcado', 'sin_cupo', now());
    raise exception 'FALLA 6b: una sesión creó un invitado ya marcado';
  exception when raise_exception then
    get stacked diagnostics msg = message_text;
    if msg like 'FALLA%' then raise; end if;
  end;
  res := array_append(res, 'tampoco al insertar: ' || msg);

  -- La función interna no es de nadie con sesión.
  begin
    perform public.anotar_sin_verificacion(inv2);
    raise exception 'FALLA 7: una sesión llamó a anotar_sin_verificacion';
  exception when insufficient_privilege then
    null;
  end;
  res := array_append(res, 'anotar_sin_verificacion: permission denied con sesión');

  -- Un propietario de otra vivienda no aprueba.
  perform set_config('request.jwt.claims', json_build_object('sub', ajeno, 'role', 'authenticated')::text, true);
  begin
    perform public.resolver_revision_manual(inv, true, 'me parece bien');
    raise exception 'FALLA 8: el ajeno aprobó';
  exception when raise_exception then
    get stacked diagnostics msg = message_text;
    if msg like 'FALLA%' then raise; end if;
  end;
  res := array_append(res, 'ajeno no aprueba: ' || msg);

  -- La portería no aprueba.
  perform set_config('request.jwt.claims', json_build_object('sub', guardia, 'role', 'authenticated')::text, true);
  begin
    perform public.resolver_revision_manual(inv, true, 'lo conozco');
    raise exception 'FALLA 9: el guardia aprobó';
  exception when raise_exception then
    get stacked diagnostics msg = message_text;
    if msg like 'FALLA%' then raise; end if;
  end;
  res := array_append(res, 'guardia no aprueba: ' || msg);

  -- La anfitriona sin justificación, tampoco.
  perform set_config('request.jwt.claims', json_build_object('sub', anfitriona, 'role', 'authenticated')::text, true);
  begin
    perform public.resolver_revision_manual(inv, true, '   ');
    raise exception 'FALLA 10: aprobó sin justificación';
  exception when check_violation then
    get stacked diagnostics msg = message_text;
  end;
  res := array_append(res, 'sin justificación no: ' || msg);

  -- --------------------------------------------------- 3. quién SÍ puede aprobar
  perform public.resolver_revision_manual(inv, true, 'Lo conozco: es mi primo');
  reset role;
  select * into r from public.invitado where id = inv;
  if r.revision_anfitrion is distinct from 'aprobada'
     or r.revision_anfitrion_por is distinct from anfitriona
     or r.revision_anfitrion_en is null
     or r.revision_anfitrion_nota is distinct from 'Lo conozco: es mi primo' then
    raise exception 'FALLA 11: % % % %', r.revision_anfitrion, r.revision_anfitrion_por, r.revision_anfitrion_en, r.revision_anfitrion_nota;
  end if;
  res := array_append(res, 'anfitriona aprueba con justificación: quién, cuándo y nota anotados');

  -- Si después sí se verifica, deja de pedir revisión por esto.
  update public.suscripcion_renta_corta set verificaciones_base = 1000 where unidad_id = u102;
  perform public.anotar_verificacion(inv2, 'simulado', null, 'aprobada');
  -- inv2 no estaba sin verificar; se marca y se verifica para ver que manda la fila.
  perform set_config('request.jwt.claims', '', true);
  update public.invitado set sin_verificacion = 'sin_cupo', sin_verificacion_en = now() where id = inv2;
  if public.requiere_revision_manual(inv2) then
    raise exception 'FALLA 12: con verificación hecha sigue pidiendo revisión';
  end if;
  res := array_append(res, 'con verificación hecha ya no pide revisión');

  -- ------------------------------------------------------ 4. horario de salida
  -- Control: a cualquier hora (lo de siempre), entra el último día.
  update public.suscripcion_renta_corta set checkout_24h = true, checkout_hasta = null where unidad_id = u102;
  set local role authenticated;
  perform set_config('request.jwt.claims', json_build_object('sub', guardia, 'role', 'authenticated')::text, true);
  update public.invitado set llego = true where id = inv2;
  select llego into ok from public.invitado where id = inv2;
  if not ok then raise exception 'FALLA 12b: la portería no pudo marcar la entrada (control)'; end if;
  res := array_append(res, 'a cualquier hora: entra el último día');

  -- La anfitriona fija la salida a las 00:00 (ya pasó siempre) con su función.
  perform set_config('request.jwt.claims', json_build_object('sub', anfitriona, 'role', 'authenticated')::text, true);
  perform public.guardar_horario_de_salida(u102, false, '00:00');
  select * into r from public.horario_de_salida(u102);
  if r.checkout_hasta is distinct from '00:00'::time then
    raise exception 'FALLA 13: horario_de_salida devuelve %', r.checkout_hasta;
  end if;
  begin
    perform public.guardar_horario_de_salida(u102, false, null);
    raise exception 'FALLA 14: se guardó salida sin hora';
  exception when check_violation then null;
  end;
  res := array_append(res, 'anfitriona guarda la salida a las 00:00; sin hora no');

  -- El ajeno ni la lee ni la cambia.
  perform set_config('request.jwt.claims', json_build_object('sub', ajeno, 'role', 'authenticated')::text, true);
  select count(*) into n from public.horario_de_salida(u102);
  if n <> 0 then raise exception 'FALLA 15: el ajeno lee la salida'; end if;
  begin
    perform public.guardar_horario_de_salida(u102, true);
    raise exception 'FALLA 16: el ajeno cambió la salida';
  exception when insufficient_privilege then null;
  end;
  res := array_append(res, 'ajeno: ni lee ni cambia la salida');

  -- La portería: pasada la hora del último día, no entra.
  perform set_config('request.jwt.claims', json_build_object('sub', guardia, 'role', 'authenticated')::text, true);
  select count(*) into n from public.horario_de_salida(u102);
  if n <> 1 then raise exception 'FALLA 17: la portería no lee la salida'; end if;
  begin
    update public.invitado set llego = true where id = inv;
    raise exception 'FALLA 18: entró pasada la hora de salida';
  exception when check_violation then
    get stacked diagnostics msg = message_text;
  end;
  res := array_append(res, 'pasada la salida no entra: ' || msg);

  -- Un día antes del último, la misma hora no limita.
  reset role;
  update public.visita set fecha_hasta = hoy + 1 where id = vis;
  set local role authenticated;
  update public.invitado set llego = true where id = inv;
  res := array_append(res, 'antes del último día entra aunque haya pasado la hora');

  reset role;
  raise exception 'TODO OK (se deshace): %', array_to_string(res, ' | ');
end;
$$;
