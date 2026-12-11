import { tx } from "@/shared/idioma";
import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button, Input, Modal } from "@/shared/components";
import { limpiarNomenclatura } from "../../helpers/arquitectura.helpers";
import { torresMarcadasAlCrearNivel } from "../../helpers/enlacesDeArquitectura";
import { CasillasDeEnlace } from "./CasillasDeEnlace";

/**
 * Crear o corregir un nivel de estacionamiento: cómo se llama y su
 * nomenclatura (16/11/2026, el cliente: «Niveles de estacionamiento que hay,
 * cómo se llama y su nomenclatura»), y qué torres lo usan (10/12/2026:
 * «¿Qué torres usan este nivel?», varias porque un sótano puede ser compartido;
 * se puede dejar sin marcar y enlazarlo después desde la torre).
 */
export function NivelFormModal({
  visible,
  editando,
  torres,
  onCrearTorres,
  nomenclaturasUsadas,
  onClose,
  onSave,
}: {
  visible: boolean;
  editando: { nombre: string; nomenclatura: string; torreIds: string[] } | null;
  torres: Array<{ uuid?: string; numero: number; nombre: string }>;
  /** Atajo a la pestaña de torres cuando todavía no hay ninguna. */
  onCrearTorres?: () => void;
  /** Las de los otros niveles: la nomenclatura no se repite en el edificio. */
  nomenclaturasUsadas: string[];
  onClose: () => void;
  /** `false` si falló: la ventana se queda abierta con lo escrito. */
  onSave: (datos: { nombre: string; nomenclatura: string; torreIds: string[] }) => Promise<boolean>;
}) {
  const [nombre, setNombre] = useState("");
  const [nomenclatura, setNomenclatura] = useState("");
  const [torreIds, setTorreIds] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setNombre(editando?.nombre ?? "");
    setNomenclatura(editando?.nomenclatura ?? "");
    // Un nivel nuevo ya trae todas las torres marcadas; se desmarcan las que no lo usan.
    setTorreIds(editando?.torreIds ?? torresMarcadasAlCrearNivel(torres));
  }, [visible, editando, torres]);

  const repetida = nomenclaturasUsadas.includes(nomenclatura);

  return (
    <Modal visible={visible} onClose={onClose} title={editando ? tx("Editar nivel de estacionamiento") : tx("Nuevo nivel de estacionamiento")}>
      <View className="gap-3">
        <Input label={tx("Nombre *")} value={nombre} onChangeText={setNombre} placeholder={tx("Ej: Sótano 1 o Planta baja")} />
        <Input
          label={tx("Código corto *")}
          explicacion={tx("Un código corto del nivel, como AS1. Va al principio del código de cada estacionamiento del nivel: AS1-01, AS1-V01.")}
          value={nomenclatura}
          onChangeText={(v) => setNomenclatura(limpiarNomenclatura(v))}
          placeholder={tx("Ej: AS1")}
          error={repetida ? tx("Ya hay un nivel con esa nomenclatura") : undefined}
        />
        <CasillasDeEnlace
          titulo={tx("¿Qué torres usan este nivel?")}
          ayuda={tx("Un nivel de estacionamiento puede ser compartido: marca todas las torres que lo usan. Si aún no hay torres, las enlazas después desde la torre.")}
          opciones={torres
            .filter((t) => t.uuid)
            .map((t) => ({ id: t.uuid ?? "", etiqueta: t.nombre || tx`Torre ${t.numero}` }))}
          valor={torreIds}
          onChange={setTorreIds}
          vacio={tx("Todavía no hay torres. Crea el nivel ahora y enlázalo cuando crees las torres.")}
          textoDeCrear={onCrearTorres ? tx("Ir a crear torres") : undefined}
          onCrear={onCrearTorres}
        />
        <Button
          fullWidth
          loading={guardando}
          disabled={!nombre.trim() || !nomenclatura || repetida}
          onPress={() => {
            setGuardando(true);
            void onSave({ nombre: nombre.trim(), nomenclatura, torreIds }).then((ok) => {
              setGuardando(false);
              if (ok) onClose();
            });
          }}
        >
          {tx("Guardar")}
        </Button>
      </View>
    </Modal>
  );
}
