import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { Button, Checkbox } from "@/shared/components";

export interface OpcionDeEnlace {
  id: string;
  etiqueta: string;
}

type Props = {
  /** La pregunta: «¿Qué torres atiende?». */
  titulo: string;
  /** Una línea que explica qué pasa al marcar. */
  ayuda?: string;
  opciones: OpcionDeEnlace[];
  valor: string[];
  onChange: (ids: string[]) => void;
  /** Lo que se dice cuando todavía no hay nada que marcar. */
  vacio: string;
  /** Un atajo a crear lo que falta, si quien llama sabe adónde llevarlo. */
  textoDeCrear?: string;
  onCrear?: () => void;
  /** Algo al final, siempre visible: «+ Agregar garita» (11/12/2026). */
  pie?: ReactNode;
};

/**
 * Las casillas de un enlace muchos-a-muchos (10/12/2026): «¿Qué torres usan
 * este nivel?», «¿Qué garitas la atienden?». Un solo componente para los seis
 * sitios donde se enlaza, para que se vean y se comporten igual.
 */
export function CasillasDeEnlace({
  titulo,
  ayuda,
  opciones,
  valor,
  onChange,
  vacio,
  textoDeCrear,
  onCrear,
  pie,
}: Props) {
  const alternar = (id: string, marcada: boolean) =>
    onChange(marcada ? [...new Set([...valor, id])] : valor.filter((v) => v !== id));

  return (
    <View className="gap-2 rounded-xl border border-gray-200 p-3">
      <Text className="text-sm font-bold text-gray-900">{titulo}</Text>
      {ayuda ? <Text className="text-xs text-gray-500">{ayuda}</Text> : null}
      {opciones.length === 0 ? (
        <View className="gap-2">
          <Text className="text-sm text-gray-500">{vacio}</Text>
          {onCrear && textoDeCrear ? (
            <Button size="sm" variant="secondary" onPress={onCrear}>
              {textoDeCrear}
            </Button>
          ) : null}
        </View>
      ) : (
        opciones.map((opcion) => (
          <Checkbox
            key={opcion.id}
            checked={valor.includes(opcion.id)}
            onChange={(marcada) => alternar(opcion.id, marcada)}
            label={opcion.etiqueta}
            nombreAccesible={`${titulo} ${opcion.etiqueta}`}
          />
        ))
      )}
      {pie}
    </View>
  );
}
