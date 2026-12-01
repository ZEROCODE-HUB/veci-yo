import { tx } from "@/shared/idioma";
import React from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, CampoTelefono, Input, Modal, Select } from "@/shared/components";
import { View } from "react-native";
import type { Porteria } from "@/stores/admin-store";
import { porteriaSchema } from "../../schemas";
import { TIPO_PORTERIA } from "@/shared/constants/enums";
import type { PorteriaFormValues } from "../../types";

type Props = {
  visible: boolean;
  editing: Porteria | null;
  initial: PorteriaFormValues;
  /** Para elegir la torre de una garita de torre (16/11/2026). */
  torres?: Array<{ uuid?: string; numero: number; nombre: string }>;
  onClose: () => void;
  onSave: (form: PorteriaFormValues) => unknown;
};

export function PorteriaFormModal({
  visible,
  editing,
  initial,
  torres = [],
  onClose,
  onSave,
}: Props) {
  const {
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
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
      title={editing ? tx("Editar portería") : tx("Nueva portería")}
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
              onChange={(valor) => field.onChange(String(valor))}
            />
          )}
        />
        {watch("tipo") === "garita_torre" ? (
          <Controller
            control={control}
            name="torreId"
            render={({ field, fieldState }) => (
              <Select
                label={tx("Torre *")}
                value={field.value}
                placeholder={tx("Elegir la torre…")}
                options={torres
                  .filter((t) => t.uuid)
                  .map((t) => ({ value: t.uuid ?? "", label: t.nombre || tx`Torre ${t.numero}` }))}
                onChange={(valor) => field.onChange(String(valor))}
                error={fieldState.error?.message}
              />
            )}
          />
        ) : null}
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
