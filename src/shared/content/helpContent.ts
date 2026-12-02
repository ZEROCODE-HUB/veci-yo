import { tx } from "@/shared/idioma";
const ACCION_AGREGAR =
  tx("Agrega tu propiedad desde el selector de propiedades en la barra superior (\"Administrar mis ubicaciones\"). Al registrarla, este módulo se habilita automáticamente.");

export interface HelpInfo {
  titulo: string;
  descripcion: string;
  bullets?: string[];
  ejemplo?: string;
}

export interface HelpBloqueo {
  titulo: string;
  descripcion: string;
  motivo: string;
  accion: string;
}

/**
 * Lo que ve alguien cuya estancia ya termino.
 *
 * Caia en el bloqueo del propietario sin propiedades --«Registra tu primera
 * propiedad»-- y eso es de otra persona: alguien que se alojo tres noches en un
 * edificio ajeno no tiene ninguna propiedad que registrar ahi, y ofrecerselo es
 * ofrecer lo que no le corresponde.
 */
export const ESTANCIA_TERMINADA: HelpBloqueo = {
  titulo: tx("Tu estadía terminó"),
  descripcion:
    tx("Gracias por alojarte con nosotros. Tu acceso a la vivienda y a las zonas comunes se cerró al terminar la reserva."),
  motivo:
    tx("Los módulos del edificio están disponibles mientras dura la estadía."),
  accion:
    tx("Si vuelves a alojarte, tu anfitrión te enviará un enlace nuevo y todo vuelve a habilitarse."),
};

export interface HelpModule {
  info: HelpInfo;
  bloqueo: HelpBloqueo;
}

