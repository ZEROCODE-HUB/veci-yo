import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React, { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  BottomSheet,
  BottomSheetOption,
  Button,
  EnlaceDeInvitacion,
  Modal,
} from "@/shared/components";
import { PageHeader, useRellenoParaElFlotante } from "@/shared/layouts";
import { Coadministrador } from "@/shared/types";
import { useUIStore } from "@/stores";
import { CoadministradorForm } from "../components/coadministradores";
import { useAdministradorCoadministradores } from "../hooks/useAdministradorCoadministradores";
import type { CoadministradorFormValues } from "../types/coadministradores";

const PERMISSIONS = [
  {
    key: "actualizarResidentes",
    label: tx("Gestionar residentes"),
    description:
      tx("Alta, edición y baja de residentes, inquilinos y propietarios del padrón"),
  },
  {
    key: "contestarChat",
    label: tx("Responder chats"),
    description: tx("Responder y gestionar los chats de residentes y de portería"),
  },
  {
    key: "modificarSeguridad",
    label: tx("Gestionar seguridad"),
    description:
      tx("Crear y editar guardias, porterías, turnos y personal de vigilancia"),
  },
  {
    key: "modificarCuadroHonor",
    label: tx("Administrar cuadro de honor"),
    description:
      tx("Editar ranking, medallas, logros y reconocimientos por departamento"),
  },
  {
    key: "visualizarVisitas",
    label: tx("Consultar visitas"),
    description:
      tx("Acceso de solo lectura a todas las visitas (familiares, profesionales, huéspedes temporales)"),
  },
  {
    key: "visualizarCorrespondencia",
    label: tx("Consultar correspondencia"),
    description:
      tx("Ver toda la paquetería y encomiendas registradas en el edificio"),
  },
  {
    key: "visualizarZonasComunes",
    label: tx("Consultar zonas comunes"),
    description:
      tx("Ver reservas, disponibilidad y ocupación de amenidades (piscina, gimnasio, BBQ, etc.)"),
  },
  {
    // Para Claude 175 (30/10/2026): justo debajo de «Consultar zonas comunes».
    key: "aceptarReservasZonas",
    label: tx("Aceptar reservas de zonas comunes"),
    description:
      tx("Aprobar o rechazar las reservas de zonas comunes que hacen los vecinos"),
  },
  {
    key: "visualizarEncuestas",
    label: tx("Consultar encuestas"),
    description:
      tx("Ver encuestas activas, historial y resultados de participación"),
  },
] as const;

function initials(item: Coadministrador) {
  return `${item.nombre?.[0] || ""}${item.apellido?.[0] || ""}`.toUpperCase();
}

function permissionSummary(item: Coadministrador) {
  if (!item.permisos) return { visible: [], remaining: 0, inherited: true };
  const enabled = PERMISSIONS.filter(({ key }) => item.permisos?.[key]);
  return {
    visible: enabled.slice(0, 4),
    remaining: Math.max(0, enabled.length - 4),
    inherited: false,
  };
}

