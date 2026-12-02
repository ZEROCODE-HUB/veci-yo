import { tx } from "@/shared/idioma";
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { EtiquetaDelCampo } from "./EtiquetaDelCampo";
import { paisPorDefecto, paisPorCodigo } from "@/shared/constants";
import { Bandera } from "./Bandera";
import { SelectorDePais } from "./SelectorDePais";
import { medirAncla, type Ancla } from "./DesplegablePegado";

interface Props {
  label?: string;
  /** ISO 3166-1 alfa-2 --`CO`--, que es lo que se guarda en la base. */
  value: string;
  onChange: (codigo: string) => void;
  error?: string;
  ayuda?: string;
  /** Qué poner cuando todavía no hay ninguno elegido. */
  placeholder?: string;
  /** Si se da, solo se ofrecen estos países (el de un edificio: donde opera Veciyo). */
  codigos?: string[];
}

/**
 * El país, elegido de una lista.
 *
 * Era un campo de texto libre hasta el 05/10/2026, y lo que se guardaba eran
 * **las dos primeras letras de lo que se escribiera**:
 * `valores.pais.slice(0, 2).toUpperCase()`. O sea que escribir «Estados
 * Unidos» guardaba `ES`, que es España, y «Panamá» guardaba `PA`, que por
 * casualidad sí es Panamá.
 *
 * No es cosmético. De `condominio.pais` dependen el tipo de documento que se
 * pide en la puerta, la etiqueta del identificador fiscal --RUC en Perú, NIT
 * en Colombia-- y el formato de los reportes al ministerio. Un código
 * inventado se arrastra a todo eso.
 *
 * La lista va empaquetada, no se pide a una API: son los países del mundo
 * (`scripts/generar-paises.mjs`), que cambian una vez por década, y pedirlos
 * por red dejaría el campo inservible sin conexión. Las banderas, por lo
 * mismo: ver `Bandera`. Quien monta el campo puede limitarlo con `codigos`.
 */
export function CampoPais({
  label,
  value,
  onChange,
  error,
  ayuda,
  placeholder = tx("Elige el país"),
  codigos,
}: Props) {
  const [abierto, setAbierto] = useState(false);
  // La lista de países, pegada al campo (25/11/2026).
  const campo = useRef<View>(null);
  const [ancla, setAncla] = useState<Ancla | null>(null);
  const abrir = () =>
    medirAncla(campo, (medida) => {
      setAncla(medida ?? { x: 16, y: 120, ancho: 320, alto: 0 });
      setAbierto(true);
    });
  const elegido = paisPorCodigo(value);

  return (
    <View className="w-full">
      {Boolean(label) && (
        <EtiquetaDelCampo label={label ?? ""} />
      )}

      <Pressable
        ref={campo}
        onPress={abrir}
        accessibilityRole="button"
        accessibilityLabel={tx`País: ${elegido?.nombre ?? tx("sin elegir")}`}
        className={`flex-row items-center gap-2 rounded-xl border bg-white px-3 py-3 active:opacity-70 ${
          error ? "border-red-400" : "border-gray-200"
        }`}
      >
        {elegido ? (
          <>
            <Bandera codigo={elegido.codigo} ancho={22} />
            <Text className="flex-1 text-sm text-gray-900">{elegido.nombre}</Text>
          </>
        ) : (
          <Text className="flex-1 text-sm text-gray-400">{placeholder}</Text>
        )}
        <Text className="text-xs text-gray-400">▾</Text>
      </Pressable>

      {Boolean(error) && <Text className="text-xs text-red-500 mt-1">{error}</Text>}
      {Boolean(ayuda) && <Text className="text-xs text-gray-500 mt-1">{ayuda}</Text>}

      <SelectorDePais
        visible={abierto}
        ancla={ancla}
        codigo={elegido?.codigo ?? paisPorDefecto()}
        titulo={tx("¿En qué país está?")}
        onElegir={onChange}
        onClose={() => setAbierto(false)}
        codigos={codigos}
      />
    </View>
  );
}
