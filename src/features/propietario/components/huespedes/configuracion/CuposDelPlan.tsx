import { tx } from "@/shared/idioma";
import React from "react";
import { VerificacionesConsumo } from "@/features/visitas/components/VerificacionesConsumo";
import { CuposDeReporte } from "@/features/visitas/components/CuposDeReporte";
import { useConsumoVerificaciones } from "@/features/visitas/hooks/useConsumoVerificaciones";
import { precioDelPaquete } from "@/features/visitas/helpers/precioDelPaquete";
import { SeccionDeConfiguracion } from "./SeccionDeConfiguracion";
import type { RentaCorta } from "./tipos";

/**
 * Lo que le queda este mes a la vivienda suscrita (03/12/2026): verificaciones
 * de antecedentes y, en Colombia, TRA y SIRE, con lo usado y la compra de
 * extras. Antes solo se veía en Visitas › Huéspedes.
 */
export function CuposDelPlan({ renta }: { renta: RentaCorta }) {
  const consumo = useConsumoVerificaciones(renta.unidadId);

  return (
    <SeccionDeConfiguracion
      titulo={tx("Tu plan este mes")}
      subtitulo={tx("Lo que te queda, lo que usaste y la compra de extras. Se renueva el día 1.")}
    >
      <VerificacionesConsumo
        verificaciones={consumo.datos}
        estado={consumo.estado}
        suscripcionActiva
        onComprarPaquete={consumo.comprar}
        comprando={consumo.comprando}
        precioDelPaquete={precioDelPaquete(renta.plan?.antecedentes)}
      />
      {renta.unidadId ? <CuposDeReporte unidadId={renta.unidadId} /> : null}
    </SeccionDeConfiguracion>
  );
}
