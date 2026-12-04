-- ============================================================================
-- Huésped no verificado: el anfitrión sin verificaciones lo aprueba a mano
-- (04/12/2026, pedido del cliente)
-- ============================================================================
-- Si la vivienda se quedó sin verificaciones de antecedentes (el cupo del mes
-- gastado y sin extras), `anotar_verificacion` no anota nada y la consulta no
-- se lanza. Hasta hoy eso no dejaba rastro: el huésped quedaba en «se consulta
-- sola al cerrar el preregistro» para siempre y nadie se enteraba.
--
-- Ahora:
--   · `invitado.sin_verificacion` (enum, nunca texto) dice que esa persona se
--     quedó sin verificar y por qué; `sin_verificacion_en`, cuándo. Solo lo
--     escribe `anotar_sin_verificacion`, que es interna (clave de servicio) y
--     comprueba ella misma que de verdad no quedan;
--   · al anfitrión le llega el aviso «Huésped no verificado»;
--   · la persona pasa a «requiere revisión manual», y el anfitrión la aprueba
--     o no con `resolver_revision_manual` (quién y cuándo ya quedaban en
--     `revision_anfitrion_por` con FK y `revision_anfitrion_en`). Aprobar a
--     alguien sin verificar exige una justificación;
--   · si algún día se vuelve a consultar y sale una verificación, esa fila
--     manda y deja de pedir revisión por esto. Hoy comprar extras NO vuelve a
--     consultar a quien ya quedó sin verificar (duda abierta con el cliente).
--
-- No toca `anotar_verificacion`: sigue fallando sin cupo, que es lo que
-- impide pagar una consulta sin tener de dónde descontarla. Quien la llama
-- (`verificar-antecedentes`) anota después el «sin verificar».
--
-- Aditiva: un enum, dos columnas, un disparador y tres funciones (dos con la
-- misma firma de siempre).

do $$
begin
  if not exists (select 1 from pg_type where typname = 'motivo_sin_verificacion') then
    create type public.motivo_sin_verificacion as enum ('sin_cupo');
  end if;
end $$;

comment on type public.motivo_sin_verificacion is
  'Por qué una persona se quedó sin verificación de antecedentes. sin_cupo: la vivienda no tenía verificaciones del mes ni extras (04/12/2026).';

alter table public.invitado
  add column if not exists sin_verificacion public.motivo_sin_verificacion,
  add column if not exists sin_verificacion_en timestamptz;

comment on column public.invitado.sin_verificacion is
  'Si esta persona se quedó sin verificación de antecedentes, y por qué. Solo lo escribe anotar_sin_verificacion (04/12/2026).';
comment on column public.invitado.sin_verificacion_en is
  'Cuándo se anotó que esta persona se quedó sin verificación de antecedentes.';

alter table public.invitado
  drop constraint if exists invitado_sin_verificacion_con_fecha;
alter table public.invitado
  add constraint invitado_sin_verificacion_con_fecha
  check ((sin_verificacion is null) = (sin_verificacion_en is null));

/*
  Es una afirmación sobre una persona y sobre el saldo del anfitrión: nadie la
  escribe por la puerta de atrás. La portería y el anfitrión pueden editar
  filas de invitado por RLS, y RLS no sabe comparar el valor viejo con el nuevo.
*/
create or replace function public.sin_verificacion_solo_por_su_funcion()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is not null
     and (tg_op = 'INSERT' and (new.sin_verificacion is not null or new.sin_verificacion_en is not null)
          or tg_op = 'UPDATE' and (new.sin_verificacion, new.sin_verificacion_en)
             is distinct from (old.sin_verificacion, old.sin_verificacion_en)) then
    raise exception 'Que un huesped quedo sin verificar lo anota solo el sistema';
  end if;
  return new;
end;
$$;

comment on function public.sin_verificacion_solo_por_su_funcion() is
  'Impide que una sesión cambie invitado.sin_verificacion: lo escribe solo anotar_sin_verificacion, con la clave de servicio.';

drop trigger if exists invitado_sin_verificacion_solo_por_su_funcion on public.invitado;
create trigger invitado_sin_verificacion_solo_por_su_funcion
  before insert or update on public.invitado
  for each row execute function public.sin_verificacion_solo_por_su_funcion();

