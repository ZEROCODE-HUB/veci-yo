import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import React from "react";
import { View, Text } from "react-native";
import { DesplazableConTeclado } from "@/shared/layouts";
import { Button, Toggle } from "@/shared/components";
import {
  VisitaSuccessView,
  VisitaTipoCard,
} from "@/features/visitas/components";
import { useVisitasNuevo } from "@/features/visitas/hooks";
import { DatosPersona } from "../components/nuevo/DatosPersona";
import { HorariosVisita } from "../components/nuevo/HorariosVisita";
import { DiasDeTrabajo } from "../components/nuevo/DiasDeTrabajo";
import { VehiculosVisita } from "../components/nuevo/VehiculosVisita";
import { RegistroGuardia } from "../components/nuevo/RegistroGuardia";
import { CantidadDeInvitados } from "../components/nuevo/CantidadDeInvitados";
import { ResumenDeRentaCorta } from "../components/ResumenDeRentaCorta";
import { useAuthStore } from "@/stores";
import { VisitaParaAdministracion } from "../components/nuevo/VisitaParaAdministracion";
import { FechasDeLaVisita } from "../components/nuevo/FechasDeLaVisita";
import { AcompanantesDeLaVisita } from "../components/nuevo/AcompanantesDeLaVisita";
import { TipoDeNotificacion } from "../components/nuevo/TipoDeNotificacion";
import { CuentaDelProfesional } from "../components/nuevo/CuentaDelProfesional";
import { AvisoLegalDeMenores } from "../components/nuevo/AvisoLegalDeMenores";
import { AmigosEnLaEstancia } from "../components/nuevo/AmigosEnLaEstancia";
import { AvisoSinRentaCorta } from "../components/historial/AvisoSinRentaCorta";
import { useParametrosDeLaBase, useUnidadActiva } from "@/shared/hooks";
import { useDatosDelMensaje } from "../hooks/useDatosDelMensaje";
import { TIPO_EXPLICACION } from "../constants";

/**
 * Alta de visitas. Solo composicion: el estado y las reglas viven en
 * `useVisitasNuevo`.
 */
