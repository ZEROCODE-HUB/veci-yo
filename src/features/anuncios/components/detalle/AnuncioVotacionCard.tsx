import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { Pressable, Text, View } from "react-native";
import type { Anuncio } from "../../types/anuncios";
import { Cargando } from "@/shared/components";

interface Props {
  anuncio: Anuncio;
  /**
   * Si la encuesta ya cerró. Cambia lo que se dice de los resultados ocultos:
   * antes del cierre todavía pueden publicarse, después es que nadie lo ha
   * decidido.
   */
  cerrada?: boolean;
  /** Los `uuid` de opción que esta persona ya eligió. */
  misOpciones: string[];
  votando: boolean;
  onVotar: (opcionUuid: string) => void;
  /**
   * Mis viviendas que todavía no han votado.
   *
   * Se vota **por vivienda**: quien tiene dos vota dos veces, una por cada
   * una. Lo decidió el cliente el 05/10/2026 --«si tiene 2 viviendas puede
   * votar 2 veces»--. Con una sola no se dice nada; con dos hay que decir por
   * cuál se está votando, o el segundo voto parece un error.
   */
  viviendasPorVotar?: { unidadId: string; codigo: string }[];
  /** Cuántas viviendas tengo aquí. Con una, la pantalla no cambia. */
  cuantasViviendas?: number;
}

/**
 * La tarjeta para votar una encuesta.
 *
 * Estaba **entera decorativa**: los botones «Sí» y «No» llevaban
 * `onPress={() => {}}` y las opciones eran `Pressable` sin `onPress`. La
 * función `votar`, el hook `emitirVoto` y hasta `miVoto` --para saber qué
 * elegí-- estaban escritos desde el principio; lo único que faltaba era el
 * eslabón de en medio, así que nadie podía votar desde la aplicación.
 *
 * Los 40 recorridos no lo vieron porque llaman a `votar` directamente. Esto
 * salió al recorrer la pantalla.
 *
 * Y se caía por pintar `opcionesVotacion`, que es solo la lista de etiquetas:
 * el `uuid` de cada opción --que es lo que hay que enviar-- viaja en
 * `anuncio.opciones` y se estaba tirando.
 */
/** «, y después la 205» o «, y 3 más»: lo que queda tras la que vota ahora. */
function restanDespues(
  viviendas: { unidadId: string; codigo: string }[],
): string {
  const resto = viviendas.slice(1);
  if (resto.length === 0) return "";
  if (resto.length <= 2) {
    return tx`, y después la ${resto.map((v) => v.codigo).join(" y la ")}`;
  }
  return tx`, y después otras ${resto.length}`;
}

