-- Cómo se llama el conjunto y cómo se llaman sus viviendas (22/12/2026, FigJam #1).
--
-- «Edificio» o «Condominio», y «Departamento» o «Apartamento», elegibles por
-- edificio en Arquitectura › Condominio. Sin elegir, la vivienda se llama como
-- en su país: el mapa vive en `pais.palabra_vivienda` (datos, no código), y el
-- conjunto conserva los textos de siempre.
--
-- Aditiva: dos enums, una columna en `pais` con su valor por defecto, dos
-- columnas vacías en `condominio` y una función de lectura. Ningún dato que ya
-- exista cambia, salvo la palabra de los países que dicen «apartamento».

create type public.tipo_de_conjunto as enum ('edificio', 'condominio');
create type public.palabra_de_vivienda as enum ('departamento', 'apartamento');

alter table public.pais
  add column palabra_vivienda public.palabra_de_vivienda not null default 'departamento';

comment on column public.pais.palabra_vivienda is
  'Cómo se llama una vivienda en ese país (22/12/2026): departamento o apartamento. Es lo que usa un edificio que no eligió otra cosa.';

-- Donde se dice «apartamento». Los demás siguen con «departamento».
update public.pais
   set palabra_vivienda = 'apartamento'
 where codigo in ('CO', 'VE', 'CR', 'PA', 'DO', 'PR', 'CU', 'GT', 'HN', 'SV', 'NI', 'UY', 'ES');

alter table public.condominio
  add column tipo_conjunto public.tipo_de_conjunto,
  add column palabra_vivienda public.palabra_de_vivienda;

comment on column public.condominio.tipo_conjunto is
  'Si la app lo llama «edificio» o «condominio» (22/12/2026). Vacío: los textos de siempre.';
comment on column public.condominio.palabra_vivienda is
  'Si sus viviendas se llaman «departamento» o «apartamento» (22/12/2026). Vacío: la de su país (pais.palabra_vivienda).';

/*
  Lo que usa la app. Corre con los permisos de quien pregunta: solo responde
  si esa persona puede leer el edificio (`condominio_lectura`), y la tabla
  `pais` se lee entera.
*/
create or replace function public.vocabulario_del_condominio(p_condominio_id uuid)
returns table (conjunto public.tipo_de_conjunto, vivienda public.palabra_de_vivienda)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select c.tipo_conjunto,
         coalesce(c.palabra_vivienda, p.palabra_vivienda, 'departamento'::public.palabra_de_vivienda)
    from public.condominio c
    left join public.pais p on p.codigo = c.pais
   where c.id = p_condominio_id;
$$;

comment on function public.vocabulario_del_condominio(uuid) is
  'Cómo llama la app al conjunto y a sus viviendas en un edificio (22/12/2026): lo elegido en el edificio o, para la vivienda, lo de su país.';

revoke all on function public.vocabulario_del_condominio(uuid) from public, anon;
grant execute on function public.vocabulario_del_condominio(uuid) to authenticated;
