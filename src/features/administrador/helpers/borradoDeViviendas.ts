import { tx } from "@/shared/idioma";
import type { ResultadoDelBorrado } from "../services/arquitectura.repo";

const MAXIMO_DE_CODIGOS = 6;

/**
 * Lo que se le dice a la administración después de eliminar viviendas
 * (22/12/2026, FigJam #9 y #15: «¿qué quiere decir que no se borran?»). Una
 * línea por cada cosa que pasó, con el porqué, para que no tenga que
 * adivinar dónde quedaron.
 */
export function lineasDelBorrado(r: ResultadoDelBorrado): string[] {
  const lineas: string[] = [];
  if (r.borradas === 1) {
    lineas.push(tx("Se eliminó 1 departamento. Su número queda libre para volver a crearlo."));
  } else if (r.borradas > 1) {
    lineas.push(tx`Se eliminaron ${r.borradas} departamentos. Sus números quedan libres para volver a crearlos.`);
  }
  if (r.ocultas === 1) {
    lineas.push(
      tx("1 departamento se ocultó en vez de borrarse porque tiene historial (residentes, visitas o pagos anteriores). Ya no se ve en la app, pero su historial se guarda y su número sigue ocupado."),
    );
  } else if (r.ocultas > 1) {
    lineas.push(
      tx`${r.ocultas} departamentos se ocultaron en vez de borrarse porque tienen historial (residentes, visitas o pagos anteriores). Ya no se ven en la app, pero su historial se guarda y sus números siguen ocupados.`,
    );
  }
  if (r.conResidentes.length > 0) {
    const codigos = r.conResidentes.slice(0, MAXIMO_DE_CODIGOS).join(", ");
    const resto = r.conResidentes.length > MAXIMO_DE_CODIGOS ? "…" : "";
    lineas.push(
      r.conResidentes.length === 1
        ? tx`No se eliminó ${codigos} porque tiene residentes. Dalos de baja primero.`
        : tx`No se eliminaron ${r.conResidentes.length} porque tienen residentes (${codigos}${resto}). Dalos de baja primero.`,
    );
  }
  if (lineas.length === 0) lineas.push(tx("No había nada que eliminar."));
  return lineas;
}

/** Ninguna se quedó sin eliminar por tener residentes (borrada u oculta, ya no se ve). */
export function borradoCompleto(r: ResultadoDelBorrado): boolean {
  return r.conResidentes.length === 0;
}
