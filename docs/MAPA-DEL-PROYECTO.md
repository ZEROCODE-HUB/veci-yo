# Mapa del proyecto: qué pantallas hay, quién llega a cada una y dónde se configura cada cosa

Escrito el 16/10/2026. **Se mira antes de crear, mover o quitar una pantalla, y
antes de añadir un parámetro.** Se actualiza en el mismo commit que cambia lo que
describe; si no coincide con el código, manda el código y este archivo se corrige.

Las otras fuentes, y para qué es cada una:

| Qué | Dónde |
|---|---|
| Reglas de negocio (quién puede qué) | `../docs/VeciYo_KT_Roles_y_Conocimiento.md` (KT). Manda sobre todo lo demás |
| Cómo se ve cada pantalla | Maqueta: `../_prototipo-web/src/` (rutas en `App.jsx`) e imágenes en `../_prototipo-web/design/` |
| Reglas de ingeniería y lecciones | `AGENTS.md` |
| Qué tiene que funcionar y su estado | `docs/RECORRIDOS.md` |
| Decisiones pendientes y visuales | `docs/REVISAR-A-OJO.md` |
| Cómo subir la app a TestFlight (iPhone) y qué falta de Apple y de Expo | `docs/GUIA-TESTFLIGHT.md` |
| Lo que ve el cliente (Status con el alcance, Tests, Huecos, Decisiones, Parametrización, Para Claude) | GSheet del cliente; desde el 18/10/2026 Alcance está dentro de Status |

---

## 1. Cómo decide la aplicación qué ve cada rol

- `src/navigation/RootNavigator.tsx` elige el árbol de pantallas:
  - sin sesión → `Auth` (Login, Registro, TerminosLegales);
  - con varios roles y ninguno elegido → `SeleccionRol`;
  - rol plataforma → `Plataforma`;
  - cualquier otro rol → `App`.
  - `CompletarDatos` (17/11/2026): quien entró con Google (`usuario.proveedor`) y no tiene teléfono o documento ve el formulario del registro sin correo ni contraseña (`completarMisDatos`) antes de cualquier otra pantalla. El alta se confirma con un código de 6 cifras (`mailer_otp_length` = 6, plantilla `confirmation` con `{{ .Token }}`): `CodigoDeConfirmacion` llama a `verifyOtp` y deja la sesión abierta. El correo pendiente se recuerda en el dispositivo (`correoPorConfirmar.ts`, solo el correo): si la app se cerró, el inicio de sesión pide el código.
  - `AceptarInvitacion` (enlace `/invitacion`) está montada siempre. Desde el 16/11/2026 es **la misma para todos los roles**: pregunta `la_invitacion_tiene_cuenta(token)` y ofrece un solo botón, «Iniciar sesión» (con el correo puesto) o «Crear cuenta» (prellenada). Al entrar, `RootNavigator` vuelve a la invitación (`invitacionPendiente`). Propietario y huésped no se aceptan ahí: «Ir a mi invitación» lleva a Inicio, donde están sus términos o su reserva. El correo de todas es `enviar-correo` tipo `invitacion` con `rol`; el botón abre la web `/invitacion`, que abre la app o, sin app, la tienda (nunca la app web, que es demo).
  - Quien entra sin rol todavía cae en Inicio: arriba, `InvitacionesPendientes` (propietario, `mis_invitaciones_pendientes`), `InvitacionesDelEdificio` (guardia, coadministración y administración con `mis_invitaciones_del_edificio`; inquilino líder, residente, corresidente y coadministración de la vivienda con `mis_invitaciones_de_la_vivienda`, 16/11/2026) e `InvitacionDeHuesped` (huésped temporal, `mis_invitaciones_de_huesped` / `aceptar_mi_invitacion_de_huesped`, Para Claude 224, 04/11/2026). La de huésped se abre sola con los datos de la reserva y «Aceptar invitación»; al aceptar entra al rol de huésped. La web del preregistro manda al huésped al inicio de sesión normal (`/`), no al enlace con token (223).
- `src/navigation/AppTabs.tsx` tiene tres pestañas: **Inicio**, **Viviendas** y **Perfil**.
  - Para el guardia, Viviendas se llama «Portería».
  - El huésped temporal no tiene Inicio.
- Los roles de la base se traducen al rol de la app en `src/shared/services/sesion.ts`:
  - coadministrador de condominio → `administrador`, con las opciones recortadas por `opcionesDeAdministracion.ts`;
  - residente, corresidente y coadministrador de unidad → `inquilino-lider`;
  - propietario que no vive en la vivienda → `propietario-no-residente`.
- **Las rutas compartidas** (`src/navigation/config/sharedScreens.tsx`) existen en los tres stacks. Desde cualquier pestaña se puede ir a cualquiera de ellas. Que un rol no llegue a una pantalla depende de que **no tenga un botón** que lleve allí, no de la navegación.
  - El límite de seguridad lo pone la base (RLS), no la navegación.

---

## 2. Qué ve cada rol en cada pestaña

### Inicio (`features/home/components/InquilinoLiderHome.tsx`, el mismo componente para todos)

