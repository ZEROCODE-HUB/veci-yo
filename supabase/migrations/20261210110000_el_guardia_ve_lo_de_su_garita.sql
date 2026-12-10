-- ============================================================================
-- El guardia ve lo de su garita (10/12/2026)
-- ============================================================================
-- Respuesta del cliente (10/12/2026): cada guardia ve SOLO lo de su garita. Una
-- garita atiende unas torres (tabla `torre_porteria`, migracion anterior); un
-- guardia con garita ve las visitas, los paquetes y los chats de seguridad de
-- las viviendas de ESAS torres, y solo puede asignar los cupos de visita de
-- ellas.
--
-- Tres cosas se quedan como hoy, a proposito:
--   · un guardia SIN garita ve todo el edificio (para no dejar sin vista a
--     ningun edificio real);
--   · una garita sin ninguna torre enlazada tampoco acota: seria dejar al
--     guardia sin ver nada por un olvido de la administracion. Sale en
--     «¿Cuadra todo?».
--   · S.O.S. y llamadas no se filtran: el KT no dice nada de acotarlos y una
--     alarma que no llega por ser de otra torre es peor que una que llega de mas
--     (queda como duda para el cliente).
--
-- Quien administra y ademas es guardia NO queda acotado: la garita solo acota a
-- quien en el edificio es unicamente guardia.
--
-- RLS sigue siendo el techo: la app pide ademas su ambito (`ambito_de_mi_garita`).

