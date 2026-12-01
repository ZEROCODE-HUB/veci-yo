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

  const cupo = (data as Array<{ incluidos: number; usados: number; por_usar: number }> | null)?.[0];
  if (!cupo) return "Esta vivienda no tiene suscripción de renta corta.";
  if (cupo.por_usar === 0 || cupo.usados + cupo.por_usar <= cupo.incluidos) return null;

  const quedan = Math.max(0, cupo.incluidos - cupo.usados);
  if (quedan === 0) {
    return `No te quedan verificaciones de ${nombre} este mes: tu suscripción incluye ${cupo.incluidos}. Se renuevan el día 1.`;
  }
  return (
    `${quedan === 1 ? "Te queda 1 verificación" : `Te quedan ${quedan} verificaciones`} de ${nombre} este mes ` +
    `y hacen falta ${cupo.por_usar}. Se renuevan el día 1.`
  );
}
