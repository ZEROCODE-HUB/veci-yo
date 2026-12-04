import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { CampoFecha, EtiquetaDelCampo, Input, SegunLaCarga } from "@/shared/components";
import { formatDateIso } from "@/shared/utils";
import { ConexionTra } from "../../ConexionTra";
import { SeccionDeConfiguracion } from "./SeccionDeConfiguracion";
import type { RentaCorta } from "./tipos";

/** El RNT de la vivienda y, en Colombia, la conexión con la TRA. */
export function CumplimientoLegal({ renta: r, esDueno }: { renta: RentaCorta; esDueno: boolean }) {
  const { legal, setLegal } = r;
  return (
    <SeccionDeConfiguracion titulo={tx("Cumplimiento legal")}>
      <View>
        <EtiquetaDelCampo
          label={esDueno ? tx("RNT, Registro Nacional de Turismo (opcional)") : tx("RNT, Registro Nacional de Turismo")}
          explicacion={tx("El número de registro que la ley pide para alquilar por días.")}
        />
        {/*
          Solo el dueño lo carga o lo cambia (KT 0.6 y 4.1; lo exige la base
          desde el 15/10/2026). Los demás lo ven.
        */}
        {esDueno ? (
          <View className="gap-3">
            <Input
              value={legal.rnt}
              onChangeText={(v) => setLegal((p) => ({ ...p, rnt: v }))}
              placeholder={tx("Ej: RNT-12345")}
            />
            <CampoFecha
              label={tx("Vence el (opcional)")}
              value={legal.venceEn}
              onChange={(fecha) => setLegal((p) => ({ ...p, venceEn: fecha }))}
              placeholder={tx("Sin fecha de vencimiento")}
            />
          </View>
        ) : (
          <View className="gap-1">
            <Text className="text-sm font-semibold text-gray-900">
              {legal.rnt || tx("Sin cargar")}
              {legal.venceEn ? tx` · vence el ${formatDateIso(legal.venceEn)}` : ""}
            </Text>
            <Text className="text-xs" style={{ color: theme.colors.textSecondary }}>
              {tx("Solo el propietario de la vivienda puede cargarlo o cambiarlo.")}
            </Text>
          </View>
        )}
      </View>

      {/*
        La TRA va aquí: es el otro dato del mismo trámite, y reportar es un acto
        del anfitrión sobre su vivienda con su RNT. Todo el lado de la base
        existía desde el 02/10/2026 y **no lo llamaba nadie**: no había dónde
        poner el token. Lo preguntó el cliente el 09/10.
      */}
      {/*
        Hasta que llega el estado de verdad, el de respaldo decía «SIN
        CONFIGURAR» y pedía el token a quien ya lo tenía puesto (13/11/2026).
      */}
      {/* La TRA es de Colombia: fuera, ni se ofrece ni la base la acepta (04/12/2026). */}
      {r.reportaTraYSire ? (
        <SegunLaCarga estado={r.cargaDeLaTra} texto={tx("la conexión con la TRA")} forma="formulario" cuantos={1} enLinea>
          <ConexionTra
            estado={r.estadoTra}
            onGuardarToken={r.guardarTokenTra}
            guardando={r.guardandoTokenTra}
            onArmar={r.armarTra}
            armando={r.armandoTra}
          />
        </SegunLaCarga>
      ) : null}
    </SeccionDeConfiguracion>
  );
}
