-- ============================================================================
-- Prueba en transaccion deshecha de 20261222110000_eliminar_viviendas_en_bloque
-- ============================================================================
-- Se pega DESPUES del texto de la migracion si aun no esta aplicada (aplicada,
-- se manda sola) y se manda en una sola consulta. Termina SIEMPRE con una
-- excepcion: si todo va bien dice «TODO OK (se deshace)» y la excepcion deshace
-- la migracion y lo que la prueba escribio. No queda nada.
--
-- Usa la cuenta multirol (administra los edificios de prueba Arce y Roble) y a
-- la vecina de la 102 (no administra ninguno) solo como identidades. Siembra
-- en Arce una torre con cuatro viviendas:
--   A  nunca tuvo nada                 -> se borra y su número queda libre
--   B  tuvo un residente (ya inactivo) -> se oculta
--   C  tiene un residente activo       -> no se toca
--   D  ya estaba oculta                -> no se toca
do $$
declare
  multirol uuid := (select id from auth.users where email = 'multirol@veciyo.test');
  vecina uuid := (select id from auth.users where email = 'vecino@veciyo.test');
  arce uuid;
  roble uuid;
  torre_arce uuid;
  torre_roble uuid;
  a uuid; b uuid; c uuid; d uuid; ajena uuid;
  r jsonb;
  n int;
  fallo text;
begin
  select cd.id into arce from public.condominio cd
    join public.membresia_condominio m on m.condominio_id = cd.id
   where m.usuario_id = multirol and m.rol = 'administrador' and m.activo and cd.nombre ilike '%Arce%';
  select cd.id into roble from public.condominio cd
    join public.membresia_condominio m on m.condominio_id = cd.id
   where m.usuario_id = multirol and m.rol = 'administrador' and m.activo and cd.nombre ilike '%Roble%';
  if multirol is null or vecina is null or arce is null or roble is null then
    raise exception 'Faltan las cuentas o los edificios de prueba';
  end if;

  insert into public.torre (condominio_id, numero, nombre)
    values (arce, 9001, '[prueba] bloque') returning id into torre_arce;
  insert into public.torre (condominio_id, numero, nombre)
    values (roble, 9001, '[prueba] bloque') returning id into torre_roble;
  insert into public.unidad (condominio_id, torre_id, codigo, piso) values (arce, torre_arce, 'PB-A', 1) returning id into a;
  insert into public.unidad (condominio_id, torre_id, codigo, piso) values (arce, torre_arce, 'PB-B', 1) returning id into b;
  insert into public.unidad (condominio_id, torre_id, codigo, piso) values (arce, torre_arce, 'PB-C', 1) returning id into c;
  insert into public.unidad (condominio_id, torre_id, codigo, piso, deleted_at) values (arce, torre_arce, 'PB-D', 1, now()) returning id into d;
  insert into public.unidad (condominio_id, torre_id, codigo, piso) values (roble, torre_roble, 'PB-R', 1) returning id into ajena;

  perform set_config('veciyo.alta_por_invitacion', 'on', true);
  insert into public.membresia_unidad (unidad_id, usuario_id, nombre, rol, activo)
    values (b, vecina, '[prueba] antes', 'residente', false);
  insert into public.membresia_unidad (unidad_id, usuario_id, nombre, rol, activo)
    values (c, vecina, '[prueba] ahora', 'residente', true);
  perform set_config('veciyo.alta_por_invitacion', 'off', true);

  -- 1. La vecina no administra Arce: rechazado.
  perform set_config('request.jwt.claims', json_build_object('sub', vecina, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.eliminar_viviendas(array[a]);
    raise exception 'FALLO 1: la vecina pudo eliminar';
  exception when insufficient_privilege then null;
  end;
  reset role;

  -- 2. Mezclar edificios: rechazado, aunque los administre los dos.
  perform set_config('request.jwt.claims', json_build_object('sub', multirol, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.eliminar_viviendas(array[a, ajena]);
    raise exception 'FALLO 2: mezcló edificios';
  exception when invalid_parameter_value then null;
  end;

  -- 3. Vacío: rechazado.
  begin
    perform public.eliminar_viviendas('{}');
    raise exception 'FALLO 3: aceptó una lista vacía';
  exception when invalid_parameter_value then null;
  end;

  -- 4. El caso de verdad.
  r := public.eliminar_viviendas(array[a, b, c, d]);
  reset role;

  if (r->>'borradas')::int <> 1 or (r->>'ocultas')::int <> 1 or r->'con_residentes' <> '["PB-C"]'::jsonb then
    raise exception 'FALLO 4: respuesta %', r;
  end if;
  if exists (select 1 from public.unidad where id = a) then raise exception 'FALLO 5: A sigue en la base'; end if;
  if (select deleted_at from public.unidad where id = b) is null then raise exception 'FALLO 6: B no se ocultó'; end if;
  if (select deleted_at from public.unidad where id = c) is not null then raise exception 'FALLO 7: C se tocó'; end if;
  if not exists (select 1 from public.unidad where id = d) then raise exception 'FALLO 8: D se borró'; end if;
  if (select activo from public.membresia_unidad where unidad_id = c) is not true then raise exception 'FALLO 9: el residente de C perdió su lugar'; end if;

  -- 5. El número de A quedó libre.
  insert into public.unidad (condominio_id, torre_id, codigo, piso) values (arce, torre_arce, 'PB-A', 1);
  select count(*) into n from public.unidad where condominio_id = arce and codigo = 'PB-A';
  if n <> 1 then raise exception 'FALLO 10: PB-A no se pudo volver a crear'; end if;

  -- 6. La torre todavía tiene a C: no se puede eliminar.
  begin
    update public.torre set deleted_at = now() where id = torre_arce;
    raise exception 'FALLO 11: se eliminó una torre con viviendas';
  exception when check_violation then null;
  end;

  -- 7. anon no puede llamarla.
  set local role anon;
  begin
    perform public.eliminar_viviendas(array[c]);
    raise exception 'FALLO 12: anon pudo llamarla';
  exception when insufficient_privilege then null;
  end;
  reset role;

  raise exception 'TODO OK (se deshace)';
exception when others then
  get stacked diagnostics fallo = message_text;
  raise exception '%', fallo;
end $$;
