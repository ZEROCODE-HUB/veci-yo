import { tx } from "@/shared/idioma";
import { useRellenoParaElFlotante } from "@/shared/layouts";
import { theme } from "@/config";
import { useLayoutEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  AnuncioFormModal,
  AnunciosFilters,
  AnunciosList,
  AnuncioSuccessModal,
  EncuestasPorDecidir,
} from "../components/anuncios";
import { useAnuncios } from "../hooks/useAnuncios";
import type { AnuncioFormValues } from "../types/anuncios";
import type { NuevoAnuncio } from "../services/anuncios.repo";
import type { ViviendaStackParamList } from "@/shared/types";
import { InfoButton, SegunLaCarga } from "@/shared/components";
import { HELP } from "@/shared/content/helpContent";
import { useAuthStore } from "@/stores";
import { useCondominioActivo } from "@/shared/hooks";

type Nav = NativeStackNavigationProp<ViviendaStackParamList>;

export function AnunciosScreen() {
  const relleno = useRellenoParaElFlotante();
  const navigation = useNavigation<Nav>();
  const rolActivo = useAuthStore((state) => state.rolActivo);
  const condominioId = useCondominioActivo() ?? "";
  const { anuncios, filtros, updateFiltro, publicarAnuncio, publicando, carga } =
    useAnuncios();
  const [crearOpen, setCrearOpen] = useState(false);
  const [exitoOpen, setExitoOpen] = useState(false);
  const esAdmin = rolActivo === "administrador";

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View className="flex-row items-center gap-2 mr-1">
          <InfoButton
            titulo={HELP.anuncios.info.titulo}
            descripcion={HELP.anuncios.info.descripcion}
            bullets={HELP.anuncios.info.bullets}
            ejemplo={HELP.anuncios.info.ejemplo}
          />
          {esAdmin && (
            <Pressable
              accessibilityLabel={tx("Publicar un anuncio")}
              onPress={() => setCrearOpen(true)}
              className="items-center justify-center"
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                backgroundColor: theme.colors.warning,
              }}
            >
              {/* Un «+» de texto quedaba corrido hacia abajo (Para Claude, 21/10/2026). */}
              <Ionicons name="add" size={24} color={theme.colors.text} />
            </Pressable>
          )}
        </View>
      ),
    });
  }, [esAdmin, navigation]);


  const handlePublish = (values: AnuncioFormValues) => {
    publicarAnuncio(
      {
        tipo: values.tipo === "Encuesta" ? "encuesta" : "anuncio",
        // El código de la lista `categorias_de_anuncio`, que son los del enum.
        categoria: values.categoria as NuevoAnuncio["categoria"],
        titulo: values.titulo,
        descripcion: values.descripcion,
        urlVideo: values.urlVideo,
        publicadaDesde: values.fechaPublicada,
        publicadaHasta: values.fechaFinalizacion,
        paraPropietarios: values.paraPropietarios,
        paraResidentes: values.paraResidentes,
        paraHuespedes: values.paraHuespedes,
        paraPorteria: values.paraPorteria,
        paraTrabajadores: values.paraTrabajadores,
        votoMultiple: values.votacionMultiple,
        ocultarResultados: values.ocultarResultados,
        umbral: values.umbral ? Number(values.umbral) : undefined,
        // Cómo vota y cuándo se aprueba (17/11/2026). Solo cuentan en encuestas.
        ...(values.tipo === "Encuesta"
          ? {
              quienVota: values.quienVota,
              comoSeCuenta: values.quienVota === "vivienda" ? values.comoSeCuenta : "igual",
              reglaAprobacion: values.reglaAprobacion,
              umbralAprobacion:
                values.reglaAprobacion === "umbral" ? Number(values.umbralAprobacion) : null,
            }
          : {}),
        opciones: values.opcionesVotacion.map((o) => o.valor),
        // La casilla «Avisar a quien le toque» no viajaba: avisaba siempre.
        avisar: values.avisar,
      },
      {
        onSuccess: () => {
          setCrearOpen(false);
          setExitoOpen(true);
        },
      },
    );
  };

  
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: relleno }}
      className="flex-1 bg-gray-50"
      contentContainerClassName="p-4 gap-3.5"
    >
      {/*
        Lo primero de la pantalla cuando hay algo que decidir: una encuesta que
        cerró con los resultados ocultos no se publica sola, y enterrar ese
        aviso al final sería no tenerlo.
      */}
      {esAdmin && <EncuestasPorDecidir condominioId={condominioId} />}

      <AnunciosFilters
        filtros={filtros}
        onChange={updateFiltro}
        mostrarEncuesta={
          // El profesional permanente no vota (18/11/2026).
          rolActivo !== "guardia" && rolActivo !== "huesped-temporal" && rolActivo !== "trabajador"
        }
      />
      {/*
        No tenía espera ni vacío: mientras cargaba, y si no había ninguno, la
        pantalla se quedaba en blanco debajo de los filtros (13/11/2026).
      */}
      <SegunLaCarga estado={carga} texto={tx("los anuncios")} forma="tarjetas" enLinea>
        {anuncios.length === 0 ? (
          <Text className="text-center text-sm text-gray-400 py-8">
            {tx("No hay anuncios para mostrar.")}
          </Text>
        ) : (
          <AnunciosList
            anuncios={anuncios}
            onPress={(anuncio) =>
              // Se navega con el uuid real, no con el id numerico derivado.
              navigation.navigate("AnuncioDetalle", { id: anuncio.uuid ?? "" })
            }
          />
        )}
      </SegunLaCarga>
      <View className="h-6" />
      <AnuncioFormModal
        visible={crearOpen}
        onClose={() => setCrearOpen(false)}
        onSave={handlePublish}
        publicando={publicando}
      />
      <AnuncioSuccessModal
        visible={exitoOpen}
        onClose={() => setExitoOpen(false)}
      />
    </ScrollView>
  );
}
