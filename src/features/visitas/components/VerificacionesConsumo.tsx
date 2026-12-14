import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { View, Text } from "react-native";
import { useParametrosDeLaBase } from "@/shared/hooks";
import { formatDateIso } from "@/shared/utils";
import { Button, SegunLaCarga, type EstadoDeLaCarga } from "@/shared/components";
import { ComprarExtraModal } from "./ComprarExtraModal";
import type { ConsumoDeVerificaciones } from "../helpers/verificacionesQueQuedan";

interface VerificacionesConsumoProps {
  verificaciones: ConsumoDeVerificaciones | null;
  /** Si el consumo todavía no ha llegado o no se pudo leer. */
  estado?: EstadoDeLaCarga;
  suscripcionActiva?: boolean;
  /**
   * Compra un paquete. Sin esto la barra decía cuántas quedaban y no había
   * forma de conseguir más: la tabla y el precio estaban, y el botón no.
   */
  onComprarPaquete?: (cantidad: number) => Promise<unknown>;
  comprando?: boolean;
  /** Lo que cuesta el paquete entero; nulo si la base no lo dice. */
  precioDelPaquete?: { monto: number; moneda: string } | null;
}

function BarraDeVerificaciones({
  label,
  disponibles,
  total,
  usados,
}: {
  label: string;
  disponibles: number;
  total: number;
  /** Los gastados este mes; sin él no se dice. */
  usados?: number;
}) {
  const pct = total > 0 ? Math.round((disponibles / total) * 100) : 0;

  return (
    <View className="mb-2.5">
      <View className="flex-row justify-between mb-1">
        <Text className="text-xs text-gray-900 flex-1" numberOfLines={2}>
          {label}
        </Text>
        <Text className="text-xs font-semibold text-gray-500 ml-2 shrink-0 text-right">
          {tx`Te quedan ${disponibles} de ${total}`}
        </Text>
      </View>
      <View className="h-2 rounded-full bg-gray-200 overflow-hidden">
        <View
          className="h-full rounded-full bg-primary"
          style={{ width: `${pct}%` }}
        />
      </View>
      {usados !== undefined ? (
        <Text className="text-2xs text-gray-500 mt-1">{tx`Usaste ${usados} este mes`}</Text>
      ) : null}
    </View>
  );
}

export function VerificacionesConsumo({
  verificaciones,
  estado,
  suscripcionActiva = false,
  onComprarPaquete,
  comprando = false,
  precioDelPaquete = null,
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
          usados={usadas}
        />
      )}
      {adicional > 0 && (
        <BarraDeVerificaciones
          label={
            verificaciones.venceEn
              ? tx`Verificaciones extra (vencen el ${formatDateIso(verificaciones.venceEn)})`
              : tx("Verificaciones extra")
          }
          disponibles={adicional}
          total={Math.max(adicional, 1)}
        />
      )}

      {/*
          Se ofrece siempre (01/12/2026): el cupo se renueva el día 1 y los
          extra duran `verificaciones_paquete_dias` (90) desde que se compran
          (14/12/2026). De cuántas es el paquete lo dice
          `verificaciones_paquete_tamano`.
      */}
      {onComprarPaquete && suscripcionActiva && tamano > 0 ? (
        <Button variant="secondary" size="sm" loading={comprando} onPress={() => setPorComprar(true)}>
          {tx`Comprar ${tamano} verificaciones extra`}
        </Button>
      ) : null}

      <ComprarExtraModal
        visible={porComprar}
        titulo={tx("Comprar verificaciones extra")}
        descripcion={tx`${tamano} verificaciones de antecedentes`}
        precio={precioDelPaquete}
        dias={parametros.listo ? parametros.numero("verificaciones_paquete_dias") : 0}
        procesando={comprando}
        onClose={() => setPorComprar(false)}
        onPagar={() => {
          void onComprarPaquete?.(tamano).then(() => setPorComprar(false), () => undefined);
        }}
      />
    </View>
  );
}
