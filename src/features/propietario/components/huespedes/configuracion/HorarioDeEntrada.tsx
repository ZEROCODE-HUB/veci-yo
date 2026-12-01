import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { CampoHora, Toggle } from "@/shared/components";
import { SeccionDeConfiguracion } from "./SeccionDeConfiguracion";
import type { RentaCorta } from "./tipos";
import { horarioRecortado } from "../../../services/horarioRecortado";

/**
 * El horario de entrada de **esta** vivienda, no el del edificio.
 *
 * Las tres columnas existían desde la primera migración, el huésped ya las veía
 * en «Mi alojamiento» y el edificio ya las limitaba — y no había ninguna
 * pantalla donde el anfitrión las pusiera. Pedido por el cliente el 02/10/2026.
 */
export function HorarioDeEntrada({ renta: r }: { renta: RentaCorta }) {
  const { checkin, setCheckin, limiteDeEntrada } = r;
  // Se avisa mientras lo escribe, no después (hueco 51, 27/10/2026).
  const recorte = limiteDeEntrada ? horarioRecortado(checkin, limiteDeEntrada) : null;
  return (
    <SeccionDeConfiguracion
      titulo={tx("Horario de entrada")}
      subtitulo={tx("A qué horas puede llegar un huésped a tu vivienda. Lo ve él antes de viajar, y la portería al recibirlo.")}
    >
      <Toggle
        value={checkin.todoElDia}
        onChange={(valor) => setCheckin((previo) => ({ ...previo, todoElDia: valor }))}
        labelRight={tx("Puede entrar a cualquier hora")}
      />

      {/*
        Las horas desaparecen si se entra a cualquier hora: dejarlas visibles y
        sin efecto es la casilla decorativa de siempre.
      */}
      {!checkin.todoElDia && (
        <View className="mt-4 flex-row gap-2.5">
          <View className="flex-1">
            <CampoHora
              label={tx("Desde (opcional)")}
              value={checkin.desde}
              onChange={(hora) => setCheckin((previo) => ({ ...previo, desde: hora }))}
              placeholder="15:00"
            />
          </View>
          <View className="flex-1">
            <CampoHora
              label={tx("Hasta (opcional)")}
              value={checkin.hasta}
              onChange={(hora) => setCheckin((previo) => ({ ...previo, hasta: hora }))}
              /* La base rechaza una franja que termina antes de empezar. */
              minima={checkin.desde || undefined}
              placeholder="22:00"
            />
            {r.erroresConfig.checkinHasta ? (
              <Text className="text-xs text-danger mt-1.5 font-medium">
                {r.erroresConfig.checkinHasta}
              </Text>
            ) : null}
          </View>
        </View>
      )}

      {recorte ? (
        <View className="mt-3 rounded-xl p-3" style={{ backgroundColor: theme.colors.warningSoft }}>
          <Text className="text-xs" style={{ color: theme.colors.badgeAmberText }}>
            {recorte}
          </Text>
        </View>
      ) : null}
    </SeccionDeConfiguracion>
  );
}
