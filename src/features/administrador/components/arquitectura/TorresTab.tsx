import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { useMemo, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Badge, BottomSheet, BottomSheetOption, Button, Modal } from "@/shared/components";
import { Pressable, Text, View } from "react-native";
import type { Torre } from "@/stores/admin-store";
import { emptyTower, towerToForm, type TowerFormValues } from "../../types";
import { TorreFormModal } from "./TorreFormModal";
import type { ConstruccionDeTorre, EnlacesDeTorre } from "../../services/arquitectura.repo";
import {
  conteoDeTorre,
  garitasMarcadasAlCrearTorre,
  nivelesMarcadosAlCrearTorre,
  torreSinGarita,
} from "../../helpers/enlacesDeArquitectura";

type Props = {
  towers: Torre[];
  /** Para contar cuantas viviendas tiene cada torre. */
  unidades: Array<{ torreNumero?: number | null }>;
  /**
   * Las plazas que existen de verdad, para contarlas por torre.
   *
   * La tarjeta pintaba `torre.cocheras_visitas`, que es un numero que alguien
   * escribio al dar de alta la torre y **no crea ninguna plaza**: la Torre 3
   * declaraba 10 y existian 0, mientras la pantalla de Inicio del mismo
   * administrador decia «1 de 1 disponibles» (R-35). Ahora se cuentan las
   * mismas plazas que la porteria puede asignar, igual que ya se hacia con
   * las viviendas. Lo mismo con las garitas y los niveles (10/12/2026).
   */
  estacionamientos: Array<{ torreId: string | null; tipo: "visitante" | "privado"; codigo: string }>;
  /** Lo que se puede marcar en el formulario de la torre. */
  garitas: Array<{ uuid?: string; nombre: string; tipo?: string }>;
  niveles: Array<{ uuid: string; nombre: string; nomenclatura: string; torreIds: string[] }>;
  onIrAGaritas?: () => void;
  onIrANiveles?: () => void;
  onSelect: (tower: Torre) => void;
  /** `false` si falló: la ventana se queda abierta con lo escrito (13/11/2026). */
  onCreate: (form: TowerFormValues, construccion: ConstruccionDeTorre) => Promise<boolean>;
  onUpdate: (tower: Torre, enlaces: EnlacesDeTorre) => Promise<boolean>;
  onDelete: (tower: Torre) => Promise<boolean>;
};

