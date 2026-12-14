import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { Button, Modal } from "@/shared/components";
import { usePagoSimulado } from "@/shared/hooks";
import { formatMoney } from "@/shared/utils";

/**
 * Confirmar la compra de un paquete extra: verificaciones, TRA o SIRE
 * (03/12/2026). Mientras no haya pasarela, el pago es de pruebas y se dice;
 * la base es la que lo decide y la que pone cuántos trae el paquete.
 */
export function ComprarExtraModal({
  visible,
  titulo,
  descripcion,
  precio,
  dias,
  procesando,
  onPagar,
  onClose,
}: {
  visible: boolean;
  titulo: string;
  /** Qué se compra, en una frase: «10 verificaciones de antecedentes». */
  descripcion: string;
  precio: { monto: number; moneda: string } | null;
  /** Cuántos días duran desde la compra (`verificaciones_paquete_dias`); 0 si todavía no se sabe. */
  dias: number;
  procesando: boolean;
  onPagar: () => void;
  onClose: () => void;
}) {
  const { pagoSimulado } = usePagoSimulado();

  return (
    <Modal visible={visible} onClose={() => !procesando && onClose()} title={titulo}>
      <View className="gap-3">
        <View className="items-center py-2" style={{ borderBottomWidth: 1, borderBottomColor: theme.colors.borderLight }}>
          <Text className="text-base font-semibold text-gray-900 text-center">{descripcion}</Text>
          <Text className="text-xl font-bold text-gray-900 text-center mt-1">
            {precio ? formatMoney(precio.monto, precio.moneda) : "—"}
          </Text>
        </View>
        <Text className="text-sm text-gray-500" style={{ lineHeight: 20 }}>
          {dias > 0
            ? tx`Duran ${dias} días desde hoy. Se usan solo cuando se acaban las de tu mes.`
            : tx("Se usan solo cuando se acaban las de tu mes.")}
        </Text>
        {pagoSimulado ? (
          <>
            <View className="rounded-xl p-3" style={{ backgroundColor: theme.colors.warningSoft }}>
              <Text className="text-xs" style={{ color: theme.colors.badgeAmberText, lineHeight: 18 }}>
                {tx("Modo de pruebas: todavía no hay pasarela de pago. No se cobra nada y el cupo sube al instante.")}
              </Text>
            </View>
            <Button fullWidth loading={procesando} onPress={onPagar}>
              {procesando ? tx("Comprando…") : tx("Pagar (modo de pruebas)")}
            </Button>
          </>
        ) : (
          <Text className="text-sm text-gray-500" style={{ lineHeight: 20 }}>
            {tx("La compra de extras con pago real todavía no está disponible.")}
          </Text>
        )}
        <Button variant="secondary" fullWidth disabled={procesando} onPress={onClose}>
          {tx("Cancelar")}
        </Button>
      </View>
    </Modal>
  );
}
