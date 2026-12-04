-- ============================================================================
-- Llamar a una vivienda: el rol de cada uno y el turno del profesional
-- permanente (04/12/2026, pedido del cliente)
-- ============================================================================
-- Dos cosas:
--
--   · «¿A quién de la vivienda?» enseñaba solo nombres. Ahora la lista sale de
--     `quienes_contestan_en_la_vivienda`, con el rol de cada uno (propietario,
--     inquilino líder, residente, anfitrión, huésped, profesional permanente).
--     El profesional permanente con app y permiso de citófono no salía en la
--     lista aunque «Todos» sí le sonaba.
--
--   · Con «Todos», al profesional permanente no le llega la llamada fuera de
--     su turno. Su turno es el de su visita permanente: los días que viene
--     (`visita.dias_trabajo`) y la vigencia de la visita, contados con el día
--     del edificio (`hoy_en_el_edificio`). Sin días decididos o sin visita
--     (los agregados desde Invitar, o si la visita se borró del todo), cuenta
--     como de turno, igual que el guardia sin horario (30/10/2026) y que
--     `tocaEseDia` en la app. Con la visita retirada (`deleted_at`),
--     cancelada o terminada, ya no viene: fuera de turno. Solo días, no
--     horas: la visita permanente no guarda horario. Si se le elige a él solo, le suena como
--     antes: el KT no dice qué hacer ahí (anotado como duda).
--
--     La regla vive en `profesional_fuera_de_turno` y la miran todos los que
--     deciden a quién le suena una llamada a una vivienda: el aviso al
--     celular (`quienes_reciben_la_llamada`), la llamada en la app
--     (`esta_en_la_llamada`, que es la política de lectura), rechazar,
--     llamar y «se puede llamar por la app».
--
-- Solo aditiva: dos funciones nuevas y cinco con su cuerpo de hoy más el
-- turno. `se_puede_llamar_por_la_app` gana un parámetro opcional (la persona
-- elegida), así que se borra la de cuatro y se crea la de cinco: las versiones
-- instaladas la siguen llamando igual.

-- ─── El turno del profesional permanente ───────────────────────────────────

