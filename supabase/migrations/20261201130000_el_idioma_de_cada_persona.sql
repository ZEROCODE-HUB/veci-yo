-- El idioma en que cada persona usa la app (01/12/2026): en él le llegan los
-- avisos al celular y los correos. Lo escribe la app. Aditivo.
--
-- Texto y no enum a propósito: un idioma nuevo son sus archivos de textos, sin
-- migración. Dos letras (ISO 639-1).
alter table public.perfil
  add column if not exists idioma text not null default 'es'
    constraint perfil_idioma_iso check (idioma ~ '^[a-z]{2}$');
comment on column public.perfil.idioma is
  'Idioma (ISO 639-1) en que la persona usa la app; en él recibe los avisos al celular y los correos.';
notify pgrst, 'reload schema';
