import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React from "react";
import { View, Text, Pressable } from "react-native";
import { DesplazableConTeclado } from "@/shared/layouts";
import { VersionDeLaApp } from "../components/VersionDeLaApp";
import { useNavigation } from "@react-navigation/native";
import { Ionicons } from "@expo/vector-icons";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuthStore } from "@/stores";
import { Button, SegunLaCarga } from "@/shared/components";
import type { PerfilStackParamList } from "@/shared/types";
import { usePerfil } from "../hooks/usePerfil";
import { useAlias } from "../hooks/useAlias";
import {
  PerfilAccionCard,
  PerfilAliasCard,
  PerfilOpcionFila,
  PerfilTurnoCard,
} from "../components/perfil";

const iconSeguridad = require("@/assets/icons/perfil/seguridad.png");
const iconSOS = require("@/assets/icons/perfil/sos.png");

type Nav = NativeStackNavigationProp<PerfilStackParamList>;

export function PerfilScreen() {
  const navigation = useNavigation<Nav>();
  const { cerrarSesion, rolActivo } = useAuthStore();
  /*
    El trabajador permanente (17/11/2026) no es miembro de la vivienda: solo
    contesta el intercomunicador. La base le rechaza el S.O.S., así que no se
    le ofrece.
  */
  const esTrabajador = rolActivo === "trabajador";
  const { nombre, esGuardia, esHuespedTemporal, guardiaActual, turnoActual } =
    usePerfil();
  const aliasForm = useAlias();

  const handleCerrarSesion = () => {
    cerrarSesion();
  };

  return (
    <DesplazableConTeclado
      className="flex-1 bg-gray-50"
      contentContainerClassName="p-4 gap-4"
    >
      {/* Avatar + nombre + Configuración */}
      <View
        className="bg-white rounded-xl py-6 px-4 items-center gap-3"
        style={{
          shadowColor: theme.colors.shadow,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 8,
          elevation: 3,
        }}
      >
        <View>
          <View
            className="rounded-full overflow-hidden items-center justify-center"
            style={{
              width: 110,
              height: 110,
              borderWidth: 3,
              borderColor: theme.colors.primary,
              backgroundColor: theme.colors.bgVivienda,
            }}
          >
            {/*
              Una silueta neutra y no la foto de un hombre: era la misma cara
              para todos, también para Sofía (comparación con la maqueta,
              16/10/2026). No hay foto de perfil en la base.
            */}
            <Ionicons
              name="person"
              size={64}
              color={theme.colors.primary}
              accessibilityLabel={tx("Foto de perfil")}
            />
          </View>
          {/*
            Aqui habia un boton de camara sobre el avatar, sin `onPress`.
            Cambiar la foto de perfil no existe en ninguna parte: no hay
            columna de avatar en todo el esquema, ni el KT lo menciona. Era una
            funcion sin construir pintada como boton (R-10), retirada el
            25/09/2026.
          */}
        </View>

        <Text className="text-xl font-bold text-gray-900">{nombre}</Text>

        <Button
          variant="primary"
          fullWidth
          onPress={() => navigation.navigate("Configuracion")}
        >
          {tx("Configuración")}
        </Button>
      </View>

      {/* Seguridad / S.O.S */}
      {esTrabajador ? null : (
        <>
          <View className="flex-row gap-3">
            <PerfilAccionCard
              icon={iconSeguridad}
              label="Seguridad"
              onPress={() => navigation.navigate("Seguridad")}
            />
            <PerfilAccionCard
              icon={iconSOS}
              label={tx("S.O.S")}
              onPress={() => navigation.navigate("SOS")}
            />
          </View>

          {/* Info SOS */}
          <View
            className="flex-row gap-2.5 p-3.5 rounded-xl"
            style={{ backgroundColor: theme.colors.warningLight }}
          >
            <Text style={{ fontSize: 18, marginTop: 1 }}>{tx("ℹ️")}</Text>
            <Text
              className="flex-1 text-xs"
              style={{ color: theme.colors.iconAmberDark, lineHeight: 18 }}
            >
              {tx("El botón de S.O.S activa una alarma sonora en la aplicación que reciben el personal de seguridad de turno y la administración. Si la activa un huésped, también se entera su anfitrión. Se brindan los datos de la persona que activó la alarma: departamento, nombre y demás datos relevantes.")}
            </Text>
          </View>
          {/* El historial (15/10/2026): abrirlo no activa nada. */}
          <Pressable
            accessibilityRole="link"
            onPress={() => navigation.navigate("HistorialSos")}
            className="self-start"
          >
            <Text
              className="text-sm font-semibold"
              style={{ color: theme.colors.primary }}
            >
              {tx("Ver el historial de S.O.S. ›")}
            </Text>
          </Pressable>
        </>
      )}

      {/* Turno actual — solo para guardia */}
      {esGuardia && guardiaActual && (
        <PerfilTurnoCard guardia={guardiaActual} turno={turnoActual} />
      )}

      {/* Alias / Anonimato — oculto para guardia */}
      {/*
        Hasta que llega el alias guardado, la caja sale vacía y «Guardar»
        borraba el alias de verdad (13/11/2026): silueta mientras tanto.
      */}
      {!esGuardia && (
        <SegunLaCarga
          estado={aliasForm.carga}
          texto={tx("tu alias")}
          forma="formulario"
          cuantos={2}
          enLinea
        >
          <PerfilAliasCard
            alias={aliasForm.alias}
            usaCuadroHonor={aliasForm.usaEnCuadroHonor}
            guardando={aliasForm.guardando}
            onAliasChange={aliasForm.setAlias}
            onCuadroHonorChange={aliasForm.setUsaEnCuadroHonor}
            onGuardar={aliasForm.guardar}
            ocultarCuadroHonor={esHuespedTemporal}
          />
        </SegunLaCarga>
      )}

      {/* Soporte / Cerrar sesión */}
      <View className="gap-3">
        {/* «Cambiar de rol» ya no va aquí: se cambia desde el desplegable de la
            barra de arriba (pedido del cliente, 06/11/2026). */}
        <PerfilOpcionFila
          emoji="🎧"
          label={tx("Soporte")}
          onPress={() => navigation.navigate("Soporte")}
        />
        <PerfilOpcionFila
          emoji="🚪"
          label={tx("Cerrar sesión")}
          onPress={handleCerrarSesion}
        />
      </View>

      <VersionDeLaApp />

      <View className="h-6" />
    </DesplazableConTeclado>
  );
}
