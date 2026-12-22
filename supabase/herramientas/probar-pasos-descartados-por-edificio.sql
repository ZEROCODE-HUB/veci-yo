-- ============================================================================
-- Prueba en transaccion deshecha de 20261222100000_pasos_descartados_por_edificio
-- ============================================================================
-- Se pega DESPUES del texto de la migracion si aun no esta aplicada (aplicada,
-- se manda sola) y se manda en una sola consulta. Termina SIEMPRE con una
-- excepcion: si todo va bien dice «TODO OK (se deshace)» y la excepcion deshace
-- la migracion y lo que la prueba escribio. No queda nada.
--
-- Usa la cuenta multirol (administra dos edificios de prueba) y la vecina de
-- la 102 solo como identidades.
do $$
declare
  multirol uuid := (select id from auth.users where email = 'multirol@veciyo.test');
  vecina uuid := (select id from auth.users where email = 'vecino@veciyo.test');
  arce uuid;
  roble uuid;
  ajeno uuid := '11111111-1111-1111-1111-111111111111';
  n int;
  res text[] := '{}';
begin
  select c.id into arce from public.condominio c
    join public.membresia_condominio m on m.condominio_id = c.id
   where m.usuario_id = multirol and m.rol = 'administrador' and m.activo and c.nombre ilike '%Arce%';
  select c.id into roble from public.condominio c
    join public.membresia_condominio m on m.condominio_id = c.id
   where m.usuario_id = multirol and m.rol = 'administrador' and m.activo and c.nombre ilike '%Roble%';
  if multirol is null or vecina is null or arce is null or roble is null then
    raise exception 'Faltan las cuentas o los edificios de prueba';
  end if;
  if public.es_vecino_del_condominio(multirol, ajeno) then
    raise exception 'La cuenta multirol pertenece a Las Barranqueras: elegir otro edificio ajeno';
  end if;

  perform set_config('request.jwt.claims', json_build_object('sub', multirol, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- 1. Lo quita en Arce y sigue en Roble.
  insert into public.paso_descartado (paso, condominio_id) values ('prueba_paso', arce);
  select count(*) into n from public.paso_descartado where paso = 'prueba_paso' and condominio_id = arce;
  res := res || format('arce=%s', n);
  if n <> 1 then raise exception 'No guardó el paso en Arce'; end if;
  select count(*) into n from public.paso_descartado where paso = 'prueba_paso' and condominio_id = roble;
  if n <> 0 then raise exception 'El paso quitado en Arce aparece en Roble'; end if;

  -- 2. El mismo paso se puede quitar en el otro edificio (antes chocaba).
  insert into public.paso_descartado (paso, condominio_id) values ('prueba_paso', roble);
  select count(*) into n from public.paso_descartado where paso = 'prueba_paso';
  if n <> 2 then raise exception 'No se pudo quitar el mismo paso en dos edificios (%)', n; end if;

  -- 3. Dos veces en el mismo edificio, no.
  begin
    insert into public.paso_descartado (paso, condominio_id) values ('prueba_paso', arce);
    raise exception 'Dejó repetir el paso en el mismo edificio';
  exception when unique_violation then res := res || 'repetido=rechazado'::text;
  end;

  -- 4. En un edificio al que no pertenece, no.
  begin
    insert into public.paso_descartado (paso, condominio_id) values ('prueba_otro', ajeno);
    raise exception 'Dejó quitar un paso en un edificio ajeno';
  exception when insufficient_privilege then res := res || 'ajeno=rechazado'::text;
  end;

  -- 5. Sin edificio, no.
  begin
    insert into public.paso_descartado (paso) values ('prueba_otro');
    raise exception 'Dejó quitar un paso sin edificio';
  exception when insufficient_privilege then res := res || 'sin_edificio=rechazado'::text;
  end;

  -- 6. A nombre de otro, no.
  begin
    insert into public.paso_descartado (paso, condominio_id, usuario_id) values ('prueba_otro', arce, vecina);
    raise exception 'Dejó escribir a nombre de otra persona';
  exception when insufficient_privilege then res := res || 'otro=rechazado'::text;
  end;

  reset role;

  -- 7. La vecina no ve lo de la administradora (y sí lo suyo).
  perform set_config('request.jwt.claims', json_build_object('sub', vecina, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.paso_descartado where paso = 'prueba_paso';
  if n <> 0 then raise exception 'La vecina ve los pasos de otra persona'; end if;
  insert into public.paso_descartado (paso, condominio_id) values ('prueba_vecina', ajeno);
  select count(*) into n from public.paso_descartado where paso = 'prueba_vecina';
  if n <> 1 then raise exception 'La vecina no ve lo suyo'; end if;
  reset role;

  -- 8. Las filas de antes siguen ahí, sin edificio.
  select count(*) into n from public.paso_descartado where condominio_id is null and paso not like 'prueba%';
  res := res || format('viejas_sin_edificio=%s', n);

  perform set_config('request.jwt.claims', '', true);
  raise exception 'TODO OK (se deshace): %', array_to_string(res, ', ');
end;
$$;
