import { tx } from "@/shared/idioma";
import { HistorialDeLaEstancia } from "./HistorialDeLaEstancia";
import { ClaveDePuertaDeLaReserva } from "./ClaveDePuertaDeLaReserva";
import { DistintivoDePlataforma } from "./PlataformaDeLaReserva";
import { placasConResponsable } from "../helpers/vehiculos";
import { theme } from "@/config";
import { TIPO_DOCUMENTO } from "@/shared/constants";
import React, { useEffect, useState } from "react";
import { Image, Pressable, Text, View } from "react-native";
import { Badge, Button, Input, Modal } from "@/shared/components";
import { ScreenLayout } from "@/shared/layouts";
import type { Invitado, VisitaItem } from "@/shared/types";
import { urlFotoVisita } from "../services/visitas.repo";
import { ConfirmarTra } from "./ConfirmarTra";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { obtenerSuscripcion } from "@/features/propietario/services/suscripcion.repo";
import { useUIStore } from "@/stores";
import { estadoDelPaso } from "../helpers/estadoDelPaso";
import { pasosSegunLosReportes } from "../helpers/pasosSegunLosReportes";
import { EnlacePrecheckin } from "./EnlacePrecheckin";
import { CuantosVienen } from "./CuantosVienen";
import { VisorDeDocumento } from "./VisorDeDocumento";
import { VerificacionDelHuesped } from "./VerificacionDelHuesped";
import type { ResultadoDeReintento } from "../services/visitas.repo";
import { EditarEstancia } from "./EditarEstancia";
import { TerminarEstancia } from "./TerminarEstancia";
import { AutorizacionDelMenor } from "./AutorizacionDelMenor";
import { MarcaDeAgua } from "./MarcaDeAgua";
import { useMarcaDeAgua } from "../hooks/useMarcaDeAgua";
import { useDatosDelMensaje } from "../hooks/useDatosDelMensaje";

const PASOS = [
  { key: "preregistroEnviado", label: tx("Link de preregistro enviado") },
  { key: "documentacionCompleta", label: tx("Documentación completada") },
  { key: "terminosAceptados", label: tx("Términos y Condiciones aceptados") },
  { key: "verificacionPasada", label: tx("Verificación superada") },
  { key: "trasideEntrada", label: tx("Ingreso al edificio (TRA/SIRE entrada)") },
  { key: "trasideSalida", label: tx("Salida del edificio (TRA/SIRE salida)") },
] as const;

/**
 * Los pasos de un **menor**, que no son los de un adulto.
 *
 * Un menor no acepta terminos ni pasa verificacion de antecedentes. No es una
 * opinion: `cerrar_precheckin` excluye a los menores de las dos cosas con un
 * `and not es_menor`, asi que un preregistro cierra sin ninguna de ellas.
 *
 * Y la pantalla las pintaba igual: el cliente termino su registro entero el
 * 09/10/2026, cerro correctamente, y en su propia lista el niño aparecia con
 * «Terminos y Condiciones aceptados» en ambar y un boton «Aprobar por
 * excepcion» al lado. Le estaba pidiendo algo que nadie le pide, y ofreciendo
 * saltarse una regla que no existe.
 *
 * Por quien responde y su autorizacion no van aqui: eso lo pinta la ficha
 * debajo del timeline, con su propio detalle.
 */
const PASOS_MENOR = [
  { key: "preregistroEnviado", label: tx("Link de preregistro enviado") },
  { key: "documentacionCompleta", label: tx("Documentación completada") },
  { key: "trasideEntrada", label: tx("Ingreso al edificio (TRA/SIRE entrada)") },
  { key: "trasideSalida", label: tx("Salida del edificio (TRA/SIRE salida)") },
] as const;