-- ---------------------------------------------------------------------------
-- 1. La garita que acota al guardia que pregunta
-- ---------------------------------------------------------------------------
create or replace function public.garita_que_acota_al_guardia(p_condominio_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select mc.porteria_id
    from public.membresia_condominio mc
    join public.porteria p
      on p.id = mc.porteria_id
     and p.condominio_id = mc.condominio_id
     and p.deleted_at is null
   where mc.condominio_id = p_condominio_id
     and mc.usuario_id = auth.uid()
     and mc.activo
     and mc.rol = 'guardia'
     and not exists (
       select 1 from public.membresia_condominio otra
        where otra.condominio_id = mc.condominio_id
          and otra.usuario_id = mc.usuario_id
          and otra.activo
          and otra.rol <> 'guardia')
     and exists (
       select 1 from public.torre_porteria tp
         join public.torre t on t.id = tp.torre_id and t.deleted_at is null
        where tp.porteria_id = p.id)
   limit 1;
$$;

comment on function public.garita_que_acota_al_guardia(uuid) is
  'La garita que limita lo que ve quien pregunta, o null si no lo limita ninguna (no es guardia, es tambien administracion, no tiene garita o su garita no atiende ninguna torre).';

-- ---------------------------------------------------------------------------
-- 2. ¿Puede quien pregunta ver lo de esta vivienda, mirando su garita?
-- ---------------------------------------------------------------------------
-- Verdadero para todos menos para el guardia acotado, y para ese solo si su
-- garita atiende la torre de la vivienda. Sin vivienda, verdadero: hay visitas
-- para la administracion que no son de ninguna torre.
create or replace function public.guardia_ve_unidad(p_unidad_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p_unidad_id is null
      or coalesce((
           select g.id is null
               or exists (select 1 from public.torre_porteria tp
                           where tp.porteria_id = g.id and tp.torre_id = u.torre_id)
             from public.unidad u
            cross join lateral (select public.garita_que_acota_al_guardia(u.condominio_id) as id) g
            where u.id = p_unidad_id), true);
$$;

comment on function public.guardia_ve_unidad(uuid) is
  'Si a quien pregunta le toca ver lo de esta vivienda segun su garita. Solo limita al guardia acotado.';

-- Lo de «puede operar la vivienda» --miembro o personal del edificio-- pero el
-- personal acotado por su garita. Sustituye a `puede_operar_unidad` solo donde
-- el guardia entraba por la rama del personal: paquetes y sus incidencias, y
-- las visitas. El resto (libro, vehiculos de residentes, llamadas) no se toca.
create or replace function public.puede_operar_unidad_de_su_garita(p_unidad_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select public.es_miembro_unidad(p_unidad_id)
      or (public.es_personal_condominio(public.condominio_de_unidad(p_unidad_id))
          and public.guardia_ve_unidad(p_unidad_id));
$$;

-- ---------------------------------------------------------------------------
-- 3. Lo que la app le pregunta a la base: «¿que torres me tocan?»
-- ---------------------------------------------------------------------------
-- Cero filas = no estoy acotado (veo todo el edificio).
create or replace function public.ambito_de_mi_garita(p_condominio_id uuid)
returns table (porteria_id uuid, porteria_nombre text, torre_id uuid)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select p.id, p.nombre, tp.torre_id
    from (select public.garita_que_acota_al_guardia(p_condominio_id) as id) g
    join public.porteria p on p.id = g.id
    join public.torre_porteria tp on tp.porteria_id = p.id
    join public.torre t on t.id = tp.torre_id and t.deleted_at is null;
$$;

-- Un cupo de visita de una torre que mi garita no atiende no se asigna. Un cupo
-- sin torre es de todos.
create or replace function public.el_cupo_es_de_mi_garita()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_torre uuid;
  v_condominio uuid;
  v_garita uuid;
begin
  select e.torre_id, e.condominio_id into v_torre, v_condominio
    from public.estacionamiento e where e.id = new.estacionamiento_id;
  v_garita := public.garita_que_acota_al_guardia(v_condominio);
  if v_garita is not null and v_torre is not null
     and not exists (select 1 from public.torre_porteria tp
                      where tp.porteria_id = v_garita and tp.torre_id = v_torre) then
    raise exception 'Ese estacionamiento es de una torre que tu garita no atiende'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger asignacion_dentro_de_mi_garita
  before insert on public.asignacion_estacionamiento
  for each row execute function public.el_cupo_es_de_mi_garita();

revoke execute on function public.garita_que_acota_al_guardia(uuid) from public;
revoke execute on function public.guardia_ve_unidad(uuid) from public;
revoke execute on function public.puede_operar_unidad_de_su_garita(uuid) from public;
revoke execute on function public.ambito_de_mi_garita(uuid) from public, anon;
revoke execute on function public.el_cupo_es_de_mi_garita() from public, anon, authenticated;
grant execute on function public.garita_que_acota_al_guardia(uuid) to anon, authenticated, service_role;
grant execute on function public.guardia_ve_unidad(uuid) to anon, authenticated, service_role;
grant execute on function public.puede_operar_unidad_de_su_garita(uuid) to anon, authenticated, service_role;
grant execute on function public.ambito_de_mi_garita(uuid) to authenticated, service_role;


-- ---------------------------------------------------------------------------
-- 4. Las funciones que enseñaban visitas, paquetes o chats sin mirar la garita
-- ---------------------------------------------------------------------------
-- Cada una es la definicion que habia en la base con UNA linea añadida: la que
-- pregunta si el guardia atiende la torre de esa vivienda.

CREATE OR REPLACE FUNCTION public.puede_ver_visita(p_visita_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select exists (
    select 1 from public.visita v
    where v.id = p_visita_id
      and (
        (
          public.es_guardia_de_condominio(v.condominio_id)
          and public.visita_en_ventana_de_porteria(
                v.condominio_id, v.fecha_desde, v.fecha_hasta,
                v.estado, v.tipo, v.created_at, v.registrada_por)
          and public.guardia_ve_unidad(v.unidad_id)
        )
        or public.puede_coadmin(v.condominio_id, 'visualizarVisitas')
        /*
          `es_miembro_unidad` y no `puede_operar_unidad`, que era lo que habia:
          esa incluye a todo el personal del edificio, guardia incluido, asi
          que por aqui volvia a entrar sin fecha lo que la rama de arriba
          acaba de cerrar. Lo delato la prueba, no la lectura. El personal ya
          esta arriba; aqui quedan los de la vivienda.
        */
        or (v.unidad_id is not null and public.ve_el_dia_a_dia(v.unidad_id))
        -- Lo suyo, y solo lo suyo: la visita que él registró.
        or (
          v.registrada_por = auth.uid()
          and v.unidad_id is not null
          and public.es_huesped_con_reserva(v.unidad_id)
        )
        -- El profesional permanente con permiso de crear visitas (18/11/2026):
        -- las que él registró, y nada más de la vivienda.
        or (
          v.registrada_por = auth.uid()
          and v.unidad_id is not null
          and public.trabajador_registra_visitas(v.unidad_id)
        )
      )
  );
$function$;

CREATE OR REPLACE FUNCTION public.puede_ver_conversacion_fila(p_tipo tipo_conversacion, p_area area_conversacion, p_ambito ambito_grupo, p_unidad_id uuid, p_condominio_id uuid, p_conversacion_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case p_tipo
    when 'directa' then exists (
      select 1 from public.participante_conversacion p
      where p.conversacion_id = p_conversacion_id and p.usuario_id = auth.uid()
    )
      -- La de una vivienda con una persona de la portería la lee también
      -- quien contesta el chat en la administración (18/11/2026).
      or (
        exists (select 1 from public.conversacion c
                where c.id = p_conversacion_id and c.porteria_membresia_id is not null)
        and public.puede_coadmin(p_condominio_id, 'contestarChat')
      )
    when 'area' then
      -- El huesped entra aqui mientras dure su estancia.
      public.es_residente_o_huesped(p_unidad_id)
      -- D-13: la porteria, no todo el personal, y solo el guardia con el chat
      -- encendido (hueco 22). La administracion tiene su propio hilo.
      or (p_area = 'seguridad'      and public.guardia_con_chat(p_condominio_id)
                                    and public.guardia_ve_unidad(p_unidad_id))
      -- Y en la administracion, quien tenga el permiso de contestar el chat
      -- (17/10/2026). Antes bastaba ser coadministrador.
      or (p_area = 'administracion' and public.puede_coadmin(p_condominio_id, 'contestarChat'))
    when 'grupo' then
      -- Y solo los roles del canal. Quien administra entra si su rol esta en
      -- la lista, como cualquiera.
      public.es_del_canal(p_conversacion_id)
    else false
  end;
$function$;

CREATE OR REPLACE FUNCTION public.nombres_de_correspondencia(p_ids uuid[])
 RETURNS TABLE(correspondencia_id uuid, registrada_por text, recibida_por text, notificada_por text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select
    c.id,
    nullif(btrim(coalesce(pr.nombre, '') || ' ' || coalesce(pr.apellido, '')), ''),
    nullif(btrim(coalesce(pc.nombre, '') || ' ' || coalesce(pc.apellido, '')), ''),
    nullif(btrim(coalesce(pn.nombre, '') || ' ' || coalesce(pn.apellido, '')), '')
  from public.correspondencia c
  left join public.perfil pr on pr.id = c.registrada_por
  left join public.perfil pc on pc.id = c.recibida_por
  left join public.perfil pn on pn.id = c.notificada_otro_medio_por
  where c.id = any(p_ids)
    and (
      public.ve_el_dia_a_dia(c.unidad_id)
      or (public.es_guardia_de_condominio(public.condominio_de_unidad(c.unidad_id))
          and public.guardia_ve_unidad(c.unidad_id))
      or public.puede_coadmin(public.condominio_de_unidad(c.unidad_id), 'visualizarCorrespondencia')
      or (c.huesped_id = auth.uid() and public.es_huesped_alojado(c.unidad_id))
    );
$function$;

CREATE OR REPLACE FUNCTION public.estancia_por_codigo(p_codigo text)
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select v.id
  from public.visita v
  where v.codigo_acceso = upper(btrim(p_codigo))
    and v.estado not in ('cancelada', 'finalizada')
    and public.es_guardia_de_condominio(v.condominio_id)
    and public.guardia_ve_unidad(v.unidad_id)
  limit 1;
$function$;

CREATE OR REPLACE FUNCTION public.trafico_de_porteria(p_condominio_id uuid, p_dia date)
 RETURNS TABLE(movimiento text, hora integer, es_huesped boolean, personas integer, con_vehiculo integer)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_zona text := public.zona_horaria_del_condominio(p_condominio_id);
begin
  if not public.es_personal_condominio(p_condominio_id) then
    raise exception 'Solo el personal del edificio puede ver su trafico'
      using errcode = '42501';
  end if;

  /*
    Cualquier dia, y por eso mismo **sin nombres**: cuantos entraron y a que
    hora, no quienes. La hora es la real si la porteria la marco, y la
    prevista si no. Quien no tiene ninguna de las dos no se puede poner en
    ninguna franja y no sale.
  */
  return query
  with personas as (
    select
      v.id as visita_id,
      v.tipo = 'huesped_temporal' as es_huesped,
      exists (select 1 from public.vehiculo_visita vv where vv.visita_id = v.id) as con_vehiculo,
      coalesce(
        extract(hour from (i.ingreso_en at time zone v_zona))::int,
        extract(hour from v.hora_estimada_llegada)::int
      ) as hora_ingreso,
      coalesce(
        extract(hour from (i.salida_en at time zone v_zona))::int,
        extract(hour from v.hora_estimada_salida)::int
      ) as hora_salida
    from public.visita v
    join public.invitado i on i.visita_id = v.id
    where v.condominio_id = p_condominio_id
      and v.deleted_at is null
      and v.fecha_desde = p_dia
      and public.guardia_ve_unidad(v.unidad_id)
  ),
  movimientos as (
    select 'ingreso'::text as movimiento, p.hora_ingreso as hora, p.es_huesped, p.con_vehiculo
    from personas p where p.hora_ingreso is not null
    union all
    select 'salida'::text, p.hora_salida, p.es_huesped, p.con_vehiculo
    from personas p where p.hora_salida is not null
  )
  select m.movimiento, m.hora, m.es_huesped,
         count(*)::int,
         count(*) filter (where m.con_vehiculo)::int
  from movimientos m
  group by 1, 2, 3
  order by 1, 2, 3;
end;
$function$;

CREATE OR REPLACE FUNCTION public.visitas_de_amigos_en(p_unidad_id uuid, p_desde date, p_hasta date)
 RETURNS TABLE(visita_id uuid, fecha date, nombre text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select v.id, v.fecha_desde,
         coalesce((select i.nombre from public.invitado i
                    where i.visita_id = v.id order by i.es_titular desc, i.orden limit 1), 'Sin nombre')
    from public.visita v
   where v.unidad_id = p_unidad_id
     and v.tipo = 'amigos'
     and v.deleted_at is null
     and v.estado = 'programada'
     and v.fecha_desde >= p_desde
     and v.fecha_desde < coalesce(p_hasta, p_desde + 1)
     and (
       auth.uid() is null
       or exists (select 1 from public.membresia_unidad m
                   where m.unidad_id = p_unidad_id and m.usuario_id = auth.uid()
                     and m.activo and m.rol <> 'huesped_temporal')
       or public.es_admin_condominio(v.condominio_id)
       or (public.es_personal_condominio(v.condominio_id)
           and public.guardia_ve_unidad(v.unidad_id))
     )
   order by v.fecha_desde;
$function$;

CREATE OR REPLACE FUNCTION public.historial_de_la_estancia(p_visita_id uuid)
 RETURNS TABLE(momento timestamp with time zone, tipo text, titulo text, detalle text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
-- Las columnas que devuelve (`tipo`, `titulo`…) se llaman igual que columnas
-- de las tablas: sin esto, plpgsql no sabe cuál es cuál.
#variable_conflict use_column
declare
  v public.visita%rowtype;
  v_hasta date;
  v_usuarios uuid[];
begin
  select * into v from public.visita
   where id = p_visita_id and deleted_at is null and tipo = 'huesped_temporal';
  if v.id is null then
    return;
  end if;

  -- El anfitrión y quien gestiona la vivienda; la administración y la portería
  -- del edificio. El huésped no.
  if not (
    public.puede_configurar_alojamiento(v.unidad_id)
    or exists (
      select 1 from public.membresia_unidad mu
      where mu.unidad_id = v.unidad_id and mu.usuario_id = auth.uid()
        and mu.activo and mu.rol <> 'huesped_temporal'
    )
    or public.es_admin_condominio(v.condominio_id)
    or (public.es_personal_condominio(v.condominio_id)
        and public.guardia_ve_unidad(v.unidad_id))
  ) then
    raise exception 'No puedes ver el historial de esta estancia' using errcode = '42501';
  end if;

  v_hasta := coalesce(v.fecha_hasta, v.fecha_desde);
  select coalesce(array_agg(i.usuario_id) filter (where i.usuario_id is not null), '{}')
    into v_usuarios
  from public.invitado i where i.visita_id = v.id;

  return query
  -- Entradas y salidas de los propios huéspedes.
  select i.ingreso_en, 'entrada'::text, i.nombre || ' entró', null::text
    from public.invitado i where i.visita_id = v.id and i.ingreso_en is not null
  union all
  select i.salida_en, 'salida', i.nombre || ' salió', null
    from public.invitado i where i.visita_id = v.id and i.salida_en is not null
  -- Visitas a la vivienda mientras duró la estancia (amigos, domicilios…).
  union all
  -- Dicho para quien lo lee (10/11/2026): «Leonador Angulo · temporal» no
  -- decía que era una visita a la vivienda ni quién la anunció, y parecía
  -- alguien de la reserva.
  select coalesce(iv.ingreso_en, ov.created_at), 'visita',
         'Visita a la vivienda: ' || coalesce(iv.nombre, 'sin nombre'),
         concat_ws(' · ',
           case ov.tipo::text
             when 'amigos' then 'Amigos o familia'
             when 'temporal' then 'Visita temporal'
             when 'permanente' then 'Visita permanente'
             else ov.tipo::text end,
           case when iv.ingreso_en is not null then 'Entró' else 'Anunciada, sin entrar' end,
           case
             when ov.registrada_por = any (v_usuarios) then 'La anunció el huésped'
             -- El anfitrión que manda al técnico o a la limpieza (10/11/2026).
             when exists (select 1 from public.membresia_unidad ma
                           where ma.unidad_id = v.unidad_id and ma.usuario_id = ov.registrada_por
                             and ma.activo and ma.es_anfitrion_primario)
               then 'La anunció el anfitrión'
             when ov.registrada_por is not null then 'La anunció ' || coalesce(
               nullif(btrim(coalesce(pf.nombre, '') || ' ' || coalesce(pf.apellido, '')), ''),
               'alguien sin nombre')
           end)
    from public.visita ov
    join public.invitado iv on iv.visita_id = ov.id
    left join public.perfil pf on pf.id = ov.registrada_por
   where ov.unidad_id = v.unidad_id
     and ov.id <> v.id
     and ov.deleted_at is null
     and ov.tipo <> 'huesped_temporal'
     and coalesce(ov.fecha_desde, ov.created_at::date) between v.fecha_desde and v_hasta
  -- Correspondencia y domicilios que llegaron a la vivienda.
  union all
  select c.registrada_en, 'correspondencia',
         coalesce(nullif(c.empresa, ''), nullif(c.logistica, ''), 'Paquete'),
         c.descripcion
    from public.correspondencia c
   where c.unidad_id = v.unidad_id
     and c.deleted_at is null
     and (c.registrada_en at time zone public.zona_horaria_del_condominio(v.condominio_id))::date
         between v.fecha_desde and v_hasta
  -- Zonas comunes que reservaron los huéspedes.
  union all
  select (r.fecha + r.hora_inicio)::timestamp at time zone public.zona_horaria_del_condominio(v.condominio_id),
         'zona', z.nombre,
         to_char(r.hora_inicio, 'HH24:MI') || '–' || to_char(r.hora_fin, 'HH24:MI') || ' · ' || r.estado::text
    from public.reserva_zona r
    join public.zona_comun z on z.id = r.zona_id
   where r.unidad_id = v.unidad_id
     and r.solicitada_por = any (v_usuarios)
     and r.fecha between v.fecha_desde and v_hasta
  -- PQRS de la estancia, o contra la vivienda en esas fechas.
  union all
  select q.created_at, 'pqrs', q.numero || ' · ' || q.titulo, q.estado::text
    from public.reclamo q
   where q.visita_id = v.id
      or (q.unidad_denunciada = v.unidad_id
          and (q.created_at at time zone public.zona_horaria_del_condominio(v.condominio_id))::date
              between v.fecha_desde and v_hasta)
  order by 1;
end;
$function$;


-- ---------------------------------------------------------------------------
-- 5. Las politicas: el guardia entraba por DOS ramas
-- ---------------------------------------------------------------------------
-- Una era la propia del guardia (`es_guardia_de_condominio`) y la otra la del
-- personal (`es_personal_condominio` y `puede_operar_unidad`). Cerrar una sin
-- la otra no cierra nada, asi que se cierran las dos.

-- Visitas
alter policy visita_lectura on public.visita
  using (
    ((unidad_id is not null) and ve_el_dia_a_dia(unidad_id))
    or ((registrada_por = auth.uid()) and (unidad_id is not null) and es_huesped_con_reserva(unidad_id))
    or (es_guardia_de_condominio(condominio_id)
        and guardia_ve_unidad(unidad_id)
        and visita_en_ventana_de_porteria(condominio_id, fecha_desde, fecha_hasta, estado, tipo, created_at, registrada_por))
    or puede_coadmin(condominio_id, 'visualizarVisitas'::text)
  );

alter policy visita_alta on public.visita
  with check (
    es_admin_condominio(condominio_id)
    or ((unidad_id is not null) and es_miembro_unidad(unidad_id))
    or ((registrada_por = auth.uid()) and (unidad_id is not null) and es_huesped_con_reserva(unidad_id) and huesped_puede_registrar_visitas(unidad_id))
    or (es_guardia_activo(condominio_id)
        and (registrada_por = auth.uid())
        and (tipo = any (array['amigos'::tipo_visita, 'temporal'::tipo_visita]))
        and (estado = any (array['ingresada'::estado_visita, 'programada'::estado_visita]))
        and (deleted_at is null)
        and (((unidad_id is not null) and (condominio_de_unidad(unidad_id) = condominio_id) and guardia_ve_unidad(unidad_id))
             or ((unidad_id is null) and para_administracion and (tipo = 'temporal'::tipo_visita))))
  );

alter policy visita_cambio on public.visita
  using (
    (es_personal_condominio(condominio_id) and guardia_ve_unidad(unidad_id))
    or ((unidad_id is not null) and puede_operar_unidad_de_su_garita(unidad_id))
    or ((registrada_por = auth.uid()) and (unidad_id is not null) and es_huesped_con_reserva(unidad_id))
  )
  with check (
    (es_personal_condominio(condominio_id) and guardia_ve_unidad(unidad_id))
    or ((unidad_id is not null) and puede_operar_unidad_de_su_garita(unidad_id))
    or ((registrada_por = auth.uid()) and (unidad_id is not null) and es_huesped_con_reserva(unidad_id))
  );

alter policy visita_baja on public.visita
  using (
    (es_personal_condominio(condominio_id) and guardia_ve_unidad(unidad_id))
    or ((unidad_id is not null) and puede_operar_unidad_de_su_garita(unidad_id))
  );

-- Paquetes y sus incidencias
alter policy correspondencia_alta on public.correspondencia
  with check (puede_operar_unidad_de_su_garita(unidad_id));

alter policy correspondencia_baja on public.correspondencia
  using (puede_operar_unidad_de_su_garita(unidad_id));

alter policy correspondencia_cambio on public.correspondencia
  using (puede_operar_unidad_de_su_garita(unidad_id))
  with check (puede_operar_unidad_de_su_garita(unidad_id));

alter policy correspondencia_lectura on public.correspondencia
  using (
    ve_el_dia_a_dia(unidad_id)
    or (es_guardia_de_condominio(condominio_de_unidad(unidad_id)) and guardia_ve_unidad(unidad_id))
    or puede_coadmin(condominio_de_unidad(unidad_id), 'visualizarCorrespondencia'::text)
    or ((huesped_id = auth.uid()) and es_huesped_alojado(unidad_id))
  );

alter policy incidencia_correspondencia_acceso on public.incidencia_correspondencia
  using (exists (select 1 from public.correspondencia c
                  where c.id = incidencia_correspondencia.correspondencia_id
                    and puede_operar_unidad_de_su_garita(c.unidad_id)))
  with check (exists (select 1 from public.correspondencia c
                       where c.id = incidencia_correspondencia.correspondencia_id
                         and puede_operar_unidad_de_su_garita(c.unidad_id)));
