import { tx } from "@/shared/idioma";
import React, { useContext, useEffect, useState } from "react";
import { Linking, Text, View } from "react-native";
import { QueryClientContext } from "@tanstack/react-query";
import { Button, Input, Modal } from "@/shared/components";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils";
import { anotarRevisionMenor, type RevisionMenor } from "../services/porteria.repo";
import { telefonoDePolicia } from "@/features/administrador/services/condominio.repo";
import { useCondominioActivo } from "@/shared/hooks";

interface Props {
  visible: boolean;
  onClose: () => void;
  invitadoUuid: string;
  nombre: string;
  /** Con quién entra: el adulto que responde por él. */
  adulto?: string;
  /** El teléfono de quien responde por la vivienda, si hay. */
  telefonoAnfitrion?: string;
}


/**
 * El menor en el registro físico de la portería (14/10/2026).
 *
 * Lo pidió la responsable de producto, con su texto. El guardia tiene el
 * documento del niño en la mano —no se le enseña ninguna foto— y elige una de
 * tres. Las dos que dudan avisan al anfitrión; la última no deja entrar hasta
 * que él lo revise. La regla está en la base (`menor_confirmado_para_entrar`).
 */
export function MenorEnPorteria({
  visible,
  onClose,
  invitadoUuid,
  nombre,
  adulto,
  telefonoAnfitrion,
}: Props) {
  const { addToast } = useUIStore();
  const cliente = useContext(QueryClientContext);
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState<RevisionMenor | null>(null);
  /*
    El numero de la policia lo pone el edificio, o sale de su pais. Era un 123
    escrito a fuego: el de Colombia, y en Peru es el 105 (15/10/2026).
  */
  const condominioId = useCondominioActivo();
  const [policia, setPolicia] = useState("");
  useEffect(() => {
    if (!condominioId) return;
    telefonoDePolicia(condominioId)
      .then(setPolicia)
      .catch(() => setPolicia(""));
  }, [condominioId]);

  const anotar = async (resultado: RevisionMenor) => {
    // Una respuesta a la vez: con los otros dos botones libres se podía anotar
    // «se parece» y «no se parece» del mismo menor (13/11/2026).
    if (enviando) return;
    setEnviando(resultado);
    try {
      await anotarRevisionMenor(invitadoUuid, resultado, comentario);
      await cliente?.invalidateQueries({ queryKey: ["visitas"] });
      addToast(
        resultado === "se_parece"
          ? tx("Confirmado: ya puedes registrar su llegada")
          : resultado === "no_se_parece_seguro"
            ? tx("Anotado. Puede entrar; se avisó al anfitrión")
            : tx("Anotado. No entra hasta que el anfitrión lo revise"),
        "success",
      );
      setComentario("");
      onClose();
    } catch (e) {
      addToast(mensajeDeError(e, tx("No se pudo anotar")), "error");
    } finally {
      setEnviando(null);
    }
  };

  return (
    <Modal visible={visible} onClose={onClose} title={tx("Confirma al menor")}>
      <View className="gap-3">
        <Text className="text-sm font-semibold text-gray-900">
          {nombre}
          {adulto ? tx` · entra con ${adulto}` : ""}
        </Text>
        <Text className="text-sm leading-5 text-gray-700">
          {tx("Es entendible que el rostro del niño no coincida del todo con su documento: los menores cambian de apariencia al crecer. Sin embargo, confirma que el niño se sienta cómodo junto al adulto con quien ingresa, y reporta a las autoridades si sospechas que puede estar en peligro.")}
        </Text>
        <Text className="text-sm font-semibold leading-5 text-gray-900">
          {tx("Protejamos a los menores: en tus manos puede estar su vida y su seguridad.")}
        </Text>
        <Input
          label={tx("Comentarios (opcional)")}
          value={comentario}
          onChangeText={setComentario}
          placeholder={tx("Lo que viste")}
          multiline
          showEditIcon={false}
        />
        <Button
          fullWidth
          loading={enviando === "se_parece"}
          disabled={enviando !== null}
          onPress={() => anotar("se_parece")}
        >
          {tx("Sí se parece")}
        </Button>
        <Button
          fullWidth
          variant="secondary"
          loading={enviando === "no_se_parece_seguro"}
          disabled={enviando !== null}
          onPress={() => anotar("no_se_parece_seguro")}
        >
          {tx("No se parece, pero parece estar seguro")}
        </Button>
        <Button
          fullWidth
          variant="danger"
          loading={enviando === "no_se_parece_revisar"}
          disabled={enviando !== null}
          onPress={() => anotar("no_se_parece_revisar")}
        >
          {tx("No se parece: avisar al anfitrión")}
        </Button>
        <View className="flex-row gap-2.5">
          {telefonoAnfitrion ? (
            <View className="flex-1">
              <Button
                fullWidth
                variant="secondary"
                onPress={() => Linking.openURL(`tel:${telefonoAnfitrion}`)}
              >
                {tx("Llamar al anfitrión")}
              </Button>
            </View>
          ) : null}
          {policia ? (
            <View className="flex-1">
              <Button
                fullWidth
                variant="secondary"
                onPress={() => Linking.openURL(`tel:${policia}`)}
              >
                {tx`Llamar a la policía (${policia})`}
              </Button>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
