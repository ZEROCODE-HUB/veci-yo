import { tx } from "@/shared/idioma";
import React, { useEffect, useState } from "react";
import { ScrollView, View, Text } from "react-native";
import { Button, Modal, SegunLaCarga } from "@/shared/components";
import { PageHeader, useRellenoParaElFlotante } from "@/shared/layouts";
import { useAuthStore, useUbicacionStore } from "@/stores";
import { MisReservas, ZonaCard } from "@/features/zonas/components";
import { useZonas } from "@/features/zonas/hooks";
import { useNavegacion } from "@/shared/hooks";
import { usePuedeAprobarReservas } from "../hooks/usePuedeAprobarReservas";

export function ZonasComunesScreen() {
  const relleno = useRellenoParaElFlotante(20);
  const navigation = useNavegacion();
  useZonas();
  const rol = useAuthStore((state) => state.rolActivo);
  /*
    El guardia ve «Aprobaciones de Zonas Comunes» solo si la administración le
    dio el permiso de aprobar reservas (13/11/2026, cliente: «al guardia no le
    di permiso de aprobar zonas comunes, pero sí le sale esa sección»). El
    mismo permiso que ya miraba la pantalla de aprobaciones para sus botones.
  */
  const puedeAprobarReservas = usePuedeAprobarReservas();
  const ubicaciones = useUbicacionStore((state) => state.ubicaciones);
  const esHuesped = rol === "huesped-temporal";
  const accesoBloqueado = rol === "propietario" && ubicaciones.length === 0;
  const { zonasComunesConfig, gestionZonas, estadoZonas } = useZonas();
  // Las zonas salen de la base: el prototipo las traia de una constante y
  // mostraba ocho areas que no existen en ningun condominio real.
  // Una zona apagada no se ofrece a quien reserva; la administracion la sigue
  // viendo para poder encenderla (17/10/2026). La base tambien la cierra.
  const zonas = Object.values(zonasComunesConfig).filter(
    (z) => rol === "administrador" || gestionZonas[z.id]?.activa !== false,
  );
  const [zonaRestringida, setZonaRestringida] = useState<
    (typeof zonas)[number] | null
  >(null);
  const [avisoHuesped, setAvisoHuesped] = useState(false);

  useEffect(() => {
    if (esHuesped) setAvisoHuesped(true);
  }, [esHuesped]);

  if (accesoBloqueado)
    return (
      <View className="flex-1 bg-white">
        <PageHeader title={tx("Zonas Comunes")} />
        <View className="flex-1 items-center justify-center px-6 gap-4">
        <Text className="text-5xl">🚫</Text>
        <Text className="text-base text-gray-500 text-center">
          {tx("No tienes acceso a Zonas Comunes. Solo los Residentes pueden usar esta función.")}
        </Text>
        </View>
      </View>
    );

  return (
    <View className="flex-1 bg-white">
      <ScrollView contentContainerStyle={{ paddingBottom: relleno }} className="flex-1" contentContainerClassName="pb-5">
      <View className="px-4 pt-3 gap-3">
        {/* La portería ve aquí también las reservas del edificio (29/10/2026). */}
        {rol === "guardia" ? (
          // Sin permiso de aprobar, la misma lista solo para consultar, con
          // otro nombre (13/11/2026, cliente).
          <Button variant="secondary" fullWidth onPress={() => navigation.navigate("ReservasPorteria")}>
            {puedeAprobarReservas ? tx("Aprobaciones de Zonas Comunes") : tx("Reservas de Zonas Comunes")}
          </Button>
        ) : (
          <MisReservas collapsible />
        )}
      </View>
      <View className="p-4">
        {/*
          Si la carga falla, se dice: antes se leía «Todavía no hay zonas
          comunes» con la red caída (13/11/2026).
        */}
        <SegunLaCarga estado={estadoZonas} texto={tx("las zonas")} forma="tarjetas" enLinea>
        {zonas.length === 0 && (
          <Text className="text-sm text-gray-500">
            {tx("Todavia no hay zonas comunes configuradas en tu edificio.")}
          </Text>
        )}
        <View className="flex-row flex-wrap gap-3">
          {zonas.map((zona) => (
            <View key={zona.id} style={{ width: "47%" }}>
              <ZonaCard
                zona={zona}
                restringida={esHuesped && !zona.permiteCorta}
                onPress={() =>
                  esHuesped && !zona.permiteCorta
                    ? setZonaRestringida(zona)
                    : navigation.navigate("ZonaDetalles", { zonaId: zona.id })
                }
              />
            </View>
          ))}
        </View>
        </SegunLaCarga>
      </View>

      <Modal
        visible={avisoHuesped}
        onClose={() => setAvisoHuesped(false)}
        title={tx("Aviso importante")}
      >
        <View className="items-center gap-3.5">
          <Text className="text-5xl">{tx("ℹ️")}</Text>
          <Text className="text-sm text-gray-700 text-center leading-6">
            {tx("Algunas zonas comunes pueden estar restringidas para huéspedes de renta corta por la administración.")}
          </Text>
          <Button fullWidth onPress={() => setAvisoHuesped(false)}>
            {tx("Aceptar")}
          </Button>
        </View>
      </Modal>
      <Modal
        visible={!!zonaRestringida}
        onClose={() => setZonaRestringida(null)}
        title={tx("Zona restringida")}
      >
        <View className="items-center gap-3.5">
          <Text className="text-5xl">🚫</Text>
          <Text className="text-sm text-gray-700 text-center leading-6">
            {tx("La zona")}{" "}<Text className="font-bold">{zonaRestringida?.nombre}</Text>{" "}
            {tx("no está disponible para Huéspedes Temporales. Es una regla del edificio que restringe el acceso a esta zona común para estancias temporales.")}
          </Text>
          <Button fullWidth onPress={() => setZonaRestringida(null)}>
            {tx("Entendido")}
          </Button>
        </View>
      </Modal>
      </ScrollView>
    </View>
  );
}