export function TorresTab({
  towers,
  unidades,
  estacionamientos,
  garitas,
  niveles,
  onIrAGaritas,
  onIrANiveles,
  onSelect,
  onCreate,
  onUpdate,
  onDelete,
}: Props) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Torre | null>(null);
  const [menu, setMenu] = useState<Torre | null>(null);
  const [deleting, setDeleting] = useState<Torre | null>(null);
  const [borrando, setBorrando] = useState(false);

  /** Las de la torre que se va a borrar, con la misma cuenta que la tarjeta. */
  const viviendasDeLaTorre = deleting
    ? unidades.filter((u) => u.torreNumero === deleting.numero).length
    : 0;
  // Una torre nueva ya viene enlazada con lo que atiende a todo el edificio:
  // las garitas principales y vehiculares y los niveles compartidos o sin
  // torre. Quitar uno es una decisión, no un olvido (10/12/2026).
  const initial = useMemo(
    () =>
      editing
        ? towerToForm(editing)
        : {
            ...emptyTower,
            garitaIds: garitasMarcadasAlCrearTorre(garitas),
            nivelIds: nivelesMarcadosAlCrearTorre(niveles),
          },
    [editing, garitas, niveles],
  );

  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };

  const save = async (form: TowerFormValues, construccion: ConstruccionDeTorre) => {
    const ok = editing
      ? await onUpdate(
          { ...editing, ...form },
          { garitaIds: construccion.garitaIds, nivelIds: construccion.nivelIds },
        )
      : await onCreate(form, construccion);
    if (ok) closeForm();
  };
  const borrar = async () => {
    if (!deleting) return;
    setBorrando(true);
    const ok = await onDelete(deleting);
    setBorrando(false);
    if (ok) setDeleting(null);
  };

  const nextNumber = towers.length
    ? Math.max(...towers.map((tower) => tower.numero)) + 1
    : 1;

  return (
    <View className="gap-3">
      <View className="items-end">
        <Button
          size="sm"
          onPress={() => {
            setEditing(null);
            setFormOpen(true);
          }}
        >
          {tx("+ Nueva torre")}
        </Button>
      </View>
      {towers.map((tower) => {
        const conteo = conteoDeTorre(tower, estacionamientos);
        return (
        <Pressable
          key={tower.id}
          onPress={() => onSelect(tower)}
          className="rounded-2xl bg-white border border-green-500 p-4"
          style={{ elevation: 2 }}
        >
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <View className="flex-row flex-wrap items-center gap-2">
                <TowerValue
                  label={tx("Nombre")}
                  value={tower.nombre || `Torre N${tower.numero}`}
                  strong
                />
                {torreSinGarita(tower) ? <Badge status={tx("Sin garita")} /> : null}
              </View>
              {/* Los dos datos declarados vuelven a la tarjeta (29/10/2026). */}
              <TowerValue label={tx("Dptos.")} value={tower.depto} />
              <TowerValue label={tx("Penthouse")} value={tower.penthouse} />
              <TowerValue
                label={tx("Viviendas")}
                value={String(
                  unidades.filter((u) => u.torreNumero === tower.numero)
                    .length,
                )}
              />
              <TowerValue label={tx("Pisos")} value={tower.pisos} />
              <TowerValue label={tx("Garitas")} value={String(conteo.garitas)} />
              <TowerValue label={tx("Niveles")} value={String(conteo.niveles)} />
            </View>
            <View className="flex-1 gap-1">
              <TowerValue label={tx("Cocheras V. creadas")} value={String(conteo.cocherasDeVisita)} />
              <TowerValue label={tx("Coch. priv. creadas")} value={String(conteo.cocherasPrivadas)} />
              <TowerValue label={tx("Almacén")} value={tower.almacenPrivados} />
              <TowerValue label={tx("Estac. visita")} value={tower.ubicacionParkingVisitas} />
            </View>
            {/*
              Solo lleva un icono: sin nombre, un lector de pantalla anuncia
              "boton" una vez por torre y no dice de cual. Lleva el nombre
              dentro porque es lo unico que las distingue.
            */}
            <Pressable
              hitSlop={10}
              onPress={(event) => {
                event.stopPropagation();
                setMenu(tower);
              }}
              accessibilityRole="button"
              accessibilityLabel={tx`Opciones de ${tower.nombre}`}
              className="p-2"
            >
              <Ionicons name="ellipsis-vertical" size={20} color={theme.colors.textSecondary} />
            </Pressable>
          </View>
        </Pressable>
        );
      })}
      {/* Pegado al «⋮», como un menú (25/11/2026). */}
      <BottomSheet visible={!!menu} onClose={() => setMenu(null)}>
        <BottomSheetOption
          label={tx("Editar")}
          onPress={() => {
            setEditing(menu);
            setMenu(null);
            setFormOpen(true);
          }}
        />
        <BottomSheetOption
          label={tx("Eliminar")}
          variant="danger"
          onPress={() => {
            setDeleting(menu);
            setMenu(null);
          }}
        />
      </BottomSheet>
      <TorreFormModal
        visible={formOpen}
        editing={editing}
        nextNumber={nextNumber}
        initial={initial}
        garitas={garitas}
        niveles={niveles}
        onIrAGaritas={onIrAGaritas}
        onIrANiveles={onIrANiveles}
        onClose={closeForm}
        onSave={save}
      />
      {/*
        La misma cuenta que pinta la tarjeta, no otra: dos formas de contar lo
        mismo es el defecto que mas veces ha salido en este proyecto.
      */}
      <Modal
        visible={!!deleting}
        onClose={() => setDeleting(null)}
        title={tx("Eliminar torre")}
      >
        <View className="gap-4">
          {/*
            Dice QUE torre y CUANTAS viviendas se lleva por delante. Antes
            decia "esta torre" --sin nombre-- y no mencionaba las viviendas:
            el borrado es logico y no arrastra nada, asi que las de dentro se
            quedan vivas colgando de una torre que ya no aparece en ninguna
            pantalla. No estan borradas: estan escondidas.
            Comprobado en `administracion-borrar-torre.test.ts`.
          */}
          <Text className="text-base text-gray-900 text-center">
            {tx`¿Seguro que deseas eliminar ${deleting?.nombre ?? tx("esta torre")}?`}
          </Text>
          {viviendasDeLaTorre > 0 && (
            <Text className="text-sm text-center text-red-700">
              {tx`Tiene ${viviendasDeLaTorre} ${viviendasDeLaTorre === 1 ? tx("vivienda") : tx("viviendas")}. Al eliminarla dejan de aparecer en Arquitectura, pero no se borran.`}
            </Text>
          )}
          <Button
            variant="danger"
            fullWidth
            loading={borrando}
            onPress={() => void borrar()}
          >
            {tx("Eliminar")}
          </Button>
        </View>
      </Modal>
    </View>
  );
}

function TowerValue({
  label,
  value,
  strong = false,
}: {
  label: string;
  value?: string;
  strong?: boolean;
}) {
  return (
    <Text className="text-sm text-gray-500">
      {label}:{" "}
      <Text
        className={strong ? "font-semibold text-gray-900" : "text-gray-900"}
      >
        {value || "-"}
      </Text>
    </Text>
  );
}
