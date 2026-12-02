import { tx } from "@/shared/idioma";
import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { Button, Input, Modal } from "@/shared/components";

interface Props {
  /** El edificio al que se le invita la administración. `null`: cerrado. */
  edificio: { id: string; nombre: string } | null;
  enviando: boolean;
  onInvitar: (datos: { nombre: string; correo: string }) => void;
  onCerrar: () => void;
}

/**
 * A quién se invita a administrar un edificio que no tiene a nadie.
 *
 * Es la segunda oportunidad de lo que el alta pregunta una sola vez: si allí
 * no se dio un correo, o el enlace se perdió o caducó, hasta el 13/10/2026 no
 * había forma de arreglarlo desde el panel.
 */
export function InvitarAdministracion({
  edificio,
  enviando,
  onInvitar,
  onCerrar,
}: Props) {
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [errores, setErrores] = useState<{ nombre?: string; correo?: string }>(
    {},
  );

  // La ventana se queda montada: al cambiar de edificio se vacía.
  useEffect(() => {
    setNombre("");
    setCorreo("");
    setErrores({});
  }, [edificio?.id]);

  const enviar = () => {
    const nuevos: { nombre?: string; correo?: string } = {};
    if (!nombre.trim()) nuevos.nombre = tx("¿Cómo se llama quien lo administra?");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo.trim())) {
      nuevos.correo = correo.trim()
        ? tx("Ese correo no parece válido")
        : tx("Escribe el correo");
    }
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;
    onInvitar({ nombre: nombre.trim(), correo: correo.trim() });
  };

  return (
    <Modal
      visible={Boolean(edificio)}
      onClose={onCerrar}
      title={tx("Invitar a la administración")}
    >
      <View className="gap-3">
        <Text className="text-sm text-gray-500">
          {edificio?.nombre}{" "}{tx("no tiene a nadie en administración. Le llega un correo con la invitación: al abrirlo, la app le dice si tiene que iniciar sesión o crear su cuenta, y la acepta. Si ya había una invitación sin aceptar, esta la reemplaza.")}
        </Text>
        <Input
          label={tx("Nombre *")}
          soloLetras
          placeholder={tx("Nombre y apellido")}
          value={nombre}
          onChangeText={setNombre}
          error={errores.nombre}
        />
        <Input
          label={tx("Correo *")}
          placeholder={tx("correo@ejemplo.com")}
          type="email"
          value={correo}
          onChangeText={setCorreo}
          error={errores.correo}
        />
        <Button fullWidth loading={enviando} onPress={enviar}>
          <Text>{tx("Enviar la invitación")}</Text>
        </Button>
        <Button variant="ghost" fullWidth onPress={onCerrar}>
          <Text>{tx("Cancelar")}</Text>
        </Button>
      </View>
    </Modal>
  );
}
