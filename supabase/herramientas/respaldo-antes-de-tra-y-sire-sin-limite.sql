-- Respaldo de lo que toca 20261203200000_tra_y_sire_sin_limite.sql, para
-- correr justo antes de aplicarla (solo lee). La salida se guarda en
-- VeciYo/respaldos/antes-de-tra-y-sire-sin-limite-<fecha>.json.
select json_build_object(
  'funciones', (select json_agg(pg_get_functiondef(p.oid) order by p.proname)
                  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public'
                   and p.proname in ('reporte_gasta_cupo', 'lo_que_trae_la_renta_corta',
                                     'mis_cupos_de_reporte', 'comprar_paquete_de_reportes')),
  'planes', (select json_agg(row_to_json(x)) from public.plan_suscripcion x
              where x.clave in ('paquete_tra', 'paquete_sire')),
  'ajustes', (select json_agg(row_to_json(x)) from public.configuracion_plataforma x
               where x.clave in ('tra_incluidas', 'sire_incluidas', 'tra_paquete_tamano', 'sire_paquete_tamano')),
  'paquete_reportes', (select coalesce(json_agg(row_to_json(x)), '[]') from public.paquete_reportes x)
) as respaldo;
