-- ============================================================================
-- Prueba en transaccion deshecha de las migraciones 20261210100000, 20261210110000
-- y 20261210120000
-- ============================================================================
-- Se pega DESPUES del texto de las migraciones que aun no estan aplicadas (con
-- todas aplicadas se manda sola: lo que prueba es lo que hay en la base) y se
-- manda en una sola
-- consulta (API de administracion de Supabase). Termina SIEMPRE con una
-- excepcion: si todo va bien dice «TODO OK (se deshace)» y la excepcion deshace
-- las migraciones y todo lo que la prueba escribio. No queda nada.
--
-- Monta dentro de la transaccion un edificio propio con tres torres y tres
-- garitas, y usa las cuentas de prueba (guardia, admin2, admin) solo como
-- identidades: no se toca una sola fila de un edificio real.
--
-- Cada caso negativo lleva su control positivo al lado: que el guardia no vea
-- lo de la torre 3 no prueba nada si tampoco ve lo de la torre 1.
do $$
declare
  guardia uuid := (select id from auth.users where email = 'guardia@veciyo.test');
  admin_propio uuid := (select id from auth.users where email = 'admin2@veciyo.test');
  admin_ajeno uuid := (select id from auth.users where email = 'admin@veciyo.test');
  c uuid := gen_random_uuid();
  t1 uuid := gen_random_uuid();
  t2 uuid := gen_random_uuid();
  t3 uuid := gen_random_uuid();
  t4 uuid := gen_random_uuid();
  u1 uuid := gen_random_uuid();
  u2 uuid := gen_random_uuid();
  u3 uuid := gen_random_uuid();
  u0 uuid := gen_random_uuid();
  ga uuid := gen_random_uuid();
  gb uuid := gen_random_uuid();
  gc uuid := gen_random_uuid();
  nivel_libre uuid := gen_random_uuid();
  nivel_t2 uuid := gen_random_uuid();
  mem_guardia uuid;
  v1 uuid; v2 uuid; v3 uuid;
  h1 uuid; h3 uuid;
  p1 uuid; p3 uuid;
  conv1 uuid; conv3 uuid;
  e1 uuid := gen_random_uuid();
  e3 uuid := gen_random_uuid();
  e0 uuid := gen_random_uuid();
  e_n1 uuid := gen_random_uuid();
  e_n2 uuid := gen_random_uuid();
  nivel_a uuid := gen_random_uuid();
  nivel_b uuid := gen_random_uuid();
  hoy date;
  n int;
  res text[] := '{}';
  gviej uuid;
