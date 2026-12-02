import { tx } from "@/shared/idioma";
import { View, Text, Pressable } from "react-native";
import { DesplazableConTeclado } from "@/shared/layouts";
import { theme } from "@/config";
import { Bloque, ErrorAlCargar, ModuloBloqueado, SearchBar, SegunLaCarga } from "@/shared/components";
import { ESTANCIA_TERMINADA, HELP } from "@/shared/content/helpContent";
import { useAuthStore } from "@/stores";
import { CarruselCuotas, ReconocimientoPopup } from "../components";
import { DepartamentoHonorCard, EstadoDeCuotas } from "../components/cuadroHonor";
import { useCuadroHonor } from "../hooks/useCuadroHonor";
import { useNavegacion } from "@/shared/hooks";

export function CuadroHonorScreen() {
  const navigation = useNavegacion();
  /*
    Quien tuvo estancia y se le acabo llega aqui igual que quien no tiene
    ninguna propiedad --los dos se quedan sin roles-- pero no es lo mismo: a
    alguien que se alojo tres noches en un edificio ajeno no se le pide que
    registre una propiedad ahi.
  */
  const estanciaTerminada = useAuthStore((s) => s.estanciaTerminada);
  const usuarioId = useAuthStore((s) => s.usuarioId);
  const bloqueo = estanciaTerminada ? ESTANCIA_TERMINADA : HELP.ranking.bloqueo;
  const {
    search,
    setSearch,
    filtered,
    cuotas,
    miCuota,
    detalleCuotas,
    visibilidadCuotas,
    esAdmin,
    candidatos,
    puedeVerPagina,
    sinPropiedades,
    puedeParticipar,
    yaDioEsteMes,
    diasParaGratitud,
    showReconocimientoPopup,
    destinatario,
    handleOpenReconocimiento,
    cerrarReconocimiento,
    carga,
    cargaCarrusel,
    cargaEstadoCuotas,
    cargaGratitud,
    gratitudSabida,
    cargaPermisoRecaudacion,
    puedeVerRecaudacion,
    esHuesped,
  } = useCuadroHonor();
  /*
    Solo se ofrece dar cuando se sabe que se puede (13/11/2026). Antes, con el
    cero de relleno, «Gratitud» salía mientras cargaba y abría la ventana.
  */
  const puedeDarAhora = puedeParticipar && gratitudSabida && !yaDioEsteMes;

  return (
    <View className="flex-1 bg-gray-50">
      {sinPropiedades ? (
        <View className="flex-1 bg-gray-50 p-4">
          <ModuloBloqueado
            titulo={bloqueo.titulo}
            descripcion={bloqueo.descripcion}
            motivo={bloqueo.motivo}
            accion={bloqueo.accion}
            onAgregar={
              estanciaTerminada
                ? undefined
                : () => navigation.navigate("AdministradorUbicacion")
            }
          />
        </View>
      ) : puedeVerPagina ? (
        <DesplazableConTeclado className="flex-1" contentContainerClassName="p-4 gap-3.5">
          {/*
            La recaudación, solo para propietarios, residentes y la
            administración (17/11/2026). A los demás no se les pinta ni el
            hueco: lo decide la base, que tampoco se la daría.
          */}
          <SegunLaCarga estado={cargaPermisoRecaudacion} texto={tx("la recaudación")} forma="tarjetas" cuantos={1} enLinea>
            {puedeVerRecaudacion ? (
              <>
                <SegunLaCarga estado={cargaCarrusel} texto={tx("las cuotas")} forma="tarjetas" cuantos={1} enLinea>
                  <CarruselCuotas historial={cuotas} />
                </SegunLaCarga>
                {/*
                  Sin esperar, se leía «Todavía nadie.» antes de saberlo, y la
                  lista saltaba de «solo el porcentaje» a lo publicado
                  (13/11/2026).
                */}
                <SegunLaCarga estado={cargaEstadoCuotas} texto={tx("el estado de las cuotas")} forma="lineas" enLinea>
                  <EstadoDeCuotas
                    miCuota={miCuota}
                    detalle={detalleCuotas}
                    visibilidad={visibilidadCuotas}
                    esAdmin={esAdmin}
                  />
                </SegunLaCarga>
              </>
            ) : null}
          </SegunLaCarga>

          {puedeParticipar && cargaGratitud.cargando ? (
            <View
              accessibilityRole="progressbar"
              aria-busy
              role="status"
              accessibilityLabel={tx("Cargando tu reconocimiento")}
            >
              <Bloque ancho="100%" alto={48} redondo={24} />
            </View>
          ) : null}
          {puedeParticipar && cargaGratitud.fallo ? (
            <ErrorAlCargar texto={tx("tu reconocimiento")} reintentar={cargaGratitud.reintentar} enLinea />
          ) : null}

          {puedeParticipar && gratitudSabida && yaDioEsteMes && (
            <View
              className="w-full py-3.5 px-4 rounded-full items-center justify-center"
              style={{ backgroundColor: theme.colors.borderLight }}
            >
              {/* En gris, con la cuenta atrás (16/10/2026). */}
              <Text className="text-sm font-semibold text-gray-500 text-center">
                {diasParaGratitud === 1
                  ? tx("Mañana podrás dar un nuevo reconocimiento")
                  : tx`En ${diasParaGratitud} días podrás dar un nuevo reconocimiento`}
              </Text>
            </View>
          )}

          {puedeDarAhora && (
            <Pressable
              onPress={() => handleOpenReconocimiento()}
              className="w-full py-3.5 rounded-full bg-secondary items-center justify-center flex-row gap-2"
            >
              <Text style={{ fontSize: 18 }}>🎁</Text>
              <Text className="text-base font-semibold text-white">
                {tx("Gratitud")}
              </Text>
            </Pressable>
          )}

          <View
            className="bg-white rounded-xl p-3"
            style={{
              shadowColor: theme.colors.shadow,
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.08,
              shadowRadius: 8,
              elevation: 3,
            }}
          >
            <SearchBar value={search} onChange={setSearch} />
          </View>

          {/* La lista se quedaba en blanco mientras cargaba (13/11/2026). */}
          <SegunLaCarga estado={carga} texto={tx("el cuadro de honor")} forma="lista" enLinea>
            {filtered.map((departamento) => (
              <DepartamentoHonorCard
                key={departamento.id}
                departamento={departamento}
                puedeParticipar={puedeDarAhora}
                esPropia={departamento.responsableUsuarioId === usuarioId}
                onReconocer={handleOpenReconocimiento}
              />
            ))}
          </SegunLaCarga>

          <View className="h-6" />
        </DesplazableConTeclado>
      ) : (
        <View className="flex-1 items-center justify-center p-4">
          {/* El huésped llega aquí solo por un enlace viejo (17/11/2026). */}
          <Text className="text-base text-gray-500 text-center">
            {esHuesped
              ? tx("El Cuadro de Honor es solo para los vecinos del edificio.")
              : tx("El Guardia de Seguridad no tiene acceso al Cuadro de Honor.")}
          </Text>
        </View>
      )}

      <ReconocimientoPopup
        visible={showReconocimientoPopup && puedeDarAhora && puedeVerPagina}
        onClose={cerrarReconocimiento}
        destinatarioPreseleccionado={destinatario}
        candidatos={candidatos}
        cargaCandidatos={carga}
      />
    </View>
  );
}
