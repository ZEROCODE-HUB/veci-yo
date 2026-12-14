-- ============================================================================
-- Seguridad del huésped: siete equipos (14/12/2026)
-- ============================================================================
-- Mijael pidió que «Confianza del departamento» pase a llamarse «Seguridad del
-- huésped» y que tenga esta lista:
--
--   Cámara de seguridad exterior
--   Monitor de decibeles de ruido activo      (antes «Dispositivo antirruido»)
--   Detector de monóxido de carbono
--   Detector de humo                          (antes «Sensor de incendio/gas/CO2»)
--   Señalética de no fumar
--   Dispositivos de detección de fugas de agua
--   Dispositivos de detección de fugas de gas
--
-- Cada casilla es una columna `tiene_*` de `suscripcion_renta_corta` (así
-- nació el 07/10/2026), así que se agregan cuatro. Las tres que ya existían se
-- quedan con lo que tenían: solo cambia su nombre en la lista. «Sensor de
-- incendio» pasa a «Detector de humo», que es lo que se suele tener; quien
-- además tenga de gas o de CO lo marca aparte.
--
-- Aditiva: columnas nuevas con `false`, nada se borra.

-- 1. Las columnas ------------------------------------------------------------

alter table public.suscripcion_renta_corta
  add column if not exists tiene_camara_exterior boolean not null default false,
  add column if not exists tiene_detector_co     boolean not null default false,
  add column if not exists tiene_fuga_agua       boolean not null default false,
  add column if not exists tiene_fuga_gas        boolean not null default false;

-- 2. Cambiar una casilla sigue borrando la comprobación de la administración --

drop trigger if exists suscripcion_caducar_verificacion on public.suscripcion_renta_corta;

create trigger suscripcion_caducar_verificacion
  before update on public.suscripcion_renta_corta
  for each row
  when (
    old.tiene_antirruido is distinct from new.tiene_antirruido
    or old.tiene_no_fumar is distinct from new.tiene_no_fumar
    or old.tiene_sensor is distinct from new.tiene_sensor
    or old.tiene_camara_exterior is distinct from new.tiene_camara_exterior
    or old.tiene_detector_co is distinct from new.tiene_detector_co
    or old.tiene_fuga_agua is distinct from new.tiene_fuga_agua
    or old.tiene_fuga_gas is distinct from new.tiene_fuga_gas
  )
  execute function public.caducar_verificacion_de_equipamiento();

-- 3. La lista, con los nombres y el orden que pidió Mijael -------------------

update public.catalogo_opcion
   set etiqueta = 'Monitor de decibeles de ruido activo', orden = 2
 where catalogo = 'equipamiento_obligatorio' and codigo = 'antirruido';

update public.catalogo_opcion
   set etiqueta = 'Detector de humo', orden = 4, extra = extra || '{"icono": "💨"}'::jsonb
 where catalogo = 'equipamiento_obligatorio' and codigo = 'sensor';

update public.catalogo_opcion set orden = 5
 where catalogo = 'equipamiento_obligatorio' and codigo = 'no_fumar';

insert into public.catalogo_opcion (catalogo, codigo, etiqueta, orden, activo, pais, extra)
select v.catalogo::public.nombre_catalogo, v.codigo, v.etiqueta, v.orden, true, null, v.extra::jsonb
  from (values
    ('equipamiento_obligatorio', 'camara_exterior', 'Cámara de seguridad exterior', 1,
     '{"icono": "📹", "clave_en_codigo": "camaraExterior"}'),
    ('equipamiento_obligatorio', 'detector_co', 'Detector de monóxido de carbono', 3,
     '{"icono": "⚠️", "clave_en_codigo": "detectorCo"}'),
    ('equipamiento_obligatorio', 'fuga_agua', 'Dispositivos de detección de fugas de agua', 6,
     '{"icono": "💧", "clave_en_codigo": "fugaAgua"}'),
    ('equipamiento_obligatorio', 'fuga_gas', 'Dispositivos de detección de fugas de gas', 7,
     '{"icono": "🔥", "clave_en_codigo": "fugaGas"}')
  ) as v(catalogo, codigo, etiqueta, orden, extra)
 where not exists (
   select 1 from public.catalogo_opcion o
    where o.catalogo = v.catalogo::public.nombre_catalogo and o.codigo = v.codigo
 );

-- 4. Guardar el alojamiento: cuatro argumentos más ---------------------------
--
-- Se borra y se rehace: con argumentos nuevos, `create or replace` crearía una
-- segunda versión y las llamadas quedarían ambiguas.

drop function if exists public.guardar_alojamiento(
  uuid, text, integer, integer, integer, integer, integer, boolean, boolean,
  text, text, boolean, boolean, text, text, text, boolean, boolean, boolean,
  boolean, boolean, text, text, boolean, text, text, text, text, text);