begin
  -- -------------------------------------------------------------------------
  -- 0. Los enlaces que dejo la migracion en los edificios REALES
  -- -------------------------------------------------------------------------
  select count(*) into n
    from public.porteria p
   where p.deleted_at is null and p.tipo <> 'garita_torre'
     and (select count(*) from public.torre_porteria tp where tp.porteria_id = p.id)
         <> (select count(*) from public.torre t where t.condominio_id = p.condominio_id and t.deleted_at is null);
  if n <> 0 then raise exception 'FALLA 0a: % garitas principal/vehicular no quedaron enlazadas a todas las torres', n; end if;

  select count(*) into n
    from public.porteria p
   where p.deleted_at is null and p.tipo = 'garita_torre'
     and exists (select 1 from public.torre t where t.id = p.torre_id and t.deleted_at is null)
     and (select count(*) from public.torre_porteria tp where tp.porteria_id = p.id) <> 1;
  if n <> 0 then raise exception 'FALLA 0b: % garitas de torre no quedaron enlazadas a su sola torre', n; end if;

  select count(*) into n
    from public.nivel_estacionamiento v
   where (select count(*) from public.nivel_torre nt where nt.nivel_id = v.id)
         <> case when v.torre_id is null
                 then (select count(*) from public.torre t where t.condominio_id = v.condominio_id and t.deleted_at is null)
                 else 1 end;
  if n <> 0 then raise exception 'FALLA 0c: % niveles no quedaron enlazados como estaban', n; end if;

  select count(*) into n from public.torre_porteria tp join public.porteria p on p.id = tp.porteria_id and p.condominio_id <> tp.condominio_id;
  if n <> 0 then raise exception 'FALLA 0d: enlace entre edificios distintos'; end if;
  res := array_append(res, 'datos iniciales: principal y vehicular a todas, garita de torre a la suya, niveles como estaban'::text);

  -- -------------------------------------------------------------------------
  -- 1. Un edificio de prueba
  -- -------------------------------------------------------------------------
  insert into public.condominio (id, nombre, direccion, pais, moneda, zona_horaria)
  values (c, 'tx Cuadra', 'Calle Prueba 1', 'CO', 'COP', 'America/Bogota');
  hoy := public.hoy_en_el_edificio(c);
  insert into public.torre (id, condominio_id, numero, nombre) values
    (t1, c, 1, 'T1'), (t2, c, 2, 'T2'), (t3, c, 3, 'T3'), (t4, c, 4, 'T4');
  insert into public.unidad (id, condominio_id, torre_id, codigo, piso, estado) values
    (u1, c, t1, '101', 1, 'aceptado'),
    (u2, c, t2, '201', 1, 'aceptado'),
    (u3, c, t3, '301', 1, 'aceptado'),
    (u0, c, t1, '001', 0, 'aceptado');
  res := array_append(res, 'piso 0 se acepta'::text);

  begin
    insert into public.unidad (condominio_id, torre_id, codigo, piso, estado) values (c, t1, 'S-1', -1, 'aceptado');
    raise exception 'FALLA 1a: se acepto un departamento en el piso -1';
  exception when check_violation then null;
  end;
  res := array_append(res, 'piso -1 se rechaza'::text);

  insert into public.porteria (id, condominio_id, nombre, tipo) values
    (ga, c, 'Garita A', 'entrada_principal'),
    (gb, c, 'Garita B', 'acceso_vehicular'),
    (gc, c, 'Garita C', 'entrada_principal');
  insert into public.torre_porteria (condominio_id, torre_id, porteria_id) values
    (c, t1, ga), (c, t2, ga), (c, t3, gb);

  insert into public.membresia_condominio (condominio_id, usuario_id, rol, activo, porteria_id, permisos)
  values (c, guardia, 'guardia', true, ga, '{"chat": true}'::jsonb)
  returning id into mem_guardia;
  insert into public.membresia_condominio (condominio_id, usuario_id, rol, activo)
  values (c, admin_propio, 'administrador', true);

  insert into public.visita (condominio_id, unidad_id, tipo, estado, fecha_desde, fecha_hasta, registrada_por)
  values (c, u1, 'amigos', 'programada', hoy, hoy, admin_propio) returning id into v1;
  insert into public.visita (condominio_id, unidad_id, tipo, estado, fecha_desde, fecha_hasta, registrada_por)
  values (c, u3, 'amigos', 'programada', hoy, hoy, admin_propio) returning id into v2;
  insert into public.visita (condominio_id, unidad_id, tipo, estado, fecha_desde, fecha_hasta, registrada_por, para_administracion)
  values (c, null, 'temporal', 'programada', hoy, hoy, admin_propio, true) returning id into v3;
  insert into public.invitado (visita_id, nombre, orden) values (v1, 'tx invitado 1', 0), (v2, 'tx invitado 3', 0);
  update public.visita set codigo_acceso = 'TXCODIGO1', hora_estimada_llegada = '10:00' where id = v1;
  update public.visita set codigo_acceso = 'TXCODIGO3', hora_estimada_llegada = '10:00' where id = v2;
  insert into public.suscripcion_renta_corta (unidad_id, estado, iniciada_en, rnt)
  values (u1, 'activa', hoy, 'RNT-TX'), (u3, 'activa', hoy, 'RNT-TX');
  insert into public.visita (condominio_id, unidad_id, tipo, estado, fecha_desde, fecha_hasta, registrada_por)
  values (c, u1, 'huesped_temporal', 'programada', hoy + 5, hoy + 7, admin_propio) returning id into h1;
  insert into public.visita (condominio_id, unidad_id, tipo, estado, fecha_desde, fecha_hasta, registrada_por)
  values (c, u3, 'huesped_temporal', 'programada', hoy + 5, hoy + 7, admin_propio) returning id into h3;

  insert into public.correspondencia (condominio_id, unidad_id) values (c, u1) returning id into p1;
  insert into public.correspondencia (condominio_id, unidad_id) values (c, u3) returning id into p3;

  insert into public.conversacion (condominio_id, tipo, area, unidad_id) values (c, 'area', 'seguridad', u1) returning id into conv1;
  insert into public.conversacion (condominio_id, tipo, area, unidad_id) values (c, 'area', 'seguridad', u3) returning id into conv3;

  insert into public.estacionamiento (id, condominio_id, torre_id, codigo, tipo) values
    (e1, c, t1, 'tx-E1', 'visitante'), (e3, c, t3, 'tx-E3', 'visitante'), (e0, c, null, 'tx-E0', 'visitante');
  -- Cupos sin torre dentro de un sotano: uno de la torre 1 y otro de la 3.
  insert into public.nivel_estacionamiento (id, condominio_id, nombre, nomenclatura) values
    (nivel_a, c, 'Sotano de T1', 'NA'), (nivel_b, c, 'Sotano de T3', 'NB');
  insert into public.nivel_torre (condominio_id, nivel_id, torre_id) values (c, nivel_a, t1), (c, nivel_b, t3);
  insert into public.estacionamiento (id, condominio_id, nivel_id, codigo, tipo) values
    (e_n1, c, nivel_a, 'tx-EN1', 'visitante'), (e_n2, c, nivel_b, 'tx-EN2', 'visitante');

  -- -------------------------------------------------------------------------
  -- 2. Guardia con la garita A (atiende T1 y T2)
  -- -------------------------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', guardia, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.visita where id in (v1, v2, v3);
  if n <> 2 then raise exception 'FALLA 2a: el guardia de la garita A ve % de las 3 visitas (esperaba 2)', n; end if;
  if not exists (select 1 from public.visita where id = v1) then raise exception 'FALLA 2b: no ve la visita de su torre'; end if;
  if not exists (select 1 from public.visita where id = v3) then raise exception 'FALLA 2c: no ve la visita sin vivienda'; end if;
  if exists (select 1 from public.visita where id = v2) then raise exception 'FALLA 2d: ve la visita de la torre 3'; end if;
  res := array_append(res, 'visitas: ve la de su torre y la de la administracion, no la de la torre 3'::text);

  select count(*) into n from public.invitado where visita_id in (v1, v2);
  if n <> 1 then raise exception 'FALLA 2e: ve % invitados (esperaba 1)', n; end if;
  res := array_append(res, 'lo que cuelga de la visita sigue a la visita'::text);

  if not public.puede_ver_visita(v1) or public.puede_ver_visita(v2) then
    raise exception 'FALLA 2f: puede_ver_visita no distingue las torres';
  end if;

  select count(*) into n from public.correspondencia where id in (p1, p3);
  if n <> 1 or not exists (select 1 from public.correspondencia where id = p1) then
    raise exception 'FALLA 2g: paquetes visibles: % (esperaba solo el de la torre 1)', n;
  end if;
  begin
    insert into public.correspondencia (condominio_id, unidad_id) values (c, u3);
    raise exception 'FALLA 2h: registro un paquete de la torre 3';
  exception when insufficient_privilege then null;
  end;
  insert into public.correspondencia (condominio_id, unidad_id) values (c, u1);
  res := array_append(res, 'paquetes: ve y registra los de su torre, no los de la torre 3'::text);

  begin
    insert into public.visita (condominio_id, unidad_id, tipo, estado, fecha_desde, fecha_hasta, registrada_por)
    values (c, u3, 'amigos', 'programada', hoy, hoy, guardia);
    raise exception 'FALLA 2i: registro una visita para la torre 3';
  exception when insufficient_privilege then null;
  end;
  insert into public.visita (condominio_id, unidad_id, tipo, estado, fecha_desde, fecha_hasta, registrada_por)
  values (c, u2, 'amigos', 'programada', hoy, hoy, guardia);
  res := array_append(res, 'registrar visita: la torre 2 (de su garita) si, la 3 no'::text);

  update public.visita set anotaciones_ingreso = 'tx' where id = v2;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA 2j: modifico una visita de la torre 3'; end if;
  delete from public.visita where id = v2;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA 2k: borro una visita de la torre 3'; end if;
  update public.visita set anotaciones_ingreso = 'tx' where id = v1;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALLA 2l: no pudo modificar la visita de su torre'; end if;
  res := array_append(res, 'modificar y borrar: solo la de su torre'::text);

  select count(*) into n from public.conversacion where id in (conv1, conv3);
  if n <> 1 or not exists (select 1 from public.conversacion where id = conv1) then
    raise exception 'FALLA 2m: chats de seguridad visibles: % (esperaba solo el de la torre 1)', n;
  end if;
  res := array_append(res, 'chat de seguridad: el de su torre, no el de la torre 3'::text);

  -- Parking
  insert into public.asignacion_estacionamiento (estacionamiento_id, visita_id) values (e1, v1);
  begin
    insert into public.asignacion_estacionamiento (estacionamiento_id, visita_id) values (e3, v1);
    raise exception 'FALLA 2n: asigno el cupo de una torre que su garita no atiende';
  exception when insufficient_privilege then null;
  end;
  insert into public.asignacion_estacionamiento (estacionamiento_id, visita_id) values (e0, v1);
  insert into public.asignacion_estacionamiento (estacionamiento_id, visita_id) values (e_n1, v1);
  begin
    insert into public.asignacion_estacionamiento (estacionamiento_id, visita_id) values (e_n2, v1);
    raise exception 'FALLA 2n2: asigno un cupo sin torre de un sotano que solo usa la torre 3';
  exception when insufficient_privilege then null;
  end;
  res := array_append(res, 'cupos: el de su torre, el compartido y el de un sotano de su torre si; el de la torre 3 y el de un sotano de la torre 3 no'::text);

  -- Las funciones que sacaban visitas por otro camino
  if public.estancia_por_codigo('TXCODIGO1') is distinct from v1 then
    raise exception 'FALLA 2r: no encuentra por codigo la estancia de su torre';
  end if;
  if public.estancia_por_codigo('TXCODIGO3') is not null then
    raise exception 'FALLA 2s: encuentra por codigo la estancia de la torre 3';
  end if;
  select coalesce(sum(personas), 0) into n from public.trafico_de_porteria(c, hoy);
  if n <> 1 then raise exception 'FALLA 2t: el trafico cuenta % personas (esperaba 1, las de su torre)', n; end if;
  select count(*) into n from public.visitas_de_amigos_en(u1, hoy, hoy + 1);
  if n <> 1 then raise exception 'FALLA 2u: no ve las visitas de amigos de su torre (%)', n; end if;
  select count(*) into n from public.visitas_de_amigos_en(u3, hoy, hoy + 1);
  if n <> 0 then raise exception 'FALLA 2v: ve % visitas de amigos de la torre 3', n; end if;
  perform public.historial_de_la_estancia(h1);
  begin
    perform public.historial_de_la_estancia(h3);
    raise exception 'FALLA 2w: lee el historial de una estancia de la torre 3';
  exception when insufficient_privilege then null;
  end;
  select count(*) into n from public.nombres_de_correspondencia(array[p1, p3]);
  if n <> 1 then raise exception 'FALLA 2x: nombres_de_correspondencia da % filas (esperaba 1)', n; end if;
  res := array_append(res, 'codigo de estancia, trafico, visitas de amigos, historial y nombres de paquetes: solo lo de su torre'::text);

  select count(*) into n from public.ambito_de_mi_garita(c);
  if n <> 2 then raise exception 'FALLA 2o: ambito_de_mi_garita da % torres (esperaba 2)', n; end if;
  select count(*) into n from public.torre_porteria where condominio_id = c;
  if n <> 3 then raise exception 'FALLA 2p: el guardia no lee los enlaces de su edificio (%)', n; end if;
  begin
    insert into public.torre_porteria (condominio_id, torre_id, porteria_id) values (c, t3, ga);
    raise exception 'FALLA 2q: un guardia enlazo una torre';
  exception when insufficient_privilege then null;
  end;
  res := array_append(res, 'ambito_de_mi_garita da sus 2 torres; lee los enlaces pero no los escribe'::text);
  reset role;

  -- -------------------------------------------------------------------------
  -- 3. Cambia la garita del mismo guardia: B (atiende T3)
  -- -------------------------------------------------------------------------
  update public.membresia_condominio set porteria_id = gb where id = mem_guardia;
  perform set_config('request.jwt.claims', json_build_object('sub', guardia, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not exists (select 1 from public.visita where id = v2) or exists (select 1 from public.visita where id = v1) then
    raise exception 'FALLA 3a: con la garita B tendria que ver la visita de la torre 3 y no la de la torre 1';
  end if;
  if not exists (select 1 from public.correspondencia where id = p3) or exists (select 1 from public.correspondencia where id = p1) then
    raise exception 'FALLA 3b: paquetes con la garita B';
  end if;
  res := array_append(res, 'garita B: ve la torre 3 y no la 1 (lo mismo al reves)'::text);
  reset role;

  -- -------------------------------------------------------------------------
  -- 4. Sin garita, o con una garita que no atiende nada: ve todo, como hoy
  -- -------------------------------------------------------------------------
  update public.membresia_condominio set porteria_id = null where id = mem_guardia;
  perform set_config('request.jwt.claims', json_build_object('sub', guardia, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.visita where id in (v1, v2, v3);
  if n <> 3 then raise exception 'FALLA 4a: guardia sin garita ve % de 3 visitas', n; end if;
  select count(*) into n from public.ambito_de_mi_garita(c);
  if n <> 0 then raise exception 'FALLA 4b: ambito sin garita da % filas', n; end if;
  reset role;

  update public.membresia_condominio set porteria_id = gc where id = mem_guardia;
  perform set_config('request.jwt.claims', json_build_object('sub', guardia, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.visita where id in (v1, v2, v3);
  if n <> 3 then raise exception 'FALLA 4c: garita sin torres acota (% de 3 visitas)', n; end if;
  reset role;
  res := array_append(res, 'sin garita, o con una garita sin torres: ve todo el edificio'::text);

  -- Una garita dada de baja deja de acotar y suelta sus enlaces
  update public.membresia_condominio set porteria_id = ga where id = mem_guardia;
  update public.porteria set deleted_at = now() where id = ga;
  select count(*) into n from public.torre_porteria where porteria_id = ga;
  if n <> 0 then raise exception 'FALLA 4d: la garita dada de baja conserva % enlaces', n; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', guardia, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.visita where id in (v1, v2, v3);
  if n <> 3 then raise exception 'FALLA 4e: guardia con garita dada de baja ve % de 3 visitas', n; end if;
  reset role;
  res := array_append(res, 'garita dada de baja: suelta sus enlaces y deja de acotar'::text);
  update public.porteria set deleted_at = null where id = ga;
  insert into public.torre_porteria (condominio_id, torre_id, porteria_id) values (c, t1, ga), (c, t2, ga);

  -- -------------------------------------------------------------------------
  -- 5. Quien administra no queda acotado por tener garita
  -- -------------------------------------------------------------------------
  insert into public.membresia_condominio (condominio_id, usuario_id, rol, activo, porteria_id)
  values (c, admin_ajeno, 'guardia', true, ga);
  insert into public.membresia_condominio (condominio_id, usuario_id, rol, activo)
  values (c, admin_ajeno, 'administrador', true);
  perform set_config('request.jwt.claims', json_build_object('sub', admin_ajeno, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.visita where id in (v1, v2, v3);
  if n <> 3 then raise exception 'FALLA 5a: guardia que ademas administra ve % de 3 visitas', n; end if;
  update public.visita set anotaciones_ingreso = 'tx admin' where id = v2;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALLA 5a2: el guardia que ademas administra no pudo tocar la visita de la torre 3'; end if;
  insert into public.asignacion_estacionamiento (estacionamiento_id, visita_id) values (e3, v2);
  reset role;
  res := array_append(res, 'guardia que ademas administra: ve todo, modifica y asigna cupos de cualquier torre'::text);

  perform set_config('request.jwt.claims', json_build_object('sub', admin_propio, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.visita where id in (v1, v2, v3);
  if n <> 3 then raise exception 'FALLA 5b: la administracion ve % de 3 visitas', n; end if;
  select count(*) into n from public.torre_porteria where condominio_id = c;
  if n <> 3 then raise exception 'FALLA 5c: la administracion lee % enlaces', n; end if;
  insert into public.torre_porteria (condominio_id, torre_id, porteria_id) values (c, t4, ga);
  insert into public.nivel_estacionamiento (id, condominio_id, nombre, nomenclatura) values (nivel_libre, c, 'Sotano compartido', 'SC');
  insert into public.nivel_torre (condominio_id, nivel_id, torre_id) values (c, nivel_libre, t1), (c, nivel_libre, t2);
  reset role;
  res := array_append(res, 'administracion: ve todo y enlaza garitas y niveles'::text);

  -- Y alguien de OTRO edificio no ve nada de esto
  perform set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'vecino@veciyo.test'), 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.torre_porteria where condominio_id = c;
  if n <> 0 then raise exception 'FALLA 5d: alguien ajeno al edificio lee % enlaces de garita', n; end if;
  select count(*) into n from public.nivel_torre where condominio_id = c;
  if n <> 0 then raise exception 'FALLA 5e: alguien ajeno al edificio lee % enlaces de nivel', n; end if;
  begin
    insert into public.torre_porteria (condominio_id, torre_id, porteria_id) values (c, t3, ga);
    raise exception 'FALLA 5f: alguien ajeno enlazo una garita';
  exception when insufficient_privilege then null;
  end;
  reset role;
  res := array_append(res, 'otro edificio: no lee ni escribe los enlaces'::text);
  delete from public.torre_porteria where torre_id = t4;

  -- -------------------------------------------------------------------------
  -- 6. Estacionamiento coherente con el nivel
  -- -------------------------------------------------------------------------
  insert into public.nivel_estacionamiento (id, condominio_id, nombre, nomenclatura) values (nivel_t2, c, 'Sotano de T2', 'S2');
  insert into public.nivel_torre (condominio_id, nivel_id, torre_id) values (c, nivel_t2, t2);
  begin
    insert into public.estacionamiento (condominio_id, torre_id, nivel_id, codigo, tipo) values (c, t1, nivel_t2, 'tx-X', 'visitante');
    raise exception 'FALLA 6a: un estacionamiento de T1 entro en un nivel de T2';
  exception when check_violation then null;
  end;
  insert into public.estacionamiento (condominio_id, torre_id, nivel_id, codigo, tipo) values (c, t2, nivel_t2, 'tx-OK', 'visitante');
  insert into public.estacionamiento (condominio_id, torre_id, nivel_id, codigo, tipo) values (c, t1, nivel_libre, 'tx-OK2', 'visitante');
  insert into public.nivel_estacionamiento (condominio_id, nombre, nomenclatura) values (c, 'Sin enlaces', 'SE');
  insert into public.estacionamiento (condominio_id, torre_id, nivel_id, codigo, tipo)
  values (c, t1, (select id from public.nivel_estacionamiento where condominio_id = c and nomenclatura = 'SE'), 'tx-OK3', 'visitante');
  res := array_append(res, 'estacionamiento: rechaza la torre que no usa el nivel; acepta la que si, el nivel compartido y el nivel aun sin enlaces'::text);

  -- -------------------------------------------------------------------------
  -- 7. Compatibilidad con las apps ya instaladas y bajas
  -- -------------------------------------------------------------------------
  insert into public.porteria (id, condominio_id, nombre, tipo, torre_id) values (gen_random_uuid(), c, 'Garita vieja', 'garita_torre', t3)
  returning id into gviej;
  if not exists (select 1 from public.torre_porteria where porteria_id = gviej and torre_id = t3) then
    raise exception 'FALLA 7a: la garita creada por una app vieja no copio su torre al enlace';
  end if;
  insert into public.nivel_estacionamiento (condominio_id, nombre, nomenclatura, torre_id) values (c, 'Nivel viejo', 'NV', t3);
  if not exists (select 1 from public.nivel_torre nt join public.nivel_estacionamiento n on n.id = nt.nivel_id
                  where n.nomenclatura = 'NV' and n.condominio_id = c and nt.torre_id = t3) then
    raise exception 'FALLA 7b: el nivel creado por una app vieja no copio su torre al enlace';
  end if;
  res := array_append(res, 'una app vieja que escribe torre_id deja el enlace nuevo'::text);

  insert into public.torre_porteria (condominio_id, torre_id, porteria_id) values (c, t4, ga);
  insert into public.nivel_torre (condominio_id, nivel_id, torre_id) values (c, nivel_libre, t4);
  update public.torre set deleted_at = now() where id = t4;
  select count(*) into n from public.torre_porteria where torre_id = t4;
  if n <> 0 then raise exception 'FALLA 7c: la torre dada de baja conserva % enlaces de garita', n; end if;
  select count(*) into n from public.nivel_torre where torre_id = t4;
  if n <> 0 then raise exception 'FALLA 7d: la torre dada de baja conserva % enlaces de nivel', n; end if;
  res := array_append(res, 'torre dada de baja: suelta sus enlaces de garita y de nivel'::text);

  -- -------------------------------------------------------------------------
  -- 8. Las dos defensas por separado
  -- -------------------------------------------------------------------------
  -- Modificar o borrar una fila exige antes poder LEERLA, asi que mientras la
  -- politica de lectura cierra el paso, la de escritura no se ejercita. Se abre
  -- la lectura de par en par --esto va al final y se deshace-- para comprobar
  -- que la de escritura aguanta sola.
  alter policy visita_lectura on public.visita using (true);
  alter policy correspondencia_lectura on public.correspondencia using (true);
  update public.membresia_condominio set porteria_id = ga where id = mem_guardia;
  perform set_config('request.jwt.claims', json_build_object('sub', guardia, 'role', 'authenticated')::text, true);
  set local role authenticated;
  if not exists (select 1 from public.visita where id = v2) then
    raise exception 'FALLA 8a: la lectura abierta no abrio nada: la prueba no mide lo que dice';
  end if;
  update public.visita set anotaciones_ingreso = 'tx' where id = v2;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA 8b: la politica de cambio de visitas deja tocar la de la torre 3'; end if;
  delete from public.visita where id = v2;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA 8c: la politica de baja de visitas deja borrar la de la torre 3'; end if;
  update public.visita set anotaciones_ingreso = 'tx' where id = v1;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALLA 8d: ya no puede tocar la visita de su torre'; end if;
  update public.correspondencia set descripcion = 'tx' where id = p3;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA 8e: la politica de cambio de paquetes deja tocar el de la torre 3'; end if;
  delete from public.correspondencia where id = p3;
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'FALLA 8f: la politica de baja de paquetes deja borrar el de la torre 3'; end if;
  update public.correspondencia set descripcion = 'tx' where id = p1;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'FALLA 8g: ya no puede tocar el paquete de su torre'; end if;
  reset role;
  res := array_append(res, 'con la lectura abierta, cambio y baja siguen cerrando la torre 3 (visitas y paquetes)'::text);

  raise exception 'TODO OK (se deshace): %', array_to_string(res, ' | ');
end;
$$;
