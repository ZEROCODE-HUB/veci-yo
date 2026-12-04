import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { Linking, Text, View } from "react-native";
import { Button, Input, Modal } from "@/shared/components";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils";
import type { Invitado } from "@/shared/types";
import { TEXTO_DEL_MOTIVO } from "../helpers/estadoDeLaVerificacion";
import type { ResultadoDeReintento } from "../services/visitas.repo";

interface Props {
  invitado: Invitado;
  onResolver: (aprobar: boolean, nota?: string) => Promise<void>;
  onAbrirInforme: () => Promise<string>;
  /** Vuelve a lanzar la consulta cuando no se pudo hacer. No cobra otra. */
  onReintentar: () => Promise<ResultadoDeReintento>;
}

/**
 * El paso de la verificación de antecedentes, para el anfitrión.
 *
 * Sustituye a «Aprobar / Aprobar con hallazgos», que escribían una
 * verificación simulada y enseñaban un texto de hallazgos inventado
 * (14/10/2026). Ahora la consulta es real y corre sola; el anfitrión solo
 * decide cuando hace falta —hallazgo, consulta imposible o incapacidad
 * declarada— y para eso ve el informe, con la marca de «no compartir».
 */
/**
 * Lo que tiene que hacer el anfitrión después de no autorizar a alguien. Lo
 * pidió la responsable de producto el 16/10/2026: la reserva sigue viva en la
 * plataforma, y el huésped tiene que enterarse cuanto antes.
 */
const QUE_HACER_AL_NO_AUTORIZAR =
  tx("Contacta a tu plataforma de reservas (Airbnb, Booking…) para sustentar la cancelación de la reserva, y que tu huésped sea notificado cuanto antes.");

