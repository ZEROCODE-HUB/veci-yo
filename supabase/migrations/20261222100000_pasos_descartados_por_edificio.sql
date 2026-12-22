-- ============================================================================
-- Los pasos quitados, por edificio (22/12/2026, FigJam #10)
-- ============================================================================
-- `paso_descartado` guardaba el paso por persona y nada más: quien quitaba
-- «Sube el reglamento» en un edificio lo perdía en todos los que administra.
-- Ahora cada fila dice de qué edificio es, y la app lee solo las del edificio
-- activo.
--
-- Aditiva: las filas de antes se quedan con `condominio_id` vacío y la app ya
-- no las lee, así que esos pasos vuelven a salir (es lo que se pidió: la
-- administración los había quitado con «No aplica», que se retira). Siguen
-- siendo de cada persona: lo que quita una coadministradora no se le esconde
-- a la administradora.

alter table public.paso_descartado
  add column if not exists condominio_id uuid references public.condominio(id) on delete cascade;

comment on column public.paso_descartado.condominio_id is
  'El edificio donde se quitó el paso (22/12/2026). Vacío en las filas de antes, que la app ya no lee.';

alter table public.paso_descartado
  drop constraint if exists paso_descartado_uno_por_paso;

alter table public.paso_descartado
  drop constraint if exists paso_descartado_uno_por_paso_y_edificio;
alter table public.paso_descartado
  add constraint paso_descartado_uno_por_paso_y_edificio unique (usuario_id, condominio_id, paso);

create index if not exists paso_descartado_condominio_idx
  on public.paso_descartado (condominio_id);

-- Cada uno lee y borra lo suyo, como antes. Lo nuevo se escribe con su
-- edificio, y solo en uno al que pertenece.
drop policy if exists paso_descartado_propio on public.paso_descartado;
create policy paso_descartado_propio on public.paso_descartado
  for all to authenticated
  using (usuario_id = auth.uid())
  with check (
    usuario_id = auth.uid()
    and condominio_id is not null
    and public.es_miembro_condominio(condominio_id)
  );
