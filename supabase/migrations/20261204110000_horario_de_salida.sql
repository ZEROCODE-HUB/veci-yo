-- ============================================================================
-- Horario de salida de la renta corta (04/12/2026, pedido del cliente)
-- ============================================================================
-- El horario de entrada tiene «Puede entrar a cualquier hora»; la salida no
-- tenía nada. El cliente pide lo mismo para la salida y que **se cumpla**, no
-- que solo se vea.
--
-- Qué significa que se cumpla: el último día de la estancia, pasada la hora de
-- salida, la persona ya no es huésped. Así que la base **no deja registrar su
-- llegada** en portería desde ese momento (marcar `llego` o `ingreso_en`).
-- Salir sí se deja siempre: a nadie se le impide irse.
--
-- Límite conocido: la portería no registra un «volver a entrar» de quien ya
-- llegó (solo hay una llegada y una salida por persona), así que esto frena la
-- primera llegada tardía, no un reingreso. Queda como duda con el cliente.
--
--   · `checkout_24h` (por defecto verdadero = a cualquier hora, que es como
--     funcionaba hasta hoy) y `checkout_hasta`;
--   · `horario_de_salida(unidad)`: lo que rige, para la portería y el huésped;
--   · `guardar_horario_de_salida`: solo quien configura el alojamiento;
--   · el disparador `invitado_no_entra_despues_de_la_salida`.
--
-- Aditiva: dos columnas con valor por defecto, una restricción, tres funciones
-- y un disparador. Ninguna función devuelve `suscripcion_renta_corta` como
-- tipo (comprobado en el catálogo el 04/12/2026).

alter table public.suscripcion_renta_corta
  add column if not exists checkout_24h boolean not null default true,
  add column if not exists checkout_hasta time;

comment on column public.suscripcion_renta_corta.checkout_24h is
  'El huésped puede salir a cualquier hora del último día. Si es falso, rige checkout_hasta (04/12/2026).';
comment on column public.suscripcion_renta_corta.checkout_hasta is
  'Hora del último día de la estancia hasta la que el huésped puede quedarse. Pasada, la portería ya no registra su entrada. Solo cuenta con checkout_24h en falso.';

alter table public.suscripcion_renta_corta
  drop constraint if exists suscripcion_salida_con_hora;
alter table public.suscripcion_renta_corta
  add constraint suscripcion_salida_con_hora
  check (checkout_24h or checkout_hasta is not null);

-- La hora de salida que rige en una vivienda; null = a cualquier hora.
create or replace function public.horario_de_salida(p_unidad_id uuid)
returns table (checkout_hasta time)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $fn$
  select case when s.checkout_24h then null else s.checkout_hasta end
  from public.suscripcion_renta_corta s
  where s.unidad_id = p_unidad_id
    and (public.puede_operar_unidad(p_unidad_id)
         or public.es_huesped_con_reserva(p_unidad_id));
$fn$;

comment on function public.horario_de_salida(uuid) is
  'La hora de salida del último día en una vivienda de renta corta (null = a cualquier hora). La leen la portería, el anfitrión y el huésped con reserva.';

revoke execute on function public.horario_de_salida(uuid) from public, anon;
grant execute on function public.horario_de_salida(uuid) to authenticated, service_role;

create or replace function public.guardar_horario_de_salida(
  p_unidad_id      uuid,
  p_cualquier_hora boolean,
  p_hasta          time default null)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fn$
begin
  if not public.puede_configurar_alojamiento(p_unidad_id) then
    raise exception 'No podes configurar el alojamiento de esta vivienda'
      using errcode = '42501';
  end if;
  if not coalesce(p_cualquier_hora, false) and p_hasta is null then
    raise exception 'Escribe hasta qué hora puede quedarse el último día'
      using errcode = 'check_violation';
  end if;

  update public.suscripcion_renta_corta
     set checkout_24h   = coalesce(p_cualquier_hora, false),
         checkout_hasta = case when coalesce(p_cualquier_hora, false) then null else p_hasta end
   where unidad_id = p_unidad_id;

  if not found then
    raise exception 'Esta vivienda no tiene la renta corta activa';
  end if;
end;
$fn$;

comment on function public.guardar_horario_de_salida(uuid, boolean, time) is
  'El anfitrión fija la hora de salida del último día, o «a cualquier hora». Solo quien configura el alojamiento.';

revoke execute on function public.guardar_horario_de_salida(uuid, boolean, time) from public, anon;
grant execute on function public.guardar_horario_de_salida(uuid, boolean, time) to authenticated;

/*
  Pasada la hora de salida del último día, la portería no registra la entrada.
  Va después del `auth.uid() is null`, como el resto de las reglas de portería:
  la clave de servicio (pruebas, herramientas) no pasa por aquí.
*/
create or replace function public.no_entra_despues_de_la_salida()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $fn$
declare
  v      public.visita%rowtype;
  v_hora time;
  v_aqui timestamp;
begin
  if coalesce(new.llego, false) = false and new.ingreso_en is null then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and coalesce(old.llego, false) = coalesce(new.llego, false)
     and old.ingreso_en is not distinct from new.ingreso_en then
    return new;
  end if;
  if auth.uid() is null then
    return new;
  end if;

  select * into v from public.visita where id = new.visita_id;
  if v.tipo is distinct from 'huesped_temporal' or v.fecha_hasta is null then
    return new;
  end if;

  select case when s.checkout_24h then null else s.checkout_hasta end
    into v_hora
  from public.suscripcion_renta_corta s
  where s.unidad_id = v.unidad_id;
  if v_hora is null then
    return new;
  end if;

  v_aqui := now() at time zone public.zona_horaria_del_condominio(v.condominio_id);
  if v_aqui >= v.fecha_hasta + v_hora then
    raise exception
      'La estancia terminó el % a las %: ya no puede ingresar.',
      to_char(v.fecha_hasta, 'DD/MM/YYYY'), to_char(v_hora, 'HH24:MI')
      using errcode = 'check_violation',
            constraint = 'invitado_despues_de_la_salida';
  end if;
  return new;
end;
$fn$;

comment on function public.no_entra_despues_de_la_salida() is
  'Disparador: pasada la hora de salida del último día (checkout_hasta), la portería ya no registra la entrada del huésped. Con checkout_24h no limita.';

drop trigger if exists invitado_no_entra_despues_de_la_salida on public.invitado;
create trigger invitado_no_entra_despues_de_la_salida
  before insert or update on public.invitado
  for each row execute function public.no_entra_despues_de_la_salida();
