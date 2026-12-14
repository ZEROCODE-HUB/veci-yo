-- ============================================================================
-- Seguridad del huésped: la descripción de las cuatro columnas nuevas
-- ============================================================================
-- Toda columna explica para qué sirve (`los-parametros-se-explican-solos`).
-- Y se corrige la de `tiene_sensor`, que desde hoy se llama «Detector de humo».

comment on column public.suscripcion_renta_corta.tiene_camara_exterior is
  'Cámara de seguridad exterior. Lo declara el anfitrión; lo confirma la administración con `verificar_equipamiento`.';
comment on column public.suscripcion_renta_corta.tiene_detector_co is
  'Detector de monóxido de carbono. Lo declara el anfitrión; lo confirma la administración con `verificar_equipamiento`.';
comment on column public.suscripcion_renta_corta.tiene_fuga_agua is
  'Dispositivos de detección de fugas de agua. Lo declara el anfitrión; lo confirma la administración con `verificar_equipamiento`.';
comment on column public.suscripcion_renta_corta.tiene_fuga_gas is
  'Dispositivos de detección de fugas de gas. Lo declara el anfitrión; lo confirma la administración con `verificar_equipamiento`.';
comment on column public.suscripcion_renta_corta.tiene_sensor is
  'Detector de humo (hasta el 14/12/2026, «Sensor de incendio/gas/CO2»). Lo declara el anfitrión; lo confirma la administración con `verificar_equipamiento`.';
