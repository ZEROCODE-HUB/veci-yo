import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Ionicons } from "@expo/vector-icons";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Button, Input, Select, Toggle } from "@/shared/components";
import type { Guardia } from "@/shared/types";
import { formatRangoHoras } from "@/shared/utils";
import { PageHeader as LayoutPageHeader, useRellenoParaElFlotante } from "@/shared/layouts";
import { guardiaSchemaPara } from "../../schemas";
import { weekDays, type GuardiaFormValues } from "../../types";
import { useFranjasDeTurno } from "../../hooks/useFranjasDeTurno";
import { useLista } from "@/shared/hooks/useLista";

type Props = {
  editing: Guardia | null;
  initial: GuardiaFormValues;
  porterias: { uuid?: string; nombre: string }[];
  /** Mientras la invitación se emite: el botón espera. */
  guardando?: boolean;
  onBack: () => void;
  onSubmit: (data: GuardiaFormValues) => void;
};

export function GuardiaForm({
  editing,
  initial,
  porterias,
  guardando = false,
  onBack,
  onSubmit,
}: Props) {
  const relleno = useRellenoParaElFlotante();
  const esAlta = !editing;
  const { etiquetas: hourRanges, franjaDeEtiqueta } = useFranjasDeTurno();
  const cargos = useLista("cargos_de_porteria");
  const [validationError, setValidationError] = useState("");
  const { control, handleSubmit, reset, setValue } = useForm<GuardiaFormValues>({
    resolver: zodResolver(guardiaSchemaPara(esAlta)),
    defaultValues: initial,
  });
  const { fields, append, remove } = useFieldArray({ control, name: "turnos" });
  const turnosEscritos = useWatch({ control, name: "turnos" });
  const turnosCargados = (turnosEscritos ?? []).some((t) => t?.dia && t?.horaInicio);

  useEffect(() => {
    reset(initial);
    setValidationError("");
  }, [initial, reset]);

  const submit = (data: GuardiaFormValues) => {
    setValidationError("");
    onSubmit(data);
  };

  return (
    <View className="flex-1 bg-bg-app">
      <LayoutPageHeader
        title={editing ? tx("Editar seguridad") : tx("Agregar seguridad")}
        onBack={onBack}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: relleno }} className="flex-1" contentContainerClassName="p-4 gap-4">
        {esAlta && (
          <View className="rounded-2xl bg-white p-4">
            <Text className="text-sm leading-5 text-gray-500">
              {tx("El guardia recibe una invitación para crear su cuenta. Sus turnos se configuran cuando la acepte, desde «Gestionar turnos».")}
            </Text>
          </View>
        )}
        <View className="rounded-2xl bg-white p-4 gap-4">
          {/*
            El nombre y el correo son de la persona: se escriben al invitarla
            y después no se cambian desde aquí. Al editar se pedía un correo
            que la administración no ve y que luego se tiraba.
          */}
          {esAlta ? (
            <>
              <Controller
                control={control}
                name="nombre"
                render={({ field, fieldState }) => (
                  <Input
                    label={tx("Nombre completo *")}
                    soloLetras
                    placeholder={tx("Nombre y apellido")}
                    value={field.value}
                    onChangeText={field.onChange}
                    error={fieldState.error?.message}
                  />
                )}
              />
              <Controller
                control={control}
                name="correo"
                render={({ field, fieldState }) => (
                  <Input
                    label={tx("Correo *")}
                    placeholder={tx("correo@ejemplo.com")}
                    type="email"
                    value={field.value}
                    onChangeText={field.onChange}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </>
          ) : (
            <View>
              <Text className="text-xs text-gray-500">{tx("Guardia")}</Text>
              <Text className="text-base font-bold text-gray-900">
                {editing.nombre}
              </Text>
            </View>
          )}
          {/*
            El cargo (17/11/2026): sale delante del nombre cuando un vecino
            elige a quién escribir en la portería --«Conserje · Federico
            Valverde»--. La lista es `cargos_de_porteria`, editable desde el
            panel. Como el horario, se pone cuando la persona ya aceptó.
          */}
          {!esAlta && (
            <Controller
              control={control}
              name="cargo"
              render={({ field }) => (
                <Select
                  label={tx("Cargo (opcional)")}
                  placeholder="Seguridad"
                  value={field.value || "seguridad"}
                  options={cargos.opciones.map((o) => ({ value: o.codigo, label: o.etiqueta }))}
                  onChange={(valor) => field.onChange(String(valor))}
                />
              )}
            />
          )}
          <Controller
            control={control}
            name="cedula"
            render={({ field, fieldState }) => (
              <Input
                label={tx("Cédula (opcional)")}
                placeholder={tx("N° de identificación")}
                value={field.value}
                onChangeText={field.onChange}
              error={fieldState.error?.message}
              />
            )}
          />
        </View>

        {!esAlta && (
        <View className="rounded-2xl bg-white p-4 gap-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-base font-bold text-gray-900">
              {tx("Día y hora de la semana")}
            </Text>
            <Pressable
              accessibilityLabel={tx("Agregar un dia y hora")}
              onPress={() => append({ dia: "", horaInicio: "", horaFin: "" })}
              className="p-1"
            >
              <Ionicons name="add-circle-outline" size={25} color={theme.colors.primary} />
            </Pressable>
          </View>
          {/*
            Sin horario cargado cuenta como de turno siempre (17/11/2026): los
            vecinos le pueden escribir a cualquier hora. Se dice para que la
            administración sepa qué pasa si lo deja vacío.
          */}
          {!turnosCargados ? (
            <Text className="text-sm text-gray-500">
              {tx("Sin horario cargado: los vecinos le pueden escribir a cualquier hora.")}
            </Text>
          ) : null}
          {fields.map((field, index) => (
            <View key={field.id} className="flex-row items-end gap-2">
              <View className="flex-1">
                <Controller
                  control={control}
                  name={`turnos.${index}.dia`}
                  render={({ field: controllerField }) => (
                    <Select
                      label={index === 0 ? tx("Día") : undefined}
                      placeholder={tx("Seleccionar")}
                      value={controllerField.value}
                      options={weekDays}
                      onChange={controllerField.onChange}
                    />
                  )}
                />
              </View>
              <View className="flex-1">
                {/*
                  El selector ofrece las cuatro franjas como siempre, pero lo
                  que se guarda son las dos horas: antes guardaba la etiqueta y
                  habia que volver a partirla para saber si el guardia estaba
                  trabajando.
                */}
                <Controller
                  control={control}
                  name={`turnos.${index}`}
                  render={({ field: controllerField }) => (
                    <Select
                      label={index === 0 ? tx("Hora") : undefined}
                      placeholder={tx("Seleccionar")}
                      value={formatRangoHoras(
                        controllerField.value?.horaInicio ?? "",
                        controllerField.value?.horaFin ?? "",
                      )}
                      options={hourRanges}
                      onChange={(etiqueta) => {
                        const franja = franjaDeEtiqueta(String(etiqueta));
                        if (!franja) return;
                        controllerField.onChange({
                          ...controllerField.value,
                          horaInicio: franja.horaInicio,
                          horaFin: franja.horaFin,
                        });
                      }}
                    />
                  )}
                />
              </View>
              {fields.length > 1 && (
                <Pressable
                  hitSlop={10}
                  accessibilityLabel={tx("Quitar este dia y hora")}
                  onPress={() => remove(index)}
                  className="p-3"
                >
                  <Ionicons
                    name="close-circle-outline"
                    size={21}
                    color={theme.colors.danger}
                  />
                </Pressable>
              )}
            </View>
          ))}
        </View>
        )}

        <View className="rounded-2xl bg-white p-4 gap-4">
          <Text className="text-base font-bold text-gray-900">
            {tx("Ubicación de puesto de seguridad")}
          </Text>
          <Controller
            control={control}
            name="porteriaId"
            render={({ field }) => (
              <Select
                label={tx("Garita (opcional)")}
                explicacion={tx("Con garita, el guardia ve solo lo de las torres que esa garita atiende. Sin garita, ve todo el edificio.")}
                placeholder={tx("Seleccionar")}
                value={field.value ?? ""}
                options={[
                  { value: "", label: tx("Ubicación no fija / rotatorio") },
                  ...porterias.flatMap((item) =>
                    item.uuid ? [{ value: item.uuid, label: item.nombre }] : [],
                  ),
                ]}
                onChange={(valor) => {
                  const id = String(valor);
                  field.onChange(id);
                  setValue("garita", porterias.find((p) => p.uuid === id)?.nombre ?? "");
                }}
              />
            )}
          />
        </View>

        <View className="rounded-2xl bg-white p-4 gap-4">
          <Text className="text-base font-bold text-gray-900">
            {tx("Permisos de comunicación")}
          </Text>
          <Controller
            control={control}
            name="permisoChat"
            render={({ field }) => (
              <View className="flex-row items-center justify-between">
                <Text className="shrink text-sm text-gray-700">{tx("Acceso a Chat")}</Text>
                <Toggle value={field.value ?? true} onChange={field.onChange} />
              </View>
            )}
          />
          <Controller
            control={control}
            name="permisoLlamadas"
            render={({ field }) => (
              <View className="flex-row items-center justify-between">
                <Text className="shrink text-sm text-gray-700">{tx("Acceso a Llamadas")}</Text>
                <Toggle value={field.value ?? true} onChange={field.onChange} />
              </View>
            )}
          />
        </View>

        {/*
          Aprobar reservas de zonas comunes (pedido del cliente, 29/10/2026):
          la administración decide a qué guardia se lo deja. Apagado, el
          guardia ve las reservas pero no las resuelve. En una zona de pago
          tiene que adjuntar el comprobante (la base lo exige).
        */}
        <View className="rounded-2xl bg-white p-4 gap-4">
          <Text className="text-base font-bold text-gray-900">{tx("Reservas de zonas comunes")}</Text>
          <Controller
            control={control}
            name="permisoReservas"
            render={({ field }) => (
              <View className="flex-row items-center justify-between">
                <Text className="shrink text-sm text-gray-700">{tx("Puede aprobar o rechazar reservas")}</Text>
                <Toggle value={field.value ?? false} onChange={field.onChange} />
              </View>
            )}
          />
          <Text className="text-xs text-gray-500">
            {tx("Siempre puede ver las reservas. Si la zona es de pago, para aprobar tiene que adjuntar el comprobante.")}
          </Text>
        </View>

        {!!validationError && (
          <Text className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {validationError}
          </Text>
        )}
        <Button
          fullWidth
          loading={guardando}
          onPress={() =>
            void handleSubmit(submit, (errores) =>
              // El motivo de verdad, no una frase fija que pedía lo que no faltaba.
              setValidationError(
                (errores.turnos?.message as string | undefined) ??
                  (errores.turnos?.root?.message as string | undefined) ??
                  tx("Revisa los campos marcados."),
              ),
            )()
          }
        >
          {editing ? tx("Continuar") : tx("Invitar guardia")}
        </Button>
      </ScrollView>
    </View>
  );
}