export function VisitasNuevoScreen() {
  // El tope de personas (`personas_vehiculos_tope`) es del edificio.
  const parametros = useParametrosDeLaBase();
  const alta = useVisitasNuevo();
  const {
    esGuardia,
    nacenDentro,
    creando,
    esAdmin,
    esProfesional,
    tiposDisponibles,
    navigation,
    tipoSeleccionado,
    setTipoSeleccionado,
    selectedDate,
    fechaSalida,
    nombre,
    showSuccess,
    visitaCreadaId,
    handleGuardar,
    tipoPreseleccionado,
    tieneSuscripcion,
    cargandoSuscripcion,
    cargandoReglas,
  } = alta;

  /*
    El título de arriba dice qué se está registrando (29/10/2026): con un
    profesional temporal seguía diciendo solo «Visitas».
  */
  React.useLayoutEffect(() => {
    const titulos: Record<string, string> = {
      temporal: "Profesional temporal",
      permanente: "Profesional permanente",
      amigos: "Amigos - Familiares",
      "huesped-temporal": "Huésped temporal",
    };
    (navigation as unknown as { setOptions?: (o: { title: string }) => void }).setOptions?.({
      title: (tipoSeleccionado && titulos[tipoSeleccionado]) || "Visitas",
    });
  }, [navigation, tipoSeleccionado]);

  /** Se usa en tres sitios de esta pantalla; se nombra una vez. */
  const esHuespedTemporalSeleccionado = tipoSeleccionado === "huesped-temporal";
  const unidadActiva = useUnidadActiva();
  // Quien responde por la vivienda: ve su plan y compra extras.
  const rolActivo = useAuthStore((s) => s.rolActivo);
  const configuraLaVivienda =
    rolActivo === "propietario" || rolActivo === "propietario-no-residente" || rolActivo === "inquilino-lider";
  const dos = (n: number) => String(n).padStart(2, "0");
  const datosDelMensaje = useDatosDelMensaje({
    unidadId: unidadActiva?.unidadId,
    nombre,
    desde: `${selectedDate.getFullYear()}-${dos(selectedDate.getMonth() + 1)}-${dos(selectedDate.getDate())}`,
    hasta: fechaSalida,
  });

  if (showSuccess) {
    return (
      <VisitaSuccessView
        tipoSeleccionado={tipoSeleccionado}
        nombre={nombre}
        fecha={selectedDate}
        fechaSalida={fechaSalida}
        esHT={tipoSeleccionado === "huesped-temporal"}
        /*
          Quien registra desde la portería tiene a la persona en la puerta:
          desde el 17/11/2026 nace siempre «Ingresado» (`entraAlRegistrar`).
        */
        estado={nacenDentro ? "Ingresado" : "Pendiente"}
        siguientePaso={
          esGuardia && !nacenDentro
            ? tx("Abre la visita, verifica su documento y registra la entrada.")
            : undefined
        }
        visitaUuid={visitaCreadaId}
        datosDelMensaje={datosDelMensaje}
        unidadDelPlan={configuraLaVivienda ? unidadActiva?.unidadId : undefined}
        onVolver={() => navigation.goBack()}
      />
    );
  }

  return (
    <DesplazableConTeclado
      className="flex-1 bg-white"
      contentContainerClassName="p-5 gap-4"
    >
      {/*
        Solo si de verdad falta. Estaba escrito a fuego, asi que un anfitrion
        con la renta corta pagada leia que tiene que activarla.
      */}
      {esHuespedTemporalSeleccionado && !cargandoSuscripcion && !tieneSuscripcion && (
        <AvisoSinRentaCorta conTarjeta={false} />
      )}

      {/* Type selector */}
      {!tipoPreseleccionado && (
        <View className="flex-row flex-wrap gap-3 justify-center">
          {tiposDisponibles.map((tipo) => (
            <View key={tipo} style={{ width: "45%" }}>
              <VisitaTipoCard
                tipo={tipo}
                isActive={tipoSeleccionado === tipo}
                onPress={() => setTipoSeleccionado(tipo)}
              />
            </View>
          ))}
        </View>
      )}

      {Boolean(tipoSeleccionado) && (
        <>
          {/* Lo que le queda del plan, antes de crear la estancia (03/12/2026). */}
          {esHuespedTemporalSeleccionado && tieneSuscripcion && configuraLaVivienda && unidadActiva?.unidadId ? (
            <ResumenDeRentaCorta
              unidadId={unidadActiva.unidadId}
              onVerPlan={() => navigation.navigate("PlanDeRentaCorta")}
              onConfigurar={() => navigation.navigate("HuespedesTemporales")}
            />
          ) : null}
          <CantidadDeInvitados alta={alta} parametros={parametros} />

          {/* Los días de entrada salen de los parámetros: se espera a tenerlos. */}
          {tipoSeleccionado === "permanente" && parametros.listo && (
            <DiasDeTrabajo dias={alta.diasTrabajo} onCambiar={alta.setDiasTrabajo} />
          )}

          {tipoSeleccionado && TIPO_EXPLICACION[tipoSeleccionado] ? (
            <View
              className="rounded-xl p-3"
              style={{ backgroundColor: theme.colors.bgMuted }}
            >
              <Text className="text-xs text-gray-500 leading-5">
                {TIPO_EXPLICACION[tipoSeleccionado]}
                {tipoSeleccionado === "permanente"
                  ? ` ${tx("Se registra de uno en uno: para otro, crea una visita nueva.")}`
                  : ""}
              </Text>
            </View>
          ) : null}

          {esAdmin && (
            <VisitaParaAdministracion
              valor={alta.esParaAdministracion}
              onCambiar={alta.setEsParaAdministracion}
            />
          )}

          <FechasDeLaVisita alta={alta} />

          <DatosPersona
            esProfesional={esProfesional}
            esGuardia={esGuardia}
            tipoSeleccionado={tipoSeleccionado}
            nombre={nombre}
            setNombre={alta.setNombre}
            tipoId={alta.tipoId}
            tiposDocumento={alta.tiposDocumento}
            setTipoId={alta.setTipoId}
            identificacion={alta.identificacion}
            setIdentificacion={alta.setIdentificacion}
            email={alta.email}
            setEmail={alta.setEmail}
            telefono={alta.telefono}
            setTelefono={alta.setTelefono}
            profesion={alta.profesion}
            oficios={alta.oficios}
            pideOtraProfesion={alta.pideOtraProfesion}
            setProfesion={alta.setProfesion}
            profesionOtro={alta.profesionOtro}
            setProfesionOtro={alta.setProfesionOtro}
            verificaDocumento={alta.amigoVerifica}
            setVerificaDocumento={alta.setAmigoVerifica}
            porteriaPideDocumento={alta.porteriaPideDocumento}
            errores={alta.errores}
          />
          <CuentaDelProfesional alta={alta} />
          <AcompanantesDeLaVisita alta={alta} />

          <HorariosVisita
            esGuardia={esGuardia}
            horaInicio={alta.horaInicio}
            setHoraInicio={alta.setHoraInicio}
            error={alta.errores.horaInicio}
          />
          <VehiculosVisita
            tieneVehiculo={alta.tieneVehiculo}
            setTieneVehiculo={alta.setTieneVehiculo}
            cantidadVehiculos={alta.cantidadVehiculos}
            setCantidadVehiculos={alta.setCantidadVehiculos}
            vehiculos={alta.vehiculos}
            setVehiculos={alta.setVehiculos}
            paraHuesped={esHuespedTemporalSeleccionado}
            estacionamientos={alta.estacionamientosHuesped}
          />
          {esHuespedTemporalSeleccionado ? (
            <View
              className="flex-row items-center justify-between rounded-2xl p-4"
              style={{ backgroundColor: theme.colors.bgMuted, boxShadow: theme.shadows.card }}
            >
              <Text className="shrink text-sm text-gray-900">{tx("¿Tu huésped trae mascota?")}</Text>
              <Toggle
                value={alta.traeMascota}
                onChange={alta.setTraeMascota}
                labelRight={alta.traeMascota ? "Sí" : "No"}
              />
            </View>
          ) : null}
          <TipoDeNotificacion alta={alta} />

          <RegistroGuardia
            esGuardia={esGuardia}
            tieneVehiculo={alta.tieneVehiculo}
            cupos={alta.cuposDeVisita}
            estacionamientosSel={alta.estacionamientosSel}
            setEstacionamientosSel={alta.setEstacionamientosSel}
            aprobadoPor={alta.aprobadoPor}
            setAprobadoPor={alta.setAprobadoPor}
            errorAprobadoPor={alta.errores.aprobadoPor}
            anotacionesGuardia={alta.anotacionesGuardia}
            setAnotacionesGuardia={alta.setAnotacionesGuardia}
            fotosIngreso={alta.fotosIngreso}
            setFotosIngreso={alta.setFotosIngreso}
          />
          {/*
            Los límites del edificio que la reserva pasa: aviso, no bloqueo
            (KT 4.1; Para Claude 163, 29/10/2026).
          */}
          {alta.avisosDelEdificio.length > 0 ? (
            <View
              className="rounded-xl p-3 gap-1"
              style={{ backgroundColor: theme.colors.warningSoft }}
              accessibilityRole="alert"
            >
              <Text className="text-sm font-semibold" style={{ color: theme.colors.badgeAmberText }}>
                {tx("⚠️ Aviso del edificio")}
              </Text>
              {alta.avisosDelEdificio.map((aviso) => (
                <Text key={aviso} className="text-xs" style={{ color: theme.colors.badgeAmberText, lineHeight: 18 }}>
                  {aviso}
                </Text>
              ))}
              <Text className="text-xs" style={{ color: theme.colors.badgeAmberText, lineHeight: 18 }}>
                {tx("Puedes guardarla igual; la administración puede pedirte que lo ajustes.")}
              </Text>
            </View>
          ) : null}
          {/* Submit */}
          {/* Bloqueado y «cargando» mientras se crea: un segundo clic creaba otra visita. */}
          <Button onPress={handleGuardar} loading={creando} disabled={creando || cargandoReglas}>
            {tx("Aceptar")}
          </Button>

          <View className="h-4" />
        </>
      )}

      <AvisoLegalDeMenores
        visible={alta.showAvisoMenores}
        onClose={() => alta.setShowAvisoMenores(false)}
      />
      <AmigosEnLaEstancia
        visitas={alta.amigosEnLaEstancia}
        onCancelarVisita={alta.cancelarVisitaDeAmigos}
        onGuardarIgual={alta.guardarAunqueHayaAmigos}
        onCerrar={alta.cerrarAmigosEnLaEstancia}
      />
    </DesplazableConTeclado>
  );
}
