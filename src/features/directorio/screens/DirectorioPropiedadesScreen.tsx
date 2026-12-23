import { tx } from "@/shared/idioma";
import { useRellenoParaElFlotante } from "@/shared/layouts";
import { useState } from "react";
import { Linking, ScrollView, Text, View } from "react-native";
import { useAuthStore } from "@/stores";
import { useCondominioActivo } from "@/shared/hooks";
import { useLista } from "@/shared/hooks/useLista";
import {
  BarraDeMensaje,
  DirectorioAdminPagos,
  DirectorioAdminTabs,
  DirectorioDepartamentos,
  DirectorioDepositoCard,
  DirectorioDetalleModal,
  DirectorioEstacionamientoCard,
  DirectorioEstacionamientoVisitaCard,
  DirectorioFiltros,
  DirectorioResidenteFila,
  DirectorioVehiculoFila,
} from "../components";
import { useDirectorio } from "../hooks/useDirectorio";
import { useSeleccionDeViviendas } from "../hooks/useSeleccionDeViviendas";
import { SegunLaCarga } from "@/shared/components";
import type { DirectorioDetalle, Unidad } from "../types/directorio";

/*
  Un deposito sin vivienda asignada no tiene a quien llamar. Se dice, en vez de
  ensenar los contactos de otra: es el mismo criterio que `SIN_ASIGNAR` en el
  hook, donde los tres contactos fijos de «Carlos Gomez» y compania salian en
  todas las unidades.
*/
const SIN_CONTACTOS = {
  administrador: { nombre: "Sin asignar", telefono: "" },
  anfitrion: { nombre: "Sin asignar", telefono: "" },
  propietario: { nombre: "Sin asignar", telefono: "" },
  personas: [],
};

