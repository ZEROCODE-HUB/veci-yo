import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { estadoDe, juntarCargas } from "@/shared/components";
import { useAuthStore } from "@/stores";
import {
  obtenerPuntualidadCuotas,
  obtenerResumenCuotas,
  puedeVerRecaudacion,
  type PeriodoCuota,
} from "../services/cuadroHonor.repo";

/**
 * La recaudación de la cuota de administración, mes a mes, con su
 * puntualidad. La usan el Cuadro de Honor y, desde el 22/12/2026 (FigJam #12),
 * el Inicio de la administración: las mismas claves, así que la caché es una.
 *
 * Solo propietarios, residentes y la administración (17/11/2026). Lo decide la
 * base; hasta saberlo no se piden las cuotas.
 */
export function useRecaudacionDeCuotas(condominioId: string, habilitado: boolean) {
  const usuarioId = useAuthStore((s) => s.usuarioId) ?? "";
  const activo = habilitado && Boolean(condominioId);

  const permiso = useQuery({
    queryKey: ["cuadro-honor", "puede-ver-recaudacion", condominioId, usuarioId],
    queryFn: () => puedeVerRecaudacion(condominioId),
    enabled: activo,
  });
  const veRecaudacion = permiso.data === true;

  const cuotas = useQuery({
    queryKey: ["cuadro-honor", "cuotas", condominioId],
    queryFn: () => obtenerResumenCuotas(condominioId),
    enabled: activo && veRecaudacion,
  });

  const puntualidad = useQuery({
    queryKey: ["cuadro-honor", "puntualidad", condominioId],
    queryFn: () => obtenerPuntualidadCuotas(condominioId),
    enabled: activo && veRecaudacion,
  });

  // Cada mes con su puntualidad, por el periodo: las dos vienen de la base.
  const historial = useMemo<PeriodoCuota[]>(
    () =>
      (cuotas.data ?? []).map((mes) => ({
        ...mes,
        puntualidad: (puntualidad.data ?? []).find((p) => p.periodo === mes.periodo),
      })),
    [cuotas.data, puntualidad.data],
  );

  return {
    veRecaudacion,
    historial,
    cargaPermiso: estadoDe(permiso),
    cargaCarrusel: juntarCargas(estadoDe(cuotas), estadoDe(puntualidad)),
  };
}