/*
  Lo llama `verificar-antecedentes` cuando `anotar_verificacion` no pudo
  descontar. No se fía de quien llama: vuelve a mirar el saldo y que la persona
  no tenga ya una verificación. Devuelve si la anotó.
*/
create or replace function public.anotar_sin_verificacion(p_invitado_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  i        public.invitado%rowtype;
  v        public.visita%rowtype;
  c        record;
begin
  select * into i from public.invitado where id = p_invitado_id;
  if i.id is null then
    raise exception 'Ese huesped no existe';
  end if;
  if i.sin_verificacion is not null or i.es_menor then
    return false;
  end if;
  if exists (select 1 from public.verificacion_antecedentes va
             where va.invitado_id = p_invitado_id
               and va.resultado <> 'error_proveedor') then
    return false;
  end if;

  select * into v from public.visita where id = i.visita_id;
  if v.tipo is distinct from 'huesped_temporal' then
    return false;
  end if;

  select * into c from public.consumo_verificaciones_de(v.unidad_id);
  -- Sin suscripción no hay plan que se haya agotado.
  if c.incluidas is null then
    return false;
  end if;
  if coalesce(c.suscritas_usadas, 0) < coalesce(c.incluidas, 0)
     or coalesce(c.suplementarias_usadas, 0) < coalesce(c.suplementarias, 0) then
    return false;
  end if;

  -- Solo la primera llamada la anota: dos a la vez no mandan dos avisos.
  update public.invitado
     set sin_verificacion    = 'sin_cupo',
         sin_verificacion_en = now()
   where id = p_invitado_id
     and sin_verificacion is null;
  if not found then
    return false;
  end if;

  perform public.notificar_anfitrion(
    v.unidad_id, 'verificacion_requiere_revision',
    'Huésped no verificado',
    i.nombre || ': no te quedaban verificaciones de antecedentes, así que no se revisó. '
      || 'Apruébalo a mano con una justificación.',
    'visita', v.id
  );
  return true;
end;
$$;

comment on function public.anotar_sin_verificacion(uuid) is
  'Anota que un huésped se quedó sin verificación de antecedentes porque la vivienda no tenía cupo ni extras, y avisa al anfitrión. Comprueba el saldo ella misma. Interna: la llama verificar-antecedentes con la clave de servicio.';

revoke all on function public.anotar_sin_verificacion(uuid) from public, anon, authenticated;
grant execute on function public.anotar_sin_verificacion(uuid) to service_role;

-- La revisión manual también cuando se quedó sin verificar.
create or replace function public.requiere_revision_manual(p_invitado_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  select exists (
    select 1 from public.invitado i
    where i.id = p_invitado_id
      and (
        (
          not i.es_menor
          and (
            i.incapacidad_declarado_por_invitado_id is not null
            or exists (
              select 1 from public.verificacion_antecedentes va
              where va.invitado_id = i.id
                and va.resultado in ('rechazada', 'error_proveedor')
            )
            or (
              i.sin_verificacion is not null
              and not exists (
                select 1 from public.verificacion_antecedentes va
                where va.invitado_id = i.id
              )
            )
          )
        )
        or (i.es_menor and i.revision_menor in ('no_se_parece_seguro', 'no_se_parece_revisar'))
      )
  );
$function$;

comment on function public.requiere_revision_manual(uuid) is
  'Verdadero si esa persona necesita la decision del anfitrion: hallazgo en el informe, consulta que no se pudo hacer, incapacidad declarada, quedó sin verificar por falta de cupo, o menor que no se pareció a su documento.';

/*
  La misma función de siempre, con una regla más: aprobar a alguien que no se
  verificó pide la justificación, igual que no autorizar pide el motivo.
*/
create or replace function public.resolver_revision_manual(p_invitado_id uuid, p_aprobar boolean, p_nota text default null::text)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  i public.invitado%rowtype;
  v public.visita%rowtype;
  v_nota text := nullif(btrim(coalesce(p_nota, '')), '');
begin
  if not public.es_anfitrion_del_invitado(p_invitado_id) then
    raise exception 'Solo el anfitrion del alojamiento puede decidir esto';
  end if;

  if not public.requiere_revision_manual(p_invitado_id) then
    raise exception 'Esta persona no necesita revision manual';
  end if;

  if not p_aprobar and v_nota is null then
    raise exception 'Escribe por que no la autorizas';
  end if;

  if p_aprobar and v_nota is null
     and exists (select 1 from public.invitado x
                 where x.id = p_invitado_id
                   and x.sin_verificacion is not null
                   and not exists (select 1 from public.verificacion_antecedentes va
                                   where va.invitado_id = x.id)) then
    raise exception 'Escribe por que lo apruebas sin verificar'
      using errcode = 'check_violation';
  end if;

  perform set_config('veciyo.revision_anfitrion', 'si', true);

  update public.invitado
     set revision_anfitrion      = case when p_aprobar then 'aprobada' else 'rechazada' end::decision_revision,
         revision_anfitrion_nota = v_nota,
         revision_anfitrion_por  = auth.uid(),
         revision_anfitrion_en   = now()
   where id = p_invitado_id
  returning * into i;

  -- Un menor que la portería marcó: que lo sepa la portería (hueco 18).
  if i.es_menor and i.revision_menor in ('no_se_parece_revisar', 'no_se_parece_seguro') then
    select * into v from public.visita where id = i.visita_id;

    insert into public.notificacion
      (usuario_id, condominio_id, tipo, titulo, mensaje, entidad_tipo, entidad_id)
    select distinct mc.usuario_id, v.condominio_id, 'menor_revisado'::public.motivo_notificacion,
      case when p_aprobar then 'El anfitrión aprobó a un menor'
           else 'El anfitrión no autorizó a un menor' end,
      case
        when p_aprobar and i.revision_menor = 'no_se_parece_revisar' then
          i.nombre || ' ya puede entrar: el anfitrión lo aprobó y se hace responsable.'
        when p_aprobar then
          'El anfitrión aprobó a ' || i.nombre || ' y se hace responsable.'
        when i.revision_menor = 'no_se_parece_revisar' then
          i.nombre || ' no puede entrar. Motivo del anfitrión: ' || v_nota
        else
          'El anfitrión no autorizó a ' || i.nombre || ', que ya entró. Motivo: ' || v_nota
      end,
      'visita', v.id
    from public.membresia_condominio mc
    where mc.condominio_id = v.condominio_id
      and mc.rol = 'guardia'
      and mc.activo
      and mc.usuario_id is not null
      and public.quiere_aviso(mc.usuario_id, 'menor_revisado', 'app');
  end if;
end;
$function$;

comment on function public.resolver_revision_manual(uuid, boolean, text) is
  'El anfitrion aprueba (bajo su responsabilidad) o rechaza a una persona que requiere revision manual. Queda anotado quien y cuando. No autorizar pide el motivo; aprobar a alguien sin verificar, la justificación.';
