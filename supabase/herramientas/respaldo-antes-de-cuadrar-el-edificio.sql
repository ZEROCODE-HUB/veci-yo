-- Respaldo de lo que tocan 20261210100000_garitas_y_niveles_enlazados_a_torres.sql
-- y 20261210110000_el_guardia_ve_lo_de_su_garita.sql, para correr justo antes de
-- aplicarlas (solo lee). La salida se guarda en
-- VeciYo/respaldos/antes-de-cuadrar-el-edificio-<fecha>.json.
select json_build_object(
  'funciones', (select json_agg(json_build_object(
                  'nombre', p.proname,
                  'argumentos', pg_get_function_identity_arguments(p.oid),
                  'definicion', pg_get_functiondef(p.oid),
                  'permisos', p.proacl::text) order by p.proname)
                  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public'
                   and p.proname in ('puede_ver_visita', 'puede_ver_conversacion_fila',
                                     'nombres_de_correspondencia', 'estancia_por_codigo',
                                     'buscar_estancia_por_codigo', 'trafico_de_porteria',
                                     'visitas_de_amigos_en', 'historial_de_la_estancia',
                                     'es_personal_condominio', 'es_guardia_de_condominio',
                                     'puede_operar_unidad', 'solo_es_guardia')),
  'politicas', (select json_agg(row_to_json(x) order by x.tablename, x.policyname)
                  from pg_policies x
                 where x.schemaname = 'public'
                   and x.tablename in ('visita', 'anotacion_visita', 'correspondencia',
                                       'incidencia_correspondencia', 'porteria',
                                       'nivel_estacionamiento', 'estacionamiento',
                                       'asignacion_estacionamiento', 'torre', 'unidad')),
  'disparadores', (select json_agg(pg_get_triggerdef(t.oid) order by t.tgname)
                     from pg_trigger t join pg_class c on c.oid = t.tgrelid
                    where not t.tgisinternal
                      and c.relname in ('porteria', 'nivel_estacionamiento', 'torre',
                                        'estacionamiento', 'asignacion_estacionamiento', 'unidad')),
  'restricciones', (select json_agg(c.conrelid::regclass || ' ' || c.conname || ' ' || pg_get_constraintdef(c.oid) order by c.conname)
                      from pg_constraint c
                     where c.conrelid in ('public.porteria'::regclass, 'public.nivel_estacionamiento'::regclass,
                                          'public.torre'::regclass, 'public.estacionamiento'::regclass,
                                          'public.unidad'::regclass)),
  'porterias', (select json_agg(row_to_json(x) order by x.condominio_id, x.created_at) from public.porteria x),
  'niveles', (select json_agg(row_to_json(x) order by x.condominio_id, x.orden) from public.nivel_estacionamiento x),
  'torres', (select json_agg(json_build_object('id', t.id, 'condominio_id', t.condominio_id, 'numero', t.numero,
                    'nombre', t.nombre, 'deleted_at', t.deleted_at, 'pisos', t.pisos, 'sotanos', t.sotanos,
                    'cocheras_visitas', t.cocheras_visitas, 'cocheras_privadas', t.cocheras_privadas,
                    'entradas_peatonales', t.entradas_peatonales, 'entradas_vehiculares', t.entradas_vehiculares)
                  order by t.condominio_id, t.numero) from public.torre t),
  'guardias', (select json_agg(json_build_object('id', m.id, 'usuario_id', m.usuario_id,
                    'condominio_id', m.condominio_id, 'rol', m.rol, 'activo', m.activo, 'porteria_id', m.porteria_id)
                  order by m.condominio_id) from public.membresia_condominio m where m.rol = 'guardia'),
  'estacionamientos_por_edificio', (select json_agg(row_to_json(z))
                  from (select condominio_id, tipo,
                               count(*) filter (where torre_id is not null) as con_torre,
                               count(*) filter (where nivel_id is not null) as con_nivel,
                               count(*) as total
                          from public.estacionamiento group by condominio_id, tipo) z),
  'unidades_por_piso', (select json_agg(json_build_object('piso', piso, 'n', n) order by piso)
                          from (select piso, count(*) n from public.unidad group by piso) z),
  'objetos_nuevos_que_ya_existen', (select json_agg(c.relname) from pg_class c
                    join pg_namespace n on n.oid = c.relnamespace
                   where n.nspname = 'public' and c.relname in ('torre_porteria', 'nivel_torre')),
  'ultimas_migraciones', (select json_agg(version order by version desc)
                            from (select version from supabase_migrations.schema_migrations
                                   order by version desc limit 5) z)
) as respaldo;