create or replace function public.profesional_fuera_de_turno(p_usuario_id uuid, p_unidad_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with hoy as (
    select public.hoy_en_el_edificio(public.condominio_de_unidad(p_unidad_id)) as dia
  ),
  suyos as (
    select t.id, v.id as visita, v.estado, v.deleted_at, v.fecha_desde, v.fecha_hasta, v.dias_trabajo
      from public.trabajador_de_la_vivienda t
      left join public.visita v on v.id = t.visita_id and v.tipo = 'permanente'
     where t.unidad_id = p_unidad_id and t.usuario_id = p_usuario_id
       and t.con_app and t.puede_contestar_citofono and t.deleted_at is null
  )
  -- Quien además vive en la vivienda no es «solo profesional»: contesta siempre.
  select not exists (
           select 1 from public.membresia_unidad m
            where m.unidad_id = p_unidad_id and m.usuario_id = p_usuario_id and m.activo
         )
     and exists (select 1 from suyos)
     and not exists (
           select 1 from suyos s, hoy
            where s.visita is null
               or (s.deleted_at is null
                   and s.estado in ('programada', 'ingresada')
                   and (s.fecha_desde is null or s.fecha_desde <= hoy.dia)
                   and (s.fecha_hasta is null or s.fecha_hasta >= hoy.dia)
                   and (coalesce(cardinality(s.dias_trabajo), 0) = 0
                        or extract(dow from hoy.dia)::smallint = any (s.dias_trabajo)))
         );
$$;
comment on function public.profesional_fuera_de_turno(uuid, uuid) is
  'Si esa persona es solo profesional permanente de la vivienda (con app y citófono) y hoy, en el día del edificio, no le toca: no es uno de sus días o su visita no está vigente. Sin días decididos o sin visita, está de turno (04/12/2026).';
revoke execute on function public.profesional_fuera_de_turno(uuid, uuid) from public, anon, authenticated;
grant execute on function public.profesional_fuera_de_turno(uuid, uuid) to service_role;

-- ─── A quién le suena ──────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.quienes_reciben_la_llamada(p_llamada_id uuid)
 RETURNS TABLE(usuario_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select distinct gente.usuario_id
  from public.llamada_internet l
  cross join lateral (
    select mc.usuario_id from public.membresia_condominio mc
    where mc.condominio_id = l.condominio_id and mc.activo and mc.usuario_id is not null
    union
    select m.usuario_id from public.membresia_unidad m
    where l.destino = 'vivienda' and m.unidad_id = l.a_unidad_id and m.activo
    union
    select t.usuario_id from public.trabajador_de_la_vivienda t
    where l.destino = 'vivienda' and t.unidad_id = l.a_unidad_id
      and t.usuario_id is not null and t.con_app and t.puede_contestar_citofono and t.deleted_at is null
  ) gente
  where l.id = p_llamada_id
    and gente.usuario_id is distinct from l.de_usuario_id
    -- Si se eligió a una persona, solo a ella (17/11/2026).
    and (l.a_usuario_id is null or gente.usuario_id = l.a_usuario_id)
    and public.le_suena_la_llamada(gente.usuario_id, l.destino, l.origen, l.condominio_id,
                                   l.a_unidad_id, l.de_usuario_id)
    -- Con «Todos», el profesional permanente solo en su turno (04/12/2026).
    and not (l.destino = 'vivienda' and l.a_usuario_id is null
             and public.profesional_fuera_de_turno(gente.usuario_id, l.a_unidad_id));
$function$;

CREATE OR REPLACE FUNCTION public.esta_en_la_llamada(p_llamada_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from public.llamada_internet l
    where l.id = p_llamada_id
      and (
        l.de_usuario_id = auth.uid()
        or l.contestada_por = auth.uid()
        or ((l.a_usuario_id is null or l.a_usuario_id = auth.uid())
            and public.le_suena_la_llamada(auth.uid(), l.destino, l.origen, l.condominio_id,
                                           l.a_unidad_id, l.de_usuario_id)
            and not (l.destino = 'vivienda' and l.a_usuario_id is null
                     and public.profesional_fuera_de_turno(auth.uid(), l.a_unidad_id)))
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.rechazar_llamada_de(p_llamada_id uuid, p_usuario_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  l public.llamada_internet%rowtype;
begin
  select * into l from public.llamada_internet where id = p_llamada_id for update;
  if l.id is null
     or l.de_usuario_id = p_usuario_id
     or (l.a_usuario_id is not null and l.a_usuario_id <> p_usuario_id)
     or not public.le_suena_la_llamada(p_usuario_id, l.destino, l.origen, l.condominio_id,
                                       l.a_unidad_id, l.de_usuario_id)
     or (l.destino = 'vivienda' and l.a_usuario_id is null
         and public.profesional_fuera_de_turno(p_usuario_id, l.a_unidad_id)) then
    raise exception 'Esa llamada no es para ti';
  end if;
  if l.estado <> 'sonando' then
    return false;
  end if;
  update public.llamada_internet
     set estado = 'rechazada', terminada_en = now()
   where id = l.id;
  return true;
end;
$function$;

-- ─── Llamar, y saber antes si alguien contesta ─────────────────────────────

CREATE OR REPLACE FUNCTION public.llamar_a_quien(p_destino destino_intercom, p_a_usuario_id uuid DEFAULT NULL::uuid, p_a_unidad_id uuid DEFAULT NULL::uuid, p_desde_unidad_id uuid DEFAULT NULL::uuid, p_condominio_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_condominio uuid;
  v_origen     public.origen_intercom;
  v_id         uuid;
begin
  if p_desde_unidad_id is not null then
    -- Desde una vivienda: quien vive ahí o el huésped que está dentro hoy.
    -- El trabajador no: él contesta, no llama (17/11/2026).
    if not (public.es_miembro_unidad(p_desde_unidad_id)
            or public.es_huesped_alojado(p_desde_unidad_id)) then
      raise exception 'Solo se llama desde una vivienda tuya';
    end if;
    if p_destino = 'vivienda' then
      raise exception 'Desde una vivienda se llama a la portería o a la administración';
    end if;
    v_condominio := public.condominio_de_unidad(p_desde_unidad_id);
    v_origen := 'vivienda';
  else
    v_condominio := coalesce(p_condominio_id, public.condominio_de_unidad(p_a_unidad_id));
    if v_condominio is null then
      raise exception 'Falta a quién llamas';
    end if;
    if p_destino <> 'administracion' and public.es_admin_condominio(v_condominio) then
      v_origen := 'administracion';
    elsif p_destino <> 'porteria' and public.porteria_puede_llamar(v_condominio) then
      v_origen := 'porteria';
    elsif public.es_personal_condominio(v_condominio) then
      raise exception 'La administracion no te habilito las llamadas';
    else
      raise exception 'No puedes llamar a ese destino desde aquí';
    end if;
  end if;

  if p_destino = 'vivienda' then
    if p_a_unidad_id is null then
      raise exception 'Falta la vivienda a la que llamas';
    end if;
    if public.condominio_de_unidad(p_a_unidad_id) is distinct from v_condominio then
      raise exception 'Esa vivienda no es de tu edificio';
    end if;
  end if;

  -- Una persona concreta, solo dentro de una vivienda.
  if p_a_usuario_id is not null and p_destino <> 'vivienda' then
    raise exception 'Solo se elige a una persona al llamar a una vivienda';
  end if;

  if not exists (
    select 1 from (
      select mc.usuario_id from public.membresia_condominio mc
      where mc.condominio_id = v_condominio and mc.activo and mc.usuario_id is not null
      union
      select m.usuario_id from public.membresia_unidad m
      where p_destino = 'vivienda' and m.unidad_id = p_a_unidad_id and m.activo
      union
      select t.usuario_id from public.trabajador_de_la_vivienda t
      where p_destino = 'vivienda' and t.unidad_id = p_a_unidad_id
        and t.usuario_id is not null and t.con_app and t.puede_contestar_citofono and t.deleted_at is null
    ) gente
    where gente.usuario_id is distinct from auth.uid()
      and (p_a_usuario_id is null or gente.usuario_id = p_a_usuario_id)
      and public.le_suena_la_llamada(gente.usuario_id, p_destino, v_origen, v_condominio,
                                     case when p_destino = 'vivienda' then p_a_unidad_id end,
                                     auth.uid())
      and not (p_destino = 'vivienda' and p_a_usuario_id is null
               and public.profesional_fuera_de_turno(gente.usuario_id, p_a_unidad_id))
  ) then
    if p_a_usuario_id is not null then
      raise exception 'Esa persona no recibe llamadas por la app: elige «Todos» o llama por teléfono'
        using errcode = 'P0001';
    end if;
    raise exception 'Nadie recibe llamadas por la app ahí: llama por teléfono'
      using errcode = 'P0001';
  end if;

  insert into public.llamada_internet
    (condominio_id, de_usuario_id, de_unidad_id, destino, a_unidad_id, origen, a_usuario_id)
  values (v_condominio, auth.uid(), p_desde_unidad_id, p_destino,
          case when p_destino = 'vivienda' then p_a_unidad_id end, v_origen, p_a_usuario_id)
  returning id into v_id;
  return v_id;
end;
$function$;

drop function if exists public.se_puede_llamar_por_la_app(public.destino_intercom, uuid, uuid, uuid);

create or replace function public.se_puede_llamar_por_la_app(
  p_destino public.destino_intercom,
  p_condominio_id uuid,
  p_a_unidad_id uuid default null,
  p_desde_unidad_id uuid default null,
  p_a_usuario_id uuid default null
)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  with yo as (
    select case
             -- Como `llamar_a_quien`: desde una vivienda tuya, de ese
             -- edificio, y no a otra vivienda (04/12/2026).
             when p_desde_unidad_id is not null and p_destino <> 'vivienda'
                  and public.condominio_de_unidad(p_desde_unidad_id) = p_condominio_id
                  and (public.es_miembro_unidad(p_desde_unidad_id)
                       or public.es_huesped_alojado(p_desde_unidad_id))
               then 'vivienda'::public.origen_intercom
             when p_desde_unidad_id is null and p_destino <> 'administracion'
                  and public.es_admin_condominio(p_condominio_id)
               then 'administracion'::public.origen_intercom
             when p_desde_unidad_id is null and p_destino <> 'porteria'
                  and public.porteria_puede_llamar(p_condominio_id)
               then 'porteria'::public.origen_intercom
           end as origen
  )
  select coalesce((select origen from yo) is not null, false)
    -- Una persona concreta, solo dentro de una vivienda de ese edificio.
    and (p_a_usuario_id is null
         or (p_destino = 'vivienda'
             and public.condominio_de_unidad(p_a_unidad_id) = p_condominio_id))
    and exists (
      select 1 from (
        select mc.usuario_id from public.membresia_condominio mc
        where mc.condominio_id = p_condominio_id and mc.activo and mc.usuario_id is not null
        union
        select m.usuario_id from public.membresia_unidad m
        where p_destino = 'vivienda' and m.unidad_id = p_a_unidad_id and m.activo
        union
        select t.usuario_id from public.trabajador_de_la_vivienda t
        where p_destino = 'vivienda' and t.unidad_id = p_a_unidad_id
          and t.usuario_id is not null and t.con_app and t.puede_contestar_citofono and t.deleted_at is null
      ) gente
      where gente.usuario_id is distinct from auth.uid()
        and (p_a_usuario_id is null or gente.usuario_id = p_a_usuario_id)
        and public.le_suena_la_llamada(gente.usuario_id, p_destino, (select origen from yo),
                                       p_condominio_id,
                                       case when p_destino = 'vivienda' then p_a_unidad_id end,
                                       auth.uid())
        and not (p_destino = 'vivienda' and p_a_usuario_id is null
                 and public.profesional_fuera_de_turno(gente.usuario_id, p_a_unidad_id))
    );
$function$;
comment on function public.se_puede_llamar_por_la_app(public.destino_intercom, uuid, uuid, uuid, uuid) is
  'Si al otro lado alguien recibe la llamada por la app: con persona elegida, esa persona; sin ella («Todos»), cualquiera, y el profesional permanente solo en su turno (04/12/2026).';
revoke execute on function public.se_puede_llamar_por_la_app(public.destino_intercom, uuid, uuid, uuid, uuid) from public, anon;
grant execute on function public.se_puede_llamar_por_la_app(public.destino_intercom, uuid, uuid, uuid, uuid) to authenticated, service_role;

-- ─── «¿A quién de la vivienda?», con su rol ────────────────────────────────

create or replace function public.quienes_contestan_en_la_vivienda(p_unidad_id uuid)
returns table (
  usuario_id uuid,
  nombre text,
  rol text,
  recibe_llamadas_app boolean
)
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_condominio uuid;
begin
  select u.condominio_id into v_condominio
    from public.unidad u
   where u.id = p_unidad_id and u.deleted_at is null;
  if v_condominio is null then
    raise exception 'Esa vivienda no existe';
  end if;
  -- Quien llama a una vivienda: la administración y la portería.
  if not (public.es_admin_condominio(v_condominio) or public.es_personal_condominio(v_condominio)) then
    raise exception 'Solo la administración y la portería llaman a una vivienda';
  end if;

  return query
  select gente.usuario_id, gente.nombre, gente.rol, gente.recibe
  from (
    select mu.usuario_id,
           coalesce(nullif(btrim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellido, '')), ''), mu.nombre) as nombre,
           mu.rol::text as rol,
           coalesce(p.recibe_llamadas_app, true) as recibe,
           case when mu.es_anfitrion_primario then 0 when mu.es_admin_primario then 1
                when mu.rol = 'propietario' then 2 when mu.rol = 'huesped_temporal' then 4 else 3 end as orden
      from public.membresia_unidad mu
      left join public.perfil p on p.id = mu.usuario_id
     where mu.unidad_id = p_unidad_id and mu.activo and mu.usuario_id is not null
       -- El huésped, solo mientras está alojado (como en el directorio).
       and (mu.rol <> 'huesped_temporal'
            or ((mu.vigente_desde is null or mu.vigente_desde <= public.hoy_en_la_unidad(p_unidad_id))
                and (mu.vigente_hasta is null or mu.vigente_hasta >= public.hoy_en_la_unidad(p_unidad_id))))
    union all
    select t.usuario_id,
           coalesce(nullif(btrim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellido, '')), ''), t.nombre),
           'profesional_permanente',
           coalesce(p.recibe_llamadas_app, true),
           5
      from public.trabajador_de_la_vivienda t
      left join public.perfil p on p.id = t.usuario_id
     where t.unidad_id = p_unidad_id and t.usuario_id is not null
       and t.con_app and t.puede_contestar_citofono and t.deleted_at is null
  ) gente
  order by gente.orden, gente.nombre;
end;
$$;
comment on function public.quienes_contestan_en_la_vivienda(uuid) is
  'Las personas con cuenta que pueden contestar el citófono de una vivienda, con su rol (rol_unidad o profesional_permanente). Para «¿A quién de la vivienda?» al llamar; solo la administración y la portería (04/12/2026).';
revoke execute on function public.quienes_contestan_en_la_vivienda(uuid) from public, anon;
grant execute on function public.quienes_contestan_en_la_vivienda(uuid) to authenticated, service_role;
