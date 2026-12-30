import { tx } from "@/shared/idioma";
import { View } from "react-native";
import { Button } from "@/shared/components";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils";
import { usePaseWallet } from "../../hooks/usePaseWallet";
import type { TipoDeWallet } from "../../services/paseWallet.repo";

/**
 * Guardar el QR de la estancia en el Wallet del teléfono (30/12/2026). Sin
 * credenciales de Google o Apple, no se enseña nada.
 */
export function BotonesDeWallet({ unidadId }: { unidadId: string }) {
  const { addToast } = useUIStore();
  const { tipos, guardar, guardando } = usePaseWallet(unidadId);
  if (!tipos.length) return null;

  const pulsar = (tipo: TipoDeWallet) => {
    guardar(tipo).catch((e: unknown) => addToast(mensajeDeError(e, tx("No se pudo preparar el pase")), "error"));
  };

  return (
    <View className="w-full gap-2">
      {tipos.map((tipo) => (
        <Button
          key={tipo}
          fullWidth
          loading={guardando === tipo}
          disabled={guardando !== null}
          onPress={() => pulsar(tipo)}
        >
          {tipo === "google" ? tx("Agregar a Google Wallet") : tx("Agregar a Apple Wallet")}
        </Button>
      ))}
    </View>
  );
}
