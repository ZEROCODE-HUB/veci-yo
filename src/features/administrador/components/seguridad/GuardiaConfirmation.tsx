import { tx } from "@/shared/idioma";
import { Button } from "@/shared/components";
import { PageHeader, useRellenoParaElFlotante } from "@/shared/layouts";
import { ScrollView, Text, View } from "react-native";
import type { GuardiaFormValues } from "../../types";
import { formatRangoHoras } from "@/shared/utils";

export function GuardiaConfirmation({
  form,
  onBack,
  onConfirm,
  guardando = false,
}: {
  form: GuardiaFormValues;
  onBack: () => void;
  onConfirm: () => void;
  /** Mientras se guarda: el botón gira y no deja confirmar dos veces. */
  guardando?: boolean;
}) {
  const relleno = useRellenoParaElFlotante();
  return (
    <View className="flex-1 bg-bg-app">
      <PageHeader title={tx("Confirmar edición")} onBack={onBack} />
      <ScrollView contentContainerStyle={{ paddingBottom: relleno }} className="flex-1" contentContainerClassName="p-4 gap-4">
        <Text className="text-sm text-gray-500">
          {tx("Revisa los datos del guardia antes de confirmar")}
        </Text>
        <View className="rounded-2xl bg-white p-4 gap-3 border border-primary">
          <Text className="text-lg font-bold text-gray-900">{form.nombre}</Text>
          <Text className="text-sm text-gray-500">{form.correo}</Text>
          <Text className="text-sm text-gray-500">
            {tx`Cédula: ${form.cedula || tx("No registrada")}`}
          </Text>
          <Text className="text-sm text-gray-500">
            {tx`Garita: ${form.garita || tx("No asignada")}`}
          </Text>
          <Text className="text-sm font-semibold text-gray-800">{tx("Turnos")}</Text>
          {form.turnos.map((turno, index) => (
            <Text key={index} className="text-sm text-gray-500">
              {turno.dia || tx("Día no definido")} ·{" "}
              {formatRangoHoras(turno.horaInicio, turno.horaFin) ||
                tx("Hora no definida")}
            </Text>
          ))}
          <Text className="text-sm text-gray-500">
            {tx`Chat: ${form.permisoChat ? tx("Permitido") : tx("No permitido")} · Llamadas: ${form.permisoLlamadas ? tx("Permitidas") : tx("No permitidas")}`}
          </Text>
        </View>
        <Button fullWidth onPress={onConfirm} loading={guardando}>
          {tx("Aceptar y guardar")}
        </Button>
      </ScrollView>
    </View>
  );
}
