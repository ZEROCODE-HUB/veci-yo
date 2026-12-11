-- El S.O.S. del edificio en el que se trabaja (11/12/2026).
--
-- `sos_activas()` e `historial_sos()` devolvían las alarmas de **todos** los
-- edificios donde quien pregunta es personal. Con la cuenta multirol
-- (administradora de Arce y de Roble, guardia de Pino) la alarma de Roble
-- sonaba y se podía atender trabajando en Arce. Lo encontró la revisión de
-- «qué pantallas mezclan edificios» después de que el cliente viera visitas de
-- otro edificio en uno vacío.
--
-- Las dos reciben ahora el edificio del rol activo. Sin él (`null`) responden
-- como antes, para no romper a nadie que aún llame sin el parámetro.

drop function if exists public.sos_activas();

create function public.sos_activas(p_condominio_id uuid default null)
 returns table(id uuid, activada_en timestamp with time zone, unidad text, torre integer, quien text, telefono text)
 language sql
 stable security definer
 set search_path to 'public', 'pg_temp'
as $function$
  select a.id, a.activada_en, u.codigo, t.numero::int,
         nullif(btrim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellido, '')), ''),
         p.telefono
  from public.alarma_sos a
  left join public.unidad u on u.id = a.unidad_id
  left join public.torre t on t.id = u.torre_id
  left join public.perfil p on p.id = a.usuario_id
  where a.cerrada_en is null
    and (p_condominio_id is null or a.condominio_id = p_condominio_id)
    and public.es_personal_condominio(a.condominio_id)
    -- La administración siempre; un guardia, solo de turno.
    and (exists (
           select 1 from public.membresia_condominio mc
           where mc.condominio_id = a.condominio_id and mc.usuario_id = auth.uid()
             and mc.activo and mc.rol <> 'guardia'
         )
         or public.guardia_atiende_ahora(a.condominio_id, auth.uid()))
  order by a.activada_en desc;
$function$;

comment on function public.sos_activas(uuid) is
  'Las alarmas de S.O.S. abiertas que la portería o la administración tienen que atender, del edificio indicado (el del rol activo). Sin edificio, de todos los suyos.';

revoke all on function public.sos_activas(uuid) from public;
grant execute on function public.sos_activas(uuid) to authenticated;

drop function if exists public.historial_sos(integer);

create function public.historial_sos(p_limite integer default 50, p_condominio_id uuid default null)
returns table (
  id            uuid,
  activada_en   timestamptz,
  unidad        text,
  quien         text,
  cierre        public.cierre_sos,
  cerrada_en    timestamptz,
  cerrada_por   text,
  incidencia_id uuid,
  es_mia        boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select a.id, a.activada_en, u.codigo,
         nullif(btrim(coalesce(p.nombre, '') || ' ' || coalesce(p.apellido, '')), ''),
         a.cierre, a.cerrada_en,
         nullif(btrim(coalesce(pc.nombre, '') || ' ' || coalesce(pc.apellido, '')), ''),
         (select r.id from public.reclamo r where r.alarma_sos_id = a.id
          order by r.created_at limit 1),
         a.usuario_id = auth.uid()
  from public.alarma_sos a
  left join public.unidad u on u.id = a.unidad_id
  left join public.perfil p on p.id = a.usuario_id
  left join public.perfil pc on pc.id = a.cerrada_por
  where a.usuario_id = auth.uid()
     or (public.es_personal_condominio(a.condominio_id)
         and (p_condominio_id is null or a.condominio_id = p_condominio_id))
  order by a.activada_en desc
  limit least(greatest(coalesce(p_limite, 50), 1), 200);
$fn$;

comment on function public.historial_sos(integer, uuid) is
  'Las alarmas de S.O.S. que le tocan a quien pregunta, de la más reciente a la más vieja: el personal, las del edificio indicado (el del rol activo; sin él, de todos los suyos); cada quien, las suyas. Con quién la cerró y la incidencia, si la hay (hueco 15).';

revoke all on function public.historial_sos(integer, uuid) from public;
grant execute on function public.historial_sos(integer, uuid) to authenticated;
