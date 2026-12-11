import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React, { useState } from "react";
import { View, Text, Pressable, Modal, FlatList, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUbicacionStore } from "@/stores/ubicacion-store";
import { useAuthStore } from "@/stores/auth-store";
import { Logo } from "@/shared/components/ui/Logo";
import { InfoButton } from "@/shared/components/ui/InfoButton";
import {
  navigateToActiveTab,
  type NavigationLike,
} from "@/navigation/helpers/navigation.helpers";
import { useNotificacionesSinLeer } from "@/features/home/hooks/useNotificaciones";
import { VeloModal } from "@/shared/components/ui/VeloModal";
import { useElegirVivienda, useNavegacion } from "@/shared/hooks";
import { etiquetaDeRol, nombreDeVivienda } from "@/shared/services/nombreDeVivienda";
import { cambiarDeEdificio, cambiarDeRol } from "./SelectorDeRol";
import { membresiaDelRol } from "@/shared/hooks/condominioDelRol";
import { opcionesDeArriba, type OpcionDeArriba } from "./opcionesDeArriba";

type TopBarProps = {
  /**
   * La navegacion, cuando la pantalla la pasa en vez de dejar que se tome del
   * contexto.
   *
   * `NavigationLike` --lo que de verdad hace falta: navegar y mirar el estado--
   * y no el tipo de un navegador concreto: las pestanas pasan el suyo, que es
   * `BottomTabNavigationProp`, y una pantalla de stack pasa otro.
   */
  navigation?: NavigationLike;
};

