import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React from "react";
import { Image, View, Text, Pressable } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import { Input } from "@/shared/components";
import type { CupoVisita } from "../../hooks/useEstacionamientosVisita";

interface Props {
  esGuardia: boolean;
  tieneVehiculo: boolean;
  /** Los estacionamientos de visita del edificio, con su ocupacion. */
  cupos: CupoVisita[];
  /** Los uuid de los cupos elegidos para esta visita. */
  estacionamientosSel: string[];
  setEstacionamientosSel: React.Dispatch<React.SetStateAction<string[]>>;
  aprobadoPor: string;
  setAprobadoPor: (v: string) => void;
  /** Si falta quién aprobó al guardar: se dice debajo del campo. */
  errorAprobadoPor?: string;
  anotacionesGuardia: string;
  setAnotacionesGuardia: (v: string) => void;
  fotosIngreso: string[];
  setFotosIngreso: React.Dispatch<React.SetStateAction<string[]>>;
}

/**
 * Lo que solo rellena la porteria: estacionamiento asignado, quien autorizo el
 * ingreso, anotaciones y fotos.
 *
 * Quien autoriza se anota por nombre a proposito: muchas veces es alguien que
 * responde por telefono y no tiene cuenta en la aplicacion.
 */
export function RegistroGuardia({
  esGuardia,
  tieneVehiculo,
  cupos,
  estacionamientosSel,
  setEstacionamientosSel,
  aprobadoPor,
  setAprobadoPor,
  errorAprobadoPor,
  anotacionesGuardia,
  setAnotacionesGuardia,
  fotosIngreso,
  setFotosIngreso,
}: Props) {
  return (
    <>
      {/* Guardia: parking assignment when vehicle is present */}
      {esGuardia && tieneVehiculo && cupos.length > 0 && (
        <View
          className="rounded-2xl p-4 gap-3"
          style={{
            backgroundColor: theme.colors.bgMuted,
            boxShadow: theme.shadows.card,
          }}
        >
          <Text className="text-xs font-semibold text-gray-500">
            {tx`Estacionamientos disponibles: ${cupos.filter((cupo) => !cupo.ocupado).length} libres`}
          </Text>
          <View className="flex-row flex-wrap gap-1.5 max-h-[160px]">
            {cupos.map((cupo) => {
              const spot = cupo.uuid;
              const ocupado = cupo.ocupado;
              const seleccionado = estacionamientosSel.includes(spot);
              return (
                <Pressable
                  key={spot}
                  disabled={ocupado}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: estacionamientosSel.includes(spot) }}
                  aria-checked={estacionamientosSel.includes(spot)}
                  onPress={() => {
                    if (ocupado) return;
                    setEstacionamientosSel((prev) =>
                      prev.includes(spot)
                        ? prev.filter((s) => s !== spot)
                        : [...prev, spot],
                    );
                  }}
                  className="px-2.5 py-1.5 rounded-full"
                  style={{
                    borderWidth: 1.5,
                    borderColor: seleccionado
                      ? theme.colors.warning
                      : theme.colors.border,
                    backgroundColor: ocupado
                      ? theme.colors.borderLight
                      : seleccionado
                        ? theme.colors.warning
                        : theme.colors.bgCard,
                    opacity: ocupado ? 0.6 : 1,
                  }}
                >
                  <Text
                    className="text-xs font-semibold"
                    style={{
                      color: ocupado
                        ? theme.colors.textMuted
                        : seleccionado
                          ? theme.colors.textInverse
                          : theme.colors.text,
                    }}
                  >
                    {cupo.codigo}
                    {ocupado ? ` ${tx("• ocupado")}` : seleccionado ? " ✓" : ""}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text className="text-xs text-gray-400">
            {estacionamientosSel.length
              ? tx`Seleccionados: ${cupos
                  .filter((cupo) => estacionamientosSel.includes(cupo.uuid))
                  .map((cupo) => cupo.codigo)
                  .join(", ")}`
              : tx("Seleccionados: ninguno")}
          </Text>
        </View>
      )}

      {/* Guardia: anuncio */}
      {esGuardia && (
        <View
          className="rounded-2xl p-4 gap-3"
          style={{
            backgroundColor: theme.colors.bgMuted,
            boxShadow: theme.shadows.card,
          }}
        >
          <Text className="text-base font-semibold text-gray-900">{tx("Anuncio")}</Text>
          <Input
            label={tx("¿Quién aprobó el ingreso? *")}
            soloLetras
            value={aprobadoPor}
            onChangeText={setAprobadoPor}
            placeholder={tx("Nombre de quien aprobó")}
            error={errorAprobadoPor}
          />
          <Input
            label={tx("Anotaciones adicionales (opcional)")}
            value={anotacionesGuardia}
            onChangeText={setAnotacionesGuardia}
            placeholder={tx("Ej.: ingresó con una maleta, acompañado de...")}
            multiline
            rows={3}
          />
        </View>
      )}

      {/* Guardia: photo upload — último campo del anuncio */}
      {esGuardia && (
        <View
          className="rounded-2xl p-4 gap-3"
          style={{
            backgroundColor: theme.colors.bgMuted,
            boxShadow: theme.shadows.card,
          }}
        >
          <Text className="text-sm font-semibold text-gray-900">
            {tx("Foto (opcional)")}
          </Text>
          <Text className="text-xs text-gray-500">
            {tx("Toma una foto del visitante o del vehículo al momento del ingreso.")}
          </Text>
          <View className="flex-row gap-2">
            {fotosIngreso.map((uri) => (
              <Image
                key={uri}
                source={{ uri }}
                style={{ width: 80, height: 80, borderRadius: 12 }}
              />
            ))}
            {/*
              La camara de verdad (14/10/2026). Antes añadia el texto
              «foto_123» y no subia nada; ahora la foto se sube al crear la
              visita (`useVisitasNuevo`).
            */}
            <Pressable
              accessibilityLabel={tx("Agregar una foto de ingreso")}
              onPress={async () => {
                const permiso = await ImagePicker.requestCameraPermissionsAsync();
                const resultado = permiso.granted
                  ? await ImagePicker.launchCameraAsync({ quality: 0.6 })
                  : await ImagePicker.launchImageLibraryAsync({ quality: 0.6 });
                const uri = resultado.canceled ? null : resultado.assets?.[0]?.uri;
                if (uri) setFotosIngreso((previas) => [...previas, uri]);
              }}
              className="w-20 h-20 rounded-xl items-center justify-center"
              style={{
                borderWidth: 2,
                borderColor: theme.colors.borderStrong,
                borderStyle: "dashed",
              }}
            >
              <Ionicons
                name="camera"
                size={24}
                color={theme.colors.textMuted}
              />
            </Pressable>
          </View>
        </View>
      )}
    </>
  );
}