create function public.guardar_alojamiento(
  p_unidad_id uuid,
  p_descripcion text default null,
  p_num_habitaciones integer default null,
  p_max_huespedes integer default null,
  p_estacionamientos integer default null,
  p_estancia_minima integer default null,
  p_estancia_maxima integer default null,
  p_permite_mascotas boolean default null,
  p_apto_ninos boolean default null,
  p_visitas_de_huespedes text default null,
  p_rnt text default null,
  p_publicado_airbnb boolean default null,
  p_publicado_booking boolean default null,
  p_otras_plataformas text default null,
  p_pms text default null,
  p_ical_url text default null,
  p_tiene_antirruido boolean default null,
  p_tiene_no_fumar boolean default null,
  p_tiene_sensor boolean default null,
  p_ocultar_numero boolean default null,
  p_ocultar_contacto boolean default null,
  p_checkin_desde text default null,
  p_checkin_hasta text default null,
  p_checkin_24h boolean default null,
  p_wifi_nombre text default null,
  p_wifi_password text default null,
  p_puerta_password text default null,
  p_instrucciones text default null,
  p_notas text default null,
  p_tiene_camara_exterior boolean default null,
  p_tiene_detector_co boolean default null,
  p_tiene_fuga_agua boolean default null,
  p_tiene_fuga_gas boolean default null
)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp', 'vault'
as $function$
declare
  v_libro       public.libro_huesped;
  v_wifi_id     uuid;
  v_puerta_id   uuid;
begin
  if not public.puede_configurar_alojamiento(p_unidad_id) then
    raise exception 'No podes configurar el alojamiento de esta vivienda';
  end if;
  update public.suscripcion_renta_corta set
    descripcion              = coalesce(p_descripcion, descripcion),
    num_habitaciones         = coalesce(p_num_habitaciones, num_habitaciones),
    max_huespedes            = coalesce(p_max_huespedes, max_huespedes),
    estacionamientos_huesped = coalesce(p_estacionamientos, estacionamientos_huesped),
    estancia_minima_noches   = coalesce(p_estancia_minima, estancia_minima_noches),
    estancia_maxima_noches   = coalesce(p_estancia_maxima, estancia_maxima_noches),
    permite_mascotas         = coalesce(p_permite_mascotas, permite_mascotas),
    apto_ninos               = coalesce(p_apto_ninos, apto_ninos),
    visitas_de_huespedes     = coalesce(
                                 p_visitas_de_huespedes::public.visitas_de_huesped,
                                 visitas_de_huespedes),
    rnt                      = coalesce(p_rnt, rnt),
    publicado_airbnb         = coalesce(p_publicado_airbnb, publicado_airbnb),
    publicado_booking        = coalesce(p_publicado_booking, publicado_booking),
    otras_plataformas        = coalesce(p_otras_plataformas, otras_plataformas),
    pms                      = coalesce(p_pms, pms),
    ical_url                 = coalesce(p_ical_url, ical_url),
    tiene_antirruido         = coalesce(p_tiene_antirruido, tiene_antirruido),
    tiene_no_fumar           = coalesce(p_tiene_no_fumar, tiene_no_fumar),
    tiene_sensor             = coalesce(p_tiene_sensor, tiene_sensor),
    tiene_camara_exterior    = coalesce(p_tiene_camara_exterior, tiene_camara_exterior),
    tiene_detector_co        = coalesce(p_tiene_detector_co, tiene_detector_co),
    tiene_fuga_agua          = coalesce(p_tiene_fuga_agua, tiene_fuga_agua),
    tiene_fuga_gas           = coalesce(p_tiene_fuga_gas, tiene_fuga_gas),
    ocultar_numero           = coalesce(p_ocultar_numero, ocultar_numero),
    ocultar_contacto         = coalesce(p_ocultar_contacto, ocultar_contacto),
    /*
      Una cadena vacia **si** borra aqui, al reves que las contrasenas del
      libro. «Sin hora de entrada» es un estado que el anfitrion puede querer, y
      sin esto no habria forma de volver atras despues de poner una.
    */
    checkin_desde            = case
                                 when p_checkin_desde is null then checkin_desde
                                 when btrim(p_checkin_desde) = '' then null
                                 else p_checkin_desde::time
                               end,
    checkin_hasta            = case
                                 when p_checkin_hasta is null then checkin_hasta
                                 when btrim(p_checkin_hasta) = '' then null
                                 else p_checkin_hasta::time
                               end,
    checkin_24h              = coalesce(p_checkin_24h, checkin_24h)
  where unidad_id = p_unidad_id;
  if not found then
    raise exception 'Esta vivienda no tiene una suscripcion de renta corta';
  end if;
  select * into v_libro from public.libro_huesped where unidad_id = p_unidad_id;
  if v_libro.id is null then
    insert into public.libro_huesped (unidad_id) values (p_unidad_id)
    returning * into v_libro;
  end if;
  -- Una contrasena vacia no borra la que hay: el formulario llega vacio porque
  -- no se puede releer, no porque se quiera quitar.
  if coalesce(btrim(p_wifi_password), '') <> '' then
    select id into v_wifi_id from vault.secrets
     where name = 'wifi_' || p_unidad_id::text;
    if v_wifi_id is null then
      v_wifi_id := vault.create_secret(
        p_wifi_password, 'wifi_' || p_unidad_id::text, 'Clave del wifi');
    else
      perform vault.update_secret(
        v_wifi_id, p_wifi_password, 'wifi_' || p_unidad_id::text, 'Clave del wifi');
    end if;
  end if;
  if coalesce(btrim(p_puerta_password), '') <> '' then
    select id into v_puerta_id from vault.secrets
     where name = 'puerta_' || p_unidad_id::text;
    if v_puerta_id is null then
      v_puerta_id := vault.create_secret(
        p_puerta_password, 'puerta_' || p_unidad_id::text, 'Clave de la puerta');
    else
      perform vault.update_secret(
        v_puerta_id, p_puerta_password, 'puerta_' || p_unidad_id::text,
        'Clave de la puerta');
    end if;
  end if;
  update public.libro_huesped set
    wifi_nombre            = coalesce(p_wifi_nombre, wifi_nombre),
    wifi_password_secret   = coalesce(v_wifi_id, wifi_password_secret),
    puerta_password_secret = coalesce(v_puerta_id, puerta_password_secret),
    instrucciones          = coalesce(p_instrucciones, instrucciones),
    notas                  = coalesce(p_notas, notas)
  where id = v_libro.id;
