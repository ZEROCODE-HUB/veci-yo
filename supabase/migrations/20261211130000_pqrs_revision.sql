-- Arreglos de la revisión de crear una PQRS (11/12/2026).
--
-- 1. El alta no comprobaba la vivienda: la administración de Roble guardó una
--    PQRS con su propia vivienda de Cedro (otro edificio). La vivienda tiene
--    que ser del mismo edificio y de quien la escribe; la administración y la
--    portería escriben sin vivienda.
-- 2. Al dueño que recibió «Nueva PQRS de tu vivienda» no le llegaba la
--    respuesta. Ahora recibe también cada cambio de estado o respuesta
--    (decisión del 11/12/2026: avisado de todo; responder sigue siendo de la
--    administración).
-- 3. Las PQRS del área «Aplicación» no avisaban a nadie: ahora avisan a la
--    plataforma (staff activo).
-- 4. El aviso al dueño se marcaba «de la administración»: ahora es de su
--    vivienda.

-- 1 ----------------------------------------------------------------------------
drop policy if exists reclamo_alta on public.reclamo;

create policy reclamo_alta on public.reclamo
  for insert to authenticated
  with check (
    creado_por = auth.uid()
    and (
      public.es_miembro_condominio(condominio_id)
      or public.es_huesped_del_condominio(condominio_id)
    )
    and (
      unidad_id is null
      or exists (
        select 1
          from public.membresia_unidad mu
          join public.unidad u on u.id = mu.unidad_id
         where mu.unidad_id = reclamo.unidad_id
           and mu.usuario_id = auth.uid()
           and mu.activo
           and u.condominio_id = reclamo.condominio_id
      )
    )
  );

-- 2 y 3 ------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notificar_reclamo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_quien  uuid := auth.uid();
  v_titulo text := 'PQRS #' || coalesce(new.numero || ' · ', '') || new.titulo;
  v_le_toca_al_dueno boolean := new.unidad_id is not null and (
         new.destinatario = 'propietario'
         or exists (select 1 from public.membresia_unidad h
                    where h.unidad_id = new.unidad_id
                      and h.usuario_id = new.creado_por
                      and h.rol = 'huesped_temporal'));
begin
  if tg_op = 'INSERT' then
    if new.area = 'aplicacion' then
      -- La plataforma, que es quien atiende los reportes de la aplicación.
      insert into public.notificacion
        (usuario_id, condominio_id, tipo, titulo, mensaje, entidad_tipo, entidad_id)
      select distinct s.usuario_id, new.condominio_id, 'reclamo_nuevo'::public.motivo_notificacion,
             'Nueva PQRS de la aplicación', v_titulo, 'reclamo', new.id
      from public.staff_plataforma s
      where s.activo
        and s.usuario_id is distinct from new.creado_por
        and public.quiere_aviso(s.usuario_id, 'reclamo_nuevo', 'app');
      return new;
    end if;

    -- La administración.
    insert into public.notificacion
      (usuario_id, condominio_id, tipo, titulo, mensaje, entidad_tipo, entidad_id)
    select distinct mc.usuario_id, new.condominio_id, 'reclamo_nuevo'::public.motivo_notificacion,
           'Nueva PQRS', v_titulo, 'reclamo', new.id
    from public.membresia_condominio mc
    where mc.condominio_id = new.condominio_id
      and mc.rol in ('administrador', 'coadministrador')
      and mc.activo
      and mc.usuario_id is not null
      and mc.usuario_id is distinct from new.creado_por
      and public.quiere_aviso(mc.usuario_id, 'reclamo_nuevo', 'app');

    -- El anfitrión, si le toca (la misma condición que su lectura).
    if v_le_toca_al_dueno then
      insert into public.notificacion
        (usuario_id, condominio_id, tipo, titulo, mensaje, entidad_tipo, entidad_id)
      select distinct m.usuario_id, new.condominio_id, 'reclamo_nuevo'::public.motivo_notificacion,
             'Nueva PQRS de tu vivienda', v_titulo, 'reclamo', new.id
      from public.membresia_unidad m
      where m.unidad_id = new.unidad_id
        and m.activo
        and m.usuario_id is not null
        and m.rol in ('propietario', 'inquilino_lider')
        and m.usuario_id is distinct from new.creado_por
        and public.quiere_aviso(m.usuario_id, 'reclamo_nuevo', 'app')
        -- Quien ya recibió el de la administración no recibe dos.
        and not exists (select 1 from public.notificacion n
                        where n.usuario_id = m.usuario_id and n.entidad_id = new.id);
    end if;

  elsif (new.estado, new.resolucion) is distinct from (old.estado, old.resolucion) then
    -- Quien la escribió.
    insert into public.notificacion
      (usuario_id, condominio_id, tipo, titulo, mensaje, entidad_tipo, entidad_id)
    select new.creado_por, new.condominio_id, 'reclamo_respondido'::public.motivo_notificacion,
           case new.estado
             when 'resuelto' then 'Tu PQRS se resolvió'
             when 'en_curso' then 'Tu PQRS está en curso'
             else 'Tu PQRS tiene novedades'
           end,
           coalesce(left(new.resolucion, public.parametro_entero('aviso_texto_largo')), v_titulo),
           'reclamo', new.id
    where new.creado_por is not null
      and new.creado_por is distinct from v_quien
      and public.quiere_aviso(new.creado_por, 'reclamo_respondido', 'app');

    -- Y el dueño que recibió el aviso al crearla (11/12/2026).
    if v_le_toca_al_dueno then
      insert into public.notificacion
        (usuario_id, condominio_id, tipo, titulo, mensaje, entidad_tipo, entidad_id)
      select distinct m.usuario_id, new.condominio_id, 'reclamo_respondido'::public.motivo_notificacion,
             case new.estado
               when 'resuelto' then 'Se resolvió una PQRS de tu vivienda'
               when 'en_curso' then 'Una PQRS de tu vivienda está en curso'
               else 'Una PQRS de tu vivienda tiene novedades'
             end,
             coalesce(left(new.resolucion, public.parametro_entero('aviso_texto_largo')), v_titulo),
             'reclamo', new.id
      from public.membresia_unidad m
      where m.unidad_id = new.unidad_id
        and m.activo
        and m.usuario_id is not null
        and m.rol in ('propietario', 'inquilino_lider')
        and m.usuario_id is distinct from new.creado_por
        and m.usuario_id is distinct from v_quien
        and public.quiere_aviso(m.usuario_id, 'reclamo_respondido', 'app');
    end if;
  end if;

  return new;
