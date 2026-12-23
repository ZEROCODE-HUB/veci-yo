import { tx } from "@/shared/idioma";
import { nombreDeTorre } from "../../helpers/arquitectura.helpers";
import { useState } from "react";
import { Text, View } from "react-native";
import { Button } from "@/shared/components";
import { AdminRow } from "../AdminRow";
import { AdminSectionCard } from "../AdminSectionCard";
import { sinTorres } from "../../helpers/enlacesDeArquitectura";
import { NivelFormModal } from "./NivelFormModal";
import type { NivelDeEstacionamiento } from "../../services/arquitectura.repo";

type Datos = { nombre: string; nomenclatura: string; torreIds?: string[] };
type TorreCorta = { uuid?: string; numero: number; nombre: string };

/**
 * Arquitectura › Niveles (16/11/2026): los sótanos y niveles del edificio.
 *
 * Cada estacionamiento nuevo va en un nivel y su código lleva la nomenclatura
 * del nivel (S1-01). Desde el 10/12/2026 un nivel lo usan una o varias
 * torres (casillas «¿Qué torres usan este nivel?»), y se puede crear antes
 * que las torres: el orden guiado es garitas, niveles y torres, pero se puede
 * enlazar desde cualquiera de los dos lados. Los estacionamientos se crean
 * desde cada torre; aquí se ve cuántos hay en cada nivel.
 */
export function EstacionamientosTab({
  niveles,
  estacionamientos,
  torres,
  onCrearTorres,
  onCreate,
  onUpdate,
  onDelete,
}: {
  niveles: NivelDeEstacionamiento[];
  estacionamientos: Array<{ nivelId: string | null }>;
  /** Las torres que se pueden marcar en cada nivel. */
  torres: TorreCorta[];
  /** Atajo a la pestaña de torres. */
  onCrearTorres?: () => void;
  onCreate: (niveles: Datos[]) => Promise<boolean>;
  onUpdate: (uuid: string, datos: Datos) => Promise<boolean>;
  onDelete: (uuid: string) => Promise<boolean>;
}) {
  const [formulario, setFormulario] = useState<{ editando: NivelDeEstacionamiento | null } | null>(null);
  const torresDelNivel = (nivel: NivelDeEstacionamiento) => {
    const nombres = nivel.torreIds
      .map((id) => torres.find((t) => t.uuid === id))
      .filter((t): t is TorreCorta => Boolean(t))
      .map(nombreDeTorre);
    return nombres.join(", ");
  };
  const cuantos = (uuid: string) => estacionamientos.filter((e) => e.nivelId === uuid).length;
  const sinNivel = estacionamientos.filter((e) => !e.nivelId).length;
  const editando = formulario?.editando ?? null;

  return (
    <View className="gap-3">
      <View className="flex-row justify-end gap-2">
        <Button size="sm" onPress={() => setFormulario({ editando: null })}>
          {tx("+ Nuevo nivel de estacionamiento")}
        </Button>
      </View>
      <AdminSectionCard title={tx("Niveles de estacionamiento")}>
        {niveles.map((nivel) => (
          <AdminRow
            key={nivel.uuid}
            title={nivel.nombre}
            subtitle={[
              torresDelNivel(nivel),
              tx`Nomenclatura ${nivel.nomenclatura}`,
              tx`${cuantos(nivel.uuid)} estacionamientos`,
            ]
              .filter(Boolean)
              .join(" · ")}
            status={sinTorres(nivel) ? tx("Sin torres") : undefined}
            onPress={() => setFormulario({ editando: nivel })}
            onDelete={() => onDelete(nivel.uuid)}
          />
        ))}
        {niveles.length ? null : (
          <Text className="text-sm text-gray-500 text-center">
            {tx("Todavía no hay niveles de estacionamiento. Créalos primero y después marca en cada torre cuáles usa.")}
          </Text>
        )}
        {sinNivel ? (
          <Text className="text-xs text-gray-500 mt-2">
            {tx`${sinNivel} ${sinNivel === 1 ? tx("estacionamiento creado antes no tiene") : tx("estacionamientos creados antes no tienen")} nivel. Puedes ponérselo al editarlo en su torre.`}
          </Text>
        ) : null}
      </AdminSectionCard>
      <NivelFormModal
        visible={formulario !== null}
        editando={editando}
        torres={torres}
        onCrearTorres={onCrearTorres}
        nomenclaturasUsadas={niveles
          .filter((n) => n.uuid !== editando?.uuid)
          .map((n) => n.nomenclatura)}
        onClose={() => setFormulario(null)}
        onSave={(datos) => (editando ? onUpdate(editando.uuid, datos) : onCreate([datos]))}
      />
    </View>
  );
}
