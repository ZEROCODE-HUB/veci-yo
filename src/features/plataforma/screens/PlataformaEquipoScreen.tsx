import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { DesplazableConTeclado } from "@/shared/layouts";
import { Badge, Button, Card, Input, Select, Cargando } from "@/shared/components/ui";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import { ROLES_PLATAFORMA } from "../services/plataforma.repo";
import { useStaffPlataforma } from "../hooks/usePlataforma";

/**
 * El equipo de la plataforma.
 *
 * Repartir este rol es lo más delicado que hay en el producto, así que el
 * camino está hecho en dos pasos a propósito: primero se **busca** la cuenta por
 * su correo y se ve de quién es, y solo después se le da el rol. Escribir un
 * correo y pulsar «dar permisos» en un paso es como se le dan permisos de dueño
 * a quien no era.
 *
 * Dos reglas que la base impone y aquí solo se explican:
 *
 *   · nadie se cambia su propio rol, ni para darse ni para quitarse nada;
 *   · no se puede quitar al último dueño, porque el camino de vuelta sería la
 *     clave de servicio del proyecto.
 */

const ROLES = [
  { label: tx("Soporte: atiende las PQRS de la app"), value: "soporte" },
  { label: tx("Dueño: todo, y reparte este rol"), value: "dueno" },
];