export function CoadministradoresScreen() {
  const relleno = useRellenoParaElFlotante();
  const {
    data: items = [],
    cargando,
    saveCoadministrador,
    deleteCoadministrador,
    invitarCoadministrador,
    invitando,
    guardando,
  } = useAdministradorCoadministradores();
  const [enlace, setEnlace] = useState<string | null>(null);
  const [invitado, setInvitado] = useState("");
  const addToast = useUIStore((state) => state.addToast);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Coadministrador | null>(null);
  const [menuItem, setMenuItem] = useState<Coadministrador | null>(null);
  const [deleteItem, setDeleteItem] = useState<Coadministrador | null>(null);
  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (item: Coadministrador) => {
    setMenuItem(null);
    setEditing(item);
    setFormOpen(true);
  };
  const closeForm = () => {
    setFormOpen(false);
    setEditing(null);
  };
  const save = (formValue: CoadministradorFormValues) => {
    if (editing?.uuid && !editing.esInvitacion) {
      /*
        A quien ya es miembro se le editan nombre, contacto y permisos. El
        formulario se cierra **cuando se guardó**: se cerraba al pulsar, con
        «Coadministrador actualizado», y si fallaba se perdía lo escrito.
      */
      saveCoadministrador(editing.uuid, {
        nombre:
          `${formValue.nombre.trim()} ${formValue.apellido.trim()}`.trim(),
        celular: formValue.celular.trim(),
        codigoPais: formValue.codigoPais,
        permisos: formValue.permisos,
      })
        .then(closeForm)
        // El motivo ya salió en pantalla (`onError` del hook).
        .catch(() => undefined);
      return;
    }

    /*
      El alta es una invitacion: necesita cuenta para iniciar sesion.

      El celular **y su pais** van con ella desde el 05/10/2026 --antes se
      escribia y se perdia, porque la invitacion no tenia donde guardarlo-- y
      la base los copia a la membresia al aceptarse. Los permisos siguen sin
      viajar: se aplican editando, cuando ya hay membresia.
    */
    invitarCoadministrador({
      nombre: formValue.nombre.trim(),
      apellido: formValue.apellido.trim(),
      correo: formValue.correo.trim(),
      celular: formValue.celular.trim(),
      codigoPais: formValue.codigoPais,
      permisos: formValue.permisos,
    })
      .then((resultado) => {
        closeForm();
        if (resultado.correoEnviado) {
          addToast(tx("Invitación enviada por correo"), "success");
          return;
        }
        setInvitado(formValue.nombre.trim());
        setEnlace(resultado.enlace);
      })
      .catch(() => undefined);
  };
  const confirmDelete = () => {
    if (!deleteItem) return;
    deleteCoadministrador(deleteItem.uuid ?? "", deleteItem.esInvitacion);
    setDeleteItem(null);
  };

  return (
    <View className="flex-1 bg-bg-app">
      <PageHeader title={tx("Coadministradores")} />
      <ScrollView contentContainerStyle={{ paddingBottom: relleno }} className="flex-1" contentContainerClassName="p-4 gap-3">
        <View className="rounded-2xl bg-white p-4">
          <Text className="text-sm leading-5 text-gray-500">
            {tx("Define qué puede hacer cada coadministrador. Activa solo los permisos necesarios para su rol; los permisos de solo lectura no permiten editar.")}
          </Text>
        </View>
        <View className="items-end">
          <Button size="sm" onPress={openCreate}>
            <Ionicons name="add" size={18} color={theme.colors.text} />
            <Text className="ml-1 font-semibold text-gray-900">{tx("Agregar")}</Text>
          </Button>
        </View>
        {/* Mientras se piden, no se afirma que no hay ninguno. */}
        {items.length === 0 ? (
          <View className="items-center rounded-2xl bg-white p-8">
            <Text className="mb-2 text-3xl">{cargando ? "⏳" : "👤"}</Text>
            <Text className="text-sm text-gray-500">
              {cargando
                ? tx("Buscando los coadministradores...")
                : tx("No hay coadministradores registrados.")}
            </Text>
          </View>
        ) : (
          items.map((item) => {
            const summary = permissionSummary(item);
            return (
              <View
                key={item.id}
                className="flex-row items-start gap-3 rounded-2xl bg-white p-4"
                style={{
                  elevation: 2,
                  shadowColor: theme.colors.shadow,
                  shadowOpacity: 0.06,
                  shadowRadius: 7,
                  shadowOffset: { width: 0, height: 2 },
                }}
              >
                <View className="h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50">
                  <Text className="text-base font-bold text-blue-700">
                    {initials(item)}
                  </Text>
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-base font-semibold text-gray-900">
                      {item.nombre} {item.apellido}
                    </Text>
                    {/* Una invitacion sin aceptar se listaba igual que quien ya
                        tiene acceso: el administrador miraba la lista y creia
                        que esa persona ya podia entrar. */}
                    {item.esInvitacion && (
                      <Text
                        className="rounded-full px-2 py-0.5 text-2xs font-semibold"
                        style={{
                          backgroundColor: theme.colors.bgMuted,
                          color: theme.colors.textSecondary,
                        }}
                      >
                        {tx("Invitación sin aceptar")}
                      </Text>
                    )}
                  </View>
                  <View className="mt-1 gap-0.5">
                    <Text className="text-xs text-gray-500">
                      📧 {item.correo}
                    </Text>
                    {Boolean(item.celular) && (
                      <Text className="text-xs text-gray-500">
                        📱 {item.celular}
                      </Text>
                    )}
                  </View>
                  <View className="mt-2 flex-row flex-wrap gap-1">
                    {summary.inherited ? (
                      <Text className="text-2xs text-gray-400">
                        {tx("Todos los permisos (heredado)")}
                      </Text>
                    ) : (
                      <>
                        {summary.visible.map(({ key, label }) => (
                          <View
                            key={key}
                            className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5"
                          >
                            <Text className="text-2xs text-gray-500">
                              {label}
                            </Text>
                          </View>
                        ))}
                        {summary.remaining > 0 && (
                          <View className="rounded-full bg-blue-50 px-2 py-0.5">
                            <Text className="text-2xs text-blue-700">
                              {tx`+${summary.remaining} más`}
                            </Text>
                          </View>
                        )}
                      </>
                    )}
                  </View>
                </View>
                <Pressable
                  hitSlop={10}
                  accessibilityLabel={tx`Opciones de ${item.nombre}`}
                  onPress={() => setMenuItem(item)}
                  className="h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-gray-50"
                >
                  <Ionicons
                    name="ellipsis-vertical"
                    size={20}
                    color={theme.colors.textStrong}
                  />
                </Pressable>
              </View>
            );
          })
        )}
        <View className="h-2" />
      </ScrollView>

      <BottomSheet visible={!!menuItem} onClose={() => setMenuItem(null)}>
        <BottomSheetOption
          label={tx("Editar")}
          onPress={() => menuItem && openEdit(menuItem)}
        />
        <BottomSheetOption
          label={tx("Eliminar")}
          variant="danger"
          onPress={() => {
            setDeleteItem(menuItem);
            setMenuItem(null);
          }}
        />
      </BottomSheet>

      <Modal
        visible={formOpen}
        onClose={closeForm}
        title={editing ? tx("Editar coadministrador") : tx("Agregar coadministrador")}
      >
        <CoadministradorForm
          editing={editing}
          guardando={invitando || guardando}
          onSave={(values) => {
            save(values);
          }}
        />
      </Modal>

      <Modal
        visible={!!deleteItem}
        onClose={() => setDeleteItem(null)}
        title={tx("Eliminar coadministrador")}
      >
        <View className="gap-4 text-center">
          <Text className="text-base text-center text-gray-900">
            {tx("¿Eliminar a")}{" "}
            <Text className="font-bold">
              {deleteItem?.nombre} {deleteItem?.apellido}
            </Text>
            ?
          </Text>
          <Text className="-mt-2 text-sm text-center text-gray-500">
            {tx("Perderá todos los privilegios de administración.")}
          </Text>
          <Button variant="danger" fullWidth onPress={confirmDelete}>
            {tx("Eliminar")}
          </Button>
          <Button variant="ghost" fullWidth onPress={() => setDeleteItem(null)}>
            {tx("Cancelar")}
          </Button>
        </View>
      </Modal>
      <EnlaceDeInvitacion
        enlace={enlace}
        nombre={invitado}
        onCerrar={() => setEnlace(null)}
      />
    </View>
  );
}
