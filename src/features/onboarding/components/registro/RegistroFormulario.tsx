import { tx } from "@/shared/idioma";
import { useRef } from "react";
import { View, Text, Pressable, type TextInput } from "react-native";
import { Controller } from "react-hook-form";
import {
  Button,
  Cargando,
  CampoTelefono,
  Checkbox,
  EtiquetaDelCampo,
  Input,
  Select,
} from "@/shared/components";
import { useRegistro } from "../../hooks/useRegistro";
import { CodigoDeConfirmacion } from "./CodigoDeConfirmacion";
interface RegistroFormularioProps {
  onAbrirTerminos: () => void;
}

export function RegistroFormulario({
  onAbrirTerminos,
}: RegistroFormularioProps) {
  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
    terminosAceptados,
    terminosError,
    setTerminosAceptados,
    setTerminosError,
    onSubmit,
    registrando,
    correoPorConfirmar,
    cambiarDeCorreo,
    listo,
    contrasenaMin,
    tiposDocumento,
    pistaDelDocumento,
  } = useRegistro();

  /*
    El botón «Siguiente» del teclado pasa al campo de abajo (13/11/2026,
    pedido del cliente). El tipo de documento es un desplegable y no recibe
    el foco: del teléfono se salta a la identificación.
  */
  const apellidoRef = useRef<TextInput>(null);
  const correoRef = useRef<TextInput>(null);
  const telefonoRef = useRef<TextInput>(null);
  const identificacionRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  /*
    La cuenta existe y falta confirmarla. Se dice aquí, en lugar del
    formulario: dejarlo a la vista invita a registrarse otra vez.
  */
  if (correoPorConfirmar) {
    return <CodigoDeConfirmacion correo={correoPorConfirmar} onCambiarDeCorreo={cambiarDeCorreo} />;
  }

  // Los largos que valida el formulario vienen de la base.
  if (!listo) return <Cargando variante="enLinea" />;

  return (
    <View className="gap-3.5">
      <Controller
        control={control}
        name="nombre"
        render={({ field: { onChange, value } }) => (
          <Input
            label={tx("Nombre/s *")}
            soloLetras
            value={value}
            onChangeText={onChange}
            placeholder={tx("Ej: María José")}
            error={errors.nombre?.message}
            returnKeyType="next"
            onSubmitEditing={() => apellidoRef.current?.focus()}
            showEditIcon={false}
          />
        )}
      />
      <Controller
        control={control}
        name="apellido"
        render={({ field: { onChange, value } }) => (
          <Input
            label={tx("Apellido/s *")}
            soloLetras
            value={value}
            onChangeText={onChange}
            placeholder={tx("Ej: Rodríguez Paz")}
            error={errors.apellido?.message}
            ref={apellidoRef}
            returnKeyType="next"
            onSubmitEditing={() => correoRef.current?.focus()}
            showEditIcon={false}
          />
        )}
      />
      <Controller
        control={control}
        name="correo"
        render={({ field: { onChange, value } }) => (
          <Input
            label={tx("Correo *")}
            value={value}
            onChangeText={onChange}
            placeholder={tx("tu@correo.com")}
            type="email"
            error={errors.correo?.message}
            ref={correoRef}
            returnKeyType="next"
            onSubmitEditing={() => telefonoRef.current?.focus()}
            showEditIcon={false}
          />
        )}
      />

      <CampoTelefono
        label={tx("Número de teléfono *")}
        codigoPais={watch("codigoPais")}
        onCodigoPaisChange={(codigo) =>
          setValue("codigoPais", codigo, { shouldValidate: true })
        }
        telefono={watch("telefono")}
        onTelefonoChange={(numero) =>
          setValue("telefono", numero, { shouldValidate: true })
        }
        placeholder="300 123 4567"
        error={errors.telefono?.message ?? errors.codigoPais?.message}
        ref={telefonoRef}
        returnKeyType="next"
        onSubmitEditing={() => identificacionRef.current?.focus()}
      />

      <View className="flex-row gap-2.5 items-start">
        <View className="flex-1">
          <EtiquetaDelCampo label={tx("Tipo *")} />
          <Controller
            control={control}
            name="tipoDocumento"
            render={({ field: { onChange, value } }) => (
              <Select
                value={value}
                options={tiposDocumento}
                onChange={onChange}
                placeholder={tx("Seleccionar")}
              />
            )}
          />
          {errors.tipoDocumento && (
            <Text className="text-xs text-danger mt-1.5 font-medium">
              {errors.tipoDocumento.message}
            </Text>
          )}
        </View>
        <View className="flex-[1.4]">
          <Controller
            control={control}
            name="identificacion"
            render={({ field: { onChange, value } }) => (
              <Input
                label={tx("Identificación *")}
                value={value}
                onChangeText={onChange}
                placeholder={tx("N° de documento")}
                error={errors.identificacion?.message}
                ref={identificacionRef}
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
                showEditIcon={false}
              />
            )}
          />
          {/*
            Lo que acepta el tipo elegido, antes de escribir (23/11/2026): el aviso
            «Revisa el número» se confundía con el del teléfono.
          */}
          {!errors.identificacion && pistaDelDocumento(watch("tipoDocumento")) ? (
            <Text className="text-xs text-gray-500 mt-1">
              {pistaDelDocumento(watch("tipoDocumento"))}
            </Text>
          ) : null}
        </View>
      </View>

      <Controller
        control={control}
        name="password"
        render={({ field: { onChange, value } }) => (
          <Input
            label={tx("Contraseña *")}
            value={value}
            onChangeText={onChange}
            placeholder={contrasenaMin ? tx`Mínimo ${contrasenaMin} caracteres` : ""}
            type="password"
            error={errors.password?.message}
            ref={passwordRef}
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
            showEditIcon={false}
          />
        )}
      />
      <Controller
        control={control}
        name="confirmPassword"
        render={({ field: { onChange, value } }) => (
          <Input
            label={tx("Repetir contraseña *")}
            value={value}
            onChangeText={onChange}
            placeholder={tx("Repite tu contraseña")}
            type="password"
            error={errors.confirmPassword?.message}
            ref={confirmRef}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (terminosAceptados) void handleSubmit(onSubmit)();
            }}
            showEditIcon={false}
          />
        )}
      />

      <View className="py-2">
        <View className="flex-row">
          <Checkbox
            checked={terminosAceptados}
            onChange={(value) => {
              setTerminosAceptados(value);
              setTerminosError(false);
            }}
            label={`${tx("Acepto los")} `}
            error={terminosError}
          />
          <Pressable onPress={onAbrirTerminos}>
            <Text className="text-sm text-secondary underline">
              {tx("términos y condiciones")}
            </Text>
          </Pressable>
        </View>
        {terminosError && (
          <Text className="text-xs text-danger mt-1.5 font-medium">
            {tx("Tienes que aceptar los términos para continuar")}
          </Text>
        )}
      </View>

      <Button
        onPress={handleSubmit(onSubmit)}
        disabled={!terminosAceptados}
        loading={registrando}
      >
        {tx("Registrarse")}
      </Button>
    </View>
  );
}
