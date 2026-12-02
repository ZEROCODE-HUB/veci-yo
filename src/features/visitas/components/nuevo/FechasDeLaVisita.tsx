import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { Calendar, SegunLaCarga } from "@/shared/components";
import { ahora, formatDate } from "@/shared/utils";
import { useUIStore } from "@/stores/ui-store";
import { SelectorDePlataforma } from "../PlataformaDeLaReserva";
import { FechasEscritas } from "./FechasEscritas";
import { ResumenDeEstancia } from "./ResumenDeEstancia";
import type { AltaDeVisita } from "./tipos";

/**
 * Cuándo es la visita: hoy para la portería, un rango para una estancia y un
 * día para las demás.
 */
export function FechasDeLaVisita({ alta: v }: { alta: AltaDeVisita }) {
  const addToast = useUIStore((s) => s.addToast);
  /*
    Mientras llegan los días ya reservados, el calendario los pintaba libres y
    dejaba elegirlos (13/11/2026): se espera a tenerlos.
  */
  const cargaDeOcupados = v.cargaDeOcupados ?? { cargando: false };

  if (v.esGuardia) {
    return (
      <View
        className="rounded-2xl p-4 items-center gap-2"
        style={{ backgroundColor: theme.colors.bgMuted, boxShadow: theme.shadows.card }}
      >
        <Text className="text-sm text-gray-500">{tx("Fecha de la visita")}</Text>
        <Text className="text-lg font-bold text-gray-900">{tx`Hoy — ${formatDate(ahora())}`}</Text>
        <Text className="text-xs text-gray-400">
          {tx("El Guardia solo puede registrar visitas del mismo día")}
        </Text>
      </View>
    );
  }

  /*
    El profesional permanente viene los días de la semana que se marcan
    arriba (18/11/2026, pedido del cliente): un calendario de un solo día
    confundía. Empieza hoy y no tiene fecha de fin.
  */
  if (v.tipoSeleccionado === "permanente") {
    return (
      <View
        className="rounded-2xl p-4 gap-1"
        style={{ backgroundColor: theme.colors.bgMuted, boxShadow: theme.shadows.card }}
      >
        <Text className="text-sm font-semibold text-gray-900">{tx("Desde hoy, sin fecha de fin")}</Text>
        <Text className="text-xs leading-4 text-gray-500">
          {tx("Viene cada semana los días que marcaste. Cuando ya no venga, cancélalo desde la lista de visitas.")}
        </Text>
      </View>
    );
  }

  if (v.tipoSeleccionado === "huesped-temporal") {
    /*
      Una estancia tiene dos extremos, y hasta el 09/10/2026 se pedian en dos
      sitios, sin verse nunca juntas, así que lo unico que importa de verdad
      --cuantas noches son-- no se podia leer de un vistazo. Ahora es un rango:
      se pulsa la llegada, se pulsa la salida, y la banda entre las dos lo dice.
      Punto 67 de `REVISAR-A-OJO.md`.

      Nada marcado hasta que se elige la llegada: arrancaba con hoy como
      propuesta y el cliente no sabía si estaba elegido (24/10/2026). Y las
      noches que acepta el anfitrión mandan.
    */
    const entrada = v.llegadaElegida ? v.selectedDate : null;
    return (
      <SegunLaCarga
        estado={cargaDeOcupados}
        texto={tx("los días reservados")}
        forma="ficha"
        enLinea
      >
        <View className="gap-2">
          <ResumenDeEstancia
            entrada={entrada}
            salida={v.salidaComoFecha}
            minNoches={v.nochesMinimas}
            maxNoches={v.nochesMaximas}
            onBorrar={v.borrarFechas}
          />
          <Calendar
            rango
            minima={ahora()}
            selected={entrada}
            hasta={v.salidaComoFecha}
            minNoches={v.nochesMinimas}
            maxNoches={v.nochesMaximas}
            onRango={v.alElegirRango}
            onRangoCruzado={() =>
              addToast(tx("Hay una reserva en medio de esas fechas. Elige una salida anterior."), "error")
            }
            /*
              Los dias que esta vivienda ya tiene reservados salen tachados. La
              base rechaza una estancia solapada, y dejar elegir para decir que no
              al guardar es hacer teclear para nada.
            */
            ocupados={v.diasOcupados}
          />
          <FechasEscritas
            entrada={entrada}
            salida={v.salidaComoFecha}
            onRango={v.alElegirRango}
            minNoches={v.nochesMinimas}
            maxNoches={v.nochesMaximas}
            ocupados={v.diasOcupados}
          />
          <SelectorDePlataforma valor={v.plataforma} onCambiar={v.setPlataforma} />
        </View>
      </SegunLaCarga>
    );
  }

  /*
    Con un huésped alojado, las visitas de amigos las anuncia el huésped
    (10/11/2026): al propietario o anfitrión se le tachan esas noches. La
    portería, la administración y el propio huésped ven el calendario entero.
  */
  const tacharNochesDelHuesped =
    v.tipoSeleccionado === "amigos" && !v.esGuardiaOAdmin && !v.esHuesped;
  const hayNochesTachadas = tacharNochesDelHuesped && (v.diasOcupados?.size ?? 0) > 0;
  return (
    <SegunLaCarga
      estado={tacharNochesDelHuesped ? cargaDeOcupados : { cargando: false }}
      texto={tx("los días reservados")}
      forma="ficha"
      enLinea
    >
      <View className="gap-2">
        <Calendar
          /*
            Un vecino anuncia a quien va a venir: el pasado no se elige. La
            administración sí anota lo que ya pasó.
          */
          minima={v.esGuardiaOAdmin ? undefined : ahora()}
          selected={v.selectedDate}
          onSelect={v.setSelectedDate}
          ocupados={tacharNochesDelHuesped ? v.diasOcupados : undefined}
        />
        {hayNochesTachadas ? (
          <Text className="text-xs text-gray-500">
            {tx("En los días tachados hay un huésped alojado: las visitas de amigos o familia las anuncia él. Si es un técnico o la limpieza, elige «Visita temporal».")}
          </Text>
        ) : null}
      </View>
    </SegunLaCarga>
  );
}
