import { tx } from "@/shared/idioma";
import { Controller, type Control } from "react-hook-form";
import { View } from "react-native";
import { Input } from "@/shared/components";
import type { TowerFormValues } from "../../types";

/*
  Todos opcionales (pedido del cliente, 29/10/2026: lo obligatorio con «*», lo
  demás con «(opcional)»). «Departamentos por torre» y «Penthouse» solo se
  muestran en la tarjeta.

  Desde el 10/12/2026 ya no se teclean los sótanos, las cocheras ni las
  entradas: eran cifras que no tenían por qué coincidir con lo creado. Las
  tarjetas cuentan los niveles, estacionamientos y garitas que de verdad
  existen, y se enlazan con las casillas del formulario.
*/
/** Los campos de texto del formulario (no las casillas de enlace). */
type CampoDeTexto = {
  [K in keyof TowerFormValues]: TowerFormValues[K] extends string ? K : never;
}[keyof TowerFormValues];

const towerFields: Array<[CampoDeTexto, string]> = [
  ["pisos", "Pisos (opcional)"],
  ["depto", tx("Departamentos por torre (opcional)")],
  ["penthouse", "Penthouse (opcional)"],
  ["almacenPrivados", "Almacenes privados (opcional)"],
];

export function TorreFieldGrid({ control }: { control: Control<TowerFormValues> }) {
  const campos = towerFields;
  return (
    <View className="gap-3">
      {Array.from({ length: Math.ceil(campos.length / 2) }).map(
        (_, row) => (
          <View key={row} className="flex-row gap-3">
            {campos
              .slice(row * 2, row * 2 + 2)
              .map(([name, label]) => (
                <View key={name} className="flex-1">
                  <Controller
                    control={control}
                    name={name}
                    render={({ field, fieldState }) => (
                      <Input
                        label={label}
                        value={field.value}
                        onChangeText={field.onChange}
                        onBlur={field.onBlur}
                        placeholder="0"
                        soloCifras
                        error={fieldState.error?.message}
                      />
                    )}
                  />
                </View>
              ))}
          </View>
        ),
      )}
      <Controller
        control={control}
        name="ubicacionParkingVisitas"
        render={({ field, fieldState }) => (
          <Input
            label={tx("Ubicación estacionamientos de visita (opcional)")}
            value={field.value}
            onChangeText={field.onChange}
            placeholder={tx("Ej: Sotano -2")}
          error={fieldState.error?.message}
          />
        )}
      />
    </View>
  );
}
