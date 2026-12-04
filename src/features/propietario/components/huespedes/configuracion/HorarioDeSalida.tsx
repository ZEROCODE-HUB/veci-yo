import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { CampoHora, Toggle } from "@/shared/components";
import { SeccionDeConfiguracion } from "./SeccionDeConfiguracion";
import type { RentaCorta } from "./tipos";

/**
 * Hasta qué hora puede quedarse el huésped el último día (04/12/2026, el
 * cliente), con el mismo interruptor que la entrada. No es un aviso: pasada
 * esa hora del último día la base no deja que la portería registre su llegada
 * (`no_entra_despues_de_la_salida`).
 */
export function HorarioDeSalida({ renta: r }: { renta: RentaCorta }) {
  const { checkout, setCheckout } = r;
  return (
    <SeccionDeConfiguracion
      titulo={tx("Horario de salida")}
      subtitulo={tx("Hasta qué hora puede quedarse el huésped el último día. Pasada esa hora, la portería ya no registra su llegada.")}
    >
      <Toggle
        value={checkout.todoElDia}
        onChange={(valor) => setCheckout((previo) => ({ ...previo, todoElDia: valor }))}
        labelRight={tx("Puede salir a cualquier hora")}
      />

      {/* Sin efecto, la hora no se enseña: sería una casilla decorativa. */}
      {!checkout.todoElDia && (
        <View className="mt-4">
          <CampoHora
            label={tx("Hasta")}
            value={checkout.hasta}
            onChange={(hora) => setCheckout((previo) => ({ ...previo, hasta: hora }))}
            placeholder="11:00"
          />
          {r.erroresConfig.checkoutHasta ? (
            <Text className="text-xs text-danger mt-1.5 font-medium">
              {r.erroresConfig.checkoutHasta}
            </Text>
          ) : null}
        </View>
      )}
    </SeccionDeConfiguracion>
  );
}
