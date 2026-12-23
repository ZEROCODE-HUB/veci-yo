import { tx } from "@/shared/idioma";
import { nombreDeTorre } from "../../helpers/arquitectura.helpers";
import React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, CampoTelefono, Input, Modal, Select } from "@/shared/components";
import { View } from "react-native";
import { CasillasDeEnlace } from "./CasillasDeEnlace";
import type { Porteria } from "@/stores/admin-store";
import { porteriaSchema } from "../../schemas";
import { TIPO_PORTERIA } from "@/shared/constants/enums";
import type { PorteriaFormValues } from "../../types";
import { mismosIds, torresMarcadasAlCrearGarita } from "../../helpers/enlacesDeArquitectura";

type Props = {
  visible: boolean;
  editing: Porteria | null;
  initial: PorteriaFormValues;
  /** Las torres que se pueden marcar: «¿qué torres atiende?» (10/12/2026). */
  torres?: Array<{ uuid?: string; numero: number; nombre: string }>;
  /** Atajo cuando todavía no hay torres: lleva a crearlas. */
  onCrearTorres?: () => void;
  onClose: () => void;
  onSave: (form: PorteriaFormValues) => unknown;
};

export function PorteriaFormModal({
  visible,
  editing,
  initial,
  torres = [],
  onCrearTorres,
  onClose,
  onSave,
}: Props) {
  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    getValues,
    // Mientras se guarda: el botón gira y no deja guardar dos veces (13/11/2026).
    formState: { isSubmitting },
  } =
    useForm<PorteriaFormValues>({
      resolver: zodResolver(porteriaSchema),
      defaultValues: initial,
    });

  React.useEffect(() => {
    if (visible) reset(initial);
  }, [editing?.id, initial, reset, visible]);

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={editing ? tx("Editar garita") : tx("Nueva garita")}
    >
      <View className="gap-3">
        <Controller
          control={control}
          name="nombre"
          render={({ field, fieldState }) => (
            <Input
              label={tx("Nombre *")}
              value={field.value}
              onChangeText={field.onChange}
              placeholder={tx("Ej: Principal")}
            error={fieldState.error?.message}
            />
          )}
        />
        {/*
          La clase de acceso. Hasta el 02/10/2026 este campo no existia y la
          pantalla creaba **todas** las porterias como peatonales, escrito a
          fuego, aunque la base admite las dos desde la primera migracion.
        */}
        <Controller
          control={control}
          name="tipo"
          render={({ field }) => (
            <Select
              label={tx("Tipo de acceso *")}
              value={field.value}
              options={Object.entries(TIPO_PORTERIA).map(([value, label]) => ({
                value,
                label,
              }))}
              onChange={(valor) => {
                const nuevo = String(valor);
                // En una garita nueva, las torres siguen al tipo mientras nadie las haya tocado.
                if (!editing && mismosIds(getValues("torreIds"), torresMarcadasAlCrearGarita(field.value, torres))) {
                  setValue("torreIds", torresMarcadasAlCrearGarita(nuevo, torres));
                }
                field.onChange(nuevo);
              }}
            />
          )}
        />
        {/* «Personalizado»: la administración escribe qué acceso es (14/12/2026). */}
        {watch("tipo") === "personalizado" ? (
          <Controller
            control={control}
            name="tipoPersonalizado"
            render={({ field, fieldState }) => (
              <Input
                label={tx("¿Qué tipo de acceso es? *")}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                placeholder={tx("Ej: Acceso de servicio")}
                error={fieldState.error?.message}
              />
            )}
          />
        ) : null}
        {/*
          Muchos a muchos (10/12/2026): una garita atiende varias torres y una
          torre tiene varias garitas. Se puede dejar vacía: la garita se crea
          primero y las torres la marcan después.
        */}
        <Controller
          control={control}
          name="torreIds"
          render={({ field }) => (
            <CasillasDeEnlace
              titulo={tx("¿Qué torres atiende?")}
              ayuda={tx("El guardia de esta garita ve solo lo de estas torres. Sin ninguna torre marcada, ve todo el edificio.")}
              opciones={torres
                .filter((t) => t.uuid)
                .map((t) => ({ id: t.uuid ?? "", etiqueta: nombreDeTorre(t) }))}
              valor={field.value}
              onChange={field.onChange}
              vacio={tx("Todavía no hay torres. Crea la garita ahora y marca las torres cuando las crees.")}
              textoDeCrear={onCrearTorres ? tx("Ir a crear torres") : undefined}
              onCrear={onCrearTorres}
            />
          )}
        />
        <Controller
          control={control}
          name="ubicacion"
          render={({ field, fieldState }) => (
            <Input
              label={tx("Ubicación (opcional)")}
              value={field.value}
              onChangeText={field.onChange}
              placeholder={tx("Ej: Entrada principal")}
            error={fieldState.error?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="telefono"
          render={({ fieldState }) => (
            /*
              Con su pais. `porteria.codigo_pais` existe desde el primer dia y
              **nadie la escribia**; el marcador de ejemplo era «+593», que es
              Ecuador, de cuando el prototipo se copio de otro sitio.

              Llamar a la garita es lo mas urgente que hay en esta aplicacion,
              y un numero sin pais no se puede marcar desde fuera.
            */
            <CampoTelefono
              label={tx("Teléfono (opcional)")}
              codigoPais={watch("codigoPais")}
              onCodigoPaisChange={(codigo) =>
                setValue("codigoPais", codigo, { shouldValidate: true })
              }
              telefono={watch("telefono")}
              onTelefonoChange={(numero) =>
                setValue("telefono", numero, { shouldValidate: true })
              }
            error={fieldState.error?.message}
            />
          )}
        />
        <Button
          fullWidth
          loading={isSubmitting}
          onPress={() => void handleSubmit(onSave)()}
        >
          {tx("Guardar")}
        </Button>
      </View>
    </Modal>
  );
}
