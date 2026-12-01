import { tx } from "@/shared/idioma";
import { useEffect } from "react";
import { View, Text, Pressable } from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Cargando, Input } from "@/shared/components";
import { esquemaLogin, type LoginFormData } from "../../schemas";
import { useLogin } from "../../hooks/useLogin";
import { GoogleIcon } from "./GoogleIcon";

interface LoginFormularioProps {
  onRegistrar: () => void;
  onRecuperar: () => void;
  /**
   * El correo de la invitación que se estaba mirando (16/11/2026): quien llega
   * desde ella solo tiene que poner su contraseña.
   */
  correoInicial?: string;
}

export function LoginFormulario({
  onRegistrar,
  onRecuperar,
  correoInicial,
}: LoginFormularioProps) {
  const { handleLogin, handleGoogle, ingresando, entrandoConGoogle } =
    useLogin();
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormData>({
    resolver: zodResolver(esquemaLogin),
    defaultValues: { correo: correoInicial ?? "", password: "" },
  });
  /*
    El inicio de sesión puede estar ya montado debajo de la invitación: el
    valor inicial no le llega, así que se pone al cambiar.
  */
  useEffect(() => {
    if (correoInicial) setValue("correo", correoInicial);
  }, [correoInicial, setValue]);

  return (
    <>
      <View className="gap-3.5">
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
              showEditIcon={false}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, value } }) => (
            <Input
              label={tx("Contraseña *")}
              value={value}
              onChangeText={onChange}
              placeholder="••••••••"
              type="password"
              error={errors.password?.message}
              showEditIcon={false}
            />
          )}
        />

        {/* Mientras se entra con Google, el otro camino espera (13/11/2026). */}
        <Button
          onPress={handleSubmit(handleLogin)}
          loading={ingresando}
          disabled={entrandoConGoogle}
        >
          {tx("Iniciar sesión")}
        </Button>
        {/*
          `disabled` y no `loading`: lo de dentro no es un texto, y `loading`
          lo cambiaría por la rueda sin decir de qué. Sin bloquearlo, pulsar
          dos veces abría dos ventanas de Google.
        */}
        <Button
          variant="secondary"
          onPress={handleGoogle}
          disabled={entrandoConGoogle || ingresando}
        >
          <View className="flex-row items-center gap-2">
            <Text className="text-base font-semibold text-gray-700">
              {tx("Iniciar sesión con Google")}
            </Text>
            {/* La rueda en lugar del logo: el texto sigue diciendo qué espera. */}
            {entrandoConGoogle ? (
              <Cargando variante="control" texto={tx("la entrada con Google")} />
            ) : (
              <GoogleIcon />
            )}
          </View>
        </Button>

        <View className="items-center gap-1.5 mt-1.5">
          <Pressable onPress={onRegistrar}>
            <Text className="text-base font-bold text-gray-900 underline">
              {tx("Registrarse")}
            </Text>
          </Pressable>
          <Pressable onPress={onRecuperar}>
            <Text className="text-base font-bold text-gray-900 underline">
              {tx("Recuperar contraseña")}
            </Text>
          </Pressable>
        </View>
      </View>

    </>
  );
}
