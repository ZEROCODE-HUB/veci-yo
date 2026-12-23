import { tx } from "@/shared/idioma";
import { useRellenoParaElFlotante } from "@/shared/layouts";
import { useLayoutEffect, useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Cargando, ErrorAlCargar, Modal, SegunLaCarga } from "@/shared/components";
import { useUIStore } from "@/stores/ui-store";
import { mensajeDeError } from "@/shared/utils/error.util";
import {
  dejarResultadosEnBorrador,
  publicarResultados,
} from "../services/anuncios.repo";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import { useAuthStore } from "@/stores";
import type { ViviendaStackParamList } from "@/shared/types";
import {
  AnuncioResultadosFinales,
  AnuncioResumenCard,
  AnuncioVotacionCard,
  MetricasDeParticipacion,
  ResultadoDeEncuestaCard,
} from "../components/detalle";
import { useAnuncioDetalle, useAnuncios } from "../hooks/useAnuncios";
import {
  debeMostrarPendientes,
  isAnuncioVotingClosed,
  participaEnLaEncuesta,
  veResultadosEnCurso,
} from "../helpers/anuncios.helpers";

type RouteProps = RouteProp<ViviendaStackParamList, "AnuncioDetalle">;

export function AnuncioDetalleScreen() {
  const relleno = useRellenoParaElFlotante();
  const navigation = useNavigation();
  const route = useRoute<RouteProps>();
  const { id } = route.params;
  const rolActivo = useAuthStore((state) => state.rolActivo);
  const {
    data: anuncio,
    isLoading,
    carga,
    cargaMisVotos,
    votaPorVivienda,
    detalleNominal,
    pendientes,
    misOpciones,
    viviendasPorVotar,
    cuantasViviendas,
    resultado,
    participacionPorTorre,
  } = useAnuncioDetalle(id);
  // El voto vive en `useAnuncios`, que ya lo tenia escrito: lo que faltaba era
  // que alguien lo llamara.
  const { votar, votando, eliminarAnuncioAsync, eliminando } = useAnuncios();
  const addToast = useUIStore((s) => s.addToast);
  const cliente = useQueryClient();
  const [confirmandoBorrado, setConfirmandoBorrado] = useState(false);
  const esAdmin = rolActivo === "administrador";

  /*
    Publicar los resultados de una encuesta cerrada, o volver a taparlos. Solo
    se podía desde el aviso de «esperan tu decisión»: una vez dejados en
    borrador no había dónde publicarlos después.
  */
  const decidir = useMutation({
    mutationFn: (publicar: boolean) =>
      publicar
        ? publicarResultados(anuncio?.uuid ?? "")
        : dejarResultadosEnBorrador(anuncio?.uuid ?? ""),
    onSuccess: (_nada, publicar) => {
      void cliente.invalidateQueries({ queryKey: ["anuncios"] });
      void cliente.invalidateQueries({ queryKey: ["encuestas-por-decidir"] });
      addToast(
        publicar ? tx("Resultados publicados") : tx("Los resultados quedan ocultos"),
        "success",
      );
    },
    onError: (fallo) =>
      addToast(mensajeDeError(fallo, tx("No se pudo guardar la decisión")), "error"),
  });
  useLayoutEffect(() => {
    if (anuncio) {
      /*
        Decia "Anuncio N°: 1766994914". Ese numero no existe en ningun sitio:
        `id` es un hash del uuid que la aplicacion calcula para poder usarlo
        como clave de lista. Nadie puede buscarlo ni referirse a el. El titulo
        del anuncio si dice de que se trata.
      */
      navigation.setOptions({ title: anuncio.titulo || "Anuncio" });
    }
  }, [anuncio, navigation]);
  const votacionCerrada = useMemo(
    () => isAnuncioVotingClosed(anuncio),
    [anuncio],
  );

  
  const deptosNoVotaron = useMemo(
    () => (debeMostrarPendientes(anuncio) ? pendientes : []),
    [anuncio, pendientes],
  );
  // Mientras carga se dice que carga: decía «No se encontró el anuncio».
  if (!anuncio && isLoading) return <Cargando texto={tx("el anuncio")} />;
  if (!anuncio && carga.fallo)
    return <ErrorAlCargar texto={tx("el anuncio")} reintentar={carga.reintentar} />;

  if (!anuncio)
    return (
      <View className="flex-1 bg-gray-50 items-center justify-center p-4">
        <Text className="text-base text-gray-500">
          {tx("No se encontró el anuncio.")}
        </Text>
      </View>
    );
  
  const participa = participaEnLaEncuesta(anuncio, rolActivo);
  const puedeVotar = participa && !votacionCerrada;
  
  /*
    Y que los resultados se puedan enseñar. Hasta el 03/10/2026 esto no miraba
    `ocultarResultados`, así que una encuesta marcada como secreta soltaba sus
    números a todo el mundo en cuanto cerraba --justo lo contrario de lo que
    esa casilla promete--.

    La regla es la misma que aplica la base en `resultados_a_la_vista`: nunca
    se ocultaron, o la administración los publicó.
  */
  const resultadosALaVista =
    !anuncio.ocultarResultados || Boolean(anuncio.resultadosPublicados);

  const mostrarResultadosFinales =
    participa && votacionCerrada && resultadosALaVista;

  /*
    La administración ve cómo va la encuesta mientras sigue abierta: «no hay
    forma de ver los resultados de la encuesta» (Para Claude, 21/10/2026), y
    el permiso del coadministrador ya lo prometía --«Ver encuestas activas,
    historial y resultados»--. La base se los da (`resultados_publicacion`
    deja pasar a quien tiene `visualizarEncuestas`). Los vecinos los siguen
    viendo al cierre, para que el recuento no influya en quien aún no votó.
  */
  const mostrarResultadosEnCurso = veResultadosEnCurso(
    anuncio,
    rolActivo,
    votacionCerrada,
  );


  return (
    <ScrollView contentContainerStyle={{ paddingBottom: relleno }}
      className="flex-1 bg-gray-50"
      contentContainerClassName="p-4 gap-4"
    >
      <AnuncioResumenCard anuncio={anuncio} />
      {puedeVotar && (
        <SegunLaCarga estado={cargaMisVotos} texto={tx("tu voto")} forma="lineas" enLinea>
          <AnuncioVotacionCard
            anuncio={anuncio}
            cerrada={votacionCerrada}
            misOpciones={misOpciones}
            votando={votando}
            viviendasPorVotar={viviendasPorVotar}
            cuantasViviendas={cuantasViviendas}
            onVotar={(opcionUuid) => {
              /*
                Quien tiene vivienda vota **por una**. Sin esto, cuando no
                quedaba ninguna por votar el voto viajaba sin vivienda: uno
                suelto, de persona, que la base cuenta aparte.
              */
              const vivienda = viviendasPorVotar[0]?.unidadId;
              if (votaPorVivienda && !vivienda) {
                addToast(tx("Esta vivienda ya votó en esta encuesta"), "error");
                return;
              }
              votar(anuncio.uuid!, opcionUuid, vivienda);
            }}
          />
        </SegunLaCarga>
      )}
      {/*
        El resultado según la base (17/11/2026): la frase, la barra con el
        umbral y, para la administración, la participación por torre. Debajo
        sigue la tarjeta de siempre con quién votó qué (cuando no es secreta).
      */}
      {resultado && (mostrarResultadosEnCurso || mostrarResultadosFinales) ? (
        <ResultadoDeEncuestaCard resultado={resultado} enCurso={!votacionCerrada} />
      ) : null}
      {resultado && esAdmin && anuncio.votacion ? (
        <MetricasDeParticipacion resultado={resultado} porTorre={participacionPorTorre} />
      ) : null}
      {mostrarResultadosEnCurso ? (
        <AnuncioResultadosFinales
          anuncio={anuncio}
          noVotaron={[]}
          detalleNominal={detalleNominal}
          enCurso
          sinParticipacion={Boolean(resultado)}
        />
      ) : null}
      {mostrarResultadosFinales && (
        <AnuncioResultadosFinales
          detalleNominal={detalleNominal}
          anuncio={anuncio}
          noVotaron={deptosNoVotaron}
          sinParticipacion={Boolean(resultado)}
        />
      )}
      {/*
        La encuesta cerró con los resultados ocultos: lo dice a quien vota, y
        a la administración le da el botón.
      */}
      {anuncio.votacion &&
      votacionCerrada &&
      anuncio.ocultarResultados &&
      !anuncio.resultadosPublicados &&
      !esAdmin ? (
        <Text className="text-sm text-gray-500 text-center">
          {tx("La encuesta cerró. La administración todavía no ha publicado los resultados.")}
        </Text>
      ) : null}
      {esAdmin &&
      anuncio.votacion &&
      votacionCerrada &&
      anuncio.ocultarResultados ? (
        <Button
          variant="secondary"
          fullWidth
          loading={decidir.isPending}
          onPress={() => decidir.mutate(!anuncio.resultadosPublicados)}
        >
          <Text>
            {anuncio.resultadosPublicados
              ? tx("Volver a ocultar los resultados")
              : tx("Publicar los resultados")}
          </Text>
        </Button>
      ) : null}
      {/*
        Un anuncio publicado por error no se podía retirar: la función
        existía y ninguna pantalla la llamaba.
      */}
      {esAdmin ? (
        <Button
          variant="ghost"
          fullWidth
          onPress={() => setConfirmandoBorrado(true)}
        >
          <Text className="text-danger">{tx("Eliminar este anuncio")}</Text>
        </Button>
      ) : null}
      <View className="h-6" />
      <Modal
        visible={confirmandoBorrado}
        onClose={() => setConfirmandoBorrado(false)}
        title={tx("Eliminar anuncio")}
      >
        <View className="gap-4">
          <Text className="text-base text-center text-gray-900">
            {tx("¿Eliminar")}{" "}<Text className="font-bold">{anuncio.titulo}</Text>{tx("? Deja de verse para todos")}
            {anuncio.votacion ? tx(", y sus votos con él") : ""}.
          </Text>
          <Button
            variant="danger"
            fullWidth
            loading={eliminando}
            onPress={() => {
              eliminarAnuncioAsync(anuncio.uuid ?? "")
                .then(() => {
                  setConfirmandoBorrado(false);
                  addToast(tx("Anuncio eliminado"), "success");
                  navigation.goBack();
                })
                // El motivo ya salió en pantalla (`onError` del hook).
                .catch(() => undefined);
            }}
          >
            <Text>{tx("Eliminar")}</Text>
          </Button>
          <Button
            variant="ghost"
            fullWidth
            onPress={() => setConfirmandoBorrado(false)}
          >
            <Text>{tx("Cancelar")}</Text>
          </Button>
        </View>
      </Modal>
    </ScrollView>
  );
}
