-- ============================================================================
-- Crear PQRS: sin el área «Documentos antiguos» (14/12/2026)
-- ============================================================================
-- Mijael: «eliminar los Documentos antiguos» del formulario de crear PQRS.
--
-- Se apaga la opción, no se borra: las PQRS que ya se crearon con esa área la
-- siguen nombrando bien (`useLista().etiquetaDe` lee también las apagadas) y
-- el valor del enum se queda, porque hay filas que lo usan. El dueño de la
-- plataforma la puede volver a encender en Panel › Más › Listas.

update public.catalogo_opcion
   set activo = false
 where catalogo = 'areas_de_pqrs'
   and codigo = 'documentos_antiguos'
   and activo;
