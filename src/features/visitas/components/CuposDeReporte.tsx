import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { View } from "react-native";
import { Button } from "@/shared/components";
import { useCuposDeReporte } from "../hooks/useCuposDeReporte";
import type { CupoDeReporte } from "../services/visitas.repo";
import { BarraDeVerificaciones } from "./VerificacionesConsumo";
import { ComprarExtraModal } from "./ComprarExtraModal";
import { precioDelPaquete } from "../helpers/precioDelPaquete";

/**
 * Las TRA y las SIRE que le quedan a la vivienda este mes, los extra
 * comprados y la compra de más (01/12/2026). Los extra no vencen y se usan
 * solo cuando se acaba el cupo del mes.
 */
export function CuposDeReporte({ unidadId }: { unidadId: string }) {
  const { cupos, comprar, comprando } = useCuposDeReporte(unidadId);
  const [porComprar, setPorComprar] = useState<CupoDeReporte | null>(null);
  const nombreDe = (c: CupoDeReporte) => c.tipo.toUpperCase();

  return (
    <View>
      {cupos.map((c) => {
        const nombre = nombreDe(c);
        return (
          <View key={c.tipo} className="mt-2.5 border-t border-gray-200 pt-2.5">
            <BarraDeVerificaciones
              label={tx`${nombre} disponibles este mes`}
              disponibles={Math.max(0, c.incluidos - c.usados)}
              total={c.incluidos}
              usados={c.usados}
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

      <ComprarExtraModal
        visible={Boolean(porComprar)}
        titulo={porComprar ? tx`Comprar ${nombreDe(porComprar)} extra` : ""}
        descripcion={porComprar ? tx`${porComprar.paquete} ${nombreDe(porComprar)} extra` : ""}
        precio={precioDelPaquete(porComprar)}
        procesando={comprando !== null}
        onClose={() => setPorComprar(null)}
        onPagar={() => {
          if (!porComprar) return;
          void comprar(porComprar.tipo).then(() => setPorComprar(null), () => undefined);
        }}
      />
    </View>
  );
}
