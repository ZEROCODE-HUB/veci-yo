-- ============================================================================
-- Prueba en transacción deshecha de
-- 20261204150000_llamadas_con_rol_y_turno_del_profesional.sql
-- ============================================================================
-- Se pega DESPUÉS del texto de la migración, todo en una sola consulta (API de
-- administración de Supabase). Termina SIEMPRE con una excepción: si todo va
-- bien dice «TODO OK (se deshace)», y la excepción deshace la migración y lo
-- que la prueba escribió. No queda nada.
--
-- Sin la migración delante falla en «FALLA 2»: fuera de su día, con «Todos»,
-- al profesional le seguía sonando. Ese es el control de que la prueba sirve.
--
-- Usa la 102 del edificio de pruebas. Guillermo (propietario@veciyo.test) no
-- es de la 102: aquí hace de profesional permanente con app. Las llamadas se
-- crean ya «terminadas» para que el disparador no mande ningún aviso.
do $$
declare
  edificio constant uuid := '11111111-1111-1111-1111-111111111111';
  u102 constant uuid := '44444444-4444-4444-4444-444444444443';
  sofia uuid := (select id from auth.users where email = 'vecino@veciyo.test');
  marcela uuid := (select id from auth.users where email = 'admin@veciyo.test');
  prof uuid := (select id from auth.users where email = 'propietario@veciyo.test');
  hoy date := public.hoy_en_el_edificio('11111111-1111-1111-1111-111111111111');
  dia smallint := extract(dow from public.hoy_en_el_edificio('11111111-1111-1111-1111-111111111111'))::smallint;
  otro smallint := ((extract(dow from public.hoy_en_el_edificio('11111111-1111-1111-1111-111111111111'))::int + 1) % 7)::smallint;
  visita_id uuid;
  todos uuid;
  a_el uuid;
  r record;
  res text[] := '{}';
