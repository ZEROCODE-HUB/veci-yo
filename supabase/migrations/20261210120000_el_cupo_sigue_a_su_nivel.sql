-- ============================================================================
-- Un cupo de visita sin torre sigue a su nivel (10/12/2026)
-- ============================================================================
-- `el_cupo_es_de_mi_garita` (20261210110000) dejaba pasar todo cupo sin torre.
-- Pero un cupo creado dentro de un sotano compartido no lleva torre: la torre es
-- la del nivel, y un nivel puede ser de varias. Asi que un cupo sin torre cuyo
-- nivel esta enlazado SOLO a torres que la garita del guardia no atiende, se
-- le cerraba en la pantalla pero la base lo dejaba asignar.
--
-- Ahora: un cupo con torre sigue a su torre; uno sin torre pero con nivel
-- enlazado sigue a las torres de su nivel (basta que su garita atienda una); y
-- uno sin torre y sin nivel --o con un nivel todavia sin enlazar-- es de todos,
-- como hasta ahora.
create or replace function public.el_cupo_es_de_mi_garita()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_torre uuid;
  v_nivel uuid;
  v_condominio uuid;
  v_garita uuid;
  v_de_su_garita boolean;
begin
  select e.torre_id, e.nivel_id, e.condominio_id into v_torre, v_nivel, v_condominio
    from public.estacionamiento e where e.id = new.estacionamiento_id;
  v_garita := public.garita_que_acota_al_guardia(v_condominio);
  if v_garita is null then
    return new;
  end if;

  if v_torre is not null then
    v_de_su_garita := exists (select 1 from public.torre_porteria tp
                               where tp.porteria_id = v_garita and tp.torre_id = v_torre);
  elsif v_nivel is not null and exists (select 1 from public.nivel_torre nt where nt.nivel_id = v_nivel) then
    v_de_su_garita := exists (select 1
                                from public.nivel_torre nt
                                join public.torre_porteria tp on tp.torre_id = nt.torre_id
                               where nt.nivel_id = v_nivel and tp.porteria_id = v_garita);
  else
    v_de_su_garita := true;
  end if;

  if not v_de_su_garita then
    raise exception 'Ese estacionamiento es de una torre que tu garita no atiende'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
