import { tx } from "@/shared/idioma";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Input, Modal, Select } from "@/shared/components";
import { Text, View } from "react-native";
import { towerSchema } from "../../schemas";
import type { Torre } from "@/stores/admin-store";
import { emptyTower, type TowerFormValues } from "../../types";
import { AgregarAlVuelo } from "./AgregarAlVuelo";
import { CasillasDeEnlace } from "./CasillasDeEnlace";
import { planDeTorre, prefijoDeTorre, resumenDeTorre } from "../../helpers/arquitectura.helpers";
import type { ConstruccionDeTorre } from "../../services/arquitectura.repo";
import { useParametrosDeLaBase } from "@/shared/hooks";

type Props = {
  visible: boolean;
  editing: Torre | null;
  nextNumber: number;
  initial: TowerFormValues;
  /** Las garitas y niveles que se pueden marcar (10/12/2026). */
  garitas?: Array<{ uuid?: string; nombre: string }>;
  niveles?: Array<{ uuid: string; nombre: string; nomenclatura: string }>;
  /** Crear una garita o un nivel sin salir de aquí; devuelven su id o null. */
  onCrearGarita?: (nombre: string) => Promise<string | null>;
  onCrearNivel?: (nombre: string, nomenclatura: string) => Promise<string | null>;
  onClose: () => void;
  onSave: (form: TowerFormValues, construccion: ConstruccionDeTorre) => unknown;
};

const NUMERACIONES = [
  { value: "numero", label: tx("501, 502, 503… (piso y número)") },
  { value: "letra", label: tx("5A, 5B, 5C… (piso y letra)") },
];

