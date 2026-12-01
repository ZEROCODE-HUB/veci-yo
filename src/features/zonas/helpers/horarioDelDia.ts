import { tx } from "@/shared/idioma";
import { ahora as ahoraEnElEdificio, formatDateInput } from "@/shared/utils";

/**
 * Cuándo abre una zona **un día concreto**.
 *
 * La zona tiene un horario, unos días de la semana en que abre y unas fechas
 * especiales --cerrada por mantenimiento, o con un horario distinto--. Hasta
 * el 13/10/2026 la grilla solo miraba el horario: ofrecía horas un día en que
 * la zona no abre. La base ya lo rechaza (`respetar_dias_de_la_zona`); esto
 * es para que la pantalla no ofrezca lo que la base va a negar, y diga por
 * qué.
 */
export interface FechaEspecial {
  /** `yyyy-MM-dd`. */
  fecha: string;
  tipo: string;
  motivo?: string;
  horaApertura?: string;
  horaCierre?: string;
}

export interface HorarioDelDia {
  /** Si se puede reservar ese día. */
  abre: boolean;
  /** Por qué no, dicho para quien mira la grilla. Vacío si abre. */
  motivo: string;
  apertura?: string;
  cierre?: string;
}

export function horarioDelDia(datos: {
  /** `yyyy-MM-dd`. */
  diaISO: string;
  /** 0 es domingo, como en la base y en `Date.getDay()`. */
  diaDeLaSemana: number;
  apertura?: string;
  cierre?: string;
  /** Los días de la semana en que abre. Sin lista, todos. */
  diasHabilitados?: number[];
  fechasEspeciales?: FechaEspecial[];
}): HorarioDelDia {
  const especial = datos.fechasEspeciales?.find(
    (f) => f.fecha === datos.diaISO,
  );

  if (especial?.tipo === "cerrada") {
    return {
      abre: false,
      motivo: especial.motivo
        ? tx`La zona está cerrada ese día: ${especial.motivo}.`
        : tx("La zona está cerrada ese día."),
    };
  }

  // Una fecha con horario propio manda sobre el día de la semana.
  if (especial?.tipo === "horario_especial") {
    return {
      abre: true,
      motivo: "",
      apertura: especial.horaApertura,
      cierre: especial.horaCierre,
    };
  }

  if (
    datos.diasHabilitados &&
    !datos.diasHabilitados.includes(datos.diaDeLaSemana)
  ) {
    return { abre: false, motivo: tx("La zona no abre ese día de la semana.") };
  }

  // Sin horario no hay franjas que ofrecer. Antes la grilla salía vacía sin
  // decir por qué, y parecía que la zona no dejaba reservar (QA, T-088).
  if (!datos.apertura || !datos.cierre) {
    return {
      abre: false,
      motivo:
        tx("Esta zona todavía no tiene horario. La administración lo pone en la configuración de la zona."),
    };
  }

  return {
    abre: true,
    motivo: "",
    apertura: datos.apertura,
    cierre: datos.cierre,
  };
}

/** El día de hoy **del edificio**, en `yyyy-MM-dd`. */
export function hoyLocalISO(ahora: Date = ahoraEnElEdificio()): string {
  return formatDateInput(ahora);
}