interface Props {
  item: VisitaItem;
  onBack: () => void;
  /** Si la vivienda reporta a la TRA y al SIRE (solo Colombia): lo dice la base. */
  reportaTraYSire: boolean;
  onUpdateInvitado: (index: number, patch: Partial<Invitado>) => void;
  /** El reporte ante la autoridad; lo escribe la base, no el estado local. */
  onReportTraSire: (
    invitadoUuid: string,
    movimiento: "entrada" | "salida",
  ) => Promise<unknown> | void;
  /** Marca los términos como aprobados por excepción del anfitrión. */
  onAcceptTerms: (invitadoUuid: string) => Promise<void> | void;
  /** Lo que decide el anfitrión cuando la verificación requiere revisión. */
  onResolverRevision: (
    invitadoUuid: string,
    aprobar: boolean,
    nota?: string,
  ) => Promise<void>;
  /** El enlace al informe de antecedentes en PDF. */
  onAbrirInforme: (invitadoUuid: string) => Promise<string>;
  /** Vuelve a consultar los antecedentes cuando la consulta no se pudo hacer. */
  onReintentarVerificacion: (invitadoUuid: string) => Promise<ResultadoDeReintento>;
  /** Editar la reserva: fechas, cuántos vehículos y si trae mascota. */
  onCambiarFechas?: (desde: string, hasta: string) => Promise<void>;
  onCambiarExtras?: (cambios: { vehiculosPrevistos?: number | null; traeMascota?: boolean }) => Promise<void>;
  editandoEstancia?: boolean;
  /** Corrige cuántas personas vienen y cuántas son menores. */
  onCambiarCuantos: (previstas: number, menores: number) => Promise<unknown> | void;
  cambiandoCuantos?: boolean;
}

