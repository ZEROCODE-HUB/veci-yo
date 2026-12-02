import { tx } from "@/shared/idioma";
import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Cargando, Button } from "@/shared/components";
import type { PersonalDePorteria } from "../../services/personalDePorteria.repo";
import {
  etiquetaDelPersonal,
  resumenDelHorario,
  textoDeProximaEntrada,
} from "../../helpers/turnoDelPersonal";

export interface OpcionDeVivienda {
  unidadId: string;
  etiqueta: string;
}

interface Props {
  viviendas: OpcionDeVivienda[];
  viviendaId: string;
  onVivienda: (unidadId: string) => void;
  personal: PersonalDePorteria[];
  cargandoPersonal: boolean;
  /** `porteria:<membresiaId>` o `administracion`. */
  elegido: string;
  onElegir: (clave: string) => void;
  onStartChat: () => void;
  abriendo: boolean;
}

/**
 * «¿Con quién quieres hablar?» para un vecino (17/11/2026, pedido aprobado
 * por el cliente). Antes era un desplegable con «Seguridad» y
 * «Administración». Ahora la portería sale persona a persona, con su cargo
 * delante --«Conserje · Federico Valverde»--, y solo se puede elegir a quien
 * está de turno; los demás salen en gris con su horario.
 *
 * Quién está de turno lo dice la base con el reloj del edificio. Sin horario
 * cargado cuenta como de turno, para no dejar a nadie sin poder escribir.
 *
 * Desde el 18/11/2026 cada persona tiene su propio chat, así que también se
 * puede elegir a quien no está de turno (el cliente: «si uno termina el turno
 * se perdería el mensaje.. no es mejor que sea separado?»). Sale en gris, y al
 * elegirla se avisa de cuándo vuelve, por si es urgente.
 */
export function ElegirAQuienEscribir({
  viviendas,
  viviendaId,
  onVivienda,
  personal,
  cargandoPersonal,
  elegido,
  onElegir,
  onStartChat,
  abriendo,
}: Props) {
  const fueraDeTurno = personal.find(
    (p) => !p.deTurno && elegido === `porteria:${p.membresiaId}`,
  );
  return (
    <ScrollView className="flex-1 bg-gray-50" contentContainerClassName="p-4 gap-4">
      <Text className="text-base font-semibold text-gray-900">{tx("¿Con quién quieres hablar?")}</Text>

      {viviendas.length > 1 ? (
        <View className="gap-2">
          <Text className="text-sm text-gray-600">{tx("Desde tu vivienda")}</Text>
          <View className="flex-row flex-wrap gap-2">
            {viviendas.map((v) => {
              const activa = v.unidadId === viviendaId;
              return (
                <Pressable
                  key={v.unidadId}
                  accessibilityRole="radio"
                  aria-checked={activa}
                  accessibilityState={{ checked: activa }}
                  onPress={() => onVivienda(v.unidadId)}
                  className={`rounded-full border px-3 py-1.5 ${activa ? "border-primary bg-primary-light" : "border-gray-200 bg-white"}`}
                >
                  <Text className="text-sm text-gray-900">{v.etiqueta}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View className="gap-2">
        <Text className="text-sm font-semibold text-gray-700">{tx("Portería")}</Text>
        {cargandoPersonal ? (
          <Cargando texto={tx("quién está de turno")} variante="enLinea" />
        ) : personal.length === 0 ? (
          <Text className="text-sm text-gray-500">
            {tx("Nadie de la portería tiene el chat habilitado. Puedes escribir a la Administración.")}
          </Text>
        ) : (
          personal.map((p) => (
            <FilaDelPersonal
              key={p.membresiaId}
              persona={p}
              elegida={elegido === `porteria:${p.membresiaId}`}
              onPress={() => onElegir(`porteria:${p.membresiaId}`)}
            />
          ))
        )}
      </View>

      {fueraDeTurno ? (
        <View className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <Text className="text-sm text-amber-800">
            {avisoFueraDeTurno(fueraDeTurno)}
          </Text>
        </View>
      ) : null}

      <View className="gap-2">
        <Text className="text-sm font-semibold text-gray-700">{tx("Oficina")}</Text>
        <Opcion
          titulo="Administración"
          elegida={elegido === "administracion"}
          onPress={() => onElegir("administracion")}
        />
      </View>

      <Text className="text-xs leading-4 text-gray-500">
        {tx("Cada persona de la portería tiene su propio chat contigo. La administración también puede leerlo, para que ningún mensaje se quede sin respuesta.")}
      </Text>

      <View className="mt-2">
        <Button
          variant="primary"
          fullWidth
          onPress={onStartChat}
          disabled={!elegido || !viviendaId || abriendo}
        >
          {abriendo ? tx("Abriendo...") : tx("Iniciar conversación")}
        </Button>
      </View>
    </ScrollView>
  );
}

function FilaDelPersonal({
  persona,
  elegida,
  onPress,
}: {
  persona: PersonalDePorteria;
  elegida: boolean;
  onPress: () => void;
}) {
  const horario = { turnos: persona.turnos, ajustes: persona.ajustes };
  const detalle = persona.deTurno
    ? tx("De turno ahora")
    : [textoDeProximaEntrada(horario, persona.ahoraLocal), resumenDelHorario(persona.turnos)]
        .filter(Boolean)
        .join(" · ") || tx("Fuera de turno");

  return (
    <Opcion
      titulo={etiquetaDelPersonal(persona.cargoEtiqueta, persona.nombre)}
      detalle={detalle}
      elegida={elegida}
      atenuada={!persona.deTurno}
      onPress={onPress}
    />
  );
}

function Opcion({
  titulo,
  detalle,
  elegida,
  atenuada = false,
  onPress,
}: {
  titulo: string;
  detalle?: string;
  elegida: boolean;
  /** Fuera de turno: en gris, pero se puede elegir (18/11/2026). */
  atenuada?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={detalle ? `${titulo}. ${detalle}` : titulo}
      aria-checked={elegida}
      accessibilityState={{ checked: elegida }}
      onPress={onPress}
      className={`flex-row items-center gap-3 rounded-xl border p-3 ${
        elegida
          ? "border-primary bg-primary-light"
          : atenuada
            ? "border-gray-100 bg-gray-100"
            : "border-gray-200 bg-white"
      }`}
    >
      <View
        className={`h-5 w-5 items-center justify-center rounded-full border-2 ${
          elegida ? "border-primary" : "border-gray-300"
        }`}
      >
        {elegida ? <View className="h-2.5 w-2.5 rounded-full bg-primary" /> : null}
      </View>
      <View className="flex-1">
        <Text
          className={`text-sm font-semibold ${atenuada ? "text-gray-500" : "text-gray-900"}`}
        >
          {titulo}
        </Text>
        {detalle ? (
          <Text className={`text-xs ${atenuada ? "text-gray-500" : "text-green-700"}`}>
            {detalle}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** «Federico Valverde no está de turno: entra mañana 7:00. …» */
function avisoFueraDeTurno(persona: PersonalDePorteria): string {
  const entrada = textoDeProximaEntrada(
    { turnos: persona.turnos, ajustes: persona.ajustes },
    persona.ahoraLocal,
  );
  const cuando = entrada ? `: ${entrada.charAt(0).toLowerCase()}${entrada.slice(1)}` : "";
  return tx`${persona.nombre} no está de turno${cuando}. Le llegará tu mensaje y te contestará cuando vuelva. Si es urgente, elige a quien está de turno ahora.`;
}
