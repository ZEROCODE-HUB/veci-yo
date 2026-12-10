-- Las columnas de torre_porteria y nivel_torre llevan su descripcion en
-- espanol simple (la prueba «ninguna columna de la base queda sin descripcion»
-- las pedia). Solo comentarios: no cambia ningun dato ni ningun permiso.

comment on column public.torre_porteria.id is 'Identificador de la fila.';
comment on column public.torre_porteria.condominio_id is 'El edificio al que pertenecen la torre y la garita.';
comment on column public.torre_porteria.torre_id is 'La torre que atiende la garita.';
comment on column public.torre_porteria.porteria_id is 'La garita que atiende la torre.';
comment on column public.torre_porteria.creado_por is 'Quien enlazo la garita con la torre.';
comment on column public.torre_porteria.created_at is 'Cuándo se creó la fila.';
comment on column public.torre_porteria.updated_at is 'Cuándo se cambió por última vez.';

comment on column public.nivel_torre.id is 'Identificador de la fila.';
comment on column public.nivel_torre.condominio_id is 'El edificio al que pertenecen el nivel y la torre.';
comment on column public.nivel_torre.nivel_id is 'El nivel o sótano de estacionamiento.';
comment on column public.nivel_torre.torre_id is 'La torre que usa ese nivel.';
comment on column public.nivel_torre.creado_por is 'Quien enlazo el nivel con la torre.';
comment on column public.nivel_torre.created_at is 'Cuándo se creó la fila.';
comment on column public.nivel_torre.updated_at is 'Cuándo se cambió por última vez.';
