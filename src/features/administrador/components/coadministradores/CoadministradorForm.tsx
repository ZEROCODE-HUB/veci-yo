import { tx } from "@/shared/idioma";
import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Button,
  Cargando,
  CampoTelefono,
  Input,
  Toggle,
} from "@/shared/components";
import { useParametrosDeLaBase } from "@/shared/hooks";
import { Text, View } from "react-native";
import type { Coadministrador } from "@/shared/types";
import { coadministradorSchemaPara } from "../../schemas/coadministradores.schema";
import {
  PERMISOS_COADMIN,
  permisosCoadministradorIniciales,
  type CoadministradorFormValues,
} from "../../types/coadministradores";
import { paisPorDefecto } from "@/shared/constants";
/**
 * Con qué arranca cada interruptor antes de lo guardado.
 *
 * A un coadministrador que ya es miembro, una clave que no tiene guardada le
 * cuenta como **permitida**: es lo que hace `puede_coadmin` en la base. El
 * formulario la pintaba apagada, así que abrir y guardar sin tocar nada le
 * quitaba en silencio los permisos que no tenía escritos (17/10/2026). Un alta
 * nueva sí arranca con todo apagado: se da lo que se marca.
 */
export function permisosDeArranque(editing: Coadministrador | null) {
  const iniciales = permisosCoadministradorIniciales();
  if (!editing || editing.esInvitacion) return iniciales;
  return Object.fromEntries(
    Object.keys(iniciales).map((clave) => [clave, true]),
  ) as typeof iniciales;
}

export function CoadministradorForm({
  editing,
  guardando = false,
  onSave,
}: {
  editing: Coadministrador | null;
  /** Mientras se guarda o se emite la invitación: el botón espera. */
  guardando?: boolean;
  onSave: (value: CoadministradorFormValues) => void;
}) {
  // A quien ya es miembro no se le pide el correo; a una invitación, sí.
  const esAlta = !editing || Boolean(editing.esInvitacion);
  /*
    Memorizado sobre `editing`: se construia en cada render, asi que el efecto
    que rellena el formulario no podia depender de el sin resetear lo que la
    persona estuviera escribiendo. Depender de `editing` a secas funcionaba, y
    dejaba la dependencia diciendo menos de lo que el efecto usa.
  */
  const initial = useMemo<CoadministradorFormValues>(
    () => ({
      nombre: editing?.nombre || "",
      apellido: editing?.apellido || "",
      correo: editing?.correo || "",
      celular: editing?.celular || "",
      codigoPais: editing?.codigoPais || paisPorDefecto(),
      permisos: {
        ...permisosDeArranque(editing),
        ...(editing?.permisos || {}),
      },
    }),
    [editing],
  );
  // El largo del celular es el de la base; sin él no se pinta el formulario.
  const parametros = useParametrosDeLaBase();
  const esquema = useMemo(
    () =>
      parametros.listo
        ? coadministradorSchemaPara(esAlta, {
            min: parametros.numero("telefono_largo_minimo"),
            max: parametros.numero("telefono_largo_maximo"),
          })
        : null,
    [parametros, esAlta],
  );
  const { control, handleSubmit, reset, setValue, watch } = useForm<CoadministradorFormValues>({
    resolver: esquema ? zodResolver(esquema) : undefined,
    defaultValues: initial,
  });
  useEffect(() => reset(initial), [initial, reset]);
  if (!esquema) return <Cargando variante="enLinea" />;
  return (
    <View className="gap-3">
      <Controller
        control={control}
        name="nombre"
        render={({ field, fieldState }) => (
          <Input
            label={tx("Nombre *")}
            soloLetras
            placeholder={tx("Nombre")}
            value={field.value}
            onChangeText={field.onChange}
          error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="apellido"
        render={({ field, fieldState }) => (
          <Input
            label={tx("Apellido (opcional)")}
            soloLetras
            placeholder={tx("Apellido")}
            value={field.value}
            onChangeText={field.onChange}
          error={fieldState.error?.message}
          />
        )}
      />
      {esAlta ? (
        <Controller
          control={control}
          name="correo"
          render={({ field, fieldState }) => (
            <Input
              label={tx("Correo electrónico *")}
              placeholder={tx("correo@ejemplo.com")}
              type="email"
              value={field.value}
              onChangeText={field.onChange}
            error={fieldState.error?.message}
            />
          )}
        />
      ) : null}
      <Controller
        control={control}
        name="celular"
        render={({ fieldState }) => (
          /*
            Con su pais. El marcador de ejemplo decia «+593» --Ecuador-- de
            cuando el prototipo se copio de otro sitio, y el numero se guardaba
            con el prefijo dentro, que es lo que no se puede volver a separar.
          */
          <CampoTelefono
            label={tx("Celular (opcional)")}
            codigoPais={watch("codigoPais")}
            onCodigoPaisChange={(codigo) =>
              setValue("codigoPais", codigo, { shouldValidate: true })
            }
            telefono={watch("celular")}
            onTelefonoChange={(numero) =>
              setValue("celular", numero, { shouldValidate: true })
            }
            /*
              El aviso se retira: desde el 05/10/2026 el numero **viaja con la
              invitacion** y la base lo copia a la membresia al aceptarse. El
              aviso decia la verdad mientras se perdia, y seguir enseñandolo
              seria la otra mitad del mismo defecto.
            */
            ayuda={
              editing
                ? undefined
                : tx("Se guarda al aceptar la invitación.")
            }
          error={fieldState.error?.message}
          />
        )}
      />
      <View className="rounded-xl border border-gray-200 bg-gray-50 p-3 gap-2">
        <Text className="text-sm font-bold text-gray-900">{tx("Permisos")}</Text>
        <Text className="text-xs leading-4 text-gray-500">
          {tx("Activa o desactiva cada acceso. Los de visualización son solo lectura; los de gestión permiten crear y editar.")}
        </Text>
        {PERMISOS_COADMIN.map(([key, label, description]) => (
          <View
            key={key}
            className="flex-row items-start justify-between gap-3 border-t border-gray-200 py-2"
          >
            <View className="flex-1">
              <Text className="text-sm font-semibold text-gray-900">
                {label}
              </Text>
              <Text className="mt-0.5 text-xs leading-4 text-gray-500">
                {description}
              </Text>
            </View>
            <Controller
              control={control}
              name={`permisos.${key}`}
              render={({ field }) => (
                <Toggle value={!!field.value} onChange={field.onChange} />
              )}
            />
          </View>
        ))}
      </View>
      <Button
        fullWidth
        loading={guardando}
        onPress={() => void handleSubmit(onSave)()}
      >
        {editing ? tx("Guardar cambios") : tx("Agregar coadministrador")}
      </Button>
    </View>
  );
}
