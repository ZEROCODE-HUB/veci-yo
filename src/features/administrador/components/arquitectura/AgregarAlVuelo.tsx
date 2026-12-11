import { tx } from "@/shared/idioma";
import { useState } from "react";
import { View } from "react-native";
import { Button, Input } from "@/shared/components";
import { limpiarNomenclatura, sugerirNomenclatura } from "../../helpers/arquitectura.helpers";

type Props = {
  /** «+ Agregar garita» / «+ Agregar nivel de estacionamiento». */
  textoDelBoton: string;
  etiquetaDelNombre: string;
  ejemploDelNombre: string;
  /** Los niveles llevan un código corto («S1»); las garitas, no. */
  conCodigo?: boolean;
  /** Devuelve el id de lo creado, o `null` si falló (el aviso lo da quien crea). */
  onCrear: (nombre: string, codigo: string) => Promise<string | null>;
  /** Para marcarlo enseguida en la torre. */
  onCreado: (id: string) => void;
};

/**
 * Crear una garita o un nivel sin salir del formulario de la torre
 * (11/12/2026, el cliente: «para no mandar al usuario de una pantalla a otra»).
 * Va dentro de la misma ventana y no en otra encima: dos ventanas apiladas en
 * el celular confunden y fallan. Pide solo lo imprescindible; lo demás se
 * completa luego en su pestaña.
 */
export function AgregarAlVuelo({
  textoDelBoton,
  etiquetaDelNombre,
  ejemploDelNombre,
  conCodigo = false,
  onCrear,
  onCreado,
}: Props) {
  const [abierto, setAbierto] = useState(false);
  const [nombre, setNombre] = useState("");
  const [codigo, setCodigo] = useState("");
  const [codigoTocado, setCodigoTocado] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const codigoFinal = codigoTocado ? codigo : sugerirNomenclatura(nombre);
  const listo = nombre.trim() !== "" && (!conCodigo || codigoFinal !== "");

  const cerrar = () => {
    setAbierto(false);
    setNombre("");
    setCodigo("");
    setCodigoTocado(false);
  };

  const crear = async () => {
    if (!listo || guardando) return;
    setGuardando(true);
    const id = await onCrear(nombre.trim(), codigoFinal);
    setGuardando(false);
    if (!id) return;
    onCreado(id);
    cerrar();
  };

  if (!abierto) {
    return (
      <Button size="sm" variant="secondary" onPress={() => setAbierto(true)}>
        {textoDelBoton}
      </Button>
    );
  }

  return (
    <View className="gap-3 rounded-xl bg-gray-50 p-3">
      <Input
        label={etiquetaDelNombre}
        value={nombre}
        onChangeText={setNombre}
        placeholder={ejemploDelNombre}
      />
      {conCodigo ? (
        <Input
          label={tx("Código corto *")}
          explicacion={tx("Va delante de cada estacionamiento del nivel: S1-01, S1-V01.")}
          value={codigoFinal}
          onChangeText={(texto) => {
            setCodigoTocado(true);
            setCodigo(limpiarNomenclatura(texto));
          }}
          placeholder={tx("Ej: S1")}
        />
      ) : null}
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button size="sm" variant="secondary" fullWidth onPress={cerrar}>
            {tx("Cancelar")}
          </Button>
        </View>
        <View className="flex-1">
          <Button size="sm" fullWidth disabled={!listo} loading={guardando} onPress={() => void crear()}>
            {tx("Agregar")}
          </Button>
        </View>
      </View>
    </View>
  );
}
