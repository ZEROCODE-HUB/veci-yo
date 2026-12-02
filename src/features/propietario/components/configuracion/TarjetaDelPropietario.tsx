import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { Toggle } from "@/shared/components";
import { Etiqueta } from "./Etiqueta";
import { ESTILO_DE_TARJETA, ROL_COLORES } from "./gruposDeResidentes";
import { porQueNoPuedeSerResidente } from "../../helpers/porQueNoPuedeSerResidente";

interface Props {
  nombre: string;
  anfitrionPrimario: boolean;
  /** Es el contacto principal de la vivienda (antes «administrador primario»). */
  administradorPrimario: boolean;
  esResidente: boolean;
  /** Si la vivienda se alquila por noches ahora: solo entonces el anfitrión no puede ser residente. */
  rentaCortaEnMarcha: boolean;
  /** Se alquila por noches o le quedan reservas (D-70): no se puede ser residente. */
  viviendaEnAlquiler?: boolean;
  /** Hay un inquilino líder activo: no se vuelve a ser residente hasta quitarlo (17/11/2026). */
  hayInquilinoLider?: boolean;
  /** Pide confirmar el cambio de residente a no residente, o al revés. */
  onCambiarResidencia: () => void;
  /** Se está guardando la declaración de residencia. */
  cambiandoResidencia?: boolean;
}

/** La tarjeta del propietario en la configuración de su vivienda. */
export function TarjetaDelPropietario({
  nombre,
  anfitrionPrimario,
  administradorPrimario,
  esResidente,
  rentaCortaEnMarcha,
  viviendaEnAlquiler = false,
  hayInquilinoLider = false,
  onCambiarResidencia,
  cambiandoResidencia = false,
}: Props) {
  const rolResidencia = esResidente ? "Residente" : "Corresidente";
  const motivo = porQueNoPuedeSerResidente({
    esResidente,
    viviendaEnAlquiler,
    anfitrionPrimario,
    rentaCortaEnMarcha,
    hayInquilinoLider,
  });
  return (
    <>
      <View className="rounded-2xl p-4" style={ESTILO_DE_TARJETA}>
        <View className="flex-row items-start justify-between">
          <View className="flex-1" style={{ minWidth: 0 }}>
            <Text className="text-base font-semibold text-gray-900 mb-1.5">{nombre}</Text>
            {/*
              Todas las etiquetas en una sola fila, que salta de línea sola si la
              pantalla es angosta. Las de «primario» iban pegadas al nombre, como
              texto, y las de rol en otra fila (Para Claude, 21/10/2026).
            */}
            <View className="flex-row flex-wrap items-center gap-1.5 mb-2">
              {anfitrionPrimario ? (
                <Etiqueta
                  texto={tx("Contacto de huéspedes")}
                  fondo={theme.colors.primaryLight}
                  color={theme.colors.primary}
                />
              ) : null}
              {administradorPrimario ? (
                <Etiqueta
                  texto={tx("Contacto principal")}
                  fondo={theme.colors.accentPink}
                  color={theme.colors.accentPinkText}
                />
              ) : null}
              <Etiqueta
                texto="Propietario"
                fondo={ROL_COLORES["Propietario"].bg}
                color={ROL_COLORES["Propietario"].color}
              />
              <Etiqueta
                texto={esResidente ? "Residente" : tx("No residente")}
                fondo={ROL_COLORES[rolResidencia].bg}
                color={ROL_COLORES[rolResidencia].color}
              />
            </View>
            {/*
              Una vivienda o es para vivir o es para alquilar por noches
              (D-70, 29/10/2026; la base lo sujeta): mientras se alquila o le
              quedan huéspedes, no se ofrece ser residente. Quien ya lo era
              puede dejar de serlo. Y lo mismo con un inquilino líder activo
              (17/11/2026): quien vive ahí es él.
            */}
            {motivo ? (
              <Text className="shrink text-xs mt-1" style={{ color: theme.colors.textSecondary }}>
                {motivo}
              </Text>
            ) : (
              <View className="flex-row items-center gap-2 mt-1">
                <Text className="shrink text-xs" style={{ color: theme.colors.textSecondary }}>
                  {tx("Vive aquí:")}
                </Text>
                <Toggle
                  value={esResidente}
                  onChange={onCambiarResidencia}
                  cargando={cambiandoResidencia}
                />
              </View>
            )}
          </View>
        </View>
      </View>
    </>
  );
}
