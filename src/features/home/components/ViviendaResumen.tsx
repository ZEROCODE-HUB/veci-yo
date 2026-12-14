import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { View, Text, Image, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { InfoButton } from "@/shared/components/ui/InfoButton";
import { ModuloBloqueado } from "@/shared/components/ui/ModuloEstado";
import { Cargando } from "@/shared/components/ui/Cargando";
import { ESTANCIA_TERMINADA, HELP } from "@/shared/content/helpContent";
import { useAuthStore } from "@/stores";
import { useViviendaResumen } from "../hooks/useViviendaResumen";
import { useFotoDelEdificio } from "../hooks/useFotoDelEdificio";
import { navigateToRoute } from "@/navigation/helpers/navigation.helpers";
import { useNavegacion } from "@/shared/hooks";
import { useNotificaciones } from "../hooks/useNotificaciones";
import { novedadesPorModulo } from "../helpers/novedadesPorModulo";
import { ClaveDeLaPuertaGrande } from "@/features/huesped/components/inicio/ClaveDeLaPuertaGrande";
import { useUnidadActiva } from "@/shared/hooks";

const iconVivienda = require("@/assets/icons/home/vivienda.png");

export function ViviendaResumen() {
  // Los globitos de cada módulo (18/11/2026): avisos sin leer de la bandeja.
  const { notificaciones, marcarLeida } = useNotificaciones();
  const novedades = novedadesPorModulo(notificaciones);
  // Al entrar al módulo, lo suyo queda visto: el globito se va.
  const verNovedades = (moduloId: string) => {
    for (const n of notificaciones) {
      if (!n.leida && novedadesPorModulo([n])[moduloId]) marcarLeida(n.id);
    }
  };
  const navigation = useNavegacion();
  const {
    cargando,
    configOpen,
    popupKey,
    rolActivo,
    esAdministrador,
    esGuardia,
    sinPropiedades,
    esAlojamiento,
    ubicacionActiva,
    visibleModules,
    opcionesConfiguracion,
    handleConfiguracion,
    abrirModulo,
    alternarPopup,
    cerrarConfiguracion,
    navegarConfiguracion,
  } = useViviendaResumen();
  const estanciaTerminada = useAuthStore((s) => s.estanciaTerminada);
  const fotoDelEdificio = useFotoDelEdificio();
  const unidadActiva = useUnidadActiva();
  const bloqueo = estanciaTerminada
    ? ESTANCIA_TERMINADA
    : HELP.propiedades.bloqueo;

  /*
    Mientras las viviendas no han llegado **no se enseña nada de viviendas**.
    Antes se enseñaba lo que hubiera en el almacén, y lo que había eran dos
    casas inventadas --«Casa Amorcito», «Casa Mamá»--: un parpadeo con la casa
    de otro, y si la carga fallaba, ahí se quedaba.

    No es lo mismo que `sinPropiedades`, que es «ya llegó y no tienes ninguna»
    y se explica con su cartel. Una lista vacía porque no hay y una vacía
    porque no ha llegado se ven igual y significan lo contrario.
  */
  if (cargando) return <Cargando texto={tx("tus viviendas")} />;

  return (
    <View className="px-4 gap-4 pt-5">
      {rolActivo === "huesped-temporal" && !estanciaTerminada ? (
        <ClaveDeLaPuertaGrande unidadId={unidadActiva?.unidadId} />
      ) : null}
      <View
        className="bg-white rounded-xl p-5 items-center gap-2.5"
        style={{ boxShadow: theme.shadows.card }}
      >
        <View
          className="items-center justify-center overflow-hidden"
          style={{
            width: 112,
            height: 112,
            borderRadius: 56,
            borderWidth: 3,
            borderColor: theme.colors.primary,
            backgroundColor: theme.colors.bgVivienda,
          }}
        >
          {/* La foto del edificio si la administración la subió (hueco 6). */}
          <Image
            source={fotoDelEdificio ? { uri: fotoDelEdificio } : iconVivienda}
            accessibilityLabel={fotoDelEdificio ? tx("Foto del edificio") : undefined}
            style={{ width: "100%", height: "100%" }}
            resizeMode="cover"
          />
        </View>
        {/*
          El edificio, encima (responsable de producto, 16/10/2026). Y si la
          vivienda tiene apodo, el apodo es el título, como en la maqueta
          («Casa Amorcito»); la torre y el código pasan a la línea de arriba.
        */}
        {ubicacionActiva?.direccion || (ubicacionActiva?.apodo && ubicacionActiva?.alias) ? (
          <Text className="text-sm font-semibold text-gray-500">
            {[ubicacionActiva?.apodo ? ubicacionActiva.alias : null, ubicacionActiva?.direccion]
              .filter(Boolean)
              .join(" · ")}
          </Text>
        ) : null}
        <Text className="text-xl font-bold text-gray-900">
          {ubicacionActiva?.apodo || ubicacionActiva?.alias || tx("Vivienda")}
        </Text>
        <View
          className="flex-row items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-gray-200"
          style={{ backgroundColor: theme.colors.bgCampo }}
        >
          <Text style={{ fontSize: 12 }}>
            {rolActivo === "huesped-temporal" ? "🏨" : "🏠"}
          </Text>
          <Text className="text-xs font-semibold text-gray-500 uppercase tracking-widest">
            {/*
              Quien no vive en ella y la alquila por renta corta la tiene como
              alojamiento, no como su vivienda (QA 23/10/2026).
            */}
            {rolActivo === "huesped-temporal" || esAlojamiento ? tx("Alojamiento") : tx("Vivienda")}
          </Text>
        </View>
        {/* El profesional permanente no configura la vivienda (20/11/2026). */}
        {rolActivo !== "huesped-temporal" && rolActivo !== "trabajador" && !esGuardia && (
          <Pressable
            onPress={sinPropiedades ? undefined : handleConfiguracion}
            className={`w-full items-center py-3 ${sinPropiedades ? "bg-gray-200" : "bg-primary"} ${!esAdministrador || !configOpen ? "rounded-full" : ""}`}
            style={
              !sinPropiedades && esAdministrador && configOpen
                ? { borderTopLeftRadius: 9999, borderTopRightRadius: 9999 }
                : undefined
            }
          >
            <Text
              className={`text-sm font-semibold ${sinPropiedades ? "text-gray-400" : "text-gray-900"}`}
            >
              {tx("Configuración")}
            </Text>
            {/*
              Centrada a la altura del texto. Era una «↓» de texto movida a mano,
              que al girarla quedaba arriba y corrida (cliente, 11/12/2026).
            */}
            {!sinPropiedades && esAdministrador && (
              <View className="absolute bottom-0 justify-center right-5 top-0">
                <Ionicons
                  name={configOpen ? "chevron-up" : "chevron-down"}
                  size={18}
                  color={theme.colors.text}
                />
              </View>
            )}
          </Pressable>
        )}

        {esAdministrador && configOpen && (
          <View
            className="w-full -mt-3 overflow-hidden"
            style={{
              borderBottomLeftRadius: 30,
              borderBottomRightRadius: 30,
            }}
          >
            {opcionesConfiguracion.map((opcion) => (
              <Pressable
                key={opcion.key}
                onPress={() => {
                  cerrarConfiguracion();
                  navegarConfiguracion(opcion.screen);
                }}
                className="w-full py-3.5 px-4 bg-primary border-t border-black/5"
              >
                <Text
                  className="text-sm font-bold text-gray-900"
                  style={{ letterSpacing: 0.56 }}
                >
                  {opcion.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>

      {/*
        Quien tuvo estancia y se le acabo cae aqui igual que quien no tiene
        ninguna propiedad --los dos se quedan sin roles-- pero no es lo mismo:
        a alguien que se alojo tres noches en un edificio ajeno no se le pide
        que registre una propiedad ahi.
      */}
      {sinPropiedades && (
        <ModuloBloqueado
          titulo={bloqueo.titulo}
          descripcion={bloqueo.descripcion}
          motivo={bloqueo.motivo}
          accion={bloqueo.accion}
          onAgregar={
            estanciaTerminada
              ? undefined
              : () => navigateToRoute(navigation, "InquilinoLiderUbicacion")
          }
        />
      )}
      {/*
        Sin separación fija entre columnas: dos tarjetas del 48 % más 12 px no
        caben en un celular de 320 (288,5 de 288) y la rejilla bajaba a una
        sola columna. Lo que sobra se reparte (auditoría de responsividad,
        25/10/2026).
      */}
      <View className="flex-row flex-wrap justify-between gap-y-3">
        {visibleModules.map((modulo) => {
          const help = HELP[modulo.helpKey];
          // El huésped antes del check-in (14/12/2026): apagado y sin abrir.
          const bloqueado = "bloqueado" in modulo && modulo.bloqueado === true;
          return (
            <Pressable
              key={modulo.id}
              disabled={bloqueado}
              accessibilityState={{ disabled: bloqueado || sinPropiedades }}
              aria-disabled={bloqueado || sinPropiedades}
              onPress={
                sinPropiedades || bloqueado
                  ? undefined
                  : () => {
                      verNovedades(modulo.id);
                      abrirModulo(modulo.screen, modulo.helpKey);
                    }
              }
              className="bg-white rounded-xl p-3.5 items-center justify-center relative"
              style={{
                width: "48%",
                aspectRatio: 1,
                boxShadow: theme.shadows.card,
                opacity: sinPropiedades ? 0.5 : bloqueado ? 0.4 : 1,
              }}
            >
              {help && !sinPropiedades && !bloqueado && (
                <View
                  style={{ position: "absolute", top: 8, right: 8, zIndex: 10 }}
                >
                  <InfoButton
                    variant="info"
                    titulo={help.info.titulo}
                    descripcion={help.info.descripcion}
                    bullets={help.info.bullets}
                    ejemplo={""}
                    isOpen={popupKey === modulo.helpKey}
                    onOpenChange={(open: boolean) =>
                      alternarPopup(modulo.helpKey, open)
                    }
                  />
                </View>
              )}
              {novedades[modulo.id] ? (
                <View
                  className="items-center justify-center rounded-full px-1.5"
                  style={{
                    position: "absolute",
                    top: 8,
                    left: 8,
                    minWidth: 22,
                    height: 22,
                    backgroundColor: theme.colors.danger,
                    zIndex: 10,
                  }}
                  accessibilityLabel={tx`${novedades[modulo.id]} sin ver`}
                >
                  <Text className="text-xs font-bold" style={{ color: theme.colors.textInverse }}>
                    {novedades[modulo.id] > 9 ? "9+" : String(novedades[modulo.id])}
                  </Text>
                </View>
              ) : null}
              <Image
                source={modulo.icon}
                style={{ width: 88, height: 88 }}
                resizeMode="contain"
              />
              <Text
                className="text-sm font-medium text-gray-500 text-center mt-1.5"
                numberOfLines={2}
              >
                {modulo.label}
              </Text>
              {bloqueado ? (
                <Text className="text-xs font-semibold text-gray-700 text-center mt-0.5">
                  {tx("Se habilita al hacer check-in")}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
