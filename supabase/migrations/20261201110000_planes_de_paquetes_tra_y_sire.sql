-- Los paquetes extra de TRA y de SIRE son planes con su precio (01/12/2026).
-- Va aparte: Postgres no deja usar un valor de enum en la misma transacción en
-- que se añade.
alter type public.clave_plan add value if not exists 'paquete_tra';
alter type public.clave_plan add value if not exists 'paquete_sire';