export function TorreFormModal({
  visible,
  editing,
  nextNumber,
  initial,
  garitas = [],
  niveles = [],
  onCrearGarita,
  onCrearNivel,
  onClose,
  onSave,
}: Props) {
  const parametrosDeLaBase = useParametrosDeLaBase();
  const {
    control,
    handleSubmit,
    reset,
    watch,
    // Mientras se guarda: el botón gira y no deja guardar dos veces (13/11/2026).
    formState: { isSubmitting },
  } = useForm<TowerFormValues>({
    resolver: zodResolver(towerSchema),
    defaultValues: emptyTower,
  });

  useEffect(() => {
    if (visible) reset(initial);
  }, [initial, reset, visible]);

  /*
    La vista previa usa las mismas funciones que el guardado
    (`planDeTorre`): lo que se promete es lo que se crea. Sin el tope de la base todavía, no se promete nada.
  */
  const pedidoDepartamentos = {
    desde: watch("pisoDesde"),
    hasta: watch("pisoHasta"),
    porPiso: watch("porPiso"),
    numeracion: watch("numeracion"),
    // Desde la segunda torre, sus números llevan la letra delante: «B-101».
    prefijo: nextNumber > 1 ? prefijoDeTorre(watch("nombre") ?? "", nextNumber) : "",
  };
  // El tope por piso es del panel (17/11/2026, el cliente: «cuántos máximo
  // por piso al crear torre»); se dice junto al campo y lo aplica el plan.
  const topePorPiso = parametrosDeLaBase.listo
    ? parametrosDeLaBase.numero("torre_viviendas_por_piso_maximo")
    : null;
  const plan =
    parametrosDeLaBase.listo && topePorPiso !== null
      ? planDeTorre(
          pedidoDepartamentos,
          parametrosDeLaBase.numero("torre_viviendas_maximo"),
          topePorPiso,
        )
      : null;
  const vistaPrevia = plan ? plan.motivo || resumenDeTorre(plan.viviendas) : "";


  /*
    Los estacionamientos no se piden aquí: se crean desde su torre y se
    cuentan solos. Aquí solo se marca con qué garitas y niveles se enlaza
    (10/12/2026).
  */
  const guardar = (form: TowerFormValues) => {
    const enlaces = { garitaIds: form.garitaIds, nivelIds: form.nivelIds };
    return onSave(form, editing ? enlaces : { ...enlaces, departamentos: pedidoDepartamentos });
  };

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={editing ? tx("Editar Torre") : tx("Nueva Torre")}
    >
      <View className="gap-3">
        <Text className="text-sm text-gray-500 text-center">
          {tx`Torre N: ${editing?.numero || nextNumber}`}
        </Text>
        <Controller
          control={control}
          name="nombre"
          render={({ field, fieldState }) => (
            <Input
              label={tx("Nombre de la torre *")}
              value={field.value}
              onChangeText={field.onChange}
              placeholder={tx("Ej: Torre A")}
              error={fieldState.error?.message}
            />
          )}
        />
        {editing ? null : (
          /*
            Pisos y departamentos por piso (16/11/2026). El cliente: «al crear
            la torre preguntar a partir de qué piso comienzan los
            departamentos y hasta qué piso … pone 3 departamentos del piso 5
            al 7, ah entonces se van a crear 9». Antes era un rango de códigos
            («Desde 101 / Hasta 105») y el piso se adivinaba dividiendo.
          */
          <View className="gap-3 rounded-xl border border-gray-200 p-3">
            <Text className="text-sm font-bold text-gray-900">{tx("Departamentos (opcional)")}</Text>
            <View className="flex-row gap-2">
              {(
                [
                  // Rótulos cortos y de una línea: con tres columnas, uno largo
                  // bajaba su caja y quedaban desalineadas (11/12/2026).
                  ["pisoDesde", tx("Desde el piso"), "5"],
                  ["pisoHasta", tx("Hasta el piso"), "7"],
                  ["porPiso", tx("Por piso"), "3"],
                ] as const
              ).map(([nombre, etiqueta, ejemplo]) => (
                <View key={nombre} className="flex-1 justify-end">
                  <Controller
                    control={control}
                    name={nombre}
                    render={({ field, fieldState }) => (
                      <Input
                        label={etiqueta}
                        value={field.value}
                        onChangeText={field.onChange}
                        onBlur={field.onBlur}
                        placeholder={ejemplo}
                        soloCifras
                        error={fieldState.error?.message}
                      />
                    )}
                  />
                </View>
              ))}
            </View>
            <Controller
              control={control}
              name="numeracion"
              render={({ field }) => (
                <Select
                  label={tx("Numeración")}
                  explicacion={tx("Cómo se llaman los departamentos que se crean: con el piso y un número, o con el piso y una letra.")}
                  value={field.value}
                  options={NUMERACIONES}
                  onChange={(valor) => field.onChange(String(valor))}
                />
              )}
            />
            {vistaPrevia ? (
              <View className="rounded-xl bg-blue-50 p-3">
                <Text className="text-sm text-blue-700 text-center">{vistaPrevia}</Text>
              </View>
            ) : null}
            {topePorPiso ? (
              <Text className="text-xs text-gray-500">
                {tx`Hasta ${topePorPiso} departamentos por piso.`}
              </Text>
            ) : null}
            <Text className="text-xs text-gray-500">
              {tx("Escribe 0 si los departamentos empiezan en el mezanine (piso 0). Los sótanos no son pisos: se crean como niveles de estacionamiento.")}
            </Text>
            <Text className="text-xs text-gray-500">
              {tx("Si algún piso tiene una cantidad distinta, después puedes agregar o eliminar departamentos uno por uno en la torre.")}
            </Text>
          </View>
        )}
        <Controller
          control={control}
          name="garitaIds"
          render={({ field }) => (
            <CasillasDeEnlace
              titulo={tx("¿Qué garitas la atienden?")}
              ayuda={tx("Una torre puede tener más de una garita. El guardia de una garita ve solo lo de las torres que atiende.")}
              opciones={garitas
                .filter((g) => g.uuid)
                .map((g) => ({ id: g.uuid ?? "", etiqueta: g.nombre }))}
              valor={field.value}
              onChange={field.onChange}
              vacio={tx("Todavía no hay garitas.")}
              pie={
                onCrearGarita ? (
                  <AgregarAlVuelo
                    textoDelBoton={tx("+ Agregar garita")}
                    etiquetaDelNombre={tx("Nombre de la garita *")}
                    ejemploDelNombre={tx("Ej: Entrada principal")}
                    onCrear={(nombre) => onCrearGarita(nombre)}
                    onCreado={(id) => field.onChange([...new Set([...field.value, id])])}
                  />
                ) : null
              }
            />
          )}
        />
        <Controller
          control={control}
          name="nivelIds"
          render={({ field }) => (
            <CasillasDeEnlace
              titulo={tx("¿Qué niveles de estacionamiento usa?")}
              ayuda={tx("Un nivel de estacionamiento puede ser compartido por varias torres: márcalo en cada una.")}
              opciones={niveles.map((n) => ({ id: n.uuid, etiqueta: `${n.nombre} (${n.nomenclatura})` }))}
              valor={field.value}
              onChange={field.onChange}
              vacio={tx("Todavía no hay niveles de estacionamiento. Si el edificio no tiene, déjalo así.")}
              pie={
                onCrearNivel ? (
                  <AgregarAlVuelo
                    textoDelBoton={tx("+ Agregar nivel de estacionamiento")}
                    etiquetaDelNombre={tx("Nombre del nivel *")}
                    ejemploDelNombre={tx("Ej: Sótano 1 o Planta baja")}
                    conCodigo
                    onCrear={onCrearNivel}
                    onCreado={(id) => field.onChange([...new Set([...field.value, id])])}
                  />
                ) : null
              }
            />
          )}
        />
        <Button
          fullWidth
          loading={isSubmitting}
          onPress={() => void handleSubmit(guardar)()}
          disabled={Boolean(plan?.motivo)}
        >
          {editing ? tx("Guardar cambios") : tx("Crear torre")}
        </Button>
      </View>
    </Modal>
  );
}
