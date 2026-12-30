import { useMutation, useQuery } from "@tanstack/react-query";
import { Platform } from "react-native";
import { abrirPaseDeWallet, navegadorDelDispositivo } from "../components/qr/abrirPaseDeWallet";
import { walletsParaEsteDispositivo } from "../helpers/walletDelDispositivo";
import { enlaceDelPase, type TipoDeWallet, walletsDisponibles } from "../services/paseWallet.repo";

/** Los botones de Wallet del QR de la estancia y lo que hace cada uno. */
export function usePaseWallet(unidadId: string) {
  const disponibles = useQuery({
    queryKey: ["huesped", "wallet"],
    queryFn: walletsDisponibles,
    staleTime: Infinity,
  });

  const guardar = useMutation({
    mutationFn: async (tipo: TipoDeWallet) => abrirPaseDeWallet(await enlaceDelPase(tipo, unidadId)),
  });

  return {
    tipos: disponibles.data
      ? walletsParaEsteDispositivo(Platform.OS, navegadorDelDispositivo(), disponibles.data)
      : [],
    guardar: guardar.mutateAsync,
    guardando: guardar.isPending ? guardar.variables : null,
  };
}
