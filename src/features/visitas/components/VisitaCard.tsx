import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React from "react";
import { View, Text, Pressable, Image } from "react-native";
import type { VisitaItem } from "@/shared/types";
import { TIPO_VISITA_ASSETS } from "./tipoVisitaAssets";
import { useParametrosDeLaBase } from "@/shared/hooks";
import { textoDeDias } from "../helpers/diasDeTrabajo";
import {
  authorizationLabel,
  isPastVisit,
  peopleWithHours,
  visitTypeLabel,
} from "../helpers/visitas.helpers";
import { TimelineReservaHuespedes } from "./TimelineReservaHuespedes";
import { Badge, BotonDeOpciones } from "@/shared/components";
import { ahora } from "@/shared/utils/reloj.util";

interface VisitaCardProps {
  item: VisitaItem;
  onPress: () => void;
  onMenuPress: () => void;
  showParkingAction?: boolean;
  onParkingPress?: () => void;
  showHuespedDetails?: boolean;
  showDepartment?: boolean;
  assignedParking?: string;
  /**
   * La portería no ve el número: tiene que teclear el que lee en el
   * documento, y con el número en la tarjeta podía copiarlo (12/10/2026).
   */
  ocultarDocumento?: boolean;
}

function esPasada(fechaStr?: string): boolean {
  return isPastVisit(fechaStr);
}

function textoFechaChip(item: VisitaItem): string {
  const pasada = esPasada(item.fechaHasta || item.fechaDesde);
  const personas = personasConHoras(item);
  if (pasada) {
    const conHora = personas.find((p) => p.horaIngreso);
    // El día sale de la entrada registrada, no de la fecha prevista.
    const dia = conHora?.fechaIngreso || item.fechaDesde;
    if (conHora && dia) return tx`Ingresó el ${dia} a las ${conHora.horaIngreso}`;
    /*
      Nadie tiene hora de entrada: no vino, o no quedó anotado. Decía «Visitó
      el…», que afirma una visita que no consta.
    */
    return item.fechaDesde ? tx`Prevista para el ${item.fechaDesde}` : "";
  }
  return `${item.fechaDesde || ""}${item.fechaHasta ? ` a ${item.fechaHasta}` : ""}`;
}

function personasConHoras(item: VisitaItem): Array<{
  nombre?: string;
  horaIngreso?: string;
  horaSalida?: string;
  fechaIngreso?: string;
  fechaSalida?: string;
}> {
  if (item.invitados && item.invitados.length > 0) {
    return item.invitados.filter((inv) => inv.horaIngreso || inv.horaSalida);
  }
  if (item.horaIngreso || item.horaSalida) {
    return [
      {
        nombre: item.nombre,
        horaIngreso: item.horaIngreso,
        horaSalida: item.horaSalida,
        fechaIngreso: item.fechaIngreso,
        fechaSalida: item.fechaSalida,
      },
    ];
  }
  return [];
}

function colorReserva(item: VisitaItem): string {
  const dias = diasRestantes(item.fechaDesde);
  const diasOut = item.fechaHasta ? diasRestantes(item.fechaHasta) : Infinity;
  if (dias > 0) return dias <= 3 ? theme.colors.danger : theme.colors.secondary;
  if (diasOut < 0) return theme.colors.textSecondary;
  return theme.colors.secondary;
}

