-- ============================================================================
-- TRA y SIRE extra: se compran, no vencen y se gastan al final (01/12/2026)
-- ============================================================================
-- El cliente: «debería poder comprar más extras, configurable desde el admin,
-- pero sigue oculto. Son cupo extra: si a fin de mes compro 5 y uso 2, al
-- siguiente mes uso mi cupo normal y solo si lo agoto uso el extra».
--
--   · primero el cupo del mes; agotado, los extra;
--   · los extra que sobran pasan al mes siguiente, sin vencer;
--   · de dónde salió cada reporte se anota al reportar (`de_extra`): así un
--     cambio posterior del cupo no reescribe lo ya gastado.
--
-- Aditivo. `cupo_de_reporte` se recrea con dos columnas más al final; las
-- funciones desplegadas siguen leyendo las que ya leían.

insert into public.configuracion_plataforma
  (clave, valor, valor_por_defecto, tipo, unidad, minimo, maximo, ambito, categoria, riesgo, es_publico, descripcion)
values
  ('tra_paquete_tamano', '10', '10', 'entero', 'huéspedes', 1, 1000, 'plataforma', 'renta_corta', 'alto', false,
   'Huéspedes que trae cada paquete extra de TRA que compra el anfitrión. No vencen. Toca el cobro.'),
  ('sire_paquete_tamano', '10', '10', 'entero', 'huéspedes', 1, 1000, 'plataforma', 'renta_corta', 'alto', false,
   'Huéspedes que trae cada paquete extra de SIRE que compra el anfitrión. No vencen. Toca el cobro.')
on conflict (clave) do nothing;

insert into public.plan_suscripcion (clave, nombre, descripcion, periodicidad, activo)
select x.clave::public.clave_plan, x.nombre, x.descripcion, 'mensual', true
from (values
  ('paquete_tra', 'Paquete de TRA', 'Huéspedes adicionales que una vivienda puede reportar a la TRA.'),
  ('paquete_sire', 'Paquete de SIRE', 'Huéspedes adicionales que una vivienda puede reportar al SIRE.')
) x(clave, nombre, descripcion)
where not exists (select 1 from public.plan_suscripcion p where p.clave = x.clave::public.clave_plan);

-- Precio de arranque: el mismo por unidad que el de antecedentes. Se cambia en
-- Precios.
insert into public.precio_plan (plan_id, pais, monto, moneda, vigente_desde)
select p.id, b.pais, b.monto, b.moneda, public.hoy_en_la_plataforma()
from public.plan_suscripcion p
cross join lateral (
  select pr.pais, pr.monto, pr.moneda from public.precio_plan pr
  join public.plan_suscripcion a on a.id = pr.plan_id
  where a.clave = 'paquete_verificaciones' and pr.vigente_hasta is null
) b
where p.clave in ('paquete_tra', 'paquete_sire')
  and not exists (select 1 from public.precio_plan pr where pr.plan_id = p.id);

