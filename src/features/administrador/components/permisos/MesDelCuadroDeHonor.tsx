import { tx } from "@/shared/idioma";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Text, View } from "react-native";
import { SegunLaCarga, Toggle, estadoDe } from "@/shared/components";
import { useUIStore } from "@/stores";
import {
  cuadroHonorCuentaMesEnCurso,
  guardarCuadroHonorMesEnCurso,
} from "@/features/inquilino-lider/services/cuadroHonor.repo";

/**
 * Si el Cuadro de Honor cuenta el mes en curso (hueco 53, 27/10/2026).
 *
 * Al empezar un mes nadie lo ha pagado todavía, y contándolo el cuadro sale
 * vacío hasta que se marcan pagos. Apagado, cuenta solo los meses vencidos.
 * Lo pidió el cliente así: que lo decida la administración de cada edificio.
 */
export function MesDelCuadroDeHonor({ condominioId }: { condominioId: string }) {
  const cliente = useQueryClient();
  const { addToast } = useUIStore();

  const consulta = useQuery({
    queryKey: ["cuadro-honor-mes-en-curso", condominioId],
    queryFn: () => cuadroHonorCuentaMesEnCurso(condominioId),
    enabled: Boolean(condominioId),
  });
  const cuenta = consulta.data;

  const guardar = useMutation({
    mutationFn: (valor: boolean) => guardarCuadroHonorMesEnCurso(condominioId, valor),
    onSuccess: () => {
      addToast(tx("Guardado"), "success");
      cliente.invalidateQueries({ queryKey: ["cuadro-honor-mes-en-curso", condominioId] });
      cliente.invalidateQueries({ queryKey: ["cuadro-honor"] });
    },
    onError: (e: Error) => addToast(e.message, "error"),
  });

  return (
    // Apagado mientras cargaba se leía como «solo meses vencidos» (13/11/2026).
    <SegunLaCarga estado={estadoDe(consulta)} texto={tx("el Cuadro de Honor")} enLinea>
    <View className="gap-2">
      <Toggle
        value={Boolean(cuenta)}
        disabled={cuenta === undefined}
        cargando={guardar.isPending}
        onChange={(valor) => guardar.mutate(valor)}
        labelRight={tx("El Cuadro de Honor cuenta el mes en curso")}
      />
      <Text className="text-xs leading-5 text-gray-500">
        {cuenta
          ? tx("Cuenta también el mes que corre: al empezar el mes saldrá casi vacío hasta que se marquen pagos.")
          : tx("Cuenta solo los meses ya vencidos: quien pagó a tiempo no desaparece al empezar el mes.")}
      </Text>
    </View>
    </SegunLaCarga>
  );
}