end;
$function$
;

-- 4 ----------------------------------------------------------------------------
create or replace function public.de_donde_son_mis_avisos(p_ids uuid[])
returns table (notificacion_id uuid, unidad_id uuid, de_la_administracion boolean, de_la_porteria boolean)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with mios as (
    select n.id,
           -- El «Nueva PQRS de tu vivienda» es del dueño, no de la administración (11/12/2026).
           case when n.tipo = 'reclamo_nuevo' and n.titulo = 'Nueva PQRS de tu vivienda'
                then 'reclamo_de_mi_vivienda' else n.tipo::text end as tipo,
           n.entidad_tipo, n.entidad_id
      from public.notificacion n
     where n.id = any (p_ids) and n.usuario_id = auth.uid()
  ),
  con_vivienda as (
    select m.id, m.tipo,
           case m.entidad_tipo
             when 'visita' then (select v.unidad_id from public.visita v where v.id = m.entidad_id)
             when 'reserva_zona' then (select r.unidad_id from public.reserva_zona r where r.id = m.entidad_id)
             when 'correspondencia' then (select c.unidad_id from public.correspondencia c where c.id = m.entidad_id)
             when 'conversacion' then (select c.unidad_id from public.conversacion c where c.id = m.entidad_id)
             when 'reclamo' then (select r.unidad_id from public.reclamo r where r.id = m.entidad_id)
             when 'llamada_internet' then (select l.a_unidad_id from public.llamada_internet l where l.id = m.entidad_id)
           end as unidad_id
      from mios m
  )
  select cv.id,
         -- La vivienda solo si quien pregunta es de ella: si no, el aviso le
         -- llegó por su trabajo en el edificio.
         case when cv.tipo not in ('reserva_por_aprobar', 'reclamo_nuevo', 'prorroga_solicitada', 'prorroga_respondida')
                and exists (
                  select 1 from public.membresia_unidad mu
                   where mu.unidad_id = cv.unidad_id and mu.usuario_id = auth.uid() and mu.activo)
              then cv.unidad_id end,
         cv.tipo in ('reserva_por_aprobar', 'reclamo_nuevo', 'prorroga_solicitada'),
         cv.tipo = 'prorroga_respondida'
    from con_vivienda cv;
$$;