export const HELP: Record<string, HelpModule> = {
  propiedades: {
    info: {
      titulo: tx("Tus propiedades"),
      descripcion:
        tx("Aquí se listan las propiedades (viviendas) que tienes registradas. La propiedad activa define la información y las funciones que ves en la app."),
      bullets: [
        tx("Cambia entre tus propiedades tocando su nombre."),
        tx("Marca una como favorita para que sea la activa por defecto."),
        tx("Agrega o quita propiedades desde \"Administrar mis ubicaciones\"."),
      ],
      ejemplo:
        tx("Ej.: \"Casa Amorcito\" en Miraflores y \"Casa Mamá\" en Cusco, alternables desde aquí."),
    },
    bloqueo: {
      titulo: tx("Registra tu primera propiedad"),
      descripcion:
        tx("Las propiedades son la base de Veciyo: conectan tu vivienda con su condominio."),
      motivo:
        tx("Todavía no agregaste ninguna propiedad, por eso los módulos de tu vivienda están bloqueados."),
      accion: ACCION_AGREGAR,
    },
  },

  correspondencia: {
    info: {
      titulo: tx("Correspondencia"),
      descripcion:
        tx("Gestiona los paquetes y envíos que llegan a la portería de tu condominio."),
      bullets: [
        tx("Estado \"No recibido\": el paquete fue informado pero aún no llega."),
        tx("Estado \"Portería\": está en portería, listo para retirar."),
        tx("Estado \"Entregado\": ya fue entregado al destinatario."),
      ],
      ejemplo: tx("Ej.: \"DHL: 506 C — Guillermo Paredes\" en estado Portería."),
    },
    bloqueo: {
      titulo: tx("Correspondencia"),
      descripcion:
        tx("Recibe y haz seguimiento de los paquetes que llegan a la portería de tu vivienda."),
      motivo:
        tx("La correspondencia se asocia a una vivienda y a su portería; sin una propiedad registrada no hay a dónde vincularla."),
      accion: ACCION_AGREGAR,
    },
  },

  visitas: {
    info: {
      titulo: "Visitas",
      descripcion:
        tx("Registra y autoriza a tus visitas e invitados para agilizar su ingreso al condominio."),
      bullets: [
        tx("Estado \"Pendiente\": la visita espera aprobación."),
        tx("Estado \"Aceptado\": autorizada para ingresar."),
        tx("Estado \"Rechazado\": no autorizada."),
        tx("Genera un código QR para un ingreso más rápido."),
      ],
      ejemplo:
        tx("Ej.: autorizar a \"Amigos y Familiares\" para el sábado con QR de acceso."),
    },
    bloqueo: {
      titulo: "Visitas",
      descripcion:
        tx("Autoriza visitas e invitados y entrégales un acceso con código QR."),
      motivo:
        tx("Las autorizaciones de ingreso dependen de la vivienda que visitan; necesitas una propiedad registrada."),
      accion: ACCION_AGREGAR,
    },
  },

  zonas: {
    info: {
      titulo: tx("Zonas comunes"),
      descripcion:
        tx("Reserva los espacios compartidos del condominio (BBQ, gimnasio, piscina, etc.)."),
      bullets: [
        tx("El número muestra los cupos disponibles sobre el total."),
        tx("Un borde resaltado indica que la zona está completa."),
        tx("Reserva eligiendo fecha y horario disponibles."),
      ],
      ejemplo: tx("Ej.: \"BBQ 2/5\" → 2 cupos libres de 5 para hoy."),
    },
    bloqueo: {
      titulo: tx("Zonas comunes"),
      descripcion: tx("Reserva los espacios compartidos de tu condominio."),
      motivo:
        tx("Las reservas pertenecen al condominio de tu vivienda; sin una propiedad registrada no hay zonas asociadas."),
      accion: ACCION_AGREGAR,
    },
  },

  anuncios: {
    info: {
      titulo: tx("Anuncios"),
      descripcion:
        tx("Consulta los comunicados del condominio y participa en las votaciones vecinales."),
      bullets: [
        tx("Filtra por categoría o por fecha."),
        tx("Los anuncios con encuesta permiten votar."),
        tx("Toca un anuncio para ver el detalle completo."),
      ],
      ejemplo: tx("Ej.: \"Mantenimiento — Corte de agua el martes 9 a 12 h\"."),
    },
    bloqueo: {
      titulo: tx("Anuncios"),
      descripcion:
        tx("Recibe los comunicados de tu condominio y vota en las decisiones vecinales."),
      motivo:
        tx("Los anuncios son propios de cada condominio; necesitas una propiedad registrada para verlos."),
      accion: ACCION_AGREGAR,
    },
  },

  reglas: {
    info: {
      titulo: tx("Reglamentos"),
      descripcion:
        tx("Consulta las reglas del condominio para residentes permanentes y huéspedes temporales."),
      bullets: [
        tx("Estado \"Inscripto\": el departamento aceptó el reglamento."),
        tx("Estado \"Pendiente\": aún no responde."),
        tx("Estado \"No inscripto\": no está adherido."),
      ],
      ejemplo:
        tx("Ej.: revisar las reglas para \"Huésped Temporal\" antes de recibir visitas."),
    },
    bloqueo: {
      titulo: tx("Reglamentos"),
      descripcion: tx("Consulta y acepta los reglamentos de tu condominio."),
      motivo:
        tx("Los reglamentos corresponden al condominio de tu vivienda; necesitas una propiedad registrada."),
      accion: ACCION_AGREGAR,
    },
  },

  ranking: {
    info: {
      titulo: tx("Ranking / Cuadro de honor"),
      descripcion:
        tx("Reconoce a los vecinos más colaborativos según su reputación y aportes a la comunidad."),
      bullets: [
        tx("La puntuación refleja la convivencia y participación."),
        tx("Las medallas premian logros específicos."),
        tx("Sube de posición participando en tu comunidad."),
      ],
      ejemplo: tx("Ej.: \"Reciclador del mes\" por separar residuos correctamente."),
    },
    bloqueo: {
      titulo: tx("Ranking / Cuadro de honor"),
      descripcion:
        tx("Participa en el reconocimiento entre vecinos de tu condominio."),
      motivo:
        tx("El ranking es por condominio; necesitas una propiedad registrada para participar."),
      accion: ACCION_AGREGAR,
    },
  },

  "mi-alojamiento": {
    info: {
      titulo: tx("Mi alojamiento"),
      descripcion:
        tx("Toda la información de tu alojamiento temporal preparada por tu anfitrión: Wi-Fi, acceso, instrucciones y recomendaciones para que tu estadía sea perfecta."),
      bullets: [
        tx("Wi-Fi: nombre de red y contraseña con copia rápida."),
        tx("Acceso: código de puerta y consejos de seguridad."),
        tx("Instrucciones y notas del anfitrión para tu llegada."),
      ],
      ejemplo:
        tx("Ej.: \"Casa Amorcito — Wi-Fi Veciyo_5G / Código 4829 / Instrucciones de check-in\"."),
    },
    bloqueo: {
      titulo: tx("Mi alojamiento"),
      descripcion: tx("Consulta la guía completa de tu alojamiento temporal."),
      motivo:
        tx("Necesitas una reserva activa como huésped temporal para ver esta información."),
      accion: ACCION_AGREGAR,
    },
  },
};