export function AnuncioVotacionCard({
  anuncio,
  cerrada = false,
  misOpciones,
  votando,
  onVotar,
  viviendasPorVotar = [],
  cuantasViviendas = 0,
}: Props) {
  const opciones = anuncio.opciones ?? [];
  const yaVote = misOpciones.length > 0;
  /*
    Con una vivienda --o ninguna, que es la portería-- esto no se nombra: decir
    «votas por la 102» cuando solo hay una es ruido. Con dos sí, porque si no,
    el segundo voto parece un error de la aplicación.
  */
  const votaPorVarias = cuantasViviendas > 1;
  const laQueVota = viviendasPorVotar[0];
  /*
    La regla la pone la base, en el disparador `validar_voto_unico`: si la
    publicación no es de voto múltiple, un segundo voto se rechaza. La pantalla
    solo la refleja; si la inventara aquí, sería otra decisión viviendo en la
    interfaz.
  */
  /*
    Con varias viviendas, lo que decide es si **a esta** le queda alguna por
    votar, no si yo ya voté. La base lo sujeta igual --`validar_voto_unico`
    cuenta por vivienda-- y la pantalla lo refleja.
  */
  const puedeSeguirVotando = votaPorVarias
    ? Boolean(laQueVota)
    : anuncio.votacionMultiple || !yaVote;

  return (
    <View
      className="rounded-2xl p-4"
      style={{
        backgroundColor: theme.colors.bgCard,
        shadowColor: theme.colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
        elevation: 3,
      }}
    >
      <Text className="text-base font-bold text-gray-900 text-center mb-3">
        {tx("Encuesta en curso")}
      </Text>
      {/*
        La barra mide el avance hacia el umbral, asi que solo se pinta si el
        anuncio declara uno. El umbral es opcional en el formulario y esta
        encuesta no lo tiene, asi que la barra decia «Progreso 0%» con el voto
        ya emitido: un numero que no medía nada y que no iba a moverse nunca.
      */}
      {anuncio.progreso !== undefined && (
        <View className="mb-4">
          <View className="flex-row justify-between mb-1">
            <Text className="text-sm text-gray-500">
              {tx`Participación de las viviendas · meta ${anuncio.umbral}%`}
            </Text>
            <Text className="text-sm text-gray-500">{anuncio.progreso}%</Text>
          </View>
          <View
            className="w-full h-2 rounded-full"
            style={{ backgroundColor: theme.colors.borderLight }}
          >
            <View
              className="h-2 rounded-full"
              style={{
                width: `${anuncio.progreso}%`,
                backgroundColor: theme.colors.warning,
              }}
            />
          </View>
        </View>
      )}

      {votaPorVarias && (
        /*
          Nombrando las que faltan y no contándolas: «te quedan 2 más» obliga a
          adivinar cuáles, y con dos o tres viviendas caben en la línea. A
          partir de cuatro se corta con «y 2 más», que ahí el número sí ayuda.
        */
        <Text className="text-sm text-center text-gray-500 mb-3">
          {laQueVota
            ? tx`Votas por la ${laQueVota.codigo}${restanDespues(viviendasPorVotar)}`
            : tx("Ya votaste por todas tus viviendas")}
        </Text>
      )}

      {opciones.length > 0 ? (
        <View className="gap-2 mb-3">
          {opciones.map((opcion) => {
            /*
              Con varias viviendas, lo que una eligió no marca la opción para
              la siguiente: cada vivienda vota lo suyo, y bien puede votar lo
              mismo. Con una sola, la elegida se marca como siempre.
            */
            const elegida = !votaPorVarias && misOpciones.includes(opcion.uuid);
            /*
              La ya elegida tampoco se puede volver a pulsar. Estaba escrito
              `!puedeSeguirVotando && !elegida`, asi que la opcion que uno habia
              votado seguia respondiendo: volver a pulsarla mandaba un segundo
              voto, la base lo rechazaba --«Esta encuesta admite un solo voto
              por persona»-- y salia un aviso rojo. Lo reporto el cliente el
              01/10/2026: «al darle nuevamente en la misma opcion que elegi sale
              un anuncio rojo».

              Y en una encuesta de voto multiple era peor, porque ahi la base
              **si** lo acepta: se votaba dos veces la misma opcion.

              Retirar un voto no existe hoy en ningun sitio --ni pantalla ni
              funcion--, asi que una opcion elegida es un hecho consumado.
              REVISAR-A-OJO 87.
            */
            const deshabilitada = votando || elegida || !puedeSeguirVotando;
            return (
              <Pressable
                key={opcion.uuid}
                /*
                  `radio` y no `button`: son opciones excluyentes de una
                  votacion. Con `button` el estado no se podia anunciar
                  --`aria-selected` no es valido en un boton, como ya se
                  documento en `TiraDeDias`-- asi que no habia forma de saber
                  cual estaba elegida.
                */
                accessibilityRole="radio"
                accessibilityState={{ checked: elegida, disabled: deshabilitada }}
                aria-checked={elegida}
                disabled={deshabilitada}
                onPress={() => onVotar(opcion.uuid)}
                className="flex-row items-center justify-center py-3 rounded-lg"
                style={{
                  borderWidth: 1.5,
                  borderColor: elegida
                    ? theme.colors.primary
                    : theme.colors.border,
                  backgroundColor: elegida
                    ? theme.colors.primaryLight
                    : theme.colors.bgCard,
                  // La elegida esta deshabilitada y aun asi se ve entera: es
                  // la respuesta de uno, no una opcion apagada.
                  opacity: deshabilitada && !elegida ? 0.5 : 1,
                }}
              >
                <Text
                  className="text-base text-center"
                  style={{
                    color: elegida ? theme.colors.primaryDark : theme.colors.text,
                    fontWeight: elegida ? "600" : "400",
                  }}
                >
                  {opcion.etiqueta}
                </Text>
                {votando && (
                  <View className="ml-2">
                    <Cargando variante="control" texto={tx("tu voto")} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      ) : (
        /*
          Una encuesta sin opciones no se puede votar: `voto.opcion_id` es `not
          null`. El formulario exige dos como mínimo, así que esto no debería
          pasar --antes aquí había dos botones «Sí» y «No» que no hacían nada,
          que es peor que decirlo--.
        */
        <Text className="text-sm text-center mb-3" style={{ color: theme.colors.textMuted }}>
          {tx("Esta encuesta no tiene opciones para votar.")}
        </Text>
      )}

      {yaVote && (
        <Text
          className="text-sm text-center"
          style={{ color: theme.colors.success }}
        >
          {anuncio.votacionMultiple
            ? tx("Tu voto quedó registrado. Puedes elegir más de una opción.")
            : tx("Tu voto quedó registrado.")}
        </Text>
      )}

      {/*
        Aquí ponía «Los resultados se mostrarán al cierre de la encuesta», y
        **eso no pasaba nunca**: `ocultarResultados` se fijaba al crearla y
        nadie la volvía a tocar, así que una encuesta oculta se quedaba oculta
        para siempre. Es la peor forma del defecto de este proyecto —no un
        botón que no hace nada, sino una frase que promete algo que no va a
        ocurrir— porque quien la lee no vuelve a mirar: espera.

        Desde el 03/10/2026 la decisión existe de verdad: al cerrar, la
        administración publica o deja en borrador. El texto dice ahora lo que
        hay en cada caso.
      */}
      {anuncio.ocultarResultados && !anuncio.resultadosPublicados ? (
        <Text className="text-sm text-gray-400 text-center mt-2">
          {cerrada
            ? tx("La administración todavía no ha publicado los resultados.")
            : tx("Los resultados se publican cuando cierre la encuesta, si la administración lo decide.")}
        </Text>
      ) : (
        <View className="mt-3">
          <Text className="text-sm text-gray-500">
            {tx`Votos emitidos: ${anuncio.totalVotos ?? 0}`}
          </Text>
        </View>
      )}
    </View>
  );
}