export function VerificacionDelHuesped({ invitado, onResolver, onAbrirInforme, onReintentar }: Props) {
  const { addToast } = useUIStore();
  const [confirmando, setConfirmando] = useState(false);
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [errorMotivo, setErrorMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [abriendo, setAbriendo] = useState(false);
  const [reintentando, setReintentando] = useState(false);

  const estado = invitado.verificacion ?? "sin_iniciar";
  // Sin verificaciones en el plan: aprobarlo pide justificación (04/12/2026).
  const sinVerificar = invitado.motivoRevision === "sin_verificar";
  const [justificacion, setJustificacion] = useState("");
  const [errorJustificacion, setErrorJustificacion] = useState("");

  const verInforme = async () => {
    setAbriendo(true);
    try {
      await Linking.openURL(await onAbrirInforme());
    } catch (e) {
      addToast(mensajeDeError(e, tx("No se pudo abrir el informe")), "error");
    } finally {
      setAbriendo(false);
    }
  };

  /*
    «Volver a consultar» solo cuando la consulta no se pudo hacer: con un
    hallazgo la consulta sí salió, y repetirla no cambia nada. Pedido por el
    cliente el 18/10/2026.
  */
  const reintentar = async () => {
    setReintentando(true);
    try {
      // Lo que diga la consulta nueva, no un «lanzada» que puede ser mentira.
      const r = await onReintentar();
      if (r.estado === "aprobada") addToast(tx("Se volvió a consultar: sin hallazgos."), "success");
      else if (r.estado === "rechazada")
        addToast(tx("Se volvió a consultar y trae hallazgos. Revisa el informe y decide."), "info");
      else if (r.estado === "error_proveedor")
        addToast(tx`Tampoco se pudo esta vez${r.motivo ? `: ${r.motivo}` : "."}`, "error");
      else addToast(tx("Consulta en curso. Tarda alrededor de un minuto."), "info");
    } catch {
      // El motivo (por ejemplo, «la verificación está desactivada») lo avisa el hook.
    } finally {
      setReintentando(false);
    }
  };

  const decidir = async (aprobar: boolean) => {
    if (!aprobar && !motivo.trim()) {
      setErrorMotivo(tx("Escribe por qué no la autorizas."));
      return;
    }
    if (aprobar && sinVerificar && !justificacion.trim()) {
      setErrorJustificacion(tx("Escribe por qué lo apruebas sin verificar."));
      return;
    }
    setEnviando(true);
    try {
      await onResolver(
        aprobar,
        aprobar ? (sinVerificar ? justificacion.trim() : undefined) : motivo.trim(),
      );
      setConfirmando(false);
      setRechazando(false);
      addToast(aprobar ? tx("Aprobada bajo tu responsabilidad") : tx("No autorizada"), "success");
    } catch {
      // El aviso del fallo lo da el hook.
    } finally {
      setEnviando(false);
    }
  };

  /*
    Abrir el informe puede tardar: el PDF se arma al pedirlo. Mientras, el
    botón gira y se dice qué está pasando (09/11/2026, Correcciones fila 18).
  */
  const botonInforme = invitado.tieneInforme ? (
    <View className="gap-1">
      <Button variant="secondary" size="sm" loading={abriendo} onPress={verInforme}>
        {tx("Ver informe")}
      </Button>
      {abriendo ? (
        <Text className="text-2xs text-gray-500">
          {tx("Preparando el informe… puede tardar hasta un minuto.")}
        </Text>
      ) : null}
    </View>
  ) : null;

  return (
    <View className="ml-6 gap-2">
      {estado === "sin_iniciar" ? (
        <Text className="text-2xs text-gray-500">
          {tx("Se consulta sola al cerrar el preregistro.")}
        </Text>
      ) : null}
      {estado === "en_curso" ? (
        <Text className="text-2xs text-gray-500">
          {tx("Consulta en curso. Tarda alrededor de un minuto.")}
        </Text>
      ) : null}
      {estado === "aprobada" ? (
        <Text className="text-2xs text-gray-500">{tx("Sin hallazgos.")}</Text>
      ) : null}

      {estado === "revision" ? (
        <View className="gap-2 rounded-xl bg-amber-100 p-3">
          <Text className="text-xs font-bold text-amber-900">
            {sinVerificar ? tx("Huésped no verificado") : tx("Requiere tu aprobación")}
          </Text>
          <Text className="text-xs text-amber-900">
            {invitado.motivoRevision ? TEXTO_DEL_MOTIVO[invitado.motivoRevision] : ""}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {botonInforme}
            {invitado.motivoRevision === "sin_consulta" ? (
              <Button variant="secondary" size="sm" loading={reintentando} onPress={reintentar}>
                {tx("Volver a consultar")}
              </Button>
            ) : null}
            <Button
              size="sm"
              onPress={() => {
                setJustificacion("");
                setErrorJustificacion("");
                setConfirmando(true);
              }}
            >
              {tx("Aprobar")}
            </Button>
            <Button
              variant="danger"
              size="sm"
              onPress={() => {
                setMotivo("");
                setErrorMotivo("");
                setRechazando(true);
              }}
            >
              {tx("No autorizar")}
            </Button>
          </View>
        </View>
      ) : null}

      {estado === "aprobada_manual" && sinVerificar ? (
        <View className="gap-1 rounded-xl bg-amber-100 p-3">
          <Text className="text-xs font-bold text-amber-900">
            {tx("No se hizo verificación de antecedentes")}
          </Text>
          <Text className="text-xs text-amber-900">
            {tx("Lo aprobaste a mano, bajo tu responsabilidad.")}
          </Text>
          {invitado.revisionNota ? (
            <Text className="text-xs text-amber-900">
              {tx`Justificación: ${invitado.revisionNota}`}
            </Text>
          ) : null}
        </View>
      ) : null}

      {estado === "aprobada_manual" && !sinVerificar ? (
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="text-2xs text-gray-500">
            {tx("La aprobaste tú, bajo tu responsabilidad.")}
          </Text>
          {botonInforme}
        </View>
      ) : null}

      {estado === "rechazada" ? (
        <View className="gap-1 rounded-xl bg-red-50 p-3">
          <Text className="text-xs font-bold text-red-700">{tx("No autorizada")}</Text>
          {invitado.revisionNota ? (
            <Text className="text-xs text-red-700">{tx`Motivo: ${invitado.revisionNota}`}</Text>
          ) : null}
          <Text className="text-2xs text-gray-700">
            {tx("La portería no le dejará entrar.")}
          </Text>
          <Text className="text-2xs text-gray-700">{QUE_HACER_AL_NO_AUTORIZAR}</Text>
        </View>
      ) : null}

      <Modal
        visible={confirmando}
        onClose={() => setConfirmando(false)}
        title={tx("Aprobar a esta persona")}
      >
        <View className="gap-4">
          <Text className="text-sm leading-5 text-gray-700">
            {tx`Al aprobar a ${invitado.nombre} asumes la responsabilidad de su estancia. Queda anotado que lo decidiste tú y cuándo.`}
          </Text>
          {sinVerificar ? (
            <Input
              label={tx("Justificación *")}
              value={justificacion}
              onChangeText={(texto) => {
                setJustificacion(texto);
                setErrorJustificacion("");
              }}
              placeholder={tx("Ej.: es un huésped que ya conozco")}
              multiline
              showEditIcon={false}
              error={errorJustificacion || undefined}
            />
          ) : null}
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button variant="secondary" fullWidth onPress={() => setConfirmando(false)}>
                {tx("Volver")}
              </Button>
            </View>
            <View className="flex-1">
              <Button fullWidth loading={enviando} onPress={() => decidir(true)}>
                {tx("Aprobar")}
              </Button>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={rechazando}
        onClose={() => setRechazando(false)}
        title={tx("No autorizar")}
      >
        <View className="gap-4">
          <Text className="text-sm leading-5 text-gray-700">
            {tx`${invitado.nombre} no podrá entrar al edificio: la portería verá que no autorizaste su ingreso.`}
          </Text>
          <Text className="text-sm leading-5 text-gray-700">
            {QUE_HACER_AL_NO_AUTORIZAR}
          </Text>
          <Input
            label={tx("Motivo *")}
            value={motivo}
            onChangeText={(texto) => {
              setMotivo(texto);
              setErrorMotivo("");
            }}
            placeholder={tx("Ej.: el informe trae antecedentes")}
            multiline
            showEditIcon={false}
            error={errorMotivo || undefined}
          />
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button variant="secondary" fullWidth onPress={() => setRechazando(false)}>
                {tx("Volver")}
              </Button>
            </View>
            <View className="flex-1">
              <Button
                variant="danger"
                fullWidth
                loading={enviando}
                onPress={() => decidir(false)}
              >
                {tx("No autorizar")}
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