create table if not exists public.paquete_reportes (
  id uuid primary key default gen_random_uuid(),
  unidad_id uuid not null references public.unidad(id) on delete cascade,
  tipo public.tipo_reporte_legal not null,
  cantidad integer not null check (cantidad > 0),
  comprado_en timestamptz not null default now(),
  comprado_por uuid references auth.users(id) on delete set null default auth.uid(),
  monto numeric(12,2),
  moneda character(3),
  referencia text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.paquete_reportes is
  'Paquetes extra de TRA o de SIRE que compró una vivienda. No vencen; se gastan cuando se acaba el cupo del mes (01/12/2026).';
comment on column public.paquete_reportes.unidad_id is 'La vivienda que lo compró.';
comment on column public.paquete_reportes.tipo is 'Para qué sirve: TRA o SIRE.';
comment on column public.paquete_reportes.cantidad is 'Cuántos huéspedes trae. Nace de tra_paquete_tamano o sire_paquete_tamano.';
comment on column public.paquete_reportes.comprado_en is 'Cuándo se compró.';
comment on column public.paquete_reportes.comprado_por is 'Quién lo compró.';
comment on column public.paquete_reportes.monto is 'Lo que costó el paquete entero, con el precio vigente ese día.';
comment on column public.paquete_reportes.moneda is 'Moneda del monto.';
comment on column public.paquete_reportes.referencia is 'Referencia del pago, cuando haya pasarela.';
create index if not exists paquete_reportes_unidad on public.paquete_reportes (unidad_id, tipo);
drop trigger if exists paquete_reportes_tocar_updated_at on public.paquete_reportes;
create trigger paquete_reportes_tocar_updated_at before update on public.paquete_reportes
  for each row execute function public.tocar_updated_at();

alter table public.paquete_reportes enable row level security;
drop policy if exists paquete_reportes_lectura on public.paquete_reportes;
create policy paquete_reportes_lectura on public.paquete_reportes
  for select to authenticated using (public.puede_configurar_alojamiento(unidad_id));
-- Se escribe solo por `comprar_paquete_de_reportes`.
revoke insert, update, delete on public.paquete_reportes from anon, authenticated;

alter table public.reporte_legal
  add column if not exists de_extra boolean not null default false;
comment on column public.reporte_legal.de_extra is
  'Si este reporte se descontó de los extra comprados y no del cupo del mes. Lo pone la base al reportar.';

-- ---------------------------------------------------------------------------
-- Las cuentas de una vivienda
-- ---------------------------------------------------------------------------
create or replace function public.cuenta_de_reportes(
  p_unidad_id uuid, p_tipo public.tipo_reporte_legal, p_simulado boolean
)
returns table(incluidos integer, usados integer, extras integer, extras_usados integer)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  with reportados as (
    -- Una persona es un reporte, aunque tenga entrada y salida.
    select r.invitado_id,
           bool_or(r.de_extra) as de_extra,
           min(coalesce(r.enviado_en, r.created_at))
             at time zone public.zona_horaria_del_condominio(public.condominio_de_unidad(p_unidad_id)) as cuando
    from public.reporte_legal r
    join public.invitado i on i.id = r.invitado_id
    join public.visita v on v.id = i.visita_id
    where v.unidad_id = p_unidad_id
      and r.tipo = p_tipo
      and (r.estado = 'enviado' or (p_simulado and r.estado = 'simulado'))
    group by r.invitado_id
  )
  select
    case p_tipo when 'tra' then s.tra_base else s.sire_base end,
    (select count(*)::int from reportados
      where not de_extra
        and date_trunc('month', cuando)
          = date_trunc('month', public.hoy_en_la_unidad(p_unidad_id)::timestamp)),
    coalesce((select sum(p.cantidad)::int from public.paquete_reportes p
      where p.unidad_id = p_unidad_id and p.tipo = p_tipo), 0),
    (select count(*)::int from reportados where de_extra)
  from public.suscripcion_renta_corta s
  where s.unidad_id = p_unidad_id;
$$;
comment on function public.cuenta_de_reportes(uuid, public.tipo_reporte_legal, boolean) is
  'Cupo del mes y extras de TRA o SIRE de una vivienda. Interna (01/12/2026).';
revoke execute on function public.cuenta_de_reportes(uuid, public.tipo_reporte_legal, boolean) from public, anon, authenticated;
grant execute on function public.cuenta_de_reportes(uuid, public.tipo_reporte_legal, boolean) to service_role;

drop function if exists public.cupo_de_reporte(uuid, public.tipo_reporte_legal, uuid[], boolean);
create function public.cupo_de_reporte(
  p_visita_id uuid, p_tipo public.tipo_reporte_legal, p_invitados uuid[], p_simulado boolean
)
returns table(incluidos integer, usados integer, por_usar integer, extras integer, extras_usados integer)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select c.incluidos, c.usados,
         (select count(distinct x)::int from unnest(p_invitados) x
           where not exists (
             select 1 from public.reporte_legal r
              where r.invitado_id = x and r.tipo = p_tipo
                and (r.estado = 'enviado' or (p_simulado and r.estado = 'simulado')))),
         c.extras, c.extras_usados
  from public.visita v
  cross join lateral public.cuenta_de_reportes(v.unidad_id, p_tipo, p_simulado) c
  where v.id = p_visita_id;
$$;
comment on function public.cupo_de_reporte(uuid, public.tipo_reporte_legal, uuid[], boolean) is
  'Cupo del mes y extras de TRA o SIRE de la vivienda de una estancia, y cuántos gastaría reportar a esas personas. Interna (01/12/2026).';
revoke execute on function public.cupo_de_reporte(uuid, public.tipo_reporte_legal, uuid[], boolean) from public, anon, authenticated;
grant execute on function public.cupo_de_reporte(uuid, public.tipo_reporte_legal, uuid[], boolean) to service_role;

-- De dónde sale cada reporte: del mes mientras quede, y después de los extra.
create or replace function public.reporte_gasta_cupo()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_unidad uuid;
  v_simulado boolean := new.estado = 'simulado';
  v_c record;
begin
  -- No lo elige quien escribe.
  new.de_extra := case when tg_op = 'UPDATE' then old.de_extra else false end;
  if new.estado not in ('enviado', 'simulado')
     or (tg_op = 'UPDATE' and old.estado = new.estado) then
    return new;
  end if;

  select v.unidad_id into v_unidad
  from public.invitado i join public.visita v on v.id = i.visita_id
  where i.id = new.invitado_id;
  if v_unidad is null then
    return new;
  end if;
  -- Dos reportes a la vez de la misma vivienda no cuentan el mismo hueco.
  perform pg_advisory_xact_lock(hashtextextended('cupo' || new.tipo::text || v_unidad::text, 0));

  -- La salida de alguien cuya entrada ya contó no gasta otra.
  if exists (select 1 from public.reporte_legal r
              where r.invitado_id = new.invitado_id and r.tipo = new.tipo and r.id <> new.id
                and (r.estado = 'enviado' or (v_simulado and r.estado = 'simulado'))) then
    new.de_extra := false;
    return new;
  end if;

  select * into v_c from public.cuenta_de_reportes(v_unidad, new.tipo, v_simulado);
  new.de_extra := found and v_c.usados >= v_c.incluidos;
  return new;
end;
$$;
comment on function public.reporte_gasta_cupo() is
  'Anota si un reporte legal se descuenta del cupo del mes o de los extra comprados (01/12/2026).';
revoke execute on function public.reporte_gasta_cupo() from public, anon, authenticated;
drop trigger if exists reporte_legal_gasta_cupo on public.reporte_legal;
create trigger reporte_legal_gasta_cupo before insert or update on public.reporte_legal
  for each row execute function public.reporte_gasta_cupo();

-- ---------------------------------------------------------------------------
-- Lo que ve el anfitrión, y la compra
-- ---------------------------------------------------------------------------
create or replace function public.mis_cupos_de_reporte(p_unidad_id uuid)
returns table(
  tipo public.tipo_reporte_legal, incluidos integer, usados integer, extras integer, extras_usados integer,
  paquete integer, precio numeric, moneda character
)
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
  select t.tipo, c.incluidos, c.usados, c.extras, c.extras_usados,
         public.parametro_entero(t.tipo::text || '_paquete_tamano'),
         p.monto * public.parametro_entero(t.tipo::text || '_paquete_tamano'), p.moneda
  from unnest(enum_range(null::public.tipo_reporte_legal)) as t(tipo)
  cross join lateral public.cuenta_de_reportes(
    p_unidad_id, t.tipo,
    -- El SIRE todavía es un borrador; la TRA, según la llave maestra y la de la vivienda.
    t.tipo = 'sire'
      or public.parametro('tra_envio_real') <> 'true'
      or not exists (select 1 from public.suscripcion_renta_corta s
                      where s.unidad_id = p_unidad_id and s.tra_token_secret is not null and coalesce(s.tra_armado, false))
  ) c
  left join lateral public.precio_del_plan(('paquete_' || t.tipo::text)::public.clave_plan,
                                           public.condominio_de_unidad(p_unidad_id)) p on true
  where public.puede_configurar_alojamiento(p_unidad_id)
    -- TRA y SIRE son trámites de Colombia.
    and exists (select 1 from public.condominio k
                 where k.id = public.condominio_de_unidad(p_unidad_id) and k.pais = 'CO')
  order by t.tipo;
$$;
comment on function public.mis_cupos_de_reporte(uuid) is
  'Cuántas TRA y SIRE le quedan a una vivienda este mes, los extra y lo que cuesta un paquete (01/12/2026).';
revoke execute on function public.mis_cupos_de_reporte(uuid) from public, anon;
grant execute on function public.mis_cupos_de_reporte(uuid) to authenticated, service_role;

create or replace function public.comprar_paquete_de_reportes(
  p_unidad_id uuid, p_tipo public.tipo_reporte_legal, p_referencia text default null
)
returns uuid
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_cantidad integer := public.parametro_entero(p_tipo::text || '_paquete_tamano');
  v_monto numeric(12,2);
  v_moneda char(3);
  v_id uuid;
begin
  if not public.puede_configurar_alojamiento(p_unidad_id) then
    raise exception 'No puedes comprar verificaciones para esta vivienda' using errcode = '42501';
  end if;
  if not exists (select 1 from public.suscripcion_renta_corta s where s.unidad_id = p_unidad_id) then
    raise exception 'Esta vivienda no tiene suscripción de renta corta' using errcode = 'check_violation';
  end if;

  select p.monto, p.moneda into v_monto, v_moneda
  from public.precio_del_plan(('paquete_' || p_tipo::text)::public.clave_plan,
                              public.condominio_de_unidad(p_unidad_id)) p;

  insert into public.paquete_reportes (unidad_id, tipo, cantidad, comprado_por, monto, moneda, referencia)
  values (p_unidad_id, p_tipo, v_cantidad, auth.uid(), v_monto * v_cantidad, v_moneda,
          nullif(btrim(coalesce(p_referencia, '')), ''))
  returning id into v_id;
  return v_id;
end;
$$;
comment on function public.comprar_paquete_de_reportes(uuid, public.tipo_reporte_legal, text) is
  'El anfitrión compra un paquete extra de TRA o de SIRE; cuántos trae y cuánto cuesta lo dicen los ajustes (01/12/2026).';
revoke execute on function public.comprar_paquete_de_reportes(uuid, public.tipo_reporte_legal, text) from public, anon;
grant execute on function public.comprar_paquete_de_reportes(uuid, public.tipo_reporte_legal, text) to authenticated, service_role;

notify pgrst, 'reload schema';
