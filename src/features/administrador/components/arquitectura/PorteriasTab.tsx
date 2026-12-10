import { tx } from "@/shared/idioma";
import { useMemo, useState } from "react";
import { Button, Modal } from "@/shared/components";
import { Text, View } from "react-native";
import type { Porteria } from "@/stores/admin-store";
import { porteriaToForm, type PorteriaFormValues } from "../../types";
import { sinTorres, torresMarcadasAlCrearGarita } from "../../helpers/enlacesDeArquitectura";
import { AdminRow } from "../AdminRow";
import { AdminSectionCard } from "../AdminSectionCard";
import { PorteriaFormModal } from "./PorteriaFormModal";
import { TIPO_PORTERIA } from "@/shared/constants/enums";

type Props = {
  items: Porteria[];
  /** Las torres que cada garita puede atender (10/12/2026). */
  torres: Array<{ uuid?: string; numero: number; nombre: string }>;
  /** Atajo a la pestaña de torres cuando todavía no hay ninguna. */
  onCrearTorres?: () => void;
  /** `false` si falló: la ventana se queda abierta con lo escrito (13/11/2026). */
  onCreate: (form: PorteriaFormValues) => Promise<boolean>;
  onUpdate: (item: Porteria, form: PorteriaFormValues) => Promise<boolean>;
  onDelete: (uuid: string) => Promise<boolean>;
};

export function PorteriasTab({
  items,
  torres,
  onCrearTorres,
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const [editing, setEditing] = useState<Porteria | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Porteria | null>(null);
  const [borrando, setBorrando] = useState(false);
  // Una garita nueva arranca como entrada principal, que atiende a todas las torres.
  const initial = useMemo(() => {
    const form = porteriaToForm(editing);
    return editing ? form : { ...form, torreIds: torresMarcadasAlCrearGarita(form.tipo, torres) };
  }, [editing, torres]);

  const open = (item?: Porteria) => {
    setEditing(item || null);
    setFormOpen(true);
  };
  const close = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const torresQueAtiende = (item: Porteria) => {
    const nombres = (item.torreIds ?? [])
      .map((id) => torres.find((t) => t.uuid === id))
      .filter((t): t is { uuid?: string; numero: number; nombre: string } => Boolean(t))
      .map((t) => t.nombre || tx`Torre ${t.numero}`);
    return nombres.length ? tx`Atiende: ${nombres.join(", ")}` : "";
  };

  return (
    <View className="gap-3">
      <View className="items-end">
        <Button size="sm" onPress={() => open()}>
          {tx("+ Nueva garita")}
        </Button>
      </View>
      {/* Sin ninguna, la tarjeta salía en blanco (16/11/2026). */}
      {items.length === 0 ? (
        <Text className="px-1 text-sm text-gray-500">
          {tx("Todavía no hay garitas. Empieza por aquí: crea la principal y las que tenga el edificio, y después marca qué torres atiende cada una.")}
        </Text>
      ) : (
        <AdminSectionCard>
          {items.map((item) => (
            <AdminRow
              key={item.id}
              title={item.nombre}
              subtitle={[
                TIPO_PORTERIA[item.tipo as keyof typeof TIPO_PORTERIA] ?? "",
                torresQueAtiende(item),
                item.ubicacion,
                item.telefono,
              ]
                .filter(Boolean)
                .join(" · ")}
              status={sinTorres(item) ? tx("Sin torres") : undefined}
              onPress={() => open(item)}
              onDelete={() => setDeleting(item)}
            />
          ))}
        </AdminSectionCard>
      )}
      <PorteriaFormModal
        visible={formOpen}
        editing={editing}
        initial={initial}
        torres={torres}
        onCrearTorres={onCrearTorres}
        onClose={close}
        onSave={async (form) => {
          const ok = editing
            ? await onUpdate(editing, form)
            : await onCreate(form);
          if (ok) close();
        }}
      />
      <Modal
        visible={!!deleting}
        onClose={() => setDeleting(null)}
        title={tx("Eliminar garita")}
      >
        <View className="gap-4">
          <Text className="text-base text-gray-900 text-center">
            {tx("Eliminar la garita")}{" "}{deleting?.nombre}?
          </Text>
          <Button
            variant="danger"
            fullWidth
            loading={borrando}
            onPress={() => {
              if (!deleting) return;
              setBorrando(true);
              void onDelete(deleting.uuid ?? "").then((ok) => {
                setBorrando(false);
                if (ok) setDeleting(null);
              });
            }}
          >
            {tx("Eliminar")}
          </Button>
        </View>
      </Modal>
    </View>
  );
}
