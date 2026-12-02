import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { View, Text } from "react-native";
import { useParametrosDeLaBase } from "@/shared/hooks";
import { Button, Modal, SegunLaCarga, type EstadoDeLaCarga } from "@/shared/components";

interface Verificaciones {
  incluidas?: number;
  suscritasUsadas?: number;
  suplementarias?: number;
}

interface VerificacionesConsumoProps {
  verificaciones: Verificaciones | null;
  /** Si el consumo todavía no ha llegado o no se pudo leer. */
  estado?: EstadoDeLaCarga;
  suscripcionActiva?: boolean;
  /**
   * Compra un paquete. Sin esto la barra decía cuántas quedaban y no había
   * forma de conseguir más: la tabla y el precio estaban, y el botón no.
   */
  onComprarPaquete?: (cantidad: number) => void;
  comprando?: boolean;
}

export function BarraDeVerificaciones({
  label,
  disponibles,
  total,
}: {
  label: string;
  disponibles: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((disponibles / total) * 100) : 0;

  return (
    <View className="mb-2.5">
      <View className="flex-row justify-between mb-1">
        <Text className="text-xs text-gray-900 flex-1" numberOfLines={2}>
          {label}
        </Text>
        <Text className="text-xs font-semibold text-gray-500 ml-2 shrink-0 text-right">
          {tx`${disponibles} disponibles`}
        </Text>
      </View>
      <View className="h-2 rounded-full bg-gray-200 overflow-hidden">
        <View
          className="h-full rounded-full bg-primary"
          style={{ width: `${pct}%` }}
        />
      </View>
    </View>
  );
}

export function VerificacionesConsumo({
  verificaciones,
  estado,
  suscripcionActiva = false,
  onComprarPaquete,
  comprando = false,
}: VerificacionesConsumoProps) {
  const parametros = useParametrosDeLaBase();
  const [porComprar, setPorComprar] = useState(false);

  if (!verificaciones) {
    return (
      <View className="mt-2.5 pt-2.5 border-t border-gray-200">
        <SegunLaCarga
          estado={estado ?? { cargando: false }}
          texto={tx("las verificaciones")}
          forma="lineas"
          cuantos={2}
          enLinea
        >
          <Text className="text-xs text-gray-400">
            {tx("Sin información de verificaciones para esta propiedad.")}
          </Text>
        </SegunLaCarga>
      </View>
    );
  }

  /*
    Las incluidas vienen de la base (`consumo_verificaciones.incluidas`). Antes
    se suponían 20 si no llegaban: sin el dato no se inventa el número, y la
    barra del paquete base no sale.
  */
  const incluidas = verificaciones.incluidas;
  const usadas = verificaciones.suscritasUsadas ?? 0;
  const baseDisponibles =
    incluidas === undefined ? null : Math.max(0, incluidas - usadas);
  const adicional = verificaciones.suplementarias ?? 0;
  const tamano = parametros.listo ? parametros.numero("verificaciones_paquete_tamano") : 0;

  return (
    <View className="mt-2.5 pt-2.5 border-t border-gray-200">
      {!suscripcionActiva && (
        <Text className="text-2xs text-gray-400 mb-2">
          {tx("Sin suscripción activa")}
        </Text>
      )}
      {incluidas !== undefined && baseDisponibles !== null && (
        <BarraDeVerificaciones
          label={tx("Verificaciones disponibles este mes")}
          disponibles={baseDisponibles}
          total={incluidas}
        />
      )}
      {adicional > 0 && (
        <BarraDeVerificaciones
          label={tx("Verificaciones extra (no vencen)")}
          disponibles={adicional}
          total={Math.max(adicional, 1)}
        />
      )}

      {/*
          Se ofrece siempre (01/12/2026): el cupo se renueva el día 1 y los
          extra no vencen, así que comprar antes de quedarse sin ninguna no
          pierde nada. De cuántas es el paquete lo dice
          `verificaciones_paquete_tamano`.
      */}
      {onComprarPaquete && suscripcionActiva && tamano > 0 ? (
        <Button variant="secondary" size="sm" loading={comprando} onPress={() => setPorComprar(true)}>
          {tx`Comprar ${tamano} verificaciones extra`}
        </Button>
      ) : null}

      <Modal visible={porComprar} onClose={() => setPorComprar(false)} title={tx("Comprar verificaciones extra")}>
        <View className="gap-3">
          <Text className="text-sm text-gray-900">{tx`Paquete de ${tamano} verificaciones de antecedentes.`}</Text>
          <Text className="text-sm text-gray-500">
            {tx("No vencen: se usan solo cuando se acaban las de tu mes, y las que sobren quedan para los siguientes.")}
          </Text>
          <Button
            fullWidth
            onPress={() => {
              onComprarPaquete?.(tamano);
              setPorComprar(false);
            }}
          >
            {tx("Comprar")}
          </Button>
          <Button variant="secondary" fullWidth onPress={() => setPorComprar(false)}>
            {tx("Cancelar")}
          </Button>
        </View>
      </Modal>
    </View>
  );
}
