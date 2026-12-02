import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { Button, Modal } from "@/shared/components";
import { formatMoney } from "@/shared/utils";
import { useCuposDeReporte } from "../hooks/useCuposDeReporte";
import type { CupoDeReporte } from "../services/visitas.repo";
import { BarraDeVerificaciones } from "./VerificacionesConsumo";

/**
 * Las TRA y las SIRE que le quedan a la vivienda este mes, los extra
 * comprados y la compra de más (01/12/2026). Los extra no vencen y se usan
 * solo cuando se acaba el cupo del mes.
 */
export function CuposDeReporte({ unidadId }: { unidadId: string }) {
  const { cupos, comprar, comprando } = useCuposDeReporte(unidadId);
  const [porComprar, setPorComprar] = useState<CupoDeReporte | null>(null);

  return (
    <View>
      {cupos.map((c) => {
        const nombre = c.tipo.toUpperCase();
        return (
          <View key={c.tipo} className="mt-2.5 border-t border-gray-200 pt-2.5">
            <BarraDeVerificaciones
              label={tx`${nombre} disponibles este mes`}
              disponibles={Math.max(0, c.incluidos - c.usados)}
              total={c.incluidos}
            />
            {c.extras > 0 ? (
              <BarraDeVerificaciones
                label={tx`${nombre} extra (no vencen)`}
                disponibles={c.extras}
                total={c.extras}
              />
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              loading={comprando === c.tipo}
              onPress={() => setPorComprar(c)}
            >
              {tx`Comprar ${c.paquete} ${nombre} extra`}
            </Button>
          </View>
        );
      })}

      <Modal
        visible={Boolean(porComprar)}
        onClose={() => setPorComprar(null)}
        title={porComprar ? tx`Comprar ${porComprar.tipo.toUpperCase()} extra` : ""}
      >
        {porComprar ? (
          <View className="gap-3">
            <Text className="text-sm text-gray-900">
              {tx`Paquete de ${porComprar.paquete} ${porComprar.tipo.toUpperCase()}${
                porComprar.precio !== null && porComprar.moneda
                  ? ` por ${formatMoney(porComprar.precio, porComprar.moneda)}`
                  : ""
              }.`}
            </Text>
            <Text className="text-sm text-gray-500">
              {tx("No vencen: se usan solo cuando se acaban las de tu mes, y las que sobren quedan para los siguientes.")}
            </Text>
            <Button
              fullWidth
              onPress={() => {
                comprar(porComprar.tipo);
                setPorComprar(null);
              }}
            >
              {tx("Comprar")}
            </Button>
            <Button variant="secondary" fullWidth onPress={() => setPorComprar(null)}>
              {tx("Cancelar")}
            </Button>
          </View>
        ) : null}
      </Modal>
    </View>
  );
}
