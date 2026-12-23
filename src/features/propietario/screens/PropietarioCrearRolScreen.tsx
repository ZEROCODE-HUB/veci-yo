import { tx } from "@/shared/idioma";
import { useRellenoParaElFlotante } from "@/shared/layouts";
import React from "react";
import { View, Text, ScrollView } from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import { Cargando, Modal } from "@/shared/components";
import type { PropietarioStackParamList } from "@/shared/types";
import { usePropietarioRol } from "../hooks/usePropietarioRol";
import { PropietarioRolForm } from "../components/roles";
import { useUnidadActiva } from "@/shared/hooks";

type RouteType = RouteProp<PropietarioStackParamList, "CrearRol">;

export function PropietarioCrearRolScreen() {
  const relleno = useRellenoParaElFlotante();
  const navigation = useNavigation();
  const route = useRoute<RouteType>();
  const editData = route.params?.editar;
  const form = usePropietarioRol(editData);
  // El contacto de emergencia lo ponen el propietario o el inquilino líder (18/11/2026).
  const rolEnLaVivienda = useUnidadActiva()?.rol;
  const puedePonerContacto = rolEnLaVivienda === "propietario" || rolEnLaVivienda === "inquilino_lider";
  const cerrarExito = () => {
    form.setShowSuccess(false);
    navigation.goBack();
  };

  /*
    Esta pantalla solo edita. Dar de alta a alguien es «Invitar a la
    vivienda», que es el unico camino desde el 09/10/2026. Si se llega aqui
    sin nadie a quien editar, se dice en vez de enseñar un formulario que no
    guardaria nada.
  */
  if (!editData) {
    return (
      <View className="flex-1 bg-gray-50 p-4">
        <Text className="text-sm text-gray-500">
          {tx("Para agregar a alguien a la vivienda usa «Invitar a alguien a la vivienda», en Configuración.")}
        </Text>
      </View>
    );
  }

  // El largo del nombre y del teléfono vienen de la base.
  if (!form.listo) return <Cargando texto={tx("el formulario")} />;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: relleno }}
      className="flex-1 bg-gray-50"
      contentContainerClassName="p-4 gap-3"
    >
      <PropietarioRolForm
        control={form.control}
        rol={form.watch("rol")}
        onSubmit={form.guardar}
        editando={form.esEdicion}
        guardando={form.guardando}
        puedePonerContacto={puedePonerContacto}
      />
      <Modal
        visible={form.showSuccess}
        onClose={cerrarExito}
        title={tx("Cambios guardados")}
      >
        <View className="text-center py-2">
          <Text
            className="text-base text-gray-900 text-center"
            style={{ lineHeight: 22 }}
          >
            {tx`Los cambios de ${editData?.nombre ?? tx("esta persona")} quedaron guardados.`}
          </Text>
        </View>
      </Modal>
    </ScrollView>
  );
}
