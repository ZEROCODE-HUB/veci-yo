import { tx } from "@/shared/idioma";
import { useRellenoParaElFlotante } from "@/shared/layouts";
import React from "react";
import { ScrollView, Text, View } from "react-native";
import { Button, SegunLaCarga } from "@/shared/components";
import { useNavegacion } from "@/shared/hooks";
import { VerificacionesConsumo } from "@/features/visitas/components/VerificacionesConsumo";
import { precioDelPaquete } from "@/features/visitas/helpers/precioDelPaquete";
import { SeccionDeConfiguracion } from "../components/huespedes/configuracion/SeccionDeConfiguracion";
import { LoQueIncluyeElPlan } from "../components/huespedes/LoQueIncluyeElPlan";
import { useMiPlanDeRentaCorta } from "../hooks/useMiPlanDeRentaCorta";
import { HistorialDeVerificaciones } from "../components/plan/HistorialDeVerificaciones";
import { proximaRenovacion } from "../services/historialDelPlan";
import { ahora } from "@/shared/utils";
import { DiasDelPlan } from "../components/plan/DiasDelPlan";

/**
 * «Mi plan de renta corta» (03/12/2026, el cliente): lo que trae el plan, lo
 * que queda y lo usado este mes, y la compra de extras. Vivía arriba de la
 * configuración de renta corta, mezclado con las reglas y el wifi; ahora la
 * configuración solo configura y esto tiene su propia pantalla, a la que
 * llevan todos los atajos del plan.
 */
export function MiPlanDeRentaCortaScreen() {
  const relleno = useRellenoParaElFlotante();
  const navigation = useNavegacion();
  const mi = useMiPlanDeRentaCorta();

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: relleno }} className="flex-1 bg-gray-50" contentContainerClassName="p-4 gap-4">
      <SegunLaCarga estado={mi.cargaDeLaSuscripcion} texto={tx("tu plan")} forma="tarjetas" cuantos={2} enLinea>
        {mi.tieneSuscripcion ? (
          <>
            <DiasDelPlan unidadId={mi.unidadId} />
            <SeccionDeConfiguracion
              titulo={tx("Lo que te queda este mes")}
              subtitulo={tx`Tu plan se renueva el ${proximaRenovacion(ahora())}. Las extra duran 90 días y se usan cuando se acaba lo del mes.`}
            >
              <VerificacionesConsumo
                verificaciones={mi.consumo.datos}
                estado={mi.consumo.estado}
                suscripcionActiva
                onComprarPaquete={mi.consumo.comprar}
                comprando={mi.consumo.comprando}
                precioDelPaquete={precioDelPaquete(mi.plan?.antecedentes)}
              />
              <View className="mt-4 gap-1 rounded-xl bg-gray-50 p-3">
                <Text className="text-xs font-bold text-gray-900">{tx("Cómo comprar extras")}</Text>
                <Text className="text-xs leading-5 text-gray-700">
                  {tx("Usa el botón de comprar de arriba y confirma. Se suman al momento, duran 90 días y se usan solo cuando se acaban las del mes.")}
                </Text>
              </View>
            </SeccionDeConfiguracion>
            <SeccionDeConfiguracion
              titulo={tx("Historial de verificaciones")}
              subtitulo={tx("Cada verificación de antecedentes y de dónde se descontó.")}
            >
              <SegunLaCarga estado={mi.cargaDelHistorial} texto={tx("el historial")} enLinea>
                <HistorialDeVerificaciones historial={mi.historial} />
              </SegunLaCarga>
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