function diasRestantes(fechaStr?: string): number {
  if (!fechaStr) return 999;
  const parts = fechaStr.split("/");
  if (parts.length !== 3) return 999;
  const target = new Date(
    Number(parts[2]),
    Number(parts[1]) - 1,
    Number(parts[0]),
  );
  const today = ahora();
  today.setHours(0, 0, 0, 0);
  return Math.ceil(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
}

function textoDiasParaCheckin(
  fechaDesde?: string,
  fechaHasta?: string,
): string | null {
  if (!fechaDesde) return null;
  const d = diasRestantes(fechaDesde);
  const dOut = fechaHasta ? diasRestantes(fechaHasta) : Infinity;
  if (d > 0)
    return d === 1 ? tx("Check-in mañana") : tx`Faltan ${d} días para check-in`;
  if (d === 0) return tx("Hoy es check-in");
  if (dOut >= 0) return tx`Check-in fue hace ${Math.abs(d)} días`;
  return null;
}

function colorDiasCheckin(
  fechaDesde: string | undefined,
  fechaHasta: string | undefined,
  /** `preregistro_alerta_dias`: desde ahí la llegada sale en rojo. */
  diasDeAlerta: number,
): { color: string; bg: string } {
  const d = diasRestantes(fechaDesde);
  const dOut = fechaHasta ? diasRestantes(fechaHasta) : Infinity;
  if (d > 0)
    return d <= diasDeAlerta
      ? { color: theme.colors.danger, bg: theme.colors.dangerLight }
      : { color: theme.colors.secondary, bg: theme.colors.secondaryLight };
  if (dOut < 0)
    return { color: theme.colors.textSecondary, bg: theme.colors.bgMuted };
  return { color: theme.colors.secondary, bg: theme.colors.secondaryLight };
}

/** «1 persona», «3 personas». */
function textoDePersonas(n: number): string {
  return `👤 ${n} ${n === 1 ? "persona" : "personas"}`;
}

export function VisitaCard({
  item,
  onPress,
  onMenuPress,
  showParkingAction = false,
  onParkingPress,
  showHuespedDetails = false,
  showDepartment = true,
  assignedParking,
  ocultarDocumento = false,
}: VisitaCardProps) {
  const tipoLabel = visitTypeLabel(item.tipo);
  const tipoIcon = TIPO_VISITA_ASSETS[item.tipo] || TIPO_VISITA_ASSETS.amigos;
  const esHT = item.tipo === "huesped-temporal";

  const diasCheckin = textoDiasParaCheckin(item.fechaDesde, item.fechaHasta);
  const parametros = useParametrosDeLaBase();
  // Sin parámetros todavía no se sabe cuándo es «pronto»: el aviso espera.
  const colorCheckin = parametros.listo
    ? colorDiasCheckin(
        item.fechaDesde,
        item.fechaHasta,
        parametros.numero("preregistro_alerta_dias"),
      )
    : null;
  const autorizo = authorizationLabel(item);
  const conHoras = peopleWithHours(item);

  return (
    <Pressable
      onPress={onPress}
      className="bg-white rounded-2xl overflow-hidden"
      style={{
        boxShadow: theme.shadows.card,
        borderLeftWidth: esHT ? 4 : 0,
        borderLeftColor: esHT ? colorReserva(item) : "transparent",
      }}
    >
      <View className="p-3.5 gap-1.5">
        {/* Header */}
        <View className="flex-row items-start justify-between">
          <View
            className="flex-row items-center gap-2.5 flex-1"
            style={{ minWidth: 0 }}
          >
            <View
              className="w-11 h-11 rounded-full items-center justify-center"
              style={{ backgroundColor: theme.colors.borderLight }}
            >
              <Image
                source={tipoIcon}
                style={{ width: 44, height: 44, borderRadius: 9999 }}
                resizeMode="cover"
              />
            </View>
            <View className="flex-1" style={{ minWidth: 0 }}>
              <Text
                className="text-base font-bold text-gray-900"
                numberOfLines={1}
              >
                {esHT
                  ? tx`Reserva de ${item.nombre}`
                  : item.esEvento
                    ? item.nombreEvento || item.nombre
                    : item.nombre}
              </Text>
              <Text className="text-sm text-gray-500" numberOfLines={1}>
                {showDepartment && item.torre && item.depto
                  ? `${item.torre} - ${item.depto} · ${tipoLabel}`
                  : tipoLabel}
              </Text>
              {/* DNI for temporal */}
              {item.tipo === "temporal" && item.ci && !ocultarDocumento ? (
                <Text className="text-xs text-gray-500 mt-0.5">
                  {tx`DNI: ${item.ci}`}
                </Text>
              ) : null}
              {/* Permanente info */}
              {item.tipo === "permanente" && (
                <Text className="text-xs text-gray-400 mt-0.5">
                  {tx("Registro permanente ·")}{" "}{textoDeDias(item.diasTrabajo)}{" "}{tx("· Vigencia:")}{" "}{item.fechaDesde}
                  {item.fechaHasta ? ` a ${item.fechaHasta}` : ""}
                </Text>
              )}
              {/* Profesion */}
              {Boolean((item.tipo === "temporal" || item.tipo === "permanente") &&
                item.profesion) && (
                  <Text className="text-xs text-gray-500 mt-0.5">
                    {tx("Profesión:")}{" "}{item.profesion}
                    {item.profesionOtro ? ` (${item.profesionOtro})` : ""}
                  </Text>
                )}
            </View>
          </View>
          {showParkingAction && (
            <Pressable
              accessibilityLabel={tx("Asignar estacionamiento")}
              onPress={onParkingPress} className="p-1.5">
              <Text style={{ fontSize: 16 }}>🅿️</Text>
            </Pressable>
          )}
          <BotonDeOpciones etiqueta={tx("Opciones de esta visita")} onPress={onMenuPress} />
        </View>

        {esHT && showHuespedDetails ? (
          <View className="flex-row flex-wrap items-center gap-2 mt-0.5">
            <MetaChip
              label={`${item.fechaDesde || ""}${item.fechaHasta ? ` a ${item.fechaHasta}` : ""}`}
            />
            <MetaChip label={`👤 ${item.invitados?.length || 0}`} />
            {(item.vehiculos?.length || 0) > 0 && (
              <MetaChip label={`🚗 ${item.vehiculos.length}`} />
            )}
            {Boolean(assignedParking) && <MetaChip label={`🅿️ ${assignedParking}`} />}
          </View>
        ) : (
          <View className="flex-row flex-wrap gap-1.5 mt-2">
            {/*
              Cuántas personas y en qué estado, a simple vista (hueco 37,
              27/10/2026): antes había que abrir la visita para saberlo.
            */}
            <Badge status={item.estado} />
            <View
              className="rounded-full px-2 py-0.5"
              style={{ backgroundColor: theme.colors.borderLight }}
            >
              <Text
                className="text-xs"
                style={{ color: theme.colors.textSecondary }}
              >
                {textoDePersonas(Math.max(1, item.invitados?.length || 0))}
              </Text>
            </View>
            {Boolean(item.aviso) && (
              <View
                className="rounded-full px-2 py-0.5"
                style={{ backgroundColor: theme.colors.borderLight }}
              >
                <Text
                  className="text-xs"
                  style={{ color: theme.colors.textSecondary }}
                >
                  🔔{" "}
                  {item.aviso === "notificar_y_anunciar"
                    ? tx("Notificar y anunciar con llamada")
                    : tx("Solo notificar en app")}
                </Text>
              </View>
            )}
            {item.tieneVehiculo && (
              <View
                className="rounded-full px-2 py-0.5"
                style={{ backgroundColor: theme.colors.borderLight }}
              >
                <Text
                  className="text-xs"
                  style={{ color: theme.colors.textSecondary }}
                >
                  🚗{" "}
                  {item.vehiculos?.length > 0
                    ? item.vehiculos
                        .map((v) => v.placa)
                        .filter(Boolean)
                        .join(", ")
                    : tx("Con vehículo")}
                </Text>
              </View>
            )}
            <View
              className="rounded-full px-2 py-0.5"
              style={{ backgroundColor: theme.colors.borderLight }}
            >
              <Text
                className="text-xs"
                style={{ color: theme.colors.textSecondary }}
              >
                📅 {textoFechaChip(item)}
              </Text>
            </View>
          </View>
        )}

        {/* HT: days-to-checkin message */}
        {Boolean(esHT && diasCheckin) && colorCheckin && (
          <View
            className="mt-2 py-1.5 px-2.5 rounded-full"
            style={{ backgroundColor: colorCheckin.bg }}
          >
            <Text
              className="text-xs font-semibold text-center"
              style={{ color: colorCheckin.color }}
            >
              {diasCheckin}
            </Text>
          </View>
        )}

        {/* HT: timeline dots */}
        {esHT && item.invitados && item.invitados.length > 0 && (
          <View
            className="mt-2 pt-2.5"
            style={{
              borderTopWidth: 1,
              borderTopColor: theme.colors.borderLight,
            }}
          >
            {showHuespedDetails ? (
              <TimelineReservaHuespedes
                invitados={item.invitados.map((guest) => ({
                  ...guest,
                  timeline: guest.timeline
                    ? (Object.fromEntries(
                        Object.entries(guest.timeline).filter(
                          ([, value]) => value !== null,
                        ),
                      ) as Record<string, string | boolean>)
                    : undefined,
                }))}
              />
            ) : (
              <TimelineDotRow item={item} />
            )}
          </View>
        )}

        {Boolean(!esHT && (autorizo || conHoras.length > 0)) && (
          <View
            className="mt-2 pt-2.5"
            style={{
              borderTopWidth: 1,
              borderTopColor: theme.colors.borderLight,
              gap: 4,
            }}
          >
            {autorizo ? (
              <Text
                className="text-xs"
                style={{ color: theme.colors.text, fontWeight: "600" }}
              >
                🛡️ {autorizo}
              </Text>
            ) : null}
            {conHoras.map((inv, i) => (
              <View key={i} className="flex-row flex-wrap items-start gap-1">
                <Text className="text-xs text-gray-500">🕐</Text>
                {inv.horaIngreso ? (
                  <Text className="text-xs text-gray-500">
                    {esPasada(item.fechaHasta || item.fechaDesde)
                      ? "Ingresó"
                      : tx("Ingreso")}{" "}
                    {inv.nombre && (item.invitados?.length || 0) > 1
                      ? `${inv.nombre}: `
                      : ""}
                    {tx("el")}{" "}{inv.fechaIngreso || item.fechaDesde}{" "}{tx("a las")}{" "}
                    {inv.horaIngreso}
                  </Text>
                ) : null}
                {inv.horaSalida ? (
                  <View className="rounded-full bg-amber-100 px-1.5 py-0.5">
                    <Text className="text-xs font-semibold text-amber-800">
                      {tx("· Salida el")}{" "}
                      {inv.fechaSalida || item.fechaHasta || item.fechaDesde}{" "}{tx("a las")}{" "}{inv.horaSalida}
                    </Text>
                  </View>
                ) : null}
              </View>
            ))}
          </View>
        )}

        {/* Footer */}
        <View className="hidden">
          {null}
          <Text className="text-xs text-gray-400">
            👤 {item.invitados?.length || item.personas || 0}
            {(item.vehiculos?.length || 0) > 0
              ? ` · 🚗 ${item.vehiculos.length}`
              : ""}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function MetaChip({ label }: { label: string }) {
  return <Text className="text-xs text-gray-500">{label}</Text>;
}

function TimelineDotRow({ item }: { item: VisitaItem }) {
  const steps = [
    "preregistroEnviado",
    "documentacionCompleta",
    "terminosAceptados",
    "verificacionPasada",
    "trasideEntrada",
    "trasideSalida",
  ];

  return (
    <View className="gap-1.5">
      {item.invitados.slice(0, 3).map((inv, i) => (
        <View key={i} className="flex-row items-center gap-1.5">
          <Text className="text-xs text-gray-500 w-20" numberOfLines={1}>
            {inv.nombre}
          </Text>
          <View className="flex-row items-center flex-1 gap-0">
            {steps.map((step, si) => {
              const t = inv.timeline || {};
              const done =
                step === "verificacionPasada"
                  ? t.verificacionAprobada === true || !!t[step]
                  : !!t[step];
              const isLast = si === steps.length - 1;
              return (
                <View key={step} className="flex-row items-center flex-1">
                  <View
                    className="w-3 h-3 rounded-full"
                    style={{
                      backgroundColor: done
                        ? theme.colors.success
                        : theme.colors.borderStrong,
                    }}
                  />
                  {!isLast && (
                    <View
                      className="flex-1 h-0.5"
                      style={{
                        backgroundColor: done
                          ? theme.colors.success
                          : theme.colors.border,
                      }}
                    />
                  )}
                </View>
              );
            })}
          </View>
        </View>
      ))}
      {item.invitados.length > 3 && (
        <Text className="text-xs text-gray-400">
          {tx`+${item.invitados.length - 3} más`}
        </Text>
      )}
    </View>
  );
}
