import { tx } from "@/shared/idioma";
import { FotoDeVisita } from "./FotoDeVisita";
import React from "react";
import { Image, Text, View } from "react-native";
import { Button } from "@/shared/components";
import { TimelineReservaHuespedes } from "./TimelineReservaHuespedes";
import type { VisitaItem } from "@/shared/types";
import { isPastVisit } from "../helpers/visitas.helpers";
import { TIPO_VISITA_ASSETS } from "./tipoVisitaAssets";
import { AsistenciaDelPermanente } from "./AsistenciaDelPermanente";
import { ProfesionalDeLaVisita } from "./ProfesionalDeLaVisita";

interface VisitaDetailModalProps {
  item: VisitaItem;
  personIndex?: number | null;
  showAssignParking?: boolean;
  onAssignParking?: () => void;
  assignedSpots?: string[];
  /** Quien anunció al profesional permanente puede cambiar sus días. */
  onCambiarDias?: (dias: number[]) => Promise<unknown> | void;
}

export function VisitaDetailModal({
  item,
  personIndex = null,
  showAssignParking = false,
  onAssignParking,
  assignedSpots = [],
  onCambiarDias,
}: VisitaDetailModalProps) {
  const esHT = item.tipo === "huesped-temporal";
  const selectedPerson =
    personIndex === -1
      ? {
          nombre: item.nombre,
          ci: item.ci,
          horaIngreso: item.horaIngreso,
          horaSalida: item.horaSalida,
          fechaIngreso: item.fechaIngreso,
          fechaSalida: item.fechaSalida,
        }
      : personIndex !== null && personIndex !== undefined
        ? item.invitados?.[personIndex]
        : undefined;
  const title = selectedPerson?.nombre || item.nombre;
  const spots = assignedSpots.length;
  const totalSpots = Math.max(item.estacionamientosAsignados || 0, spots);
  const people = selectedPerson
    ? [selectedPerson]
    : item.invitados?.length
      ? item.invitados
      : [
          {
            nombre: item.nombre,
            horaIngreso: item.horaIngreso,
            horaSalida: item.horaSalida,
            fechaIngreso: item.fechaIngreso,
            fechaSalida: item.fechaSalida,
          },
        ];

  return (
    <View className="gap-4">
      <View className="flex-row items-center gap-2.5">
        <Image
          style={{ height: 40, width: 40 }}
          source={TIPO_VISITA_ASSETS[item.tipo]}
          className="rounded-full"
          resizeMode="cover"
        />
        <View className="flex-1">
          <Text className="text-base font-bold text-gray-900">{title}</Text>
          <Text className="text-sm text-gray-500">
            {item.torre} - {item.depto}
          </Text>
        </View>
      </View>

      {!esHT && (
        <View className="rounded-xl bg-gray-50 p-3 gap-2">
          <Text className="text-sm font-semibold text-gray-900">
            {tx("Datos de la visita")}
          </Text>
          {Boolean(item.profesion) && (
            <Text className="text-xs text-gray-500">
              {tx("Profesión:")}{" "}{item.profesion}
              {item.profesionOtro ? ` (${item.profesionOtro})` : ""}
            </Text>
          )}
          {Boolean(item.ci) && (
            <Text className="text-xs text-gray-500">
              {tx`Identificación: ${item.ci}`}
            </Text>
          )}
          {Boolean((item.autorizadoPor || item.registradoPor)) && (
            <View className="rounded-lg bg-blue-50 p-2">
              <Text className="text-xs font-semibold text-gray-900">
                🛡️{" "}
                {item.autorizadoPor
                  ? tx`Autorizado por: ${item.autorizadoPor}${item.autorizadoPorRol ? ` (${item.autorizadoPorRol})` : ""}`
                  : tx`Registrado por: ${item.registradoPor}`}
              </Text>
            </View>
          )}
          {Boolean(item.anotacionesIngreso) && (
            <Text className="text-xs text-gray-500">
              <Text className="font-semibold">{tx("Anotaciones ingreso:")}</Text>{" "}
              {item.anotacionesIngreso}
            </Text>
          )}
          {Boolean(item.anotacionesSalida) && (
            <Text className="text-xs text-gray-500">
              <Text className="font-semibold">{tx("Anotaciones salida:")}</Text>{" "}
              {item.anotacionesSalida}
            </Text>
          )}
          {item.fotosIngreso?.length || item.fotosSalida?.length ? (
            <View className="gap-1">
              <Text className="text-xs font-semibold text-gray-500">
                {tx("📷 Fotos de ingreso / salida")}
              </Text>
              <View className="flex-row flex-wrap gap-1.5">
                {[
                  ...(item.fotosIngreso || []),
                  ...(item.fotosSalida || []),
                ].map((photo, index) => (
                  <FotoDeVisita key={`${photo}-${index}`} ruta={photo} />
                ))}
              </View>
            </View>
          ) : null}
        </View>
      )}

      {totalSpots > 0 && (
        <View className="rounded-xl bg-gray-50 p-3 gap-2">
          <Text className="text-sm font-semibold text-gray-900">
            {tx`🚗 Estacionamientos asignados: ${totalSpots}`}
          </Text>
          {spots > 0 && (
            <View className="flex-row flex-wrap gap-1.5">
              {assignedSpots.map((spot) => (
                <View key={spot} className="rounded-full bg-green-50 px-2 py-1">
                  <Text className="text-2xs font-semibold text-green-700">
                    🅿️ {spot}
                  </Text>
                </View>
              ))}
            </View>
          )}
          {item.vehiculos?.map((vehicle, index) => (
            <Text key={index} className="text-xs text-gray-500">
              {tx("🅿️ Vehículo")}{" "}{index + 1}:{" "}
              <Text className="font-medium text-gray-900">
                {vehicle.placa || tx("Sin placa")}
              </Text>
            </Text>
          ))}
        </View>
      )}
      {showAssignParking && !esHT && (
        <Button
          variant="secondary"
          fullWidth
          onPress={onAssignParking || (() => {})}
        >
          {tx("🅿️ Asignar estacionamiento")}
        </Button>
      )}

      {!esHT && (
        <View className="gap-2.5">
          {item.tipo === "permanente" && (
            <AsistenciaDelPermanente
              item={item}
              onCambiarDias={onCambiarDias}
            />
          )}
          {/* Y lo que se hace con él, en su propia visita (23/11/2026). */}
          {item.tipo === "permanente" && item.uuid && item.unidadId ? (
            <ProfesionalDeLaVisita visitaId={item.uuid} unidadId={item.unidadId} />
          ) : null}
          {people.map((person, index) => (
            <View
              key={`${person.nombre}-${index}`}
              className="rounded-xl bg-gray-50 p-3 gap-2"
            >
              <Text className="text-base font-semibold text-gray-900">
                {person.nombre}
              </Text>
              <Text className="text-xs text-gray-500">
                📅 {item.fechaDesde}
                {item.fechaHasta ? ` a ${item.fechaHasta}` : ""}
              </Text>
              <View className="flex-row flex-wrap gap-1.5">
                <View className="rounded-full bg-gray-100 px-2 py-0.5">
                  <Text className="text-2xs text-gray-500">
                    🔔{" "}
                    {item.aviso === "notificar_y_anunciar"
                      ? tx("Notificar y anunciar con llamada")
                      : tx("Solo notificar en app")}
                  </Text>
                </View>
                {item.tieneVehiculo && (
                  <View className="rounded-full bg-white px-2 py-0.5">
                    <Text className="text-2xs text-gray-500">
                      🚗{" "}
                      {item.vehiculos?.length
                        ? item.vehiculos
                            .map((vehicle) => vehicle.placa)
                            .filter(Boolean)
                            .join(", ")
                        : tx("Con vehículo")}
                    </Text>
                  </View>
                )}
                {Boolean(item.tipo === "temporal" && item.ci) && (
                  <View className="rounded-full bg-white px-2 py-0.5">
                    <Text className="text-2xs text-gray-500">
                      {tx`🆔 DNI: ${item.ci}`}
                    </Text>
                  </View>
                )}
              </View>
              {Boolean(item.tipo !== "permanente" && person.horaIngreso) && (
                <View className="flex-row flex-wrap items-center gap-2.5">
                  <Text className="text-xs text-gray-500">
                    🕐{" "}
                    {isPastVisit(item.fechaHasta || item.fechaDesde)
                      ? "Ingresó"
                      : tx("Ingreso")}{" "}
                    {tx("el")}{" "}{person.fechaIngreso || item.fechaDesde}{" "}{tx("a las")}{" "}
                    {person.horaIngreso}
                  </Text>
                  {person.horaSalida ? (
                    <View className="rounded-full bg-amber-100 px-1.5 py-0.5">
                      <Text className="text-xs text-amber-800">
                        {tx("⚠ Salida el")}{" "}
                        {person.fechaSalida || item.fechaHasta || item.fechaDesde}{" "}
                        {tx("a las")}{" "}{person.horaSalida}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </View>
          ))}
        </View>
      )}

      {esHT && item.invitados?.length > 0 && (
        <View className="gap-2">
          <Text className="text-base font-bold text-gray-900 underline">
            {tx("Huéspedes:")}
          </Text>
          {item.invitados.map((guest, index) => (
            <View key={index} className="rounded-xl bg-gray-50 p-3 gap-2">
              <Text className="text-sm font-semibold text-gray-900">
                {guest.nombre}
              </Text>
              <TimelineReservaHuespedes
                invitados={[
                  {
                    nombre: guest.nombre,
                    esMenor: guest.esMenor,
                    timeline: guest.timeline as
                      Record<string, boolean | string> | undefined,
                  },
                ]}
              />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