export function TopBar({ navigation: navigationProp }: TopBarProps) {
  const contextNavigation = useNavegacion();
  const navigation = navigationProp ?? contextNavigation;
  const { ubicaciones } = useUbicacionStore();
  const elegirVivienda = useElegirVivienda();
  const { rolActivo, condominios, rolesDisponibles, edificioElegido, elegirEdificio } = useAuthStore();
  const sinLeer = useNotificacionesSinLeer();
  const insets = useSafeAreaInsets();

  const [open, setOpen] = useState(false);
  /*
    En un celular de 320, o con la letra grande, la etiqueta se recortaba a
    «Propietario · …» y se perdía justo la vivienda, que es lo que dice dónde
    estás (auditoría de responsividad, 25/10/2026). Ahí se esconde la palabra
    «Veciyo» --el logo se queda-- y la etiqueta puede ocupar dos líneas.
  */
  const { width, fontScale } = useWindowDimensions();
  const compacta = width < 360 || fontScale > 1.15;
  /*
    El desplegable se coloca justo debajo de la barra. Estaba a 56 fijos del
    borde, y con muesca la barra mide más: caía encima de ella.
  */
  const [altoBarra, setAltoBarra] = useState(0);

  const ubicacionActiva = ubicaciones.find((u) => u.favorito) || ubicaciones[0];
  const sinUbicaciones = ubicaciones.length === 0;

  /*
    El guardia trabaja en el edificio, no vive en el: no tiene ninguna unidad,
    asi que `ubicaciones` le viene vacia. La comprobacion de "sin ubicaciones"
    iba primero, y entonces la barra le ofrecia "Administrar mis ubicaciones"
    --una pantalla de residentes, sobre viviendas que no son suyas--. Los roles
    de condominio se resuelven antes, con el edificio en el que trabajan.
  */
  const esRolDeCondominio =
    rolActivo === "guardia" || rolActivo === "administrador";
  /*
    El nombre del edificio salia de `edificioActivo`, un campo del almacen con
    el valor **escrito a fuego** `'Las Barranqueras 246'` y sin un solo sitio
    que lo pusiera: `setEdificioActivo` no se llamaba desde ninguna parte. Asi
    que a cualquier guardia o administrador de cualquier condominio la barra le
    decia «Guardia · Las Barranqueras 246». No se notaba porque hoy solo hay un
    condominio cargado.

    Ahora sale de la membresia de condominio que trae la sesion, que es donde
    vive ese dato.
  */
  // El del rol activo, no el primero de la lista (20/11/2026, cuenta con varios edificios).
  // Y, con el mismo rol en varios edificios, el que eligió arriba (11/12/2026).
  const condominioDelRolActivo = membresiaDelRol(rolActivo, condominios, edificioElegido);
  const nombreEdificio =
    condominioDelRolActivo?.condominioNombre ||
    ubicacionActiva?.direccion ||
    ubicacionActiva?.alias ||
    "";

  const getLabel = () => {
    if (rolActivo === "guardia")
      return nombreEdificio ? `Guardia · ${nombreEdificio}` : "Portería";
    if (rolActivo === "administrador")
      return nombreEdificio ? `Admin · ${nombreEdificio}` : "Administración";
    if (sinUbicaciones) return tx("Mis viviendas");
    // El edificio y la vivienda, no solo la vivienda: es el texto que se pulsa
    // para cambiar de sitio. REVISAR-A-OJO 81.
    if (!ubicacionActiva) return "";
    // Con el rol delante (16/10/2026): «Propietario · Las Barranqueras · 102».
    const rol = etiquetaDeRol(ubicacionActiva.rol ?? rolActivo, ubicacionActiva.papel);
    return rol
      ? `${rol} · ${nombreDeVivienda(ubicacionActiva)}`
      : nombreDeVivienda(ubicacionActiva);
  };

  /*
    Una sola lista de «rol · sitio» (pedido del cliente, 06/11/2026): cada
    fila es un rol en un edificio o en una vivienda, y elegirla cambia el rol,
    la vivienda o las dos cosas. Ya no hay botón de flechas ni «Cambiar de rol»
    en Perfil.
  */
  const opciones = opcionesDeArriba({
    rolActivo,
    rolesDisponibles,
    condominios,
    ubicaciones,
    ubicacionActivaId: ubicacionActiva?.id,
    condominioActivoId: condominioDelRolActivo?.condominioId,
  });

  const handleLocationPress = () => {
    if (opciones.length > 1) {
      setOpen(true);
      return;
    }
    // Sin nada que elegir no se abre un desplegable vacio.
    if (sinUbicaciones && !esRolDeCondominio) {
      navigateToActiveTab(navigation, "InquilinoLiderUbicacion");
    }
  };

  const elegirOpcion = (opcion: OpcionDeArriba) => {
    // Primero se cierra el desplegable; el cambio de rol espera a que se vaya (219).
    setOpen(false);
    if (opcion.activa) return;
    const { ubicacionId, condominioId } = opcion;
    if (condominioId !== undefined) {
      // Un rol de edificio: el mismo rol en otro edificio también cambia (11/12/2026).
      if (opcion.rol !== rolActivo) cambiarDeRol(opcion.rol, () => elegirEdificio(condominioId));
      else cambiarDeEdificio(condominioId);
    } else if (opcion.rol !== rolActivo) {
      cambiarDeRol(
        opcion.rol,
        ubicacionId !== undefined ? () => elegirVivienda(ubicacionId) : undefined,
      );
    } else if (ubicacionId !== undefined) {
      elegirVivienda(ubicacionId);
    }
  };

  const irAAdministrar = () => {
    setOpen(false);
    navigateToActiveTab(navigation, "InquilinoLiderUbicacion");
  };

  return (
    <>
      <View
        className="flex-row items-center justify-between px-4 py-3 bg-white border-b border-gray-100"
        style={{ paddingTop: insets.top + 12 }}
        onLayout={(e) => setAltoBarra(Math.round(e.nativeEvent.layout.height))}
      >
        {/* Logo */}
        <View className="flex-row items-center gap-2" style={{ flexShrink: 0 }}>
          <Logo size={30} />
          {compacta ? null : (
            <Text className="text-xl font-bold text-gray-900">{tx("Veciyo")}</Text>
          )}
        </View>

        {/* Selector de ubicación */}
        {/*
          Se encoge y recorta su texto. Con una etiqueta larga --«Huésped
          temporal · Las Barranqueras 246 · 102»-- en el teléfono empujaba la
          campana fuera de la pantalla (QA, T-089, 22/10/2026); en la web no
          pasaba porque ahí el texto se parte solo.
        */}
        <Pressable
          onPress={handleLocationPress}
          className="flex-row items-center justify-center gap-1 mx-2"
          style={{ flex: 1, minWidth: 0 }}
        >
          <Text
            className="text-xs font-medium text-gray-700 underline"
            numberOfLines={compacta ? 2 : 1}
            style={{ flexShrink: 1 }}
          >
            {getLabel()}
          </Text>
          <Ionicons name="chevron-down" size={14} color={theme.colors.text} />
          {/*
            Al guardia y al administrador tambien les salia "Registra tu
            primera propiedad", con su boton para agregarla: el aviso se
            disparaba con `ubicaciones.length === 0`, y ellos no tienen
            ninguna **por definicion**. Trabajan en el edificio, no viven en
            el. Es el mismo defecto que la etiqueta de la barra, y no es solo
            feo: le ofrece a la porteria dar de alta viviendas.
          */}
          {esRolDeCondominio ? (
            <InfoButton
              titulo={rolActivo === "guardia" ? tx("Tu puesto") : tx("Tu condominio")}
              descripcion={
                rolActivo === "guardia"
                  ? tx("Trabajas en este edificio. La porteria no tiene viviendas propias: lo que ves son las del condominio donde estas de turno.")
                  : tx("Administras este condominio. Lo que ves son sus viviendas, no viviendas tuyas.")
              }
            />
          ) : (
            <InfoButton
              sinPropiedades={sinUbicaciones}
              onAccion={irAAdministrar}
            />
          )}
        </Pressable>

        {/* Campana de notificaciones */}
        <Pressable
          onPress={() => navigateToActiveTab(navigation, "Notificaciones")}
          accessibilityRole="button"
          accessibilityLabel={tx("Notificaciones")}
          className="relative"
          style={{ flexShrink: 0 }}
        >
          <Ionicons
            name="notifications-outline"
            size={24}
            color={theme.colors.text}
          />
          {/* El punto marcaba `toasts.length`: los avisos flotantes que hubiera
              en pantalla en ese momento, que no tienen relacion con la bandeja. */}
          {sinLeer > 0 && (
            <View className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-danger border border-white" />
          )}
        </Pressable>
      </View>

      {/* Dropdown de ubicaciones */}
      <Modal
        visible={open}
        transparent
        animationType="none"
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
      >
        <VeloModal
          visible={open}
          onPress={() => setOpen(false)}
          className="flex-1"
        >
          <View
            style={{ top: altoBarra > 0 ? altoBarra + 4 : insets.top + 56 }}
            className="absolute right-4 bg-white rounded-xl shadow-lg border border-gray-200 min-w-[200px] overflow-hidden z-50">
            <FlatList
              data={opciones}
              keyExtractor={(item) => item.clave}
              renderItem={({ item }) => {
                const isActive = item.activa;
                return (
                  <Pressable
                    onPress={() => elegirOpcion(item)}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected: isActive }}
                    aria-selected={isActive}
                    className="px-4 py-3 border-b border-gray-100"
                    style={{
                      backgroundColor: isActive
                        ? theme.colors.primaryLight
                        : "transparent",
                    }}
                  >
                    <Text className="text-sm text-gray-900" numberOfLines={1}>
                      {item.etiqueta}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>
        </VeloModal>
      </Modal>
    </>
  );
}