export function ReservaPropietarioDetail({
  item,
  reportaTraYSire,
  onUpdateInvitado,
  onReportTraSire,
  onAcceptTerms,
  onResolverRevision,
  onAbrirInforme,
  onReintentarVerificacion,
  onCambiarFechas,
  onCambiarExtras,
  editandoEstancia = false,
  onCambiarCuantos,
  cambiandoCuantos = false,
}: Props) {
  // Quién mira los documentos y cuándo, encima de cada foto (QA 23/10/2026).
  const marcaDeAgua = useMarcaDeAgua("Anfitrión");
  const cliente = useQueryClient();
  const addToast = useUIStore((st) => st.addToast);
  // La capacidad del alojamiento, para el tope de personas (hueco 28).
  const { data: suscripcionDeLaVivienda } = useQuery({
    queryKey: ["suscripcion", item.unidadId ?? ""],
    queryFn: () => obtenerSuscripcion(item.unidadId ?? ""),
    enabled: Boolean(item.unidadId),
  });
  // Cuántas personas vienen: va dentro de «Editar la reserva» (QA 23/10/2026).
  const cuantosVienen = (
    <CuantosVienen
      previstas={item.huespedesPrevistos}
      menores={item.menoresPrevistos}
      registradas={(item.invitados || []).length}
      aforo={suscripcionDeLaVivienda?.maxHuespedes ?? null}
      cerrado={Boolean(item.invitados?.[0]?.timeline?.precheckinCerrado)}
      onGuardar={onCambiarCuantos}
      guardando={cambiandoCuantos}
    />
  );
  const datosDelMensaje = useDatosDelMensaje({
    unidadId: item.unidadId,
    nombre: item.invitados?.[0]?.nombre,
    desde: item.fechaDesde,
    hasta: item.fechaHasta,
  });
  /** De quién se está confirmando la TRA: la ventana se abre antes de enviar. */
  const [traDe, setTraDe] = useState<string | null>(null);
  const [documentosInvitado, setDocumentosInvitado] = useState<Invitado | null>(
    null,
  );
  /*
    Corregir lo que trae el documento.

    El cliente lo aprobo el 29/09/2026: se puede corregir **hasta que el
    invitado llega**, no despues. Importa porque la porteria compara el
    documento con la persona que tiene delante, y un nombre o un numero mal
    escritos en la invitacion son una entrada denegada en la puerta.

    `actualizarInvitado` llevaba escrita en el repositorio desde el principio y
    ningun control la llamaba --el unico camino que llegaba a ella venia del
    boton de TRA/SIRE, y se perdio al reimplementarlo contra la base--. Punto 46
    de `docs/REVISAR-A-OJO.md`.
  */
  const [correccion, setCorreccion] = useState<{
    nombre: string;
    documento: string;
  } | null>(null);

  const indiceDe = (invitado: Invitado) =>
    (item.invitados || []).findIndex((otro) => otro.uuid === invitado.uuid);

  return (
    <ScreenLayout withScroll padding={false}>
      {/* `pt-4`: sin él, «Fuente · Ingreso» quedaba pegado al título (Para Claude 210). */}
      <View className="px-4 pt-4 pb-6 gap-3">
        {/* Se vuelve con la flecha de arriba (Para Claude 171, 30/10/2026). */}
        {/* Fuente y método de ingreso del dato (16/10/2026). */}
        <DistintivoDePlataforma plataforma={item.plataforma} origen={item.origen} conDetalle />
        {/*
          El orden lo pidió el cliente (09/11/2026, Correcciones fila 17):
          1. los datos de los huéspedes; 2. editar; 3. la clave de la puerta;
          4. reenviar su acceso a la app. Después, lo demás. Y sin el
          «Recorrido de la estancia» (fila 16): repetía lo que dice el de cada
          huésped, que sigue en su tarjeta.
        */}

        {(item.invitados || []).map((invitado, index) => (
          <InvitadoReservaCard
            key={`${invitado.nombre}-${index}`}
            invitado={invitado}
            reportaTraYSire={reportaTraYSire}
            onShowDocumentos={() => setDocumentosInvitado(invitado)}
            /*
              Los tres escribían en el estado local: la excepción de los
              términos y la verificación se perdían al recargar, y con la
              excepción se perdía el registro de quién la había asumido, que
              es lo único que le da dueño.
            */
            onAcceptTerms={() => onAcceptTerms(invitado.uuid ?? "")}
            onResolverRevision={(aprobar, nota) =>
              onResolverRevision(invitado.uuid ?? "", aprobar, nota)
            }
            onAbrirInforme={() => onAbrirInforme(invitado.uuid ?? "")}
            onReintentar={() => onReintentarVerificacion(invitado.uuid ?? "")}
            onReportTraSire={(movimiento) =>
              onReportTraSire(invitado.uuid ?? "", movimiento)
            }
            onReportarTra={() => setTraDe(invitado.uuid ?? "")}
          />
        ))}
        {onCambiarFechas && onCambiarExtras ? (
          <EditarEstancia
            visita={item}
            onCambiarFechas={onCambiarFechas}
            onCambiarExtras={onCambiarExtras}
            cuantosVienen={cuantosVienen}
            ocupado={editandoEstancia}
          />
        ) : (
          // Sin edición, el contador de personas sigue a la vista.
          cuantosVienen
        )}
        {item.uuid && !["Finalizado", "Cancelado"].includes(item.estado) ? (
          <ClaveDePuertaDeLaReserva visitaId={item.uuid} />
        ) : null}
        {/*
          El enlace del preregistro y «Reenviar su acceso a la app»: el cuarto
          puesto, después de la clave de la puerta (fila 17).
        */}
        {item.uuid ? (
          <EnlacePrecheckin
            visitaUuid={item.uuid}
            datosDelMensaje={datosDelMensaje}
            yaEnviado={Boolean(item.invitados?.[0]?.timeline?.preregistroEnviado)}
            cerrado={Boolean(item.invitados?.[0]?.timeline?.precheckinCerrado)}
          />
        ) : null}
        <TerminarEstancia visita={item} />

        {/*
          Aquí iban «Reportar al ministerio (TRA)» y «Reporte de extranjeros
          (SIRE)» de toda la estancia: se quitan el 10/11/2026 a pedido del
          cliente, porque cada persona ya tiene arriba «Reportar TRA» y «Ya hice
          TRA/SIRE».
        */}
        {/* Solo desde que entró: antes no hay nada que contar (QA 23/10/2026). */}
        {item.uuid && ["Ingresado", "Finalizado"].includes(item.estado) ? (
          <HistorialDeLaEstancia visita={item} />
        ) : null}
        {item.tieneVehiculo ? (
          <View className="rounded-xl bg-gray-100 px-3.5 py-3">
            <Text className="text-xs font-semibold text-gray-500 mb-1">
              {tx("Vehículos")}
            </Text>
            <Text className="text-sm font-medium text-gray-900">
              {placasConResponsable(item.vehiculos)}
            </Text>
          </View>
        ) : null}
      </View>

      {reportaTraYSire && item.uuid && traDe ? (
        <ConfirmarTra
          visible
          visitaUuid={item.uuid}
          invitadoUuid={traDe}
          onClose={() => setTraDe(null)}
          onReportado={(r) => {
            addToast(
              r.enviado ? tx("Reportado a la TRA") : tx`TRA simulada: ${r.motivo ?? "no se envió"}`,
              r.enviado ? "success" : "info",
            );
            void cliente.invalidateQueries({ queryKey: ["visitas"] });
          }}
        />
      ) : null}

      <Modal
        visible={!!documentosInvitado}
        onClose={() => setDocumentosInvitado(null)}
        title={tx`Documentación de ${documentosInvitado?.nombre || ""}`}
      >
        {documentosInvitado && (
          <View className="gap-4">
            <View className="rounded-xl bg-gray-100 px-3.5 py-3">
              <Text className="text-xs font-semibold text-gray-500 mb-1">
                {tx("Tipo de documento")}
              </Text>
              <Text className="text-sm font-medium text-gray-900">
                {documentosInvitado.tipoDocumento
                  ? TIPO_DOCUMENTO[documentosInvitado.tipoDocumento]
                  : tx("No especificado")}
              </Text>
            </View>

            {(documentosInvitado.documentos?.length || 0) > 0 && (
              <View>
                <Text className="text-xs font-semibold text-gray-500 mb-2">
                  {tx("Imágenes del documento")}
                </Text>
                {/*
                  La imagen, no un icono. El titulo decia «Imagenes del
                  documento» y debajo salia un recuadro gris con un icono de
                  fichero y el nombre del archivo, **teniendo la ruta ahi
                  mismo** --se usaba para la etiqueta--. La pantalla del
                  guardia, con el mismo dato, si la pintaba.

                  El cliente decidio el 25/09/2026 que el anfitrion si la ve
                  (R-3): responde por su huesped ante el edificio, asi que
                  puede contrastar quien llega.
                */}
                <ImagenesDelDocumento
                  rutas={documentosInvitado.documentos ?? []}
                  marcaDeAgua={marcaDeAgua}
                />
              </View>
            )}

            {(documentosInvitado.autorizacionRutas?.length || 0) > 0 ? (
              <View>
                <Text className="text-xs font-semibold text-gray-500 mb-2">
                  {tx("Autorización de quien responde por el menor")}
                </Text>
                <AutorizacionDelMenor
                  rutas={documentosInvitado.autorizacionRutas ?? []}
                  marcaDeAgua={marcaDeAgua}
                />
              </View>
            ) : null}

            <View className="rounded-xl bg-gray-100 px-3.5 py-3">
              <Text className="text-xs font-semibold text-gray-500 mb-2">
                {tx("Datos extraídos automáticamente")}
              </Text>
              <View className="gap-2">
                <DatoDocumento
                  label={tx("Nombre completo")}
                  value={documentosInvitado.nombre}
                />
                <DatoDocumento
                  label={tx("Número de documento")}
                  value={documentosInvitado.documentoNumero || "N/A"}
                />
                <DatoDocumento
                  label={tx("Fecha de nacimiento")}
                  value={documentosInvitado.fechaNacimiento || "N/A"}
                />
              </View>
            </View>

            {documentosInvitado.llego ? (
              <Text className="text-xs text-gray-500">
                {tx("Ya registró su ingreso, así que estos datos no se pueden corregir: son los que la portería comparó en la puerta.")}
              </Text>
            ) : correccion ? (
              <View className="gap-3">
                <Input
                  label={tx("Nombre completo *")}
                  soloLetras
                  value={correccion.nombre}
                  error={correccion.nombre.trim() ? undefined : tx("Escribe el nombre completo")}
                  onChangeText={(valor) =>
                    setCorreccion((previo) =>
                      previo ? { ...previo, nombre: valor } : previo,
                    )
                  }
                />
                <Input
                  label={tx("Número de documento (opcional)")}
                  value={correccion.documento}
                  onChangeText={(valor) =>
                    setCorreccion((previo) =>
                      previo ? { ...previo, documento: valor } : previo,
                    )
                  }
                />
                <Button
                  fullWidth
                  disabled={!correccion.nombre.trim()}
                  onPress={() => {
                    const indice = indiceDe(documentosInvitado);
                    if (indice >= 0) {
                      onUpdateInvitado(indice, {
                        nombre: correccion.nombre.trim(),
                        documentoNumero: correccion.documento.trim(),
                      });
                    }
                    setCorreccion(null);
                    setDocumentosInvitado(null);
                  }}
                >
                  {tx("Guardar corrección")}
                </Button>
                <Button
                  variant="ghost"
                  fullWidth
                  onPress={() => setCorreccion(null)}
                >
                  {tx("Cancelar")}
                </Button>
              </View>
            ) : (
              <Button
                variant="secondary"
                fullWidth
                onPress={() =>
                  setCorreccion({
                    nombre: documentosInvitado.nombre,
                    documento: documentosInvitado.documentoNumero ?? "",
                  })
                }
              >
                {tx("Corregir estos datos")}
              </Button>
            )}

            {!correccion && (
              <Button
                variant="ghost"
                fullWidth
                onPress={() => setDocumentosInvitado(null)}
              >
                {tx("Cerrar")}
              </Button>
            )}
          </View>
        )}
      </Modal>

    </ScreenLayout>
  );
}

