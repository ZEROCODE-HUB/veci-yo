-- ============================================================================
-- Garitas y niveles de estacionamiento enlazados a las torres (10/12/2026)
-- ============================================================================
-- Hasta hoy una garita podia atender UNA torre (y solo si era «garita de
-- torre») y un nivel de estacionamiento era de UNA torre o de ninguna, que en
-- la pantalla significaba «de todas». Nada de eso lo revisaba la base.
--
-- Ahora los dos enlaces son muchos-a-muchos y viven en tablas propias:
--   torre_porteria : que garitas atienden una torre y que torres atiende una garita
--   nivel_torre    : que niveles usa una torre y que torres usan un nivel
--
-- Es ADITIVA: `porteria.torre_id` y `nivel_estacionamiento.torre_id` se quedan
-- porque las apps ya instaladas las siguen escribiendo. Un disparador copia lo
-- que escriba una app vieja a las tablas nuevas, asi nada queda sin enlazar.
-- Tampoco se borra ni se toca el valor `garita_torre` del enum: Postgres no
-- deja quitar un valor de un enum sin reconstruirlo, y se sigue pudiendo usar.
--
-- Tambien: un departamento no puede estar en un piso negativo (el piso 0 si:
-- es el mezanine).

-- ---------------------------------------------------------------------------
-- 1. Lo que hace falta para que las llaves compuestas apunten a la garita
-- ---------------------------------------------------------------------------
alter table public.porteria
  add constraint porteria_id_condominio unique (id, condominio_id);

-- ---------------------------------------------------------------------------
-- 2. torre_porteria
-- ---------------------------------------------------------------------------
create table public.torre_porteria (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null,
  torre_id uuid not null,
  porteria_id uuid not null,
  creado_por uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint torre_porteria_unica unique (torre_id, porteria_id),
  constraint torre_porteria_torre_del_mismo_edificio
    foreign key (torre_id, condominio_id) references public.torre (id, condominio_id) on delete cascade,
  constraint torre_porteria_porteria_del_mismo_edificio
    foreign key (porteria_id, condominio_id) references public.porteria (id, condominio_id) on delete cascade
);
create index torre_porteria_porteria_idx on public.torre_porteria (porteria_id);
create index torre_porteria_condominio_idx on public.torre_porteria (condominio_id);

create trigger torre_porteria_tocar_updated_at
  before update on public.torre_porteria
  for each row execute function public.tocar_updated_at();

alter table public.torre_porteria enable row level security;

create policy torre_porteria_lectura on public.torre_porteria for select
  using (public.es_miembro_condominio(condominio_id));

create policy torre_porteria_escritura on public.torre_porteria for all
  using (public.es_admin_condominio(condominio_id))
  with check (public.es_admin_condominio(condominio_id));

comment on table public.torre_porteria is
  'Que garitas atienden cada torre (muchos a muchos). Un guardia con garita solo ve lo de las torres de su garita.';

-- ---------------------------------------------------------------------------
-- 3. nivel_torre
-- ---------------------------------------------------------------------------
create table public.nivel_torre (
  id uuid primary key default gen_random_uuid(),
  condominio_id uuid not null,
  nivel_id uuid not null,
  torre_id uuid not null,
  creado_por uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint nivel_torre_unica unique (nivel_id, torre_id),
  constraint nivel_torre_nivel_del_mismo_edificio
    foreign key (nivel_id, condominio_id) references public.nivel_estacionamiento (id, condominio_id) on delete cascade,
  constraint nivel_torre_torre_del_mismo_edificio
    foreign key (torre_id, condominio_id) references public.torre (id, condominio_id) on delete cascade
);
create index nivel_torre_torre_idx on public.nivel_torre (torre_id);
create index nivel_torre_condominio_idx on public.nivel_torre (condominio_id);

create trigger nivel_torre_tocar_updated_at
  before update on public.nivel_torre
  for each row execute function public.tocar_updated_at();

alter table public.nivel_torre enable row level security;

create policy nivel_torre_lectura on public.nivel_torre for select
  using (public.es_miembro_condominio(condominio_id));

create policy nivel_torre_escritura on public.nivel_torre for all
  using (public.es_admin_condominio(condominio_id))
  with check (public.es_admin_condominio(condominio_id));

comment on table public.nivel_torre is
  'Que torres usan cada nivel o sotano de estacionamiento (muchos a muchos). Un nivel sin ninguna fila aqui no esta enlazado a nadie.';

-- ---------------------------------------------------------------------------
-- 4. Enlaces iniciales: no cambian lo que se ve hoy
-- ---------------------------------------------------------------------------
-- Garita de torre con su torre viva -> esa torre. Principal y vehicular -> todas
-- las torres vivas del edificio. Una garita de torre sin torre (o con la torre
-- dada de baja) -> todas, que es lo que veia hasta ahora.
insert into public.torre_porteria (condominio_id, torre_id, porteria_id)
select p.condominio_id, t.id, p.id
  from public.porteria p
  join public.torre t on t.condominio_id = p.condominio_id and t.deleted_at is null
 where p.deleted_at is null
   and (
        p.tipo <> 'garita_torre'
     or t.id = p.torre_id
     or not exists (select 1 from public.torre t2
                     where t2.id = p.torre_id and t2.deleted_at is null)
   )