export function DirectorioPropiedadesScreen() {
  const relleno = useRellenoParaElFlotante(32);
  const rolActivo = useAuthStore((state) => state.rolActivo);
  const condominioId = useCondominioActivo() ?? "";
  const {
    unidades,
    torres,
    depositosPorUnidad,
    search,
    setSearch,
    torreFiltro,
    setTorreFiltro,
    subTab,
    setSubTab,
    soloRentaCorta,
    setSoloRentaCorta,
    pisos,
    pisoFiltro,
    setPisoFiltro,
    soloSinPropietario,
    setSoloSinPropietario,
    niveles,
    nivelFiltro,
    setNivelFiltro,
    filtered,
    filteredRes,
    filteredProp,
    filteredVeh,
    filteredEst,
    filteredEstVisita,
    filteredDep,
    contactosFor,
    vehiculosDe,
    carga,
  } = useDirectorio();
  const tiposDeVehiculo = useLista("tipos_de_vehiculo");
  const [tab, setTab] = useState<"directorio" | "pagos">("directorio");
  const [detalle, setDetalle] = useState<DirectorioDetalle | null>(null);
  const esAdmin = rolActivo === "administrador";
  // Seleccionar departamentos para un mensaje: solo la administración (16/11/2026).
  const seleccion = useSeleccionDeViviendas(filtered, condominioId);
  const conSeleccion = esAdmin && tab === "directorio" && subTab === "departamentos";
  /*
    El estacionamiento de visitas es una zona común más que solo usa la
    portería, para registrar a quien llega en carro (cliente, 16/10/2026): a
    los demás, administración incluida, no les sale.
  */
  const visitas = rolActivo === "guardia" ? filteredEstVisita : [];
  /*
    Solo para saber si hay algo que pintar. Cada pestana se pinta con **su**
    lista mas abajo: antes habia una sola `list` con las tres mezcladas y un
    ternario dentro del `map`, asi que el tipo del elemento era la union de los
    tres y cada tarjeta lo recibia con `any`.
  */
  const cuantosPorPestana: Record<typeof subTab, number> = {
    departamentos: filtered.length,
    residentes: filteredRes.length,
    propietarios: filteredProp.length,
    vehiculos: filteredVeh.length,
    estacionamientos: filteredEst.length + visitas.length,
    depositos: filteredDep.length,
  };
  const cuantos = cuantosPorPestana[subTab];
  const abrirDepartamento = (item: Unidad) =>
    setDetalle({
      tipo: "departamento",
      datos: item,
      contactos: contactosFor(item),
      depositos: depositosPorUnidad.get(String(item.id)) ?? [],
      vehiculos: vehiculosDe(item),
    });
  return (
    <View className="flex-1 bg-gray-50">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: relleno }}
        keyboardShouldPersistTaps="handled"
      >
        {esAdmin && <DirectorioAdminTabs tab={tab} onChange={setTab} />}
        <SegunLaCarga estado={carga} texto={tx("el directorio")} forma="filas" enLinea>
          {esAdmin && tab === "pagos" ? (
            <DirectorioAdminPagos
              unidades={unidades}
              propietarioDe={(u) => contactosFor(u).propietario.nombre}
            />
          ) : (
            <>
              <DirectorioFiltros
                search={search}
                onSearch={setSearch}
                torre={torreFiltro}
                torres={torres}
                onTorre={setTorreFiltro}
                subTab={subTab}
                onSubTab={setSubTab}
                soloRentaCorta={soloRentaCorta}
                onSoloRentaCorta={setSoloRentaCorta}
                piso={pisoFiltro}
                pisos={pisos}
                onPiso={setPisoFiltro}
                soloSinPropietario={soloSinPropietario}
                onSoloSinPropietario={setSoloSinPropietario}
                nivel={nivelFiltro}
                niveles={niveles}
                onNivel={setNivelFiltro}
              />
              <View style={{ gap: 12 }}>
                {subTab === "departamentos" && (
                  <DirectorioDepartamentos
                    unidades={filtered}
                    seleccion={esAdmin ? seleccion : null}
                    contactosFor={contactosFor}
                    depositosDe={(item) => depositosPorUnidad.get(String(item.id)) ?? []}
                    vehiculosDe={vehiculosDe}
                    onAbrir={abrirDepartamento}
                  />
                )}
                {subTab === "residentes" &&
                  filteredRes.map((item) => (
                    <DirectorioResidenteFila
                      key={item.clave}
                      item={item}
                      onPress={() => abrirDepartamento(item.unidad)}
                    />
                  ))}
                {subTab === "propietarios" &&
                  filteredProp.map((item) => (
                    <DirectorioResidenteFila
                      key={item.clave}
                      item={item}
                      onPress={() => abrirDepartamento(item.unidad)}
                    />
                  ))}
                {subTab === "vehiculos" &&
                  filteredVeh.map((item) => (
                    <DirectorioVehiculoFila
                      key={item.clave}
                      item={item}
                      etiquetaDeTipo={tiposDeVehiculo.etiquetaDe}
                      onPress={() => abrirDepartamento(item.unidad)}
                    />
                  ))}
                {subTab === "estacionamientos" &&
                  filteredEst.map((item) => (
                    <DirectorioEstacionamientoCard
                      key={String(item.id)}
                      item={item}
                      onPress={() =>
                        setDetalle({
                          tipo: "estacionamiento",
                          datos: item,
                          contactos: item.contactos,
                        })
                      }
                    />
                  ))}
                {subTab === "estacionamientos" &&
                  visitas.map((item) => (
                    <DirectorioEstacionamientoVisitaCard
                      key={item.uuid}
                      item={item}
                    />
                  ))}
                {subTab === "depositos" &&
                  filteredDep.map((item) => (
                    <DirectorioDepositoCard
                      key={String(item.id)}
                      item={item}
                      onPress={() =>
                        setDetalle({
                          tipo: "deposito",
                          datos: item,
                          contactos:
                            item.contactos ??
                            (item.unidad
                              ? contactosFor(item.unidad)
                              : SIN_CONTACTOS),
                        })
                      }
                    />
                  ))}
                {cuantos === 0 && (
                  <View style={{ alignItems: "center", padding: 24 }}>
                    <Text className="text-gray-400 text-sm">{tx("Sin resultados")}</Text>
                  </View>
                )}
              </View>
            </>
          )}
        </SegunLaCarga>
      </ScrollView>
      {conSeleccion ? <BarraDeMensaje seleccion={seleccion} /> : null}
      <DirectorioDetalleModal
        detalle={detalle}
        onClose={() => setDetalle(null)}
        onCall={(phone) => Linking.openURL(`tel:${phone}`)}
      />
    </View>
  );
}
