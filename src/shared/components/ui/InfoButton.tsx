import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Modal } from "@/shared/components/ui/Modal";

interface InfoButtonProps {
  titulo?: string;
  descripcion?: string;
  bullets?: string[];
  ejemplo?: string;
  motivo?: string;
  accion?: string;
  accionLabel?: string;
  onAccion?: () => void;
  variant?: "info" | "bloqueado";
  size?: number;
  sinPropiedades?: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function InfoButton({
  titulo: tituloProp,
  descripcion: descripcionProp,
  bullets = [],
  ejemplo,
  motivo,
  accion,
  accionLabel,
  onAccion,
  variant = "info",
  size = 22,
  sinPropiedades,
  isOpen: controlledOpen,
  onOpenChange,
}: InfoButtonProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = (value: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(value);
    onOpenChange?.(value);
  };

  const isTopBar = sinPropiedades !== undefined;
  const isBloqueado = variant === "bloqueado" || sinPropiedades === true;

  const titulo = isTopBar
    ? sinPropiedades
      ? tx("Registra tu primera propiedad")
      : tx("Tus propiedades")
    : tituloProp || "";

  const descripcion = isTopBar
    ? sinPropiedades
      ? tx("Las propiedades son la base de Veciyo: conectan tu vivienda con su condominio.")
      : tx("Aquí se listan las propiedades (viviendas) que tienes registradas. La propiedad activa define la información y las funciones que ves en la app.")
    : descripcionProp;

  const topBarBullets =
    isTopBar && !sinPropiedades
      ? [
          tx("Cambia entre tus propiedades tocando su nombre."),
          tx("Marca una como favorita para que sea la activa por defecto."),
          tx("Agrega o quita propiedades desde \"Administrar mis ubicaciones\"."),
        ]
      : [];

  const topBarEjemplo =
    isTopBar && !sinPropiedades
      ? tx("Ej.: \"Casa Amorcito\" en Miraflores y \"Casa Mamá\" en Cusco, alternables desde aquí.")
      : undefined;

  const topBarMotivo =
    isTopBar && sinPropiedades
      ? tx("Todavía no agregaste ninguna propiedad, por eso los módulos de tu vivienda están bloqueados.")
      : undefined;

  const topBarAccion =
    isTopBar && sinPropiedades
      ? tx("Agrega tu propiedad desde el selector de propiedades en la barra superior (\"Administrar mis ubicaciones\"). Al registrarla, este módulo se habilita automáticamente.")
      : undefined;

  const finalBullets = isTopBar ? topBarBullets : bullets;
  const finalEjemplo = isTopBar ? topBarEjemplo : ejemplo;
  const finalMotivo = isTopBar ? topBarMotivo : motivo;
  const finalAccion = isTopBar ? topBarAccion : accion;
  const mostrarAccion =
    (isTopBar && sinPropiedades === true) || (isBloqueado && !!onAccion);

  const accent = isBloqueado ? theme.colors.textSecondary : theme.colors.secondary;
  const accentBg = isBloqueado ? theme.colors.borderLight : theme.colors.infoBg;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={tx("Más información")}
        hitSlop={8}
        style={{
          width: size + 6,
          height: size + 6,
          borderRadius: (size + 6) / 2,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Ionicons
          name="information-circle-outline"
          size={size}
          color={accent}
        />
      </Pressable>

      <Modal visible={open} onClose={() => setOpen(false)} title={titulo}>
        <View style={{ gap: 16 }}>
          {/* Header icon */}
          <View style={{ alignItems: "center" }}>
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: accentBg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Ionicons
                name={
                  isBloqueado ? "lock-closed" : "information-circle-outline"
                }
                size={28}
                color={accent}
              />
            </View>
          </View>

          {/* Descripcion */}
          {descripcion && (
            <Text
              className="text-base text-gray-900 text-center"
              style={{ lineHeight: 24 }}
            >
              {descripcion}
            </Text>
          )}

          {/* Bullets */}
          {finalBullets.length > 0 && (
            <View style={{ gap: 8 }}>
              {finalBullets.map((b, i) => (
                <View
                  key={i}
                  style={{
                    flexDirection: "row",
                    gap: 8,
                    alignItems: "flex-start",
                  }}
                >
                  <Ionicons
                    name="arrow-forward"
                    size={16}
                    color={accent}
                    style={{ marginTop: 2 }}
                  />
                  <Text
                    className="text-sm text-gray-700"
                    style={{ flex: 1, lineHeight: 20 }}
                  >
                    {b}
                  </Text>
                </View>
              ))}
            </View>
          )}

          {/* Motivo */}
          {finalMotivo && (
            <View
              className="rounded-xl p-3 flex-row items-start gap-2"
              style={{ backgroundColor: theme.colors.bgMuted }}
            >
              <Ionicons
                name="lock-closed"
                size={16}
                color={theme.colors.textSecondary}
                style={{ marginTop: 1 }}
              />
              <View className="flex-1">
                <Text className="text-xs font-bold uppercase tracking-wide text-gray-900 mb-0.5">
                  {tx("Por qué está bloqueada")}
                </Text>
                <Text
                  className="text-sm text-gray-500"
                  style={{ lineHeight: 20 }}
                >
                  {finalMotivo}
                </Text>
              </View>
            </View>
          )}

          {/* Ejemplo */}
          {finalEjemplo && (
            <View
              className="rounded-xl p-3"
              style={{
                backgroundColor: theme.colors.badgeAmberBg,
                borderWidth: 1,
                borderColor: theme.colors.badgeAmberBorder,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  gap: 8,
                  alignItems: "flex-start",
                }}
              >
                <Ionicons
                  name="bulb-outline"
                  size={16}
                  color={theme.colors.badgeAmberStrong}
                  style={{ marginTop: 1 }}
                />
                <View style={{ flex: 1 }}>
                  <Text className="text-xs font-bold uppercase tracking-wide text-gray-900 mb-0.5">
                    {tx("Ejemplo")}
                  </Text>
                  <Text
                    className="text-sm"
                    style={{ color: theme.colors.iconAmberDark, lineHeight: 20 }}
                  >
                    {finalEjemplo}
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* Accion */}
          {finalAccion && (
            <View
              className="rounded-xl p-3"
              style={{ borderWidth: 1.5, borderColor: theme.colors.primary }}
            >
              <Text className="text-xs font-bold uppercase tracking-wide text-gray-900 mb-1">
                {tx("Qué hacer")}
              </Text>
              <Text
                className="text-sm text-gray-900"
                style={{ lineHeight: 20 }}
              >
                {finalAccion}
              </Text>
            </View>
          )}

          {/* Boton CTA o Entendido */}
          {mostrarAccion ? (
            <Pressable
              onPress={() => {
                setOpen(false);
                onAccion?.();
              }}
              className="rounded-full py-3 items-center"
              style={{ backgroundColor: theme.colors.primary }}
            >
              <Text className="text-sm font-semibold text-white">
                {accionLabel || tx("Agregar propiedad")}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => setOpen(false)}
              className="rounded-full py-3 items-center"
              style={{ backgroundColor: theme.colors.borderLight }}
            >
              <Text className="text-sm font-semibold text-gray-700">
                {tx("Entendido")}
              </Text>
            </Pressable>
          )}
        </View>
      </Modal>
    </>
  );
}
