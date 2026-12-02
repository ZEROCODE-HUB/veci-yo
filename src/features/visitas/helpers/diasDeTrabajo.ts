import { tx } from "@/shared/idioma";
import { DIAS_CORTOS } from "@/shared/utils/date.util";
/**
 * Los días de la semana en que viene un profesional permanente.
 *
 * La tarjeta decía «Lun – Vie» **escrito a fuego** para todo el mundo, y el
 * formulario no tenía dónde elegirlos: `dias_laborales` existía en la base y
 * ninguna pantalla la escribía (13/10/2026). Ahora la vecina los elige, y son
 * números --0 domingo a 6 sábado, como `extract(dow)` en la base-- en vez de
 * un texto ya compuesto: un dato no se guarda formateado.
 */

/** En el orden en que se leen en una semana laboral: de lunes a domingo. */
export const DIAS_DE_LA_SEMANA = [
  { valor: 1, letra: "L", corto: DIAS_CORTOS[1], nombre: "lunes" },
  { valor: 2, letra: "M", corto: DIAS_CORTOS[2], nombre: "martes" },
  { valor: 3, letra: "X", corto: DIAS_CORTOS[3], nombre: "miércoles" },
  { valor: 4, letra: "J", corto: DIAS_CORTOS[4], nombre: "jueves" },
  { valor: 5, letra: "V", corto: DIAS_CORTOS[5], nombre: "viernes" },
  { valor: 6, letra: "S", corto: DIAS_CORTOS[6], nombre: "sábado" },
  { valor: 0, letra: "D", corto: DIAS_CORTOS[0], nombre: "domingo" },
];

/** «Lun a Vie», «Lun, Mié y Vie», «Todos los días» o que no hay ninguno. */
export function textoDeDias(dias?: number[] | null): string {
  const elegidos = DIAS_DE_LA_SEMANA.filter((dia) =>
    (dias ?? []).includes(dia.valor),
  );
  if (!elegidos.length) return tx("Sin días asignados");
  if (elegidos.length === 7) return tx("Todos los días");

  // Un tramo seguido de tres o más se lee mejor como rango.
  const posiciones = elegidos.map((dia) =>
    DIAS_DE_LA_SEMANA.findIndex((otro) => otro.valor === dia.valor),
  );
  const seguidos = posiciones.every(
    (posicion, i) => i === 0 || posicion === posiciones[i - 1] + 1,
  );
  if (seguidos && elegidos.length >= 3) {
    return tx`${elegidos[0].corto} a ${elegidos[elegidos.length - 1].corto}`;
  }

  const cortos = elegidos.map((dia) => dia.corto);
  return cortos.length === 1
    ? cortos[0]
    : tx`${cortos.slice(0, -1).join(", ")} y ${cortos[cortos.length - 1]}`;
}

/**
 * Si ese día es de los suyos.
 *
 * Sin días decididos no se avisa de nada: es una visita de antes de que se
 * pudieran elegir, y decir «hoy no le toca» sería inventarlo.
 */
export function tocaEseDia(dias: number[] | null | undefined, fecha: Date) {
  if (!dias?.length) return true;
  return dias.includes(fecha.getDay());
}
