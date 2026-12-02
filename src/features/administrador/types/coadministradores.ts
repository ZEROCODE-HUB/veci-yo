import { tx } from "@/shared/idioma";
export const PERMISOS_COADMIN = [
  ["actualizarResidentes", "Gestionar residentes", tx("Alta, edición y baja de residentes, inquilinos y propietarios del padrón")],
  ["contestarChat", "Responder chats", tx("Responder y gestionar los chats de residentes y de portería")],
  ["modificarSeguridad", "Gestionar seguridad", tx("Crear y editar guardias, porterías, turnos y personal de vigilancia")],
  ["modificarCuadroHonor", tx("Administrar cuadro de honor"), tx("Editar ranking, medallas, logros y reconocimientos por departamento")],
  ["visualizarVisitas", "Consultar visitas", tx("Acceso de solo lectura a todas las visitas")],
  ["visualizarCorrespondencia", "Consultar correspondencia", tx("Ver toda la paquetería y encomiendas registradas")],
  ["visualizarZonasComunes", "Consultar zonas comunes", tx("Ver reservas, disponibilidad y ocupación")],
  ["aceptarReservasZonas", tx("Aceptar reservas de zonas comunes"), tx("Aprobar o rechazar las reservas que hacen los vecinos")],
  ["visualizarEncuestas", "Consultar encuestas", tx("Ver encuestas activas, historial y resultados")],
] as const;
export type PermisoCoadministrador = (typeof PERMISOS_COADMIN)[number][0];
export type CoadministradorFormValues = { nombre: string; apellido: string; correo: string; celular: string; codigoPais: string; permisos: Record<PermisoCoadministrador, boolean> };
/**
 * Un coadministrador nuevo nace **sin** permisos.
 *
 * Nacia con los ocho encendidos, y la propia pantalla dice arriba «Activa solo
 * los permisos necesarios para su rol»: quien no leyera la lista entera --que
 * viene desplegada y hay que bajar para verla-- daba de alta a alguien con
 * acceso a todo, incluida la correspondencia del edificio entero.
 *
 * Que se enciendan uno a uno es el sentido de la pantalla. Si el dia de mañana
 * conviene un juego por defecto, que sea uno pensado, no «todo».
 */
export const permisosCoadministradorIniciales = () => Object.fromEntries(PERMISOS_COADMIN.map(([key]) => [key, false])) as Record<PermisoCoadministrador, boolean>;
