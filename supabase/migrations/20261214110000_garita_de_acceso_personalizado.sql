-- ============================================================================
-- Garitas: tipo de acceso «Personalizado» (14/12/2026)
-- ============================================================================
-- Mijael: al crear una garita, un tipo de acceso «Personalizado», para lo que
-- no es entrada peatonal, vehicular ni garita de torre (acceso de servicio,
-- de proveedores, por el parque…).
--
-- El tipo sigue siendo un enum (regla 4); lo que la administración escribe es
-- solo el nombre que se enseña, en su propia columna. Una garita personalizada
-- sin ese nombre no se puede guardar, y el nombre no pasa de 40 letras.
--
-- La restricción compara `tipo::text`: el valor nuevo del enum no se puede usar
-- en la misma transacción que lo crea.
--
-- Aditivo: las garitas que ya hay no cambian.

alter type public.tipo_porteria add value if not exists 'personalizado';

alter table public.porteria
  add column if not exists tipo_personalizado text;

comment on column public.porteria.tipo_personalizado is
  'El nombre del tipo de acceso cuando la garita es «personalizado» (lo escribe la administración, 14/12/2026). Vacío en los demás tipos.';

alter table public.porteria
  drop constraint if exists porteria_tipo_personalizado_con_nombre;

alter table public.porteria
  add constraint porteria_tipo_personalizado_con_nombre check (
    (tipo::text <> 'personalizado' and tipo_personalizado is null)
    or (
      tipo::text = 'personalizado'
      and nullif(btrim(tipo_personalizado), '') is not null
      and char_length(tipo_personalizado) <= 40
    )
  );