export function PlataformaEquipoScreen() {
  const addToast = useUIStore((s) => s.addToast);
  const { staff, cargando, error, usuarioId, esDueno, buscar, dar, quitar } =
    useStaffPlataforma();

  const [correo, setCorreo] = useState("");
  // «Buscar» sin correo: se dice debajo del campo en vez de no hacer nada.
  const [faltaCorreo, setFaltaCorreo] = useState(false);
  /** A quién se está a punto de quitar el rol: el segundo toque lo confirma. */
  const [porQuitar, setPorQuitar] = useState<string | null>(null);
  const [rol, setRol] = useState("soporte");
  const [encontrada, setEncontrada] = useState<{
    usuarioId: string;
    nombre: string;
    yaEsStaff: boolean;
  } | null>(null);

  const buscarCuenta = async () => {
    if (!correo.trim()) {
      setFaltaCorreo(true);
      return;
    }
    setEncontrada(null);
    try {
      const resultado = await buscar.mutateAsync(correo.trim());
      if (!resultado) {
        addToast(
          tx("No hay ninguna cuenta con ese correo. Que se registre primero."),
          "error",
        );
        return;
      }
      setEncontrada(resultado);
    } catch (e) {
      addToast(mensajeDeError(e, tx("No se pudo buscar la cuenta")), "error");
    }
  };

  const darElRol = async () => {
    if (!encontrada) return;
    try {
      await dar.mutateAsync({ usuarioId: encontrada.usuarioId, rol: rol as "dueno" | "soporte" });
      addToast(tx`${encontrada.nombre} ya opera la plataforma`, "success");
      setEncontrada(null);
      setCorreo("");
    } catch (e) {
      addToast(mensajeDeError(e, tx("No se pudo dar el rol")), "error");
    }
  };

  if (cargando) {
    return (
      <Cargando texto={tx("el equipo")} />
    );
  }

  return (
    <DesplazableConTeclado
      className="flex-1 bg-gray-50"
      contentContainerClassName="p-4 gap-4"
    >
      {error ? (
        <Card className="p-4">
          <Text className="text-sm text-danger">
            {mensajeDeError(error, tx("No se pudo cargar el equipo"))}
          </Text>
        </Card>
      ) : null}

      <Card className="p-0">
        <Text className="p-4 text-base font-semibold text-gray-900">
          {tx("Quién opera Veciyo")}
        </Text>
        {staff.map((m) => (
          <View key={m.usuarioId} className="border-t border-gray-100 p-4">
            <View className="flex-row items-start justify-between gap-3">
              <View className="flex-1">
                <Text className="text-sm font-semibold text-gray-900">
                  {m.nombre}
                </Text>
                <Text className="text-xs text-gray-500">
                  {tx`${ROLES_PLATAFORMA[m.rol]} · desde ${m.creadoEn}`}
                </Text>
                {m.nota ? (
                  <Text className="mt-1 text-xs text-gray-400">{m.nota}</Text>
                ) : null}
              </View>
              {m.activo ? null : <Badge status="Cancelado">{tx("Retirado")}</Badge>}
            </View>

            {/*
              «Quitar» solo sobre otra persona, y solo si es el dueño quien
              mira. La base rechaza las dos cosas igual; esconder el botón es
              para no ofrecer lo que va a fallar.
            */}
            {esDueno && m.activo && m.usuarioId !== usuarioId ? (
              <Button
                variant={porQuitar === m.usuarioId ? "danger" : "secondary"}
                size="sm"
                onPress={async () => {
                  // Quitaba el rol al primer toque, sin preguntar.
                  if (porQuitar !== m.usuarioId) {
                    setPorQuitar(m.usuarioId);
                    return;
                  }
                  try {
                    await quitar.mutateAsync(m.usuarioId);
                    setPorQuitar(null);
                    addToast(tx`${m.nombre} ya no opera la plataforma`, "success");
                  } catch (e) {
                    addToast(
                      mensajeDeError(e, tx("No se pudo quitar el rol")),
                      "error",
                    );
                  }
                }}
                // Gira esta fila mientras se quita; ninguna otra se pulsa a la vez (13/11/2026).
                loading={quitar.isPending && quitar.variables === m.usuarioId}
                disabled={quitar.isPending}
                style={{ marginTop: 12, alignSelf: "flex-start" }}
              >
                {porQuitar === m.usuarioId
                  ? tx`Confirmar: quitarle el rol a ${m.nombre}`
                  : tx("Quitarle el rol")}
              </Button>
            ) : null}

            {m.usuarioId === usuarioId ? (
              <Text className="mt-2 text-xs text-gray-400">
                {tx("Eres tú. Tu propio rol no te lo puedes cambiar: tiene que hacerlo otro dueño.")}
              </Text>
            ) : null}
          </View>
        ))}
      </Card>

      {esDueno ? (
        <Card className="gap-4 p-4">
          <Text className="text-base font-semibold text-gray-900">
            {tx("Añadir a alguien")}
          </Text>
          <Text className="text-xs leading-5 text-gray-500">
            {tx("Tiene que tener ya una cuenta en Veciyo. Primero se busca, para que veas de quién es antes de darle nada.")}
          </Text>

          <Input
            label={tx("Correo de la cuenta *")}
            value={correo}
            onChangeText={(texto) => {
              setCorreo(texto);
              setFaltaCorreo(false);
              // Si se cambia el correo, lo encontrado antes deja de valer: sin
              // esto se podría dar el rol a una cuenta distinta de la que se ve.
              setEncontrada(null);
            }}
            type="email"
            placeholder={tx("alguien@correo.com")}
            error={faltaCorreo ? tx("Escribe el correo de la cuenta") : undefined}
          />
          <Button
            variant="secondary"
            onPress={buscarCuenta}
            fullWidth
            loading={buscar.isPending}
          >
            {tx("Buscar la cuenta")}
          </Button>

          {encontrada ? (
            <View className="gap-4 rounded-xl bg-gray-100 p-4">
              <View>
                <Text className="text-sm font-semibold text-gray-900">
                  {encontrada.nombre}
                </Text>
                <Text className="text-xs text-gray-500">{correo}</Text>
                {encontrada.yaEsStaff ? (
                  <Text className="mt-1 text-xs text-warning">
                    {tx("Ya estaba en el equipo. Al guardar se le cambia el rol.")}
                  </Text>
                ) : null}
              </View>
              <Select
                label={tx("Con qué alcance *")}
                value={rol}
                options={ROLES}
                onChange={(valor) => setRol(String(valor))}
              />
              <Button onPress={darElRol} fullWidth loading={dar.isPending}>
                {tx("Darle el rol")}
              </Button>
            </View>
          ) : null}
        </Card>
      ) : (
        <Card className="p-4">
          <Text className="text-xs leading-5 text-gray-500">
            {tx("Repartir este rol es solo del dueño de la plataforma.")}
          </Text>
        </Card>
      )}
    </DesplazableConTeclado>
  );
}
