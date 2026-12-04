import { useParametrosDeLaBase } from "./useParametrosDeLaBase";

/**
 * Si los cobros de la app son de pruebas: no hay pasarela contratada mientras
 * el ajuste `url_pago_suscripcion` esté vacío. La base aplica la misma regla
 * (`pago_simulado`) y es la que decide; esto solo dice qué enseñar.
 */
export function usePagoSimulado() {
  const parametros = useParametrosDeLaBase();
  const urlDePago = parametros.listo ? parametros.texto("url_pago_suscripcion").trim() : "";
  return { urlDePago, pagoSimulado: !urlDePago };
}
