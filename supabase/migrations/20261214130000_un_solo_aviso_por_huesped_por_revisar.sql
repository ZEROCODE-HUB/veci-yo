-- ============================================================================
-- «Un huésped necesita tu aprobación», una sola vez (14/12/2026)
-- ============================================================================
-- Mijael recibió tres avisos iguales por el mismo huésped el 11/12/2026, a las
-- 14:00, 14:08 y 14:08.
--
-- La causa: el aviso salía cada vez que `resultado` pasaba a `error_proveedor`
-- o `rechazada`. Cada «Reintentar» de la verificación vuelve a lanzar la
-- consulta: la fila pasa a `pendiente` con el identificador nuevo y, al fallar
-- otra vez, vuelve a `error_proveedor`. Dos reintentos, dos avisos más, con el
-- mismo texto y por el mismo huésped. No eran dispositivos duplicados: las tres
-- filas de `notificacion` son de la misma persona.
--
-- Ahora la fila recuerda qué resultado ya se avisó (`revision_avisada`) y el
-- aviso sale solo si el resultado que pide revisión es otro. Un reintento que
-- vuelve a fallar no avisa; uno que pasa de «no se pudo consultar» a «trae
-- hallazgos» sí, porque es una noticia distinta.
--
-- El disparador pasa a ser BEFORE para poder anotar la columna en la misma
-- escritura.
--
-- De paso, el motivo del aviso cuando la consulta va contra el ambiente de
-- pruebas de tusdatos (`tusdatos-pruebas`): ese ambiente solo reconoce sus
-- documentos de ejemplo, así que con un documento real siempre falla. Se dice
-- eso, y no «no se pudo hacer la consulta», que hacía buscar un fallo que no
-- hay.

alter table public.verificacion_antecedentes
  add column if not exists revision_avisada public.resultado_verificacion;

comment on column public.verificacion_antecedentes.revision_avisada is
  'El último resultado que pide revisión (rechazada o error_proveedor) del que ya se avisó al anfitrión. Un reintento que vuelve al mismo resultado no avisa otra vez (14/12/2026).';

-- Las que ya avisaron no vuelven a avisar al reintentarlas. No toca
-- `resultado`, así que el disparador no salta.
update public.verificacion_antecedentes
   set revision_avisada = resultado
 where resultado in ('rechazada', 'error_proveedor')
   and revision_avisada is null;

create or replace function public.avisar_verificacion_por_revisar()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  i public.invitado%rowtype;
  v public.visita%rowtype;
  v_motivo text;
begin
  if new.resultado not in ('rechazada', 'error_proveedor') then
    return new;
  end if;
  if new.revision_avisada is not distinct from new.resultado then
    return new;
  end if;
  select * into i from public.invitado where id = new.invitado_id;
  select * into v from public.visita where id = i.visita_id;
  if v.id is null then
    return new;
  end if;
  /*
    Una simulada no trae hallazgos, pero sí pide una decisión: la consulta no
    se hizo porque está apagada. Y la del ambiente de pruebas de tusdatos solo
    conoce sus documentos de ejemplo. Se dice así, para que no parezca un fallo
    del proveedor.
  */
  v_motivo := case
    when new.proveedor = 'simulado' then 'la consulta de antecedentes está apagada, así que no se revisó.'
    when new.resultado = 'rechazada' then 'el informe de antecedentes trae hallazgos.'
    when new.proveedor = 'tusdatos-pruebas' then 'la consulta de antecedentes está en modo de pruebas, así que no se revisó.'
    else 'no se pudo hacer la consulta de antecedentes.'
  end;
  perform public.notificar_anfitrion(
    v.unidad_id, 'verificacion_requiere_revision',
    'Un huésped necesita tu aprobación',
    i.nombre || ': ' || v_motivo || ' Revisa su ficha y decide.',
    'visita', v.id
  );
  new.revision_avisada := new.resultado;
  return new;
end;
$function$;

drop trigger if exists verificacion_avisar_por_revisar on public.verificacion_antecedentes;

create trigger verificacion_avisar_por_revisar
  before insert or update of resultado on public.verificacion_antecedentes
  for each row execute function public.avisar_verificacion_por_revisar();
