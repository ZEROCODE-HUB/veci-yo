-- ============================================================================
-- El pase de Wallet del huésped se actualiza solo (30/12/2026)
-- ============================================================================
-- El huésped temporal guarda su QR de entrada en Google Wallet o Apple Wallet
-- (función `pase-wallet`). Hasta hoy el pase guardado era una foto: si la
-- estancia cambiaba de fechas o de vivienda, o se cancelaba, el teléfono
-- seguía enseñando lo de antes.
--
-- Ahora la base recuerda qué pases se emitieron y en qué iPhones están, y
-- cuando la estancia o la persona cambian le pide a `pase-wallet` que los
-- rehaga:
--   · Google: se cambia el objeto con su API (o se da por vencido);
--   · Apple: aviso por APNs a cada iPhone apuntado, que pide el pase nuevo.
--
-- Las dos tablas son de la función y de nadie más: RLS encendida y SIN
-- políticas, y sin permisos para `anon` ni `authenticated`. Nadie con sesión
-- tiene por qué leer en qué teléfonos está el pase de otro, ni el suyo: la
-- app no las usa.
--
-- Sin las credenciales de Wallet no se emite ningún pase, así que las tablas
-- se quedan vacías y el disparador no llama a nadie.

-- ---------------------------------------------------------------------------
-- 1. Los pases emitidos
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'plataforma_wallet') then
    create type public.plataforma_wallet as enum ('google', 'apple');
  end if;
end $$;

create table public.pase_wallet (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references public.condominio (id) on delete cascade,
  visita_id uuid not null references public.visita (id) on delete cascade,
  -- Null si el pase salió del enlace del correo y no se supo a cuál de los
  -- huéspedes con ese nombre corresponde, o si el huésped se quitó después.
  invitado_id uuid references public.invitado (id) on delete set null,
  plataforma public.plataforma_wallet not null,
  -- El número de serie con que Apple y Google conocen el pase. Fijo.
  serie text not null,
  -- El nombre que lleva el pase, para rehacerlo si no hay `invitado_id`.
  nombre text not null,
  idioma text not null default 'es',
  -- Cuándo cambió por última vez lo que enseña: es el `lastUpdated` de Apple.
  cambiado_en timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pase_wallet_serie_unica unique (plataforma, serie),
  constraint pase_wallet_serie_valida check (serie ~ '^[A-Za-z0-9._-]{1,120}$'),
  constraint pase_wallet_nombre_no_vacio check (btrim(nombre) <> '')
);
create index pase_wallet_visita_idx on public.pase_wallet (visita_id);
create index pase_wallet_invitado_idx on public.pase_wallet (invitado_id);
create index pase_wallet_condominio_idx on public.pase_wallet (condominio_id);

create trigger pase_wallet_tocar_updated_at
  before update on public.pase_wallet
  for each row execute function public.tocar_updated_at();

alter table public.pase_wallet enable row level security;

comment on table public.pase_wallet is
  'Pases de Google/Apple Wallet emitidos para el QR de un huésped temporal. Solo los toca la función pase-wallet (clave de servicio): RLS sin políticas a propósito.';

-- ---------------------------------------------------------------------------
-- 2. Los iPhones apuntados a cada pase de Apple
-- ---------------------------------------------------------------------------
create table public.dispositivo_wallet (
  id uuid primary key default gen_random_uuid(),
  pase_id uuid not null references public.pase_wallet (id) on delete cascade,
  -- El `deviceLibraryIdentifier` que manda el iPhone.
  dispositivo text not null,
  push_token text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dispositivo_wallet_unico unique (pase_id, dispositivo),
  constraint dispositivo_wallet_id_valido check (dispositivo ~ '^[A-Za-z0-9._-]{1,200}$'),
  constraint dispositivo_wallet_token_valido check (push_token ~ '^[0-9A-Fa-f]{16,200}$')
);
create index dispositivo_wallet_dispositivo_idx on public.dispositivo_wallet (dispositivo);

create trigger dispositivo_wallet_tocar_updated_at
  before update on public.dispositivo_wallet
  for each row execute function public.tocar_updated_at();

