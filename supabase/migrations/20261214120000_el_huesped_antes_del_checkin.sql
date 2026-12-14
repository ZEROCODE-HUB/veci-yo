-- ============================================================================
-- El huésped antes del check-in (14/12/2026)
-- ============================================================================
-- Mijael: antes de hacer el check-in en la portería, el huésped temporal ve
-- «Mi alojamiento» y «Reglamentos», y nada más: ni la contraseña del wifi, ni
-- su correspondencia, ni visitas, ni zonas comunes, ni anuncios. Se habilitan
-- al ingresar.
--
-- Hasta hoy lo decían las fechas: desde el día de llegada (`es_huesped_alojado`)
-- tenía el wifi, sus paquetes y podía registrar visitas o reservar una zona,
-- aunque todavía no hubiera pasado por la portería. La pantalla se puede
-- saltar llamando a la API, así que la regla va también aquí.
--
-- El check-in es el ingreso que marca la portería: `invitado.llego` de esa
-- persona o la estancia en `ingresada`. Espera el check-in quien tiene una
-- estancia suya en la vivienda (`invitado.usuario_id`) todavía `programada`
-- y sin llegar, y ninguna en curso. Quien es huésped sin estancia enlazada
-- (las cuentas sembradas a mano) no espera nada: se queda como estaba.
--
-- Qué cambia, y solo para el huésped:
--   · `credenciales_alojamiento`: la contraseña del wifi, después del check-in.
--     La de la puerta sigue igual (la necesita para entrar);
--   · correspondencia: sus paquetes, después del check-in;
--   · visitas: registrar una, después del check-in;
--   · zonas comunes: reservar, después del check-in;
--   · anuncios para huéspedes: después del check-in.
-- Su ficha del alojamiento y los reglamentos, como siempre.

