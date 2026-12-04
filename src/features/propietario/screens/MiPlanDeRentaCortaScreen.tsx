import { tx } from "@/shared/idioma";
import React from "react";
import { ScrollView, Text, View } from "react-native";
import { Button, SegunLaCarga } from "@/shared/components";
import { useNavegacion } from "@/shared/hooks";
import { VerificacionesConsumo } from "@/features/visitas/components/VerificacionesConsumo";
import { precioDelPaquete } from "@/features/visitas/helpers/precioDelPaquete";
import { SeccionDeConfiguracion } from "../components/huespedes/configuracion/SeccionDeConfiguracion";
import { LoQueIncluyeElPlan } from "../components/huespedes/LoQueIncluyeElPlan";
import { useMiPlanDeRentaCorta } from "../hooks/useMiPlanDeRentaCorta";

/**
 * «Mi plan de renta corta» (03/12/2026, el cliente): lo que trae el plan, lo
 * que queda y lo usado este mes, y la compra de extras. Vivía arriba de la
 * configuración de renta corta, mezclado con las reglas y el wifi; ahora la
 * configuración solo configura y esto tiene su propia pantalla, a la que
 * llevan todos los atajos del plan.
 */
export function MiPlanDeRentaCortaScreen() {
  const navigation = useNavegacion();
  const mi = useMiPlanDeRentaCorta();

  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerClassName="p-4 gap-4">
      <SegunLaCarga estado={mi.cargaDeLaSuscripcion} texto={tx("tu plan")} forma="tarjetas" cuantos={2} enLinea>
        {mi.tieneSuscripcion ? (
          <>
            <SeccionDeConfiguracion
              titulo={tx("Lo que te queda este mes")}
              subtitulo={tx("Se renueva el día 1. Las extra no vencen y se usan cuando se acaba el mes.")}
            >
              <VerificacionesConsumo
                verificaciones={mi.consumo.datos}
                estado={mi.consumo.estado}
                suscripcionActiva
                onComprarPaquete={mi.consumo.comprar}
                comprando={mi.consumo.comprando}
                precioDelPaquete={precioDelPaquete(mi.plan?.antecedentes)}
              />
            </SeccionDeConfiguracion>
            <LoQueIncluyeElPlan plan={mi.plan} estado={mi.cargaDelPlan} />
          </>
        ) : (
          <SeccionDeConfiguracion titulo={tx("Todavía no tienes la renta corta")}>
            <View className="gap-3">
              <LoQueIncluyeElPlan plan={mi.plan} estado={mi.cargaDelPlan} />
              <Text className="text-sm text-gray-700">
                {tx("Actívala para recibir huéspedes por noches.")}
              </Text>
              <Button variant="primary" onPress={() => navigation.navigate("HuespedesTemporales")}>
                {tx("Activar la renta corta")}
              </Button>
            </View>
          </SeccionDeConfiguracion>
        )}
      </SegunLaCarga>
    </ScrollView>
  );
}