function InvitadoReservaCard({
  invitado,
  reportaTraYSire,
  onShowDocumentos,
  onAcceptTerms,
  onResolverRevision,
  onAbrirInforme,
  onReintentar,
  onReportTraSire,
  onReportarTra,
}: {
  invitado: Invitado;
  reportaTraYSire: boolean;
  onShowDocumentos: () => void;
  onAcceptTerms: () => Promise<void> | void;
  onResolverRevision: (aprobar: boolean, nota?: string) => Promise<void>;
  onAbrirInforme: () => Promise<string>;
  onReintentar: () => Promise<ResultadoDeReintento>;
  /*
    Devuelve la promesa para que «Ya hice TRA/SIRE» espere y no se pueda
    pulsar dos veces: escribía dos reportes (13/11/2026).
  */
  onReportTraSire: (movimiento: "entrada" | "salida") => Promise<unknown> | void;
  /** Abre la confirmación de la TRA de esta persona (QA 23/10/2026). */
  onReportarTra: () => void;
}) {
  const timeline = invitado.timeline || {};
  /** Dos estados, y por que son dos, en `estadoDelPaso`. */
  const estadoPaso = (key: string) => estadoDelPaso(timeline, key);

  /*
    A un menor no se le piden terminos ni verificacion, asi que no se le
    enseñan: ver un paso pendiente que nadie va a completar nunca se lee como
    un registro a medias.
  */
  const pasos = pasosSegunLosReportes(invitado.esMenor ? PASOS_MENOR : PASOS, reportaTraYSire);

  return (
    <View
      className="rounded-2xl bg-white p-3.5 shadow-sm"
      style={
        invitado.esMenor
          ? { borderLeftWidth: 4, borderLeftColor: theme.colors.primary }
          : undefined
      }
    >
      <View className="flex-row items-center gap-2 mb-2">
        <Text className="text-base font-semibold text-gray-900 flex-1">
          {invitado.nombre}
        </Text>
        {invitado.esMenor && (
          <View className="rounded-full bg-amber-100 px-2 py-0.5">
            <Text className="text-2xs font-bold text-amber-800">{tx("👶 Menor")}</Text>
          </View>
        )}
      </View>

      <View className="flex-row items-center mb-1">
        {pasos.map((paso, index) => {
          const estado = estadoPaso(paso.key);
          /*
            El mismo hecho estaba leido de dos sitios: aqui de `timeline` y en
            la etiqueta de abajo de `invitado.terminosAprobadoPor`. El
            repositorio rellena los dos con el mismo valor, asi que hoy
            coinciden; el dia que uno cambie, el punto del timeline y su texto
            diran cosas distintas sobre la misma persona. Se lee del campo con
            tipo, que es el que la pantalla tiene garantizado.
          */
          const manual =
            paso.key === "terminosAceptados" &&
            invitado.terminosAprobadoPor === "anfitrion";
          return (
            <View key={paso.key} className="flex-row items-center flex-1">
              <View
                className="w-3 h-3 rounded-full"
                style={{
                  backgroundColor:
                    estado === "aprobado"
                      ? manual
                        ? theme.colors.secondary
                        : theme.colors.success
                      : theme.colors.borderStrong,
                }}
              />
              {index < pasos.length - 1 && (
                <View
                  className="flex-1 h-0.5"
                  style={{
                    backgroundColor:
                      estado === "aprobado"
                        ? theme.colors.success
                        : theme.colors.border,
                  }}
                />
              )}
            </View>
          );
        })}
      </View>

      {/*
        Un menor no pasa la consulta de antecedentes, pero si la portería dudó
        de él al recibirlo, el anfitrión decide (14/10/2026).
      */}
      {invitado.esMenor && invitado.motivoRevision === "menor" ? (
        <View className="mt-2">
          <VerificacionDelHuesped
            invitado={invitado}
            onResolver={onResolverRevision}
            onAbrirInforme={onAbrirInforme}
            onReintentar={onReintentar}
          />
        </View>
      ) : null}

      <View className="gap-2 mt-2 pt-2.5 border-t border-gray-200">
        {pasos.map((paso) => {
          const estado = estadoPaso(paso.key);
          const aprobado = estado === "aprobado";
          const tieneDocumentos =
            paso.key === "documentacionCompleta" &&
            (invitado.documentos?.length || 0) > 0;
          const esVerificacion = paso.key === "verificacionPasada";
          return (
            <View
              key={paso.key}
              className={
                paso.key === "verificacionPasada"
                  ? "gap-2"
                  : "flex-row items-center gap-2 flex-wrap"
              }
            >
              <View className="flex-row items-center gap-2">
                <Text>{aprobado ? "✅" : "⏳"}</Text>
                <Text
                  className="text-xs text-gray-900 flex-1"
                  numberOfLines={3}
                >
                  {paso.label}
                  {paso.key === "terminosAceptados" &&
                  invitado.terminosAprobadoPor === "anfitrion"
                    ? ` ${tx("(aprobado por anfitrión)")}`
                    : ""}

                  {paso.key === "terminosAceptados" && invitado.reglasAceptadas
                    ? ` ${tx("· reglas del edificio aceptadas")}`
                    : ""}
                </Text>
              </View>
              {tieneDocumentos && (
                <SmallAction
                  label={tx("Ver documentación")}
                  color={theme.colors.primary}
                  onPress={onShowDocumentos}
                />
              )}
              {/*
                  Quien acepto no fue el huesped: lo declaro el titular de la
                  reserva, y el anfitrion tiene que poder leer que firmo.
              */}
              {paso.key === "terminosAceptados" &&
              invitado.declaracionDeIncapacidad ? (
                <View className="w-full rounded-xl bg-gray-100 px-3 py-2">
                  <Text className="text-2xs font-semibold text-gray-500">
                    {tx("DECLARACIÓN DEL TITULAR")}
                  </Text>
                  <Text className="text-xs text-gray-900">
                    {invitado.declaracionDeIncapacidad}
                  </Text>
                </View>
              ) : null}
              {/*
                  Se ofrece cuando los términos **no** están aceptados, que es
                  cuando hace falta la excepción. La condición miraba
                  `terminosExcepcion`, o sea que solo aparecía si la excepción
                  ya estaba marcada: no había forma de marcarla.
              */}
              {paso.key === "terminosAceptados" && !aprobado && (
                <SmallAction
                  label={tx("Aprobar por excepción")}
                  labelPendiente="Aprobando…"
                  color={theme.colors.primary}
                  onPress={onAcceptTerms}
                />
              )}
              {esVerificacion ? (
                <VerificacionDelHuesped
                  invitado={invitado}
                  onResolver={onResolverRevision}
                  onAbrirInforme={onAbrirInforme}
                  onReintentar={onReintentar}
                />
              ) : null}
              {/*
                  Se ofrece cuando **se puede** reportar, no cuando ya se
                  reportó. La condición miraba `aprobado`, que con el timeline
                  real solo es cierto después del reporte: el botón no habría
                  aparecido nunca.

                  Y se ofrece según lo que el KT manda: la entrada, cuando la
                  portería ha confirmado el ingreso; la salida, cuando la
                  salida está registrada. La base lo vuelve a comprobar.
              */}
              {/*
                Aqui ya no se reporta, y los dos botones que habia no
                reportaban: insertaban una fila en `reporte_tra` --una
                anotacion de «esto lo hice yo»-- sin llamar a ninguna funcion
                del ministerio. El de la salida se llamaba ademas «Reportar
                SIRE» y hacia lo mismo que el otro con `movimiento: salida`,
                que no es el SIRE sino la salida del TRA.

                **Reportar es por estancia, no por persona**: `reportar-tra`
                manda al titular a `/one/` y cada acompañante a `/two/`
                llevando el codigo que devolvio el primero. Un boton por
                invitado no encaja con eso. Los de verdad estan arriba, en
                `EnlacePrecheckin`, y ahi si llaman a las funciones y enseñan
                lo que se declararia.

                Lo que si se queda es «Ya hice TRA/SIRE», abajo: esa es la
                anotacion honesta de quien lo hizo por fuera.
              */}
              {(paso.key === "trasideEntrada" || paso.key === "trasideSalida") &&
              (paso.key === "trasideEntrada"
                ? timeline.trasideEntradaSimulada
                : timeline.trasideSalidaSimulada) ? (
                <View
                  className="rounded-full px-2 py-0.5 ml-1"
                  style={{ backgroundColor: theme.colors.secondaryLight }}
                >
                  <Text
                    className="text-2xs font-bold"
                    style={{ color: theme.colors.secondary }}
                  >
                    {tx("SIMULADO")}
                  </Text>
                </View>
              ) : null}
            </View>
          );
        })}
        {/* La TRA y el SIRE son trámites de Colombia: fuera, no se ofrecen (04/12/2026). */}
        {reportaTraYSire ? (
          <View className="flex-row items-center gap-2 mt-1 pt-2 border-t border-gray-200 flex-wrap">
            <Badge status={invitado.traSireReported ? "Aceptado" : "Pendiente"}>
              {invitado.traSireReported
                ? tx("TRA/SIRE reportado")
                : tx("TRA/SIRE pendiente")}
            </Badge>
            {!invitado.traSireReported && invitado.llego && (
              <SmallAction
                label={tx("Ya hice TRA/SIRE")}
                color={theme.colors.textSecondary}
                onPress={() => onReportTraSire("entrada")}
              />
            )}
            {/*
              La TRA, persona por persona y a mano (QA 23/10/2026): el titular
              primero, porque los acompañantes van con su código.
            */}
            {invitado.traEstado ? (
              <Badge status={invitado.traEstado === "enviado" ? "Aceptado" : invitado.traEstado === "fallido" ? "Rechazado" : "Pendiente"}>
                {invitado.traEstado === "enviado"
                  ? tx("TRA ✓ enviada")
                  : invitado.traEstado === "fallido"
                    ? tx("TRA falló")
                    : tx("TRA simulada")}
              </Badge>
            ) : null}
            {invitado.llego && invitado.traEstado !== "enviado" ? (
              <SmallAction
                label={tx("Reportar TRA")}
                color={theme.colors.primary}
                onPress={onReportarTra}
              />
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Si `onPress` devuelve una promesa, el botón se bloquea y dice
 * `labelPendiente` hasta que termine: «Aprobar por excepción» no mostraba
 * nada al pulsarlo y no se sabía si se estaba haciendo (Para Claude, 21/10/2026).
 */
function SmallAction({
  label,
  labelPendiente,
  onPress,
  color = theme.colors.secondary,
}: {
  label: string;
  labelPendiente?: string;
  onPress: () => Promise<unknown> | void;
  color?: string;
}) {
  const [pendiente, setPendiente] = useState(false);
  const pulsar = async () => {
    if (pendiente) return;
    setPendiente(true);
    try {
      await onPress();
    } catch {
      // El motivo ya lo enseña quien llama, con su aviso.
    } finally {
      setPendiente(false);
    }
  };
  return (
    <Pressable
      onPress={pulsar}
      disabled={pendiente}
      aria-busy={pendiente}
      accessibilityState={{ busy: pendiente, disabled: pendiente }}
      className="rounded-md px-2.5 py-1"
      style={{ backgroundColor: color, opacity: pendiente ? 0.6 : 1 }}
    >
      <Text className="text-2xs font-semibold text-white">
        {pendiente && labelPendiente ? labelPendiente : label}
      </Text>
    </Pressable>
  );
}

function DatoDocumento({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <Text className="text-xs text-gray-500 flex-1">{label}</Text>
      <Text className="text-sm font-medium text-gray-900 text-right flex-1">
        {value}
      </Text>
    </View>
  );
}

/**
 * Las fotos del documento, con su URL firmada.
 *
 * El bucket es privado: la ruta sola no sirve, hace falta pedir una URL
 * temporal. Es el mismo patron que ya usa `PhotoPicker` en la pantalla del
 * guardia.
 */
function ImagenesDelDocumento({
  rutas,
  marcaDeAgua,
}: {
  rutas: string[];
  marcaDeAgua: string;
}) {
  const [urls, setUrls] = useState<string[]>([]);
  const [fallo, setFallo] = useState(false);
  /** Cual se esta mirando a pantalla completa. `null`, ninguna. */
  const [abierta, setAbierta] = useState<number | null>(null);

  /*
    La clave del contenido, en su propia variable.

    `rutas` es un array nuevo en cada render, asi que ponerlo en las
    dependencias pediria las URL firmadas otra vez cada vez que el padre se
    repinta. Se compara por contenido; extraerlo a una variable es ademas lo
    que el linter pide para poder comprobarlo.
  */
  const clave = rutas.join("|");

  useEffect(() => {
    let vigente = true;
    if (rutas.length === 0) {
      setUrls([]);
      return;
    }
    Promise.all(rutas.map((ruta) => urlFotoVisita(ruta)))
      .then((firmadas) => {
        if (vigente) setUrls(firmadas);
      })
      .catch(() => {
        // Se dice, en vez de dejar un hueco: una foto que no carga y un
        // documento que nadie subio se ven igual, y no son lo mismo.
        if (vigente) setFallo(true);
      });
    return () => {
      vigente = false;
    };
    // `rutas` se mira por `clave`: ver arriba.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  if (fallo) {
    return (
      <Text className="text-xs text-gray-500">
        {tx("No se pudieron cargar las imágenes.")}
      </Text>
    );
  }

  return (
    <>
      <View className="flex-row flex-wrap gap-2">
        {urls.map((url, index) => (
          <Pressable
            key={`${url}-${index}`}
            accessibilityRole="button"
            accessibilityLabel={tx`Ver en grande la imagen ${index + 1} del documento`}
            onPress={() => setAbierta(index)}
            style={{ width: "48%", borderRadius: 8, overflow: "hidden" }}
          >
            <Image
              source={{ uri: url }}
              /*
                `contain` y no `cover`: `cover` recorta, y en una cedula
                fotografiada apaisada se come los bordes, que es donde esta el
                numero. De un documento no sobra ningun borde.
              */
              style={{
                width: "100%",
                height: 120,
                borderRadius: 8,
                backgroundColor: theme.colors.borderLight,
              }}
              resizeMode="contain"
              accessibilityLabel={tx`Imagen ${index + 1} del documento`}
            />
            <MarcaDeAgua texto={marcaDeAgua} />
          </Pressable>
        ))}
      </View>
      <Text className="text-xs text-gray-500 mt-1">
        {tx("Toca una para verla en grande.")}
      </Text>

      <VisorDeDocumento
        urls={urls}
        indice={abierta}
        onCerrar={() => setAbierta(null)}
        onCambiar={setAbierta}
        marcaDeAgua={marcaDeAgua}
      />
    </>
  );
}