Desde el 16/11/2026, administración, propietario y guardia tienen arriba la tarjeta «paso a paso» (`TuEdificioPasoAPaso` → `ListaParaEmpezar`; pasos en `helpers/pasosParaEmpezar.ts`). Cada fila lleva a su pantalla (Arquitectura entera, abierta en la primera pestaña que falta, desde el 22/12/2026; Seguridad; Gestión de zonas; Permisos; Configuración; Configuración del propietario). La tarjeta desaparece cuando todo está hecho. Desde el 10/12/2026 la de la administración va **agrupada con los títulos y en el orden del menú Configuración** (`helpers/seccionesDeConfiguracion.ts`, única fuente de ambos): ARQUITECTURA (condominio → garitas → torres → niveles de estacionamiento → propietarios, desde el 22/12/2026) → PERMISOS (reglamento) → SEGURIDAD (conserjes y guardias) → ZONAS COMUNES (crear zonas; al final, como en el menú). La de propietario y guardia sigue sin grupos. Desde la actualización 169 la tarjeta va **plegada**: muestra solo el siguiente paso pendiente y «Ver los N pasos» la despliega («Ver menos» la pliega). El paso «Revisa que todo cuadre» se quitó el 10/12/2026 junto con la pestaña «¿Cuadra todo?». Desde el 22/12/2026 (FigJam #1, #10 y #12) la de la administración dice debajo del título que desaparecerá al terminar los pasos y que después se edita desde Viviendas, y **no tiene «No aplica»** (conserva «Ocultar»); propietario y guardia lo conservan. Lo quitado se guarda **por edificio** (`paso_descartado.condominio_id`).

| Rol | Qué hay → a dónde lleva |
|---|---|
| Administración (admin y coadmin) | Tarjeta de tráfico con, dentro, «Ingresos, salidas y reservas»: «Ver detalle» → `Visitas`, «Registrar» → `VisitasNuevo` (22/12/2026, FigJam #12; `IngresosSalidasYReservas`) · **Cuota de administración por mes** (22/12/2026, FigJam #12: el carrusel del Cuadro de Honor, `RecaudacionDelEdificio` + `useRecaudacionDeCuotas`, con «Ver el detalle en el Cuadro de Honor»; si `puede_ver_recaudacion` dice que no, no sale) · «Directorio de Propiedades» → `DirectorioPropiedades` · «Asignación de guardias» → `AdministradorSeguridad`. Desde el 22/12/2026 **no** tiene «Gestión y Renta Corta» (FigJam #12-#14): `Reglas` (reglamentos y «Directorio Oficina y Administración», con «Llamar» y «Chat» por persona; «Chat» abre una conversación directa con `abrir_chat_con_la_oficina`, Para Claude 208, 03/11/2026) se abre desde el módulo «Gestión y Renta Corta» de Viviendas; el equipo se llena en Arquitectura › Condominio y el reglamento en Configuración › Permisos |
| Guardia | Buscador (`BuscarEnPorteria`: por nombre, depto o QR) → `Visitas` · Tráfico · «Gestión y Renta Corta» → `Reglas` · `Correspondencia` · `DirectorioPropiedades` · Estacionamientos de visita (modal; solo la portería los ve, 16/10/2026) · `Visitas` · «Registrar» → `VisitasNuevo`: desde el 16/11/2026 vuelve, **solo** amigos o familiares y profesional temporal (`tiposQuePuedeRegistrar`; rama del guardia en la política `visita_alta`; documento según `condominio.documento_amigos_obligatorio`, disparador `invitado_porteria_pide_documento`) |
| Propietario, inquilino líder, residente | Recordatorios de preregistro · Avisos de mis huéspedes → `Notificaciones` · Reputación → `Reputacion` · Gratitud → `CuadroHonor` (solo residentes, y solo cuando puede dar uno: vuelve 30 días después del último) · Bloque «Hoy» (reconocimiento → `CuadroHonor`, **tabla de ingresos y salidas de sus viviendas, hoy y mañana, con filtros** — `HoyDeMisViviendas` —, mis reservas). Sin el botón de renta corta desde el 16/10/2026 |
| Propietario no residente | Recordatorios, avisos · «Hoy» de sus viviendas (`HoyDeMisViviendas`) · `Notificaciones` · «Ver Ranking» → `CuadroHonor` |
| Huésped temporal | No tiene Inicio |

Arriba, en todas: la barra (`shared/layouts/TopBar.tsx`), que dice el rol delante de la vivienda («Propietario · …», desde el 16/10/2026), lleva a `InquilinoLiderUbicacion` (cambiar de vivienda) y a `Notificaciones`. El botón flotante (`CommsFab`) es el del prototipo: «Llamar» (`Llamada`) y «Chat», con sus dibujos; al guardia solo le aparece si tiene esos permisos. Desde el 11/12/2026 sale en **todas** las pantallas de las pestañas (`navigation/BotonDeComunicaciones.tsx`, montado una vez en `AppTabs`), salvo en Chat, ChatConversacion, ChatNuevo y Llamada, y nunca al profesional permanente; abre la pantalla en la pestaña donde se está. No hay intercomunicador aparte (23/10/2026). En `Llamada` hay dos botones: «Llamar por la app» (por internet) y «Llamar por teléfono» (con el número a la vista). Por la app, desde el 28/10/2026: una vivienda a la portería o a la administración, la portería a una vivienda o a la administración, la administración a una vivienda o a la portería (`helpers/llamadaPorInternet.ts`, `llamar_por_internet`). Solo si al otro lado alguien recibe llamadas por la app: «Recibir llamadas por la app» en Perfil › Configuración (`perfil.recibe_llamadas_app`, `se_puede_llamar_por_la_app`). Con la app cerrada (28/10/2026): la base pide a `avisar-llamada` un push al empezar y al dejar de sonar. En Android con el APK 5 es una llamada sobre el bloqueo (`plugins/llamada-entrante`, Kotlin: `LlamadaActivity`, tono en bucle, Contestar abre `veciyo://llamada?id=…&accion=contestar`); con APK anterior y en iPhone, un aviso. iPhone con CallKit/PushKit escrito en `modules/veciyo-llamadas` y sin compilar: falta la cuenta de Apple (`dispositivo_voip`, secretos `APNS_*`). APK 6: «Rechazar» sin la app abierta avisa al servidor con la firma del push (`rechazar-llamada`, secreto `LLAMADA_FIRMA_SECRETO`); `AvisoDePermisosDeLlamada` (al entrar, una vez) y Perfil › Configuración › Llamadas dicen si faltan la pantalla completa o quitar el ahorro de batería y abren el ajuste (módulo `VeciyoLlamadas` de Android). Desde el 04/12/2026: «¿A quién de la vivienda?» dice el rol de cada uno («Ana · Propietario», también «Profesional permanente») con `quienes_contestan_en_la_vivienda`; con «Todos», al profesional permanente no le suena fuera de su turno (días de su visita permanente y su vigencia, día del edificio: `profesional_fuera_de_turno`, en la base); elegido él solo, sí. La llamada entrante y la llamada en curso dicen «Llamada con intercomunicador o citófono virtual» (`QueLlamadaEs`).

### Viviendas / Portería

| Rol | Qué hay |
|---|---|
| Administración | `ViviendaResumen` (con el nombre del edificio encima de la vivienda, para todos). «Configuración» despliega el menú del edificio (ver §3). Tarjetas: Correspondencia, Visitas, **Zonas Comunes → `GestionZonas`** (la de la administración, no la del vecino), Anuncios, Cuadro de Honor, Reglas |
| Propietario residente / inquilino líder | «Configuración» → `PropietarioConfiguracion`. Tarjetas: `Correspondencia`, `Visitas`, `ZonasComunes`, `Anuncios`, `CuadroHonor`, `Reglas` |
| Propietario no residente | Igual, también con Correspondencia y Zonas Comunes y sus avisos (desde el 09/11/2026; `helpers/noResidente.ts` queda vacío) |
| Huésped temporal | Sin «Configuración». Con la estancia en curso, la clave de la puerta grande arriba del todo (04/12/2026). Tarjetas sin Cuadro de Honor (`MODULOS_VEDADOS_AL_HUESPED`), más «Mi alojamiento» → `MiAlojamiento` (el acceso al alojamiento va antes del Wi-Fi) |
| Guardia | `PorteriaResumen`: `Visitas`, `Correspondencia`, `ZonasComunes`, `ReservasPorteria` (desde «Reservas» en Ingresos y salidas del Inicio y desde Zonas comunes; ver reservas; aprobar/rechazar con el permiso «Puede aprobar o rechazar reservas» de Seguridad › guardia › Editar, 29/10/2026), `Anuncios`. Desde el 30/10/2026 (Para Claude 165) ya no repite lo que está en otros sitios: directorio y estacionamientos de visita en su Inicio, chat y llamadas en el botón flotante (con permiso), historial de S.O.S. en Perfil. Fuera de su turno solo ve la pestaña Perfil (`useFueraDeTurno`, 29/10/2026) |

Las tarjetas salen de `MODULOS_CONFIG` (`features/home/constants.ts`) y la lógica de qué se muestra está en `features/home/hooks/useViviendaResumen.ts`.

### Perfil (`features/perfil/screens/PerfilScreen.tsx`, igual para todos)

- «Configuración» → `Configuracion`: avisos y contacto alternativo. Tarjeta «Notificaciones push» (22/10/2026): interruptor general «Recibir notificaciones en el celular» (`perfil.avisos_push`, encendido por defecto) y, debajo, el estado de este celular (permiso, registro) con «Activar» («Enviarme un aviso de prueba» se quitó el 29/10/2026). «Información Contacto» se guarda con su botón «Guardar» (29/10/2026). El permiso se pide solo al entrar o registrarse. La lista «Avisos: de qué y por dónde» está oculta (parámetro `avisos_por_motivo`); los avisos no salen por correo ni por WhatsApp.
- `Seguridad`, `SOS` y «Ver el historial de S.O.S.» → `HistorialSos`.
- «Cambiar de rol» ya no está en Perfil (06/11/2026): se cambia desde el desplegable de la barra de arriba (rol y vivienda, con su flechita), que es una sola lista de «rol · edificio o vivienda» (`shared/layouts/opcionesDeArriba.ts`); elegir una fila cambia el rol, la vivienda o las dos (`cambiarDeRol()` en `shared/layouts/SelectorDeRol.tsx`); el botón de flechas aparte también se quitó. Solo sale con más de un rol. Al cambiar (a mano o solo, como al declararse no residente), la app vuelve al Inicio del rol nuevo y avisa «Cambiaste al rol X» (`navigation/useAlCambiarDeRol.ts`, Para Claude 204 y 206, 03/11/2026). La ventana de roles es una sola, en la raíz (`VentanaDeRoles` en `App.tsx`, se abre con `abrirCambioDeRol()`; hoy solo desde el panel de la plataforma): se cierra, vuelve al Inicio con el rol de antes y entonces cambia, con rastros «cambio de rol: pedido / hecho» en `error_de_la_app` (Para Claude 219, 04/11/2026). Si el rol de propietario cambia de cara, sigue en otra cara del propietario y no salta a otro rol.
- `Soporte` lleva a:
  - `PreguntasFrecuentes` (la administración las escribe ahí mismo);
  - `Reclamos`;
  - `ContactoSoporte` (título «Contactos del edificio»), con los datos y el horario del edificio y, debajo, el equipo administrativo y las empresas de seguridad y limpieza (los ven los miembros del edificio, no el huésped; 16/10/2026).
- Diferencias por rol:
  - el guardia ve su turno y no ve el alias;
  - el huésped ve el alias sin la opción del Cuadro de Honor.

### Plataforma (quien opera Veciyo)

`PlataformaStack` tiene sus propias pestañas (desde el 23/10/2026, «Administrador de la app»):
- Edificios: `PlataformaResumen` → `PlataformaEdificioNuevo`. La administración se invita con `vincular-administracion` (16/11/2026): crea una invitación como las demás y sale el correo `invitacion` con `rol: administrador`; si no sale, el enlace se enseña. Hasta que se acepta, el resumen dice «Invitación pendiente» (`panel_administraciones_pendientes`) y deja reenviarla o cambiar el correo.
- Usuarios: `PlataformaUsuarios`. Lista de cuentas por páginas de 20, de la más nueva a la más antigua, con un buscador que la filtra por correo o nombre (`panel_listar_usuarios`, 24/10/2026): nombre, alta, último ingreso, si confirmó el correo, si está bloqueada, y edificios con su rol. El dueño puede enviar el correo de contraseña, confirmar el correo, suspender con motivo (correo con el motivo, `suspension_cuenta`, sesiones cerradas) y reactivar (función `panel-usuarios`). Quien está suspendido ve `CuentaSuspendidaScreen` al entrar (24/10/2026). Soporte solo busca.
- Ajustes: `PlataformaAjustes` + `EditarAjuste`. Los parámetros de `configuracion_plataforma` por categoría, con buscador, rango, «volver al valor por defecto» e historial con quién lo cambió. Todo cambio pide confirmar enseñando de qué a qué (`ConfirmarCambio`, 28/10/2026; antes solo los de riesgo alto). Escribe solo el dueño (`panel_cambiar_parametro`). Desde el 28/10/2026 incluye los interruptores (`invitaciones_por_correo`, `tra_envio_real`, `tusdatos_activo`, `tusdatos_ambiente`), las direcciones (`url_web`, `url_pago_suscripcion`, `tra_url_*`, `tusdatos_url_*`), los correos de contacto y la categoría «Legal y reportes al gobierno» (`sire_separador`, `tra_documento_sin_equivalente`, `contrato_meses_*`, `emergencias_largo_*`). Las credenciales siguen siendo secretos del servidor.
- Soporte: `PlataformaSoporte` → `PlataformaSoporteDetalle`.
- Más › Errores de la app (05/11/2026): `PlataformaErrores`. Los errores y los rastros que anotan los celulares en `error_de_la_app`, de los últimos 7 días, agrupados por dónde pasaron, con sus últimas veces; el menú Más dice cuántos hubo. Sin decir de quién: solo a cuántas cuentas (`panel_errores_de_la_app`, `panel_errores_de_un_sitio`, solo el equipo de la plataforma).
- Más: `PlataformaMas` → `PlataformaPrecios` (precio vigente por plan; uno nuevo vale desde hoy), `PlataformaPaises` → `PlataformaPais` (la lista enseña solo los países con alta de edificios o con edificios, hoy Colombia y Perú, 26/10/2026; 25/10/2026: datos del país —nombre, prefijo, moneda, zona horaria, mayoría de edad, policía, identificación fiscal, SIRE, alta de edificios, activo— con `DatosDelPais`, y los documentos que se piden en él con `DocumentoDelPaisCard`: si se pide, a adultos o menores, solo cifras, largo, dos caras, fecha de expedición; `panel_paises`, `panel_cambiar_pais`, `panel_guardar_documento_del_pais`, solo el dueño), `PlataformaMonedas` (28/10/2026: cuáles se ofrecen; encender, apagar, renombrar y agregar; no deja apagar una en uso; `panel_monedas`, `panel_guardar_moneda`, `panel_agregar_moneda`), `PlataformaListas` (28/10/2026: las listas de `catalogo_opcion` que la app lee de verdad —`catalogo_info.conectada`—; renombrar, ordenar, apagar, datos propios como las siglas de la TRA, y agregar en las que lo admiten; `panel_listas`, `panel_guardar_opcion`, `panel_agregar_opcion`; la app las lee con `useLista` y la web con `useListaDeLaBase`; 04/11/2026: llegan en vivo, `catalogo_opcion` está en Realtime y `useListasEnVivo` vuelve a pedirlas (Para Claude 220 y 221); 29/10/2026: también oficios de profesionales (`useOficios`), empresas de mensajería («Otro» abre el campo libre), franjas y nombres de turno (`useFranjasDeTurno`), campos obligatorios del preregistro (web, `camposObligatoriosDe`) y formatos de archivo (`useFormatoDeArchivo` / `formatoDeArchivo`, y en el servidor `formato_de_archivo`; la base no deja tipos que el depósito no acepte ni apagar un sitio); las nacionalidades no se conectan a propósito: la web ofrece las 245 del mundo), `PlataformaPermisos` (26/10/2026, huecos 9 y 14: qué puede cada rol —inquilino líder, residente, corresidente y coadministrador de vivienda: registrar visitas, reservar zonas, invitar; coadministrador del edificio: crear zonas, anuncios, registrar visitas— en la regla general o con excepción por edificio; `permiso_de_rol`, `panel_permisos_de_rol`, `panel_cambiar_permiso_de_rol`, solo el dueño; la base lo aplica con un disparador por acción y la app no ofrece lo que no se puede), `PlataformaDescuentos` (códigos de la suscripción de renta corta; crear y activar, solo el dueño), `PlataformaTextosLegales` (términos de la app, privacidad, tratamiento de datos y autorización de antecedentes; publicar deja versión nueva), `PlataformaEquipo`, `PlataformaBitacora`.

No comparte ninguna pantalla con los edificios: ver la memoria «Alcance del rol de plataforma».

---

## 3. Configuración del administrador (menú de Viviendas › Configuración)

Ninguna sección interna es una ruta: son pestañas, vistas o modales dentro de la pantalla.

| Opción del menú | Pantalla | Qué se configura dentro |
|---|---|---|
| ARQUITECTURA | `AdministradorArquitecturaScreen` | **Condominio**: nombre, dirección, país, NIT/RUC, moneda, zona horaria, teléfono, correo, horario de atención, número de la policía; **foto del condominio** (hueco: falta decidir dónde se enseña); **equipo administrativo** y **empresas de seguridad y limpieza** (`contacto_condominio`). Las tipologías de vivienda salieron de la app el 22/12/2026 (FigJam #2 y #6; la tabla `tipologia` y `unidad.tipologia_id` siguen en la base). **Pestañas en orden guiado (22/12/2026, FigJam #1; reemplaza al del 10/12/2026): Condominio → Garitas → Torres → Niveles de estacionamiento** (constantes en `helpers/pestanasDeArquitectura.ts`, las usa también la tarjeta del paso a paso) **Garitas**: las crea quien administra con nombre, tipo (`entrada_principal`, `acceso_vehicular`, `garita_torre`), ubicación y teléfono, y la casilla «¿Qué torres atiende?» (`torre_porteria`, muchos a muchos; una garita principal o vehicular nueva trae todas las torres marcadas, la de torre ninguna; se puede dejar vacía y enlazar después). Una garita sin torres lleva la etiqueta «Sin torres». Ya no hay asistente «una por torre». **Niveles de estacionamiento**: sótanos y niveles (`nivel_estacionamiento`: nombre y nomenclatura) con la casilla «¿Qué torres usan este nivel?» (`nivel_torre`, muchos a muchos: un sótano puede ser compartido; uno nuevo trae todas las torres marcadas). Un nivel sin torres lleva «Sin torres»; `estacionamiento.nivel_id` es obligatorio en el formulario y la base rechaza un cupo de una torre que no usa su nivel. **Torres**: torres y su ficha; crear una torre pide desde qué piso (**el 0 es el mezanine**, «Piso 0 (mezanine)»; no hay pisos negativos), hasta qué piso, cuántos por piso y la numeración (501…, 5A…; el piso 0 sale 001, 002… o 0A, 0B…), con vista previa, y las casillas «¿Qué garitas la atienden?» y «¿Qué niveles o sótanos usa?» (una torre nueva trae marcadas las garitas principales y vehiculares y los niveles compartidos o sin torre; se pueden desmarcar). Una torre sin garita lleva «Sin garita» en su tarjeta (reglas en `helpers/enlacesDeArquitectura.ts`). La tarjeta de la torre dice al pie «Toca para ver departamentos, estacionamientos y depósitos» (22/12/2026, FigJam #5). Eliminar una torre con departamentos no se puede (lo impide la base): la ventana lo dice y ofrece «Ver sus departamentos» (FigJam #9). Dentro de la torre, **«Seleccionar» → «Seleccionar todos (N)» → «Eliminar (N)»** borra varios de una vez (22/12/2026, FigJam #9 y #15; `EliminarEnBloque` + RPC `eliminar_viviendas`): el que nunca tuvo historia se borra y su número queda libre, el que tuvo historia se oculta, el que tiene residentes no se toca; el resultado lo dice por grupos y, si la torre queda vacía, ofrece «Eliminar también la torre». Eliminar uno solo va por la misma función. La tarjeta (desde el 10/12/2026) enseña solo lo que existe y nunca una línea vacía o con «-»: nombre (+ «Sin garita»), **Pisos** (rango de sus viviendas, «0 a 12»; si no hay viviendas, el conteo declarado), **Departamentos** (los que hay), **Garitas** y **Niveles de estacionamiento** por su nombre, y **Estacionamientos** («X privados · Y de visita», contados de los creados); lo que no hay no se pinta (`helpers/fichaDeTorre.ts`). Penthouse, almacén y los textos tecleados de antes salieron de la tarjeta; penthouse y almacenes se siguen editando en el formulario. Sótanos, cocheras y entradas ya no se escriben (las columnas siguen en la base por las apps instaladas). Dentro de cada torre, departamentos (ordenados por piso y código como números, FigJam #8; con su estado en un globo de color: Disponible, Pendiente de aceptar, Aceptado…; el estado lo pone la base y no se edita, FigJam #6-#7), estacionamientos y depósitos. | `AdministradorPermisosScreen` | Para todo el edificio o una vivienda: verificación de documento, entrega directa, renta corta (con **límites del edificio**: noches mínimas y personas máximas), estancia corta/larga y hasta cuántas noches es corta, reglas por tipo de estancia, cuota de administración, qué se publica de las cuotas, **si el Cuadro de Honor cuenta el mes en curso** (27/10/2026, hueco 53; `guardar_cuadro_honor_mes_en_curso`), **Zonas Comunes: si se piden comprobantes de pago al reservar** (01/11/2026, Para Claude 202; `condominio.comprobantes_en_zonas`, parámetro `comprobantes_en_zonas_por_defecto`), reglamentos (→ `ReglaDetalle`), **términos y condiciones del edificio**. La excepción de una vivienda guarda solo lo que difiere del edificio y tiene «Volver a la regla del edificio» (17/10/2026) |
| SEGURIDAD | `AdministradorSeguridadScreen` | Guardias (datos, portería, días y horas, permisos de chat y llamadas), turnos y rotación, invitación |
| COADMINISTRADORES | `CoadministradoresScreen` | Coadministradores y sus 8 permisos. Solo la ve el administrador |
| CANALES DEL CHAT | `AdministradorCanalesScreen` | Canales y qué roles participan. No está en la maqueta: lo pidió el cliente |
| REPORTES | `AdministradorReportesScreen` | Visitantes y vehículos, correspondencia, áreas comunes; a Excel. «Envío automático mensual»: encendido y día del mes (`condominio.reportes_mensuales_*`, hueco 7) |
| CENTRO DE ATENCIÓN | `Reclamos` | PQRS del edificio |
| ZONAS COMUNES (desde el 10/12/2026, justo después de ARQUITECTURA; también la tarjeta Zonas Comunes) | `GestionZonas` → `GestionZonaForm` → `GestionZonaReservas` | Cada zona: horario, días, fechas especiales, duración, tiempo entre reservas, **capacidad y reservas a la misma hora**, costos, aprobación, estancia corta/larga, reglamento. Se llega por el menú Configuración, por la tarjeta y por el paso «Crea las zonas comunes» del paso a paso. Cada zona de la lista tiene a la vista «Ver reservas» y «Editar» (desde el 20/10; antes «Ver reservas» iba en un menú ⋯) |

---

## 4. Dónde se configura cada parámetro

Es la pestaña Parametrización del GSheet, con lo que hay hoy. Si se añade un parámetro, va aquí y allí.

**Desde el 18/10/2026, ningún valor de negocio va escrito en el código** (decisión del cliente). Lo que antes era un número o una lista fija vive en la base y se cambia desde el panel de Supabase:

- `configuracion_plataforma`: un parámetro por fila (tipo, unidad, mínimo, máximo, valor de fábrica, descripción, ámbito). Un valor fuera de sus límites se rechaza. Si el ámbito es «edificio», cada edificio puede tener el suyo en `parametro_condominio`. Cada cambio queda en `configuracion_historial`.
- Se lee con `parametro(clave, condominio)` en la base, `useParametrosDeLaBase()` en la app, `lib/parametros.ts` en la web y `_compartido/parametros.ts` en las funciones de servidor. **Sin valores de respaldo**: si falta un parámetro, revienta.
- `pais`, `moneda` y `catalogo_opcion`: lo que depende del país y las listas de opciones. La base ya los usa (mayoría de edad, moneda, zona horaria, canales iniciales). Los países se editan desde el panel (Más › Países, 25/10/2026); las monedas y las listas también (Más › Monedas y Más › Listas, 28/10/2026). El país que viene elegido en los formularios es el ajuste `pais_por_defecto` (29/10/2026): la app lo lee al abrirse (`paisPorDefecto()`), y la base solo acepta un código de la tabla `pais`. Los cambios en países y documentos también piden confirmar.
- `documento_del_pais` (25/10/2026): qué documentos se piden en cada país y cómo es su número. Lo leen el registro (`documentos_para_registrarse`), las visitas de la app (`documentos_del_edificio`, hook `useDocumentosDelEdificio`) y el preregistro de la web (`documentos_del_enlace`, `lib/documentos.ts`). La base lo hace cumplir al guardar un invitado (`invitado_documento_del_pais`). La app y la web ya no tienen lista propia.
- **«Hoy» es el día del edificio** (25/10/2026): en la base, `hoy_en_el_edificio`, `hoy_en_la_unidad`, `hoy_en_el_pais` y `hoy_en_la_plataforma`, nunca `current_date` (que es el día de Londres). Lo vigila `npm run dias`.
- Un parámetro nuevo se añade en la misma migración que lo usa, con su descripción; toda columna nueva lleva `comment on column` (una prueba lo exige).

| Parámetro | Dónde | Quién |
|---|---|---|
| Datos del edificio, moneda, zona horaria, horario de atención, policía | Arquitectura › Condominio | Administración |
| Foto del edificio, equipo administrativo, empresas de seguridad y limpieza | Arquitectura › Condominio (se guardan al momento) | Administración |
| Torres, departamentos, estacionamientos, depósitos, garitas, dónde aparcan las visitas | Arquitectura › Garitas / Torres / Niveles de estacionamiento | Administración |
| Qué torres atiende cada garita y qué torres usa cada sótano (muchos a muchos, desde cualquiera de los dos lados) | Arquitectura › Garitas / Torres / Niveles de estacionamiento (casillas) | Administración |
| Qué garita tiene cada guardia (por id; con garita ve solo lo de las torres de su garita; sin garita, o con una garita sin torres, ve todo el edificio) | Seguridad › Guardia › Garita | Administración |
| La portería pide documento a amigos y familiares (`condominio.documento_amigos_obligatorio`) | Permisos › Visitas registradas en portería | Administración |
| Verificación de documento, entrega directa, renta corta, estancias, cuotas, qué se publica de las cuotas (incluido si salen los morosos), reglamentos, términos del edificio | Permisos | Administración |
| Límites de renta corta del edificio | Permisos › Huéspedes temporales (solo «todo el edificio») | Administración. El anfitrión los ve como aviso |
| Guardias, turnos, rotación | Seguridad | Administración |
| Coadministradores | Coadministradores | Administrador |
| Canales del chat | Canales del chat | Administración |
| Zonas comunes (incluidos capacidad y reservas a la misma hora) | Tarjeta Zonas Comunes › zona | Administración |
| Preguntas frecuentes | Perfil › Soporte › Preguntas frecuentes (botones solo para la administración) | Administración |
| Anuncios y encuestas (audiencia, incluida la portería) | Anuncios › Crear | Administración |
| Quién vive en la vivienda (17/11/2026): Invitar ofrece Inquilino líder / Residente / Anfitrión (`coadministrador` en la base). Para Residente, «¿Usará la app?»: con «No», `agregar_persona_sin_app` (sin correo, `puede_acceder = false`) y «Darle acceso a la app» con `dar_acceso_a_la_app` (la invitación lleva `membresia_unidad_id` y al aceptarla se completa esa misma fila). Insignia «Sin app» en Configuración, Invitar, Directorio y Arquitectura › Ver detalle. El residente no ve invitar, anfitrión, renta corta, contratos ni servicios (`helpers/loQueVeEnLaVivienda.ts`); la barra dice «Residente» o «Anfitrión» (`Ubicacion.papel`). Disparador `membresia_unidad_inquilino_lider_propietario_no_reside` con el aviso `residencia_cambiada`. Arquitectura › editar departamento: `ElegidoDeLaVivienda` (Asignado / Se asignará al guardar) y `AsignarPropietario` para propietario y copropietario. | Propietario / administración |
| Vivienda: quién vive, invitaciones, qué ve cada uno | Viviendas › Configuración (propietario) | Propietario / inquilino líder |
| Renta corta de la vivienda: suscripción, noches y personas, estacionamientos para huéspedes (vacío = sin límite, 0 = ningún vehículo, un número = máximo de vehículos en la reserva y en el preregistro; hueco 17, 25/10/2026), mascotas, niños, plataformas, calendarios iCal (uno por plataforma: Airbnb, Booking y «tu PMS u otra plataforma», siempre a la vista desde el 14/12/2026; tabla `calendario_vivienda` desde el 21/10/2026), horario de entrada, recordatorios, visitas de huéspedes, RNT y su vencimiento, TRA (solo en Colombia), «Seguridad del huésped» (antes «Confianza del departamento»; desde el 14/12/2026 siete equipos de la lista `equipamiento_obligatorio`, columnas `tiene_*` de `suscripcion_renta_corta`, ver `shared/utils/equipamiento.util.ts`), libro del huésped. Al crear un huésped temporal: «Sé cuántas personas vienen» (por defecto) o «No sé cuántas personas vienen» (el huésped lo dice en su preregistro, hasta `max_huespedes`) | Configuración › Huéspedes temporales | Anfitrión. El RNT solo lo cambia el dueño. «Ocultar número / teléfono» se quitaron el 16/10/2026: la lista de renta corta ya solo la ven portería y administración |
| De cada reserva: plataforma (Airbnb, Booking, Directo), clave de la puerta | Al crearla (plataforma) y en su ficha (clave) | Anfitrión. La clave la ve solo el huésped de esa reserva, desde su día de llegada |
| Horario de salida del último día (04/12/2026): «Puede salir a cualquier hora» (por defecto) o «Hasta» una hora. Se cumple en la base: pasada esa hora del último día, la portería ya no registra la entrada (`no_entra_despues_de_la_salida`); salir no se bloquea nunca. La portería ve «Salida hasta las HH:MM» en la ficha de la estancia | Viviendas › Configuración › Configurar la renta corta (debajo del horario de entrada). «Desactivar la renta corta» va al final, debajo de «Guardar configuración» | Anfitrión |
| Huésped no verificado (04/12/2026): sin verificaciones del mes ni extras, el huésped queda con `invitado.sin_verificacion = sin_cupo` (lo anota `verificar-antecedentes` con `anotar_sin_verificacion`), el anfitrión recibe el aviso y lo aprueba a mano **con justificación obligatoria** (`resolver_revision_manual`). La portería ve «Autorizado manualmente»; la ficha del anfitrión dice que no se hizo verificación y la justificación. El resumen de Visitas › Huéspedes avisa antes de registrar cuando quedan 0 | Ficha de la reserva (anfitrión) | Anfitrión |
| Servicios de la vivienda (con el día del primer y segundo aviso de pago: llegan a la campana desde el 25/10/2026, tarea `servicios-de-vivienda` a la hora de `tarea_hora_servicios`) | Configuración › Servicios contratados | Anfitrión |
| Notificaciones push (interruptor general), recibir llamadas por la app (28/10/2026), contacto alternativo, alias. La lista aviso por aviso solo con `avisos_por_motivo` | Perfil › Configuración | Cada persona |
| Push al celular de toda la plataforma: `push_activo`, `avisos_push_por_defecto`, `onesignal_app_id`, `push_espera_segundos`, `aviso_prueba_espera_segundos`, `avisar_actualizaciones` (aviso «Veciyo se actualizó (actualización N)» a todos al publicar con `npm run ota`), `avisos_por_motivo` y `avisos_whatsapp_visible` (apagados: lista aviso por aviso y WhatsApp ocultos). Los avisos no salen por correo (decisión del 22/10/2026; `envio_correo` quedó sin uso) | Panel de Supabase (`configuracion_plataforma`). La clave para enviar es el secreto `ONESIGNAL_REST_API_KEY` de las funciones | Plataforma. Cada envío queda en `envio_push` (salió, sin celular, apagado, error; y cuándo llegó) |

**Fijo en código o en la base, sin pantalla (a propósito o pendiente):**

- **De la plataforma, fuera del alcance de un edificio:**
  - parámetros por edificio (`parametro_condominio`) y el catálogo de monedas: siguen en Supabase;
  - verificaciones de antecedentes incluidas (`verificaciones_incluidas`, 20 al mes; desde el 01/12/2026 se renuevan el día 1, en la hora del edificio). Paquete extra (`verificaciones_paquete_tamano`, 10, plan `paquete_verificaciones` en Precios): no vence y se gasta después del cupo del mes; se compra en Visitas › Huéspedes, siempre a la vista. `verificaciones_paquete_dias` y `verificaciones_aviso_quedan` quedan sin uso;
  - TRA y SIRE **sin límite** desde el 03/12/2026 (`20261203200000_tra_y_sire_sin_limite.sql`): `reportar-tra` y `reportar-sire` ya no miran cupo, `reporte_gasta_cupo` no descuenta y `comprar_paquete_de_reportes` no vende. `tra_incluidas`, `sire_incluidas`, `tra_paquete_tamano` y `sire_paquete_tamano` quedan sin uso (su descripción lo dice); los planes `paquete_tra` y `paquete_sire`, inactivos; `tra_base`, `sire_base`, `paquete_reportes` y `reporte_legal.de_extra` quedan como historial. El plan solo cuenta antecedentes: se ve en **Viviendas › Configuración › «Mi plan de renta corta»** (pantalla `PlanDeRentaCorta`: lo que queda, lo usado, comprar extras y lo que incluye el plan), separada de «Configurar la renta corta» (`HuespedesTemporales`). Desde el 04/12/2026 la pantalla del plan dice cuándo se renueva, cómo comprar extras y el historial completo de verificaciones con de dónde se descontó cada una (plan mensual, extra, o «no se descontó» si la consulta falló); y el resumen de Visitas › Huéspedes y de crear un huésped temporal (`ResumenDeRentaCorta`) tiene dos botones: «Tu plan» y «Configuración de renta corta». Al suscribirse, el modal de pago dice lo que trae el plan cada mes (`lo_que_trae_la_renta_corta`: antecedentes y, en Colombia, «Reportes TRA y SIRE ilimitados»). **TRA y SIRE solo en Colombia** desde el 04/12/2026 (`20261204160000_tra_y_sire_solo_en_colombia.sql`): fuera de `pais = CO` la app no enseña la conexión con la TRA, ni los pasos y botones de TRA/SIRE en la ficha de la reserva (anfitrión y administración), y la base rechaza armar la TRA, guardar su token, pedir sus datos, «Ya hice TRA/SIRE» y escribir `reporte_legal` (`reporta_tra_y_sire_en`, `exigir_tra_y_sire_en`). La app lo lee de `lo_que_trae_la_renta_corta.tra_y_sire_ilimitados` (`useReportaTraYSire`). Sin `url_pago_suscripcion`, toda compra de extras es de pruebas: la base la anota con `simulado` y con pasarela no deja comprarlos desde la app;
  - cada cuánto se lee el iCal (60 min);
  - horas de las tareas automáticas (en hora universal).
- **Fijos en código:**
  - vigencia de las invitaciones (7 días, 14 el primer administrador);
  - vigencia del enlace de preregistro;
  - tamaño máximo de fotos (8 MB);
  - cuándo una verificación pide aprobación manual (hallazgo «alto»).

---

## 5. Todas las rutas y desde dónde se llega

| Ruta | Pantalla (`src/features/…/screens/`) | Se llega desde |
|---|---|---|
| Login · Registro · TerminosLegales | onboarding | Arranque sin sesión · Login → Registro → Términos |
| SeleccionRol | onboarding | Automático, con más de un rol |
| AceptarInvitacion | onboarding | Enlace `/invitacion` |
| Home · Vivienda · Perfil | home / `ViviendaStack` / perfil | Pestañas |
| Seguridad · SOS · Soporte | perfil | Perfil |
| PreguntasFrecuentes · ContactoSoporte | perfil | Soporte |
| Notificaciones | home | Campana · avisos del Inicio |
| Configuracion | perfil | Perfil |
| PropietarioConfiguracion | propietario | Viviendas › Configuración (propietario, inquilino líder) |
| InvitarAUnidad · CrearRol · HistorialContrato · HuespedesTemporales · PlanDeRentaCorta · AgregarServicio | propietario | PropietarioConfiguracion (HuespedesTemporales también desde Visitas al suscribirse; PlanDeRentaCorta y HuespedesTemporales también desde los dos botones del resumen de Visitas › Huéspedes y de crear un huésped temporal) |
| Correspondencia · CorrespondenciaAgregar | correspondencia | Tarjeta · Inicio del guardia · Portería · avisos |
| Visitas · VisitasNuevo | visitas | Tarjeta · Inicio (admin y guardia) · Portería · buscador del guardia · avisos |
| ZonasComunes · ZonaDetalles · ZonaReservar | zonas | Tarjeta (vecinos, huésped, guardia) · avisos · reservas de la administración. Una zona inactiva no sale en la lista (salvo a la administración) ni se puede reservar (17/10/2026). Una zona sin horario no ofrece franjas y lo dice. «Mis reservas» tiene «Cancelar» en cada reserva propia (23/10/2026); antes solo se cancelaba tocando la reserva en la grilla del día |
| GestionZonas · GestionZonaForm · GestionZonaReservas | administrador | Tarjeta Zonas Comunes de la administración |
| Reglas · ReglaDetalle | reglas | Tarjeta «Gestión y Renta Corta» de Viviendas · Inicio (solo portería, desde el 22/12/2026) · Permisos › Reglamentos. Las tres tarjetas van bajo el título «Reglamentos» |
| Anuncios · AnuncioDetalle | anuncios | Tarjeta · Portería · avisos |
| AdministradorArquitectura · Permisos · Seguridad · Canales · Reportes · Coadministradores | administrador | Menú Configuración del edificio (Seguridad también desde Inicio) |
| Reclamos · ReclamoNuevo · ReclamoDetalle | perfil | Centro de atención · Soporte · Reglas · Visitas · HistorialSos · avisos |
| ProrrogaTurno | perfil | El aviso (o el push) de una prórroga de turno: la administración la acepta o rechaza; el guardia la pide desde el aviso de fin de turno de su Inicio (30/10/2026). Las horas salen en la del edificio (`detalle_de_prorroga`, `mi_prorroga` y `hora_en_el_edificio`, Para Claude 213/214); aprobada, el Inicio del guardia lo dice con «Ver» (215, 03/11/2026); el tiempo que queda lo da `mi_prorroga.segundos_restantes`, con el reloj del servidor (217, 04/11/2026). Si el guardia está de turno (y el bloqueo fuera de turno) lo decide la base con `mi_estado_de_turno`, no el reloj del teléfono (04/11/2026) |
| HistorialSos | perfil | Perfil · Portería |
| Chat · ChatConversacion · ChatNuevo · Llamada | home | Botón flotante · Portería · avisos. El chat admite adjuntar una foto o un PDF (bucket `chat`, 26/10/2026, hueco 8). El vecino firma con su alias y su depto (hueco 21) |
| CuadroHonor · Reputacion | inquilino-lider | Tarjeta · Inicio · avisos |
| InquilinoLiderUbicacion | inquilino-lider | Barra superior |
| MiAlojamiento | huesped | Tarjeta del huésped |
| DirectorioPropiedades | directorio | Inicio (admin y guardia) · Portería. El detalle de una vivienda trae «A quién contactar» (`ContactosDeLaVivienda`, RPC `contactos_de_la_vivienda`, 26/10/2026): por persona, Llamar, WhatsApp y Chat si lo aceptó, su contacto de emergencia y su contacto alternativo (huecos 11 y 20) Desde el 06/11/2026: filtro «Renta corta» en Departamentos (`unidades_renta_corta`), el desplegable de torre y el del mes de Pagos se abren pegados al campo (`Select debajo`), y «Registrar pago» tiene la casilla «Pagado: pagó todo lo que falta». Desde el 16/11/2026: pestaña «Residentes», filtros de piso y «Sin propietario» (en rojo), filtro de nivel en Estacionamientos; la administración selecciona departamentos y «Enviar mensaje (N)» escribe en el chat de cada uno (`mensaje_a_viviendas`, con aviso push del chat); el detalle trae «Personal permanente» (`personal_permanente_de_la_vivienda`), también en Arquitectura › Ver detalle. Desde el 22/12/2026 (FigJam #12): pestañas **«Propietarios»** (las filas de Residentes que son propietarios) y **«Vehículos»** (uno por fila con su vivienda; se busca por placa, marca o color; dice si es de una visita que está dentro), y el filtro de piso vale también en Residentes, Propietarios y Vehículos. |
| AdministradorUbicacion | administrador | Solo desde el Cuadro de Honor bloqueado: es el mismo formulario que Arquitectura › Condominio |
| Plataforma* | plataforma | Pestañas de su panel |

`npm run pantallas` comprueba que toda pantalla esté registrada. Este mapa añade **desde dónde se llega**, que el guarda no puede saber.

---

## 6. Maqueta frente a la app

- Casi todas las `*Page.jsx` de la maqueta tienen su `*Screen.tsx` con el mismo nombre.
- Lo que la maqueta tiene y la app no:
  - `ComunidadPage` (ofertas, venta de garaje, páginas amarillas): la pantalla de la app se retiró el 05/11/2026 (no tenía nada detrás); sigue en el historial de git;
  - `PropietarioAceptacionPage`: aceptar una invitación con renta corta, mascotas y niños; hoy se configura en Huéspedes temporales;
  - los marcadores `/pagos`, `/ranking`, `/integracion-externa`;
  - `DemoRolePage`, que se retiró a propósito.
- Lo que la app tiene y la maqueta no:
  - Canales del chat;
  - la portada de Portería;
  - el historial de S.O.S.;
  - el panel de Plataforma;
  - la edición de preguntas frecuentes;
  - términos del edificio y límites de renta corta (16/10/2026).
- La lista de tipologías estaba dibujada en la maqueta (`TipologiasTab`) pero sin enlazar. En la app va dentro de Condominio.

---

## 7. Cabos sueltos conocidos

Encontrados al hacer este mapa. Ninguno rompe un flujo en uso.

- `Verificacion` (fotos del documento y selfie que no se guardaban) se quitó el 28/10/2026 (hueco 55).
- `AdministradorUbicacion` duplica Arquitectura › Condominio y solo se llega desde el Cuadro de Honor bloqueado.
- `AceptarInvitacionScreen` navega a `Auth` y hace `reset` a `App`. Con sesión, o con el rol plataforma, esas rutas no están montadas.
- `propietario-sin-propiedades` no cuenta como propietario, así que su «Configuración» lleva a `Configuracion` (Perfil).
- Torres (29/10/2026): cada departamento lleva su propietario real y un ⋮ con Editar, Ver detalle (`UnidadDetalleModal`) y Eliminar. Editar un departamento asigna estacionamientos y depósitos (o los crea) y el propietario (`AsignarPropietario` → `asignar_propietario`; se acepta en Inicio, y desde el 16/11/2026 el correo lleva el enlace de la invitación con `enlace_nuevo_de_invitacion`). El directorio de propiedades ya no asigna: solo ver y llamar (teléfono o app).

## 8. Lo que cambió el 16/10/2026 (correcciones de la responsable de producto)

Detalle en `docs/archivo/CORRECCIONES-16.10.md`. Pantallas y piezas nuevas:

- Ficha de una reserva del anfitrión (`ReservaPropietarioDetail`): distintivo de plataforma con «Fuente · Ingreso», **Clave de la puerta** (`ClaveDePuertaDeLaReserva`), **Historial del alojamiento** con «Registrar PQRS de esta estancia» (`HistorialDeLaEstancia` → `ReclamoNuevo` con la vivienda y la estancia). Con alguien dentro, **«Terminar estancia»** (`TerminarEstancia`, RPC `terminar_estancia`): desde el 23/10/2026 la estancia no se cierra cuando salen todos, sino en su día de salida (tarea `estancias-vencidas`, cada hora) o cuando el anfitrión la termina. «Reportar al ministerio (TRA)» y el «Reportar TRA» de cada persona abren antes **`ConfirmarTra`** (26/10/2026): lo que se va a declarar, con el costo en pesos colombianos, el motivo y las ciudades editables; lo corregido se guarda (RPC `ajustar_datos_de_la_tra`, el costo queda en COP) y `reportar-tra` rechaza un costo en otra moneda.
- Portería: la tarjeta de una estancia dice el estado en palabras (`EstadoPorteria`), no el paso a paso; el registro de entrada (`EntradaDelHuesped`) lo abre el interruptor «Registrar llegada» (desde el 09/11/2026 no hay botón «Verificar documento» aparte) y, verificado, la llegada queda registrada sola: primero escanea el documento físico y después pregunta si la persona que tiene en frente es la del documento, sin enseñar la foto del preregistro. Una estancia que todavía no empezó no entra (`invitado_reserva_futura`). Desde el 05/11/2026, por tres caminos (`helpers/leerCodigoDelDocumento.ts` y `helpers/compararDocumento.ts`): el código de barras del reverso leído en vivo por `expo-camera` (PDF417 de la cédula colombiana, Code39 del DNI peruano), la zona MRZ del texto (pasaportes, cédula digital, DNI electrónico; librería `mrz`) y el texto de la foto (número, o un nombre y un apellido; ML Kit en Android, Vision en iPhone, ambos con `expo-text-extractor`; Tesseract en la web). La base anota por cuál coincidió (`verificacion_documento.coincidio_por`, `verificar_documento_escaneado`). Si no coincide, volver a escanear o aprobar a mano con motivo. La foto se borra al leerla; nada se sube. Lo anotado sobre un menor se puede cambiar mientras no haya entrado; el botón de estacionamiento no sale con la estancia terminada. La ficha de la estancia también lleva el historial.
- `Reclamos`: el «+» también para la administración.
- `Reglas`: la lista de renta corta solo para portería y administración.
- Web del preregistro: tres opciones al inicio (`ComoEntrar`), «Aún no sé» en las horas (`CampoHora`), fotos obligatorias, el acompañante con los mismos campos y opciones, pantalla final con tiendas, y `/qr/:codigo` (el QR del correo de ingreso aprobado).

## 9. Lo que cambió el 17/11/2026 (pedido del cliente, tanda grande)

- **Arquitectura › Torres:** «Nueva Torre» ya no pide sótanos, cocheras ni entradas (se cuentan de lo creado). Tope por piso: parámetro `torre_viviendas_por_piso_maximo` (20). Editar departamento lleva «Índice de votación» (`unidad.indice_votacion`).
- **Arquitectura › Niveles de estacionamiento:** un nivel/sótano lo usan una o varias torres (`nivel_torre`); se puede crear antes que las torres. El estacionamiento de una torre solo ofrece los niveles que esa torre usa (y los que aún no están enlazados). `nivel_estacionamiento.torre_id` y `porteria.torre_id` siguen en la base solo para las apps ya instaladas: un disparador copia lo que escriban a las tablas nuevas; la app nueva no las escribe.
- **El guardia ve solo lo de su garita (10/12/2026):** con garita (y solo guardia, sin otro rol en el edificio) la base le deja ver y registrar visitas (y lo que cuelga: invitados, vehículos, menores, reportes, estacionamientos asignados), paquetes (y sus incidencias) y chats de seguridad **solo de las viviendas de torres enlazadas a su garita**, y asignar solo cupos de visita de esas torres (o de un sótano de ellas, o sin torre ni sótano). Funciones: `garita_que_acota_al_guardia`, `guardia_ve_unidad`, `puede_operar_unidad_de_su_garita`, `ambito_de_mi_garita`. Quedan sin acotar a propósito: S.O.S., llamadas, directorio de residentes y vehículos, reservas de zonas, búsqueda por placa y avisos (el KT no los define; dudas en `REVISAR-A-OJO.md`). La app lo pide con `useAmbitoDeGarita` y lo aplica al elegir vivienda para visitas y paquetes y al asignar cupos.
- **Portería:** la visita que registra el guardia nace `ingresada`, anunciada y con el documento verificado (`visita.registrada_en_porteria`); aviso «Nueva visita» a la vivienda.
- **Anuncios:** «Dirigido a» en `AnuncioResumenCard`. Encuestas: quién vota, cómo se cuenta y regla de aprobación (parámetros `encuesta_*_por_defecto`); resultado con `resultado_de_encuesta`, métricas con `participacion_de_encuesta_por_torre`.
- **Chat:** «Canales del chat» lleva el interruptor «Chat entre vecinos» (`condominio.chat_entre_vecinos`, apagado). Chat nuevo del vecino: elige persona de la portería con `personal_de_porteria`; fuera de turno, en gris con su horario. Seguridad › ficha del guardia: «Cargo» (catálogo `cargos_de_porteria`).
- **Cuadro de honor:** fuera para huéspedes; recaudación solo propietarios, residentes y administración (`puede_ver_recaudacion`). Puntualidad del mes en la base; los pagos se reparten desde la cuota más antigua y lo que sobra queda a favor.
- **Reglamento:** tarjeta del archivo con «Ver documento» (descarga y abre con las apps del celular).
- **Propietario:** con inquilino líder activo no puede volver a ser residente (lo impide la base).
- **Invitar › «Agregar trabajador permanente»:** tabla `trabajador_de_la_vivienda`; con app entra con el rol `trabajador` (solo Perfil e intercomunicador). El resumen «Podrá / No podrá» sale de `capacidadesDelRol.ts`.
- **Llamadas:** «¿A quién de la vivienda?» (`llamar_a_quien`, `llamada_internet.a_usuario_id`); botón Altavoz (parámetro `llamada_empieza_en_altavoz`). Pendiente nativo para iPhone en segundo plano: ver el commit de este día.

## 10. Lo que cambió el 18/11/2026

- **Mensajería → Nuevo chat (vecino):** elegir a una persona de la portería abre un chat directo con ella (`abrir_chat_con_la_porteria`, `conversacion.porteria_membresia_id`), no el hilo de la vivienda con toda la portería. Se puede elegir a quien no está de turno: sale en gris y, al elegirla, un aviso dice cuándo vuelve. Lo leen sus dos participantes y quien contesta el chat en la administración. Título: el vecino ve «Cargo · Nombre», la portería «Nombre · Dpto X», la administración «Dpto X con Nombre» (`con_quien_hablo`). El hilo de la vivienda con la portería sigue existiendo para las versiones instaladas.
- **Reglamento → Ver documento:** abre el archivo en una ventana de navegador dentro de la app (iPhone directo; Android con el visor de documentos de Google).
- **Llamadas en iPhone:** contestando desde CallKit, el motor de audio espera al aviso `audioActivado` del módulo nativo (necesita la versión de TestFlight posterior al 18/11/2026).
- **Índice de votación en %:** `unidad.indice_votacion` es el porcentaje del edificio: vacío al principio (null), de más de 0 a 100, y la suma del edificio no pasa de 100 (`cuidar_indice_de_votacion`). Mientras hay una encuesta «según el índice» abierta, los índices no cambian. Arquitectura › editar departamento dice cuánto suman los demás. Al crear una encuesta, «Según el índice» solo se elige con el 100 % (`indice_de_votacion_del_edificio`; la base lo exige en `encuesta_por_indice_con_el_cien`).

## 11. Lo que cambió el 18/11/2026 (segunda tanda del cliente)

- **Visitas › Profesional permanente:** sin calendario (días de la semana, desde hoy) y «¿Tendrá cuenta en la app?» (`CuentaDelProfesional`). Al guardar se crea su ficha en `trabajador_de_la_vivienda` unida a la visita (`visita_id`), con `puede_contestar_citofono` y `puede_crear_visitas`. Con cuenta, `correo_de_acceso_de_trabajador` manda el correo `trabajador-asignado` (enviar-correo). Invitar › Trabajador permanente ahora lleva aquí. Sin «¿Cómo quieres que anuncien tu visita?».
- **Profesional permanente con cuenta:** desde el 20/11/2026 el mismo menú que los demás roles: Inicio (`InquilinoLiderHome` con «Tu resumen» del trabajador: anuncios y, con permiso, sus visitas y «Registrar una visita») y pestaña Viviendas con solo Anuncios y, con permiso, Visitas (`modulosDelTrabajador`); sin configuración ni botón de mensajes. Sus permisos se editan en Invitar › «Profesionales permanentes» › Editar permisos (`ListaDeTrabajadores`, RPC `cambiar_permisos_de_trabajador`, 23/11/2026). Anuncios con `publicacion.para_trabajadores` (casilla «Profesionales permanentes»); no vota.
- **Listas:** Profesor, Cuidador (antes «Cuidado de menores»), Vehículo náutico (`tipo_vehiculo = nautico`).
- **Propietario con inquilino líder:** no ve correspondencia, visitas ni reservas de esa vivienda (`ve_el_dia_a_dia`; con renta corta en marcha sí), ni le llegan esos avisos (`notificar_unidad`). En el menú se le esconden esos módulos (`modulosVedadosConInquilinoLider`).
- **Invitar:** el propietario invita copropietarios; al inquilino líder lo invita el propietario o la administración; el inquilino líder solo invita residentes (`crear_invitacion`, `es_propietario_de`).
- **Renta corta del inquilino líder:** «Darle la renta corta» en el menú de la persona (solo el propietario, si el edificio la permite): `dar_renta_corta_al_inquilino`, `membresia_unidad.puede_renta_corta`; queda no residente. Con renta corta en marcha todos los de la vivienda configuran el alojamiento (`puede_configurar_alojamiento`).
- **Privilegios por persona:** «Editar privilegios» (`PrivilegiosDePersona`, `cambiar_privilegios_de_persona`): `persona_registra_visitas`, `persona_reserva_zonas`. El residente vuelve a registrar visitas (`permiso_de_rol`).
- **Editar persona:** textos claros; el contacto de emergencia lo ponen propietario o inquilino líder (disparador `membresia_unidad_contacto_de_emergencia`).
- **Inicio › paso a paso:** para propietario, inquilino líder, residente y anfitrión; «No aplica» y «Ocultar» se guardan en `paso_descartado`, por edificio (22/12/2026). La administración solo tiene «Ocultar». Administración en el orden Condominio, Garitas, Torres, Niveles de estacionamiento, Propietarios (todos entran a Arquitectura entera), Reglamento, Conserjes, Zonas.
- **Zonas (administración):** Estado primero; «¿Cuántas de estas zonas hay?» con nombre por cada una (`zona_recurso`); `personas_por_reserva`, `reservas_activas_maximas` + `limite_reservas_por`, `anticipacion_minima_horas`, `plazo_adjunto_horas` (parámetros `zona_reservas_activas_por_defecto`, `zona_plazo_adjunto_por_defecto`). La base los sujeta (`respetar_limites_de_la_zona`).
- **Reservar:** reglamento en ventana con «Aceptar y reservar» / «Rechazar»; «Cualquiera libre» o la zona por su nombre; chips de quienes viven conmigo; comprobante al final y opcional; «Bloques» = franja fija, «Horario libre» = se elige cuánto tiempo. «Mis reservas › Editar» (`EditarMiReserva`). Tarjeta de la reserva rehecha.
- **Reservas (administración y portería):** pendientes más cercanas primero, «Más…» con editar/cancelar/eliminar, «Ver documento adjunto», historial (`reserva_zona_accion`, `BitacoraDeReserva`). Aviso «Reserva por aprobar» con cuánto falta. Portería: «Ahora en las zonas comunes» con «Ampliar 30 min» y «Cancelar».
- **Cancelación automática:** `reservas_por_cancelar` / `cancelar_reservas_vencidas` (sin adjunto a tiempo, o sin respuesta al empezar). La tarea programada se enciende al publicar.
- **Menú:** globito con los avisos sin leer de cada módulo (`novedadesPorModulo`); al entrar, se marcan vistos.

## 12. Idiomas (01/12/2026)

- Todo sale en **español** para todos: no se mira el idioma del teléfono y **no hay selector** en ningún lugar (decisión del cliente).
- El inglés está terminado por dentro y **apagado**: `src/shared/idioma` (`tx`, `tr`, `trValor`), catálogos en `src/shared/idioma/catalogos/`, glosario en `scripts/idiomas/GLOSARIO.en.md`. `npm run idiomas` (también en `pretest`) dice qué falta por traducir.
- Para revisarlo en la web: `localStorage["veciyo.idioma"] = "en"` y recargar. Para encenderlo: descomentar `en` en `IDIOMAS` y volver a poner un selector.
- Los avisos al celular salen en `perfil.idioma` (`enviar-push`). El preregistro web (`veciyo-web`, `src/lib/idioma`) tiene el mismo mecanismo, también apagado. Pendiente para cuando se encienda: los correos (`enviar-correo`) y los reportes en Excel siguen solo en español.