begin
  if exists (select 1 from public.membresia_unidad where unidad_id = u102 and usuario_id = prof) then
    raise exception 'PREPARACION: Guillermo es miembro de la 102; elegir otra cuenta';
  end if;
  update public.perfil set recibe_llamadas_app = true where id = prof;

  insert into public.visita (condominio_id, unidad_id, tipo, estado, fecha_desde, dias_trabajo, registrada_por)
  values (edificio, u102, 'permanente', 'programada', hoy - 7, array[dia], sofia)
  returning id into visita_id;
  insert into public.trabajador_de_la_vivienda
    (unidad_id, nombre, con_app, correo_invitado, usuario_id, aceptado_en, creado_por,
     puede_contestar_citofono, visita_id)
  values (u102, 'Profesional de la prueba de turno', true, 'turno.prueba@veciyo.test', prof, now(), sofia,
          true, visita_id);

  insert into public.llamada_internet (condominio_id, de_usuario_id, destino, a_unidad_id, origen, estado)
  values (edificio, marcela, 'vivienda', u102, 'administracion', 'terminada') returning id into todos;
  insert into public.llamada_internet (condominio_id, de_usuario_id, destino, a_unidad_id, origen, estado, a_usuario_id)
  values (edificio, marcela, 'vivienda', u102, 'administracion', 'terminada', prof) returning id into a_el;

  -- Hoy es uno de sus días: con «Todos» le suena.
  if not exists (select 1 from public.quienes_reciben_la_llamada(todos) q where q.usuario_id = prof) then
    raise exception 'FALLA 1: en su día y con «Todos» no le llega';
  end if;
  if not exists (select 1 from public.quienes_reciben_la_llamada(todos) q where q.usuario_id = sofia) then
    raise exception 'FALLA 1b: a la propietaria no le llega';
  end if;
  res := array_append(res, 'en su día, con «Todos», le llega (y a la propietaria también)');

  -- Mañana sería su día, hoy no: con «Todos» no le suena; a la propietaria sí.
  update public.visita set dias_trabajo = array[otro] where id = visita_id;
  if exists (select 1 from public.quienes_reciben_la_llamada(todos) q where q.usuario_id = prof) then
    raise exception 'FALLA 2: fuera de su día y con «Todos» le sigue llegando';
  end if;
  if not exists (select 1 from public.quienes_reciben_la_llamada(todos) q where q.usuario_id = sofia) then
    raise exception 'FALLA 2b: fuera de turno del profesional dejó de llegarle a la propietaria';
  end if;
  res := array_append(res, 'fuera de su día, con «Todos», no le llega; a la propietaria sí');

  -- Elegido él solo: le suena igual (duda abierta con el cliente).
  if not exists (select 1 from public.quienes_reciben_la_llamada(a_el) q where q.usuario_id = prof) then
    raise exception 'FALLA 3: elegido él solo, fuera de turno, no le llega';
  end if;
  res := array_append(res, 'elegido él solo, fuera de turno, le llega');

  -- Visita vencida ayer, aunque hoy sea su día: fuera de turno.
  update public.visita set dias_trabajo = array[dia], fecha_hasta = hoy - 1 where id = visita_id;
  if exists (select 1 from public.quienes_reciben_la_llamada(todos) q where q.usuario_id = prof) then
    raise exception 'FALLA 4: con la visita vencida le sigue llegando';
  end if;
  res := array_append(res, 'con la visita vencida no le llega');

  -- Visita retirada (borrado lógico): ya no viene.
  update public.visita set fecha_hasta = null, deleted_at = now() where id = visita_id;
  if exists (select 1 from public.quienes_reciben_la_llamada(todos) q where q.usuario_id = prof) then
    raise exception 'FALLA 4b: con la visita retirada le sigue llegando';
  end if;
  update public.visita set deleted_at = null where id = visita_id;
  res := array_append(res, 'con la visita retirada no le llega');

  -- Sin días decididos y vigente: de turno, como en la app.
  update public.visita set dias_trabajo = null, fecha_hasta = null where id = visita_id;
  if not exists (select 1 from public.quienes_reciben_la_llamada(todos) q where q.usuario_id = prof) then
    raise exception 'FALLA 5: sin días decididos no le llega';
  end if;
  res := array_append(res, 'sin días decididos le llega');

  -- Lo mismo desde su sesión (la llamada en la app y rechazarla).
  update public.visita set dias_trabajo = array[otro] where id = visita_id;
  if public.rechazar_llamada_de(a_el, prof) is distinct from false then
    raise exception 'FALLA 6: no puede rechazar la que es para él';
  end if;
  begin
    perform public.rechazar_llamada_de(todos, prof);
    raise exception 'FALLA 6b: rechaza una de «Todos» fuera de turno';
  exception when others then
    if sqlerrm not like '%no es para ti%' then raise; end if;
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', prof, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if public.esta_en_la_llamada(todos) then
    raise exception 'FALLA 7: fuera de turno ve sonar la de «Todos»';
  end if;
  if not public.esta_en_la_llamada(a_el) then
    raise exception 'FALLA 7b: no ve la que es para él';
  end if;
  res := array_append(res, 'en la app: no ve la de «Todos» fuera de turno, sí la suya; rechazar igual');

  -- La administración ve la lista con el rol de cada uno.
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', marcela, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select * into r from public.quienes_contestan_en_la_vivienda(u102) q where q.usuario_id = prof;
  if r.rol is distinct from 'profesional_permanente' then
    raise exception 'FALLA 8: el profesional sale con rol %', r.rol;
  end if;
  select * into r from public.quienes_contestan_en_la_vivienda(u102) q where q.usuario_id = sofia;
  if r.rol is distinct from 'propietario' then
    raise exception 'FALLA 8b: la propietaria sale con rol %', r.rol;
  end if;
  -- Con persona elegida, «se puede» mira solo a esa persona.
  if not public.se_puede_llamar_por_la_app('vivienda', edificio, u102, null, prof) then
    raise exception 'FALLA 9: elegido él solo, «se puede» dice que no';
  end if;
  res := array_append(res, 'lista con rol (profesional_permanente, propietario); «se puede» con persona elegida');

  -- Y una vecina no la puede pedir.
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', sofia, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform * from public.quienes_contestan_en_la_vivienda(u102);
    raise exception 'FALLA 10: una vecina pide la lista';
  exception when others then
    if sqlerrm not like '%Solo la administración%' then raise; end if;
  end;
  res := array_append(res, 'una vecina no puede pedir la lista');

  -- Desde su vivienda no pregunta por una persona de otra vivienda.
  -- Sofía, desde su 102, por Guillermo en su 101 (es su propietario).
  if public.se_puede_llamar_por_la_app('vivienda', edificio,
       '44444444-4444-4444-4444-444444444441', u102, prof) then
    raise exception 'FALLA 11: desde una vivienda pregunta por una persona de otra';
  end if;
  res := array_append(res, 'desde una vivienda no se pregunta por otra persona');

  raise exception 'TODO OK (se deshace): %', array_to_string(res, ' | ');
end;
$$;
