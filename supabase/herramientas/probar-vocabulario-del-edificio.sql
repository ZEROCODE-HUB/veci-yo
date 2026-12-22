-- Prueba de 20261222120000_vocabulario_del_edificio.sql dentro de una
-- transacción que se deshace al final. Uso:
--   psql "$DB" -v ON_ERROR_STOP=1 -f supabase/herramientas/probar-vocabulario-del-edificio.sql
-- Sin errores = todo bien; cualquier comprobación que falle aborta con su motivo.

begin;

\ir ../migrations/20261222120000_vocabulario_del_edificio.sql

do $$
declare
  v_prueba constant uuid := '11111111-1111-1111-1111-111111111111';
  v_admin uuid;
  v_ajeno uuid;
  r record;
begin
  -- El mapa de países: Colombia dice apartamento, Bolivia departamento.
  if (select palabra_vivienda from public.pais where codigo = 'CO') <> 'apartamento' then
    raise exception 'Colombia debería decir apartamento';
  end if;
  if (select palabra_vivienda from public.pais where codigo = 'BO') <> 'departamento' then
    raise exception 'Bolivia debería decir departamento';
  end if;

  -- Ningún edificio cambia: las dos columnas nacen vacías.
  if exists (select 1 from public.condominio where tipo_conjunto is not null or palabra_vivienda is not null) then
    raise exception 'Un edificio nació con vocabulario elegido';
  end if;

  select m.usuario_id into v_admin
    from public.membresia_condominio m
   where m.condominio_id = v_prueba and m.rol = 'administrador' and m.activo
   limit 1;
  if v_admin is null then raise exception 'Sin administración en el edificio de pruebas'; end if;

  -- Alguien sin nada que ver con el edificio de pruebas.
  select u.id into v_ajeno from auth.users u
   where not exists (select 1 from public.membresia_condominio m where m.usuario_id = u.id and m.condominio_id = v_prueba)
     and not exists (select 1 from public.membresia_unidad mu join public.unidad un on un.id = mu.unidad_id
                      where mu.usuario_id = u.id and un.condominio_id = v_prueba)
   limit 1;

  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);

  -- Sin elegir: conjunto vacío y la palabra del país.
  select * into r from public.vocabulario_del_condominio(v_prueba);
  if r.conjunto is not null then raise exception 'Sin elegir, el conjunto debería venir vacío'; end if;
  if r.vivienda <> (select coalesce(p.palabra_vivienda, 'departamento') from public.condominio c
                      left join public.pais p on p.codigo = c.pais where c.id = v_prueba) then
    raise exception 'Sin elegir, la vivienda debería ser la del país';
  end if;

  -- La administración elige, y lo elegido gana al país.
  update public.condominio set tipo_conjunto = 'condominio', palabra_vivienda = 'apartamento' where id = v_prueba;
  if not found then raise exception 'La administración no pudo guardar el vocabulario'; end if;
  select * into r from public.vocabulario_del_condominio(v_prueba);
  if r.conjunto <> 'condominio' or r.vivienda <> 'apartamento' then
    raise exception 'Lo elegido no gana: %, %', r.conjunto, r.vivienda;
  end if;

  -- Un valor fuera de la lista no entra.
  begin
    execute $q$update public.condominio set palabra_vivienda = 'piso' where id = '11111111-1111-1111-1111-111111111111'$q$;
    raise exception 'Aceptó una palabra fuera de la lista';
  exception when invalid_text_representation then null;
  end;

  -- Alguien de fuera no lee el vocabulario ni puede cambiarlo.
  if v_ajeno is not null then
    perform set_config('request.jwt.claims', json_build_object('sub', v_ajeno, 'role', 'authenticated')::text, true);
    if exists (select 1 from public.vocabulario_del_condominio(v_prueba)) then
      raise exception 'Alguien de fuera lee el vocabulario del edificio';
    end if;
    update public.condominio set tipo_conjunto = 'edificio' where id = v_prueba;
    if found then raise exception 'Alguien de fuera cambió el vocabulario'; end if;
  end if;

  perform set_config('role', 'anon', true);
  begin
    perform public.vocabulario_del_condominio(v_prueba);
    raise exception 'anon puede llamar a vocabulario_del_condominio';
  exception when insufficient_privilege then null;
  end;

  raise notice 'vocabulario_del_edificio: todo bien';
end $$;

rollback;