end;
$function$;

-- 5. La lista de renta corta devuelve las siete ------------------------------
--
-- Cambia su `returns table`: hay que borrarla y rehacerla.

drop function if exists public.unidades_renta_corta(uuid, boolean);

create function public.unidades_renta_corta(
  p_condominio_id uuid,
  p_como_personal boolean default true
)
returns table (
  unidad_id uuid,
  codigo text,
  torre_numero integer,
  piso integer,
  estado text,
  anfitrion text,
  anfitrion_tel text,
  propietario text,
  propietario_tel text,
  administrador text,
  administrador_tel text,
  permite_mascotas boolean,
  tiene_antirruido boolean,
  tiene_no_fumar boolean,
  tiene_sensor boolean,
  verificada_en timestamptz,
  verificada_por_nombre text,
  tiene_camara_exterior boolean,
  tiene_detector_co boolean,
  tiene_fuga_agua boolean,
  tiene_fuga_gas boolean
)
language sql
stable
security definer
set search_path to 'public'
as $function$
  with quien as (
    select
      m.unidad_id,
      max(m.nombre)   filter (where m.es_anfitrion_primario) as anfitrion,
      max(m.telefono) filter (where m.es_anfitrion_primario) as anfitrion_tel,
      max(m.nombre)   filter (where m.rol = 'propietario')   as propietario,
      max(m.telefono) filter (where m.rol = 'propietario')   as propietario_tel,
      max(m.nombre)   filter (where m.es_admin_primario)     as administrador,
      max(m.telefono) filter (where m.es_admin_primario)     as administrador_tel
    from public.membresia_unidad m
    where m.activo
    group by m.unidad_id
  )
  select
    u.id,
    case when visible.ok then u.codigo end,
    t.numero,
    case when visible.ok then u.piso end,
    case s.estado
      when 'activa'    then 'Inscripto'
      when 'vencida'   then 'Pendiente'
      when 'cancelada' then 'No inscripto'
    end,
    q.anfitrion,
    case when contacto.ok then q.anfitrion_tel end,
    q.propietario,
    case when contacto.ok then q.propietario_tel end,
    q.administrador,
    q.administrador_tel,
    coalesce(pv.corta_permite_mascotas, false),
    s.tiene_antirruido,
    s.tiene_no_fumar,
    s.tiene_sensor,
    s.verificada_en,
    -- Sin fecha no hay verificación vigente, así que el nombre tampoco se
    -- enseña: lo que queda en la columna es constancia de la anterior.
    case when s.verificada_en is not null then
      nullif(trim(coalesce(pr.nombre, '') || ' ' || coalesce(pr.apellido, '')), '')
    end,
    s.tiene_camara_exterior,
    s.tiene_detector_co,
    s.tiene_fuga_agua,
    s.tiene_fuga_gas
  from public.suscripcion_renta_corta s
  join public.unidad u on u.id = s.unidad_id
  join public.torre t on t.id = u.torre_id
  left join quien q on q.unidad_id = u.id
  left join public.permiso_vivienda pv on pv.unidad_id = u.id
  left join public.perfil pr on pr.id = s.verificada_por
  cross join lateral (
    select
      public.es_miembro_unidad(u.id)
      or (p_como_personal and public.es_personal_condominio(p_condominio_id))
      as privilegiado
  ) rol
  cross join lateral (
    select (not s.ocultar_numero) or rol.privilegiado as ok
  ) visible
  cross join lateral (
    select (not s.ocultar_contacto) or rol.privilegiado as ok
  ) contacto
  where u.condominio_id = p_condominio_id
    and u.deleted_at is null
    and public.es_miembro_condominio(p_condominio_id)
    -- Desde el 16/10/2026: la lista es de la portería y la administración.
    -- Un vecino solo ve las suyas.
    and rol.privilegiado
  order by t.numero, u.codigo;
$function$;
