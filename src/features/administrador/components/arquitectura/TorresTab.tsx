import { tx } from "@/shared/idioma";
import { nombreDeTorre } from "../../helpers/arquitectura.helpers";
import { theme } from "@/config";
import { useMemo, useState } from "react";
import { Ionicons } from "@expo/vector-icons";
import { Badge, BottomSheet, BottomSheetOption, Button, Modal } from "@/shared/components";
import { Pressable, Text, View } from "react-native";
import type { Torre } from "@/stores/admin-store";
import { emptyTower, towerToForm, type TowerFormValues } from "../../types";
import { TorreFormModal } from "./TorreFormModal";
import type { ConstruccionDeTorre, EnlacesDeTorre } from "../../services/arquitectura.repo";
import { fichaDeTorre } from "../../helpers/fichaDeTorre";
import {
  garitasMarcadasAlCrearTorre,
  nivelesMarcadosAlCrearTorre,
  torreSinGarita,
} from "../../helpers/enlacesDeArquitectura";

type Props = {
  towers: Torre[];
  /** Para contar cuantas viviendas tiene cada torre. */
  unidades: Array<{ torreNumero?: number | null; piso?: number | null }>;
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
  onCrearGarita?: (nombre: string) => Promise<string | null>;
  onCrearNivel?: (nombre: string, nomenclatura: string) => Promise<string | null>;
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
  onCrearGarita,
  onCrearNivel,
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
      {towers.map((tower) => (
        <Pressable
          key={tower.id}
          onPress={() => onSelect(tower)}
          className="rounded-2xl bg-white border border-green-500 p-4"
          style={{ elevation: 2 }}
        >
          <View className="flex-row gap-3">
            <View className="flex-1 gap-1">
              <View className="flex-row flex-wrap items-center gap-2">
                <Text className="text-base font-semibold text-gray-900">
                  {nombreDeTorre(tower)}
                </Text>
                {torreSinGarita(tower) ? <Badge status={tx("Sin garita")} /> : null}
              </View>
              {/* Solo lo que hay: una línea sin dato no se pinta (10/12/2026). */}
              {fichaDeTorre({ torre: tower, unidades, estacionamientos, garitas, niveles }).map((linea) => (
                <Text key={linea.clave} className="text-sm text-gray-500">
                  {linea.etiqueta}: <Text className="text-gray-900">{linea.valor}</Text>
                </Text>
              ))}
              {/* Que se puede tocar no se adivinaba (22/12/2026, FigJam #5). */}
              <View className="flex-row items-center gap-1 pt-2">
                <Text className="shrink text-xs font-semibold" style={{ color: theme.colors.secondary }}>
                  {tx("Toca para ver departamentos, estacionamientos y depósitos")}
                </Text>
                <Ionicons name="chevron-forward" size={14} color={theme.colors.secondary} />
              </View>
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
      ))}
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
        onCrearGarita={onCrearGarita}
        onCrearNivel={onCrearNivel}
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
            Una torre con departamentos no se puede eliminar: lo impide la base
            (`no_borrar_torre_con_viviendas`, 02/10/2026). La ventana decía
            «dejan de aparecer en Arquitectura, pero no se borran», que ya no
            era verdad (22/12/2026, FigJam #9). Ahora dice lo que pasa y lleva
            a los departamentos en vez de ofrecer un «Eliminar» que falla.
            Comprobado en `administracion-borrar-torre.test.ts`.
          */}
          {viviendasDeLaTorre > 0 ? (
            <>
              <Text className="text-base text-gray-900 text-center">
                {tx`${deleting?.nombre ?? tx("Esta torre")} tiene ${viviendasDeLaTorre} ${viviendasDeLaTorre === 1 ? tx("departamento") : tx("departamentos")}.`}
              </Text>
              <Text className="text-sm text-center text-gray-700">
                {tx("Para eliminar la torre, primero elimina sus departamentos. Dentro de la torre, toca «Seleccionar» para elegirlos todos y eliminarlos de una vez.")}
              </Text>
              <Button
                fullWidth
                onPress={() => {
                  const torre = deleting;
                  setDeleting(null);
                  if (torre) onSelect(torre);
                }}
              >
                {tx("Ver sus departamentos")}
              </Button>
              <Button variant="ghost" fullWidth onPress={() => setDeleting(null)}>
                {tx("Cancelar")}
              </Button>
            </>
          ) : (
            <>
              <Text className="text-base text-gray-900 text-center">
                {tx`¿Seguro que deseas eliminar ${deleting?.nombre ?? tx("esta torre")}?`}
              </Text>
              <Button
                variant="danger"
                fullWidth
                loading={borrando}
                onPress={() => void borrar()}
              >
                {tx("Eliminar")}
              </Button>
            </>
          )}
        </View>
      </Modal>
    </View>
  );
}
