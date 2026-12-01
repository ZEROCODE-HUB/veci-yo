/**
 * cupo · cuántos huéspedes puede reportar este mes una suscripción
 *
 * El cupo de TRA y el de SIRE vienen con la suscripción de renta corta
 * (01/12/2026). Se mira antes de salir a internet; lo cuenta la base
 * (`cupo_de_reporte`), que es quien sabe qué mes es en el edificio y a quién
 * ya se reportó.
 */
import type { ClienteConRpc } from "./parametros.ts";

/** Por qué no se puede reportar, o `null` si hay cupo. */
export async function sinCupo(
  admin: ClienteConRpc,
  visitaId: string,
  tipo: "tra" | "sire",
  invitados: string[],
  simulado: boolean,
): Promise<string | null> {
  const nombre = tipo.toUpperCase();
  const { data, error } = await admin.rpc("cupo_de_reporte", {
    p_visita_id: visitaId,
    p_tipo: tipo,
    p_invitados: invitados,
    p_simulado: simulado,
  });
  if (error) throw new Error(`No se pudo leer el cupo de ${nombre}: ${error.message}`);

  const cupo = (data as Array<{
    incluidos: number;
    usados: number;
    por_usar: number;
    extras: number;
    extras_usados: number;
  }> | null)?.[0];
  if (!cupo) return "Esta vivienda no tiene suscripción de renta corta.";

  // Primero el cupo del mes; agotado, los extra comprados, que no vencen.
  const quedan =
    Math.max(0, cupo.incluidos - cupo.usados) + Math.max(0, cupo.extras - cupo.extras_usados);
  if (cupo.por_usar <= quedan) return null;

  if (quedan === 0) {
    return `No te quedan verificaciones de ${nombre} este mes. Se renuevan el día 1, o puedes comprar más en Visitas › Huéspedes.`;
  }
  return (
    `${quedan === 1 ? "Te queda 1 verificación" : `Te quedan ${quedan} verificaciones`} de ${nombre} ` +
    `y hacen falta ${cupo.por_usar}. Puedes comprar más en Visitas › Huéspedes.`
  );
}
