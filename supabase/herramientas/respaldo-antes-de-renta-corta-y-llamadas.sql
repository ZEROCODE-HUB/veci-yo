-- Respaldo de lo que tocan 20261204100000_huesped_no_verificado.sql,
-- 20261204110000_horario_de_salida.sql,
-- 20261204150000_llamadas_con_rol_y_turno_del_profesional.sql y
-- 20261204160000_tra_y_sire_solo_en_colombia.sql, para correr justo antes de
-- aplicarlas (solo lee). Las cuatro solo cambian estructura y funciones: no hay
-- escrituras de datos fuera de funciones. La salida se guarda en
-- VeciYo/respaldos/antes-de-renta-corta-y-llamadas-<fecha>.json.
with nombres(n) as (
  values ('anotar_sin_verificacion'), ('requiere_revision_manual'), ('resolver_revision_manual'),
         ('sin_verificacion_solo_por_su_funcion'), ('guardar_horario_de_salida'), ('horario_de_salida'),
         ('no_entra_despues_de_la_salida'), ('profesional_fuera_de_turno'), ('quienes_reciben_la_llamada'),
         ('esta_en_la_llamada'), ('rechazar_llamada_de'), ('llamar_a_quien'), ('se_puede_llamar_por_la_app'),
         ('quienes_contestan_en_la_vivienda'), ('reporta_tra_y_sire_en'), ('exigir_tra_y_sire_en'),
         ('lo_que_trae_la_renta_corta'), ('datos_para_la_tra'), ('datos_para_el_sire'),
         ('ajustar_datos_de_la_tra'), ('guardar_token_tra'), ('tra_no_se_arma_sin_token'),
         ('puede_reportar_tra'), ('reporte_legal_solo_en_colombia'), ('reporta_tra_y_sire_de_la_unidad')
)
select json_build_object(
  'funciones', (select json_agg(json_build_object(
                         'firma', p.oid::regprocedure::text,
                         'permisos', p.proacl::text,
                         'definicion', pg_get_functiondef(p.oid)) order by p.proname, p.oid::regprocedure::text)
                  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public' and p.proname in (select n from nombres)),
  'funciones_que_no_existian', (select json_agg(x.n order by x.n) from nombres x
                                 where not exists (select 1 from pg_proc p join pg_namespace s on s.oid = p.pronamespace
                                                    where s.nspname = 'public' and p.proname = x.n)),
  'disparadores', (select json_agg(json_build_object('tabla', t.tgrelid::regclass::text, 'nombre', t.tgname,
                                                     'definicion', pg_get_triggerdef(t.oid)) order by 1)
                     from pg_trigger t
                    where not t.tgisinternal
                      and t.tgrelid in ('public.invitado'::regclass, 'public.reporte_legal'::regclass,
                                        'public.reporte_tra'::regclass, 'public.suscripcion_renta_corta'::regclass)),
  'columnas', (select json_agg(json_build_object('tabla', c.table_name, 'columna', c.column_name,
                                                 'tipo', c.data_type, 'nulo', c.is_nullable,
                                                 'defecto', c.column_default) order by c.table_name, c.ordinal_position)
                 from information_schema.columns c
                where c.table_schema = 'public' and c.table_name in ('invitado', 'suscripcion_renta_corta')),
  'restricciones', (select json_agg(json_build_object('tabla', r.conrelid::regclass::text, 'nombre', r.conname,
                                                      'definicion', pg_get_constraintdef(r.oid)) order by 1)
                      from pg_constraint r
                     where r.conrelid in ('public.invitado'::regclass, 'public.suscripcion_renta_corta'::regclass)),
  'migraciones_registradas', (select json_agg(version order by version desc)
                                from (select version from supabase_migrations.schema_migrations
                                       order by version desc limit 5) v)
) as respaldo;