on conflict (torre_id, porteria_id) do nothing;

-- Nivel con torre viva -> esa torre. Nivel sin torre -> todas (la regla que
-- antes vivia solo en la pantalla).
insert into public.nivel_torre (condominio_id, nivel_id, torre_id)
select n.condominio_id, n.id, t.id
  from public.nivel_estacionamiento n
  join public.torre t on t.condominio_id = n.condominio_id and t.deleted_at is null
 where n.torre_id is null
    or t.id = n.torre_id
    or not exists (select 1 from public.torre t2
                    where t2.id = n.torre_id and t2.deleted_at is null)
on conflict (nivel_id, torre_id) do nothing;

-- ---------------------------------------------------------------------------
-- 5. Una app vieja escribe las columnas viejas: se copian a las tablas nuevas
-- ---------------------------------------------------------------------------
-- Solo AÑADE. Quitar un enlace es decision de quien administra, desde la
-- pantalla nueva.
create or replace function public.copiar_torre_de_porteria_al_enlace()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.torre_id is not null and new.deleted_at is null then
    insert into public.torre_porteria (condominio_id, torre_id, porteria_id)
    values (new.condominio_id, new.torre_id, new.id)
    on conflict (torre_id, porteria_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger porteria_copia_su_torre
  after insert or update of torre_id on public.porteria
  for each row execute function public.copiar_torre_de_porteria_al_enlace();

create or replace function public.copiar_torre_de_nivel_al_enlace()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.torre_id is not null then
    insert into public.nivel_torre (condominio_id, nivel_id, torre_id)
    values (new.condominio_id, new.id, new.torre_id)
    on conflict (nivel_id, torre_id) do nothing;
  end if;
  return new;
end;
$$;

create trigger nivel_copia_su_torre
  after insert or update of torre_id on public.nivel_estacionamiento
  for each row execute function public.copiar_torre_de_nivel_al_enlace();

-- ---------------------------------------------------------------------------
-- 6. Un estacionamiento no puede ser de una torre que no usa su nivel
-- ---------------------------------------------------------------------------
-- Solo cuando el nivel YA tiene torres enlazadas: un nivel sin enlaces todavia
-- no dice nada y no se le puede contradecir (sale en «¿Cuadra todo?»).
create or replace function public.estacionamiento_coherente_con_su_nivel()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.nivel_id is not null and new.torre_id is not null
     and exists (select 1 from public.nivel_torre nt where nt.nivel_id = new.nivel_id)
     and not exists (select 1 from public.nivel_torre nt
                      where nt.nivel_id = new.nivel_id and nt.torre_id = new.torre_id) then
    raise exception 'El estacionamiento % es de una torre que no usa ese nivel', new.codigo
      using errcode = '23514', hint = 'Enlaza el nivel con la torre o elige otro nivel.';
  end if;
  return new;
end;
$$;

create trigger estacionamiento_coherente_con_su_nivel
  before insert or update of torre_id, nivel_id on public.estacionamiento
  for each row execute function public.estacionamiento_coherente_con_su_nivel();

-- ---------------------------------------------------------------------------
-- 7. Dar de baja una torre o una garita suelta sus enlaces
-- ---------------------------------------------------------------------------
create or replace function public.soltar_enlaces_de_torre_dada_de_baja()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    delete from public.torre_porteria where torre_id = new.id;
    delete from public.nivel_torre where torre_id = new.id;
  end if;
  return new;
end;
$$;

create trigger torre_suelta_sus_enlaces
  after update of deleted_at on public.torre
  for each row execute function public.soltar_enlaces_de_torre_dada_de_baja();

create or replace function public.soltar_enlaces_de_porteria_dada_de_baja()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.deleted_at is not null and old.deleted_at is null then
    delete from public.torre_porteria where porteria_id = new.id;
  end if;
  return new;
end;
$$;

create trigger porteria_suelta_sus_enlaces
  after update of deleted_at on public.porteria
  for each row execute function public.soltar_enlaces_de_porteria_dada_de_baja();

revoke execute on function public.copiar_torre_de_porteria_al_enlace() from public, anon, authenticated;
revoke execute on function public.copiar_torre_de_nivel_al_enlace() from public, anon, authenticated;
revoke execute on function public.estacionamiento_coherente_con_su_nivel() from public, anon, authenticated;
revoke execute on function public.soltar_enlaces_de_torre_dada_de_baja() from public, anon, authenticated;
revoke execute on function public.soltar_enlaces_de_porteria_dada_de_baja() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8. Piso 0 si, pisos negativos no
-- ---------------------------------------------------------------------------
-- Los sotanos son niveles de estacionamiento, no pisos con viviendas. Antes de
-- esta migracion no habia ninguno negativo (comprobado), asi que se valida de
-- una vez y no queda ninguna restriccion a medias.
alter table public.unidad
  add constraint unidad_piso_no_negativo check (piso >= 0);