alter table public.dispositivo_wallet enable row level security;

comment on table public.dispositivo_wallet is
  'En qué iPhones está guardado cada pase de Apple Wallet, con su token de aviso. Solo lo toca la función pase-wallet: RLS sin políticas a propósito.';

revoke all on table public.pase_wallet, public.dispositivo_wallet from public, anon, authenticated;
grant select, insert, update, delete on table public.pase_wallet, public.dispositivo_wallet to service_role;

-- ---------------------------------------------------------------------------
-- 3. Cuando la estancia o la persona cambian, se rehacen sus pases
-- ---------------------------------------------------------------------------
create or replace function public.avisar_cambio_de_pase_wallet(p_visita_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp, vault, extensions
as $$
declare
  v_url   text;
  v_clave text;
begin
  if p_visita_id is null
     or not exists (select 1 from public.pase_wallet where visita_id = p_visita_id) then
    return false;
  end if;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'veciyo_url_funciones';
  select decrypted_secret into v_clave from vault.decrypted_secrets where name = 'veciyo_clave_servicio';
  if v_url is null or v_clave is null then
    return false;
  end if;

  perform net.http_post(
    url     := v_url || '/functions/v1/pase-wallet',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || v_clave
    ),
    body    := jsonb_build_object('accion', 'actualizar', 'visitaId', p_visita_id)
  );
  return true;
end;
$$;

comment on function public.avisar_cambio_de_pase_wallet(uuid) is
  'Si la estancia tiene pases de Wallet emitidos, le pide a pase-wallet que los rehaga (o los anule). Asíncrono, por pg_net.';

revoke all on function public.avisar_cambio_de_pase_wallet(uuid) from public, anon, authenticated;
grant execute on function public.avisar_cambio_de_pase_wallet(uuid) to service_role;

create or replace function public.al_cambiar_algo_del_pase_wallet()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_visita uuid;
begin
  if tg_table_name = 'visita' then
    v_visita := new.id;
  elsif tg_op = 'DELETE' then
    v_visita := old.visita_id;
  else
    v_visita := new.visita_id;
  end if;

  begin
    perform public.avisar_cambio_de_pase_wallet(v_visita);
  exception when others then
    -- Un pase que no se actualiza no puede tumbar el cambio que lo pidió.
    raise warning 'avisar_cambio_de_pase_wallet(%): %', v_visita, sqlerrm;
  end;
  return null;
end;
$$;

revoke all on function public.al_cambiar_algo_del_pase_wallet() from public, anon, authenticated;

/*
  Diferidos, al final de la transacción, como los del aviso de ingreso
  aprobado: un cambio que toca varias columnas en varios pasos se mira ya
  terminado. Lo que de verdad cambia el pase:
    · visita: las fechas, la vivienda, el código, el estado (cancelada,
      finalizada);
    · invitado: el nombre, la decisión del anfitrión (rechazado) y que se
      quite de la estancia.
*/
create constraint trigger pase_wallet_al_cambiar_la_visita
  after update of fecha_desde, fecha_hasta, unidad_id, codigo_acceso, estado on public.visita
  deferrable initially deferred
  for each row
  when (
    old.fecha_desde is distinct from new.fecha_desde
    or old.fecha_hasta is distinct from new.fecha_hasta
    or old.unidad_id is distinct from new.unidad_id
    or old.codigo_acceso is distinct from new.codigo_acceso
    or old.estado is distinct from new.estado
  )
  execute function public.al_cambiar_algo_del_pase_wallet();

create constraint trigger pase_wallet_al_cambiar_el_invitado
  after update of nombre, apellidos, revision_anfitrion on public.invitado
  deferrable initially deferred
  for each row
  when (
    old.nombre is distinct from new.nombre
    or old.apellidos is distinct from new.apellidos
    or old.revision_anfitrion is distinct from new.revision_anfitrion
  )
  execute function public.al_cambiar_algo_del_pase_wallet();

create constraint trigger pase_wallet_al_quitar_el_invitado
  after delete on public.invitado
  deferrable initially deferred
  for each row
  execute function public.al_cambiar_algo_del_pase_wallet();