create or replace function public.huesped_espera_el_checkin(p_unidad_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  select exists (
      select 1
        from public.invitado i
        join public.visita v on v.id = i.visita_id
       where i.usuario_id = auth.uid()
         and v.unidad_id = p_unidad_id
         and v.tipo = 'huesped_temporal'
         and v.deleted_at is null
         and v.estado = 'programada'
         and not coalesce(i.llego, false)
    )
    and not exists (
      select 1
        from public.invitado i
        join public.visita v on v.id = i.visita_id
       where i.usuario_id = auth.uid()
         and v.unidad_id = p_unidad_id
         and v.tipo = 'huesped_temporal'
         and v.deleted_at is null
         and v.estado in ('programada', 'ingresada')
         and (v.estado = 'ingresada' or coalesce(i.llego, false))
    );
$function$;

comment on function public.huesped_espera_el_checkin(uuid) is
  'Quien llama es huésped de esta vivienda con una estancia que todavía no pasó por la portería (14/12/2026). La app lo usa para bloquear módulos; las políticas, para no entregar lo que se habilita al ingresar.';

revoke all on function public.huesped_espera_el_checkin(uuid) from public;
grant execute on function public.huesped_espera_el_checkin(uuid) to authenticated, service_role;


-- El huésped del edificio que ya hizo el check-in en alguna de sus viviendas.
create or replace function public.es_huesped_ingresado_del_condominio(p_condominio_id uuid)
returns boolean
language sql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
  select exists (
    select 1
      from public.membresia_unidad mu
      join public.unidad u on u.id = mu.unidad_id
     where u.condominio_id = p_condominio_id
       and mu.usuario_id = auth.uid()
       and mu.activo
       and mu.rol = 'huesped_temporal'
       and (mu.vigente_hasta is null or mu.vigente_hasta >= public.hoy_en_el_edificio(p_condominio_id))
       and not public.huesped_espera_el_checkin(mu.unidad_id)
  );
$function$;

comment on function public.es_huesped_ingresado_del_condominio(uuid) is
  'Como es_huesped_del_condominio, pero sin contar la vivienda donde todavía espera el check-in (14/12/2026). La usan los anuncios para huéspedes.';

revoke all on function public.es_huesped_ingresado_del_condominio(uuid) from public;
grant execute on function public.es_huesped_ingresado_del_condominio(uuid) to authenticated, service_role;


-- El wifi, después del check-in. La puerta, como siempre.
create or replace function public.credenciales_alojamiento(p_unidad_id uuid)
returns table(wifi_password text, puerta_password text)
language sql
stable security definer
set search_path to 'public', 'pg_temp', 'vault'
as $function$
  select
    case
      when public.puede_configurar_alojamiento(p_unidad_id)
        or not public.huesped_espera_el_checkin(p_unidad_id)
      then (select s.decrypted_secret from vault.decrypted_secrets s
             where s.id = l.wifi_password_secret)
    end,
    (select s.decrypted_secret from vault.decrypted_secrets s
      where s.id = l.puerta_password_secret)
  from public.libro_huesped l
  where l.unidad_id = p_unidad_id
    and (
      public.puede_configurar_alojamiento(p_unidad_id)
      or public.es_huesped_alojado(p_unidad_id)
    );
$function$;


-- Los anuncios para huéspedes, después del check-in.
create or replace function public.audiencia_alcanza(
  p_condominio_id uuid,
  p_para_propietarios boolean,
  p_para_residentes boolean,
  p_para_huespedes boolean)
returns boolean
language sql
stable security definer
set search_path to 'public', 'pg_temp'
as $function$
  select (p_para_propietarios and public.es_propietario_en_condominio(p_condominio_id))
      or (p_para_residentes   and public.es_residente_en_condominio(p_condominio_id))
      or (p_para_huespedes    and public.es_huesped_ingresado_del_condominio(p_condominio_id));
$function$;


-- Sus paquetes, después del check-in.
alter policy correspondencia_lectura on public.correspondencia
  using (
    ve_el_dia_a_dia(unidad_id)
    or (es_guardia_de_condominio(condominio_de_unidad(unidad_id)) and guardia_ve_unidad(unidad_id))
    or puede_coadmin(condominio_de_unidad(unidad_id), 'visualizarCorrespondencia'::text)
    or (
      huesped_id = auth.uid()
      and es_huesped_alojado(unidad_id)
      and not huesped_espera_el_checkin(unidad_id)
    )
  );


-- Registrar una visita, después del check-in.
alter policy visita_alta on public.visita
  with check (
    es_admin_condominio(condominio_id)
    or ((unidad_id is not null) and es_miembro_unidad(unidad_id))
    or (
      (registrada_por = auth.uid())
      and (unidad_id is not null)
      and es_huesped_con_reserva(unidad_id)
      and huesped_puede_registrar_visitas(unidad_id)
      and not huesped_espera_el_checkin(unidad_id)
    )
    or (
      es_guardia_activo(condominio_id)
      and (registrada_por = auth.uid())
      and (tipo = any (array['amigos'::tipo_visita, 'temporal'::tipo_visita]))
      and (estado = any (array['ingresada'::estado_visita, 'programada'::estado_visita]))
      and (deleted_at is null)
      and (
        ((unidad_id is not null) and (condominio_de_unidad(unidad_id) = condominio_id) and guardia_ve_unidad(unidad_id))
        or ((unidad_id is null) and para_administracion and (tipo = 'temporal'::tipo_visita))
      )
    )
  );


-- Reservar una zona común, después del check-in.
alter policy reserva_zona_huesped_alta on public.reserva_zona
  with check (
    (solicitada_por = auth.uid())
    and es_huesped_con_reserva(unidad_id)
    and not huesped_espera_el_checkin(unidad_id)
    and estancia_cubre_fecha(unidad_id, fecha)
    and exists (
      select 1
        from zona_comun z
       where z.id = reserva_zona.zona_id
         and case
               when mi_estancia_es_corta(reserva_zona.unidad_id) then z.permite_estancia_corta
               else z.permite_estancia_larga
             end
    )
  );
