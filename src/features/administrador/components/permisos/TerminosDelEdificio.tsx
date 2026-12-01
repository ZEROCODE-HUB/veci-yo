import { tx } from "@/shared/idioma";
import { useState } from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Input, Modal, SegunLaCarga, estadoDe } from "@/shared/components";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils";
import {
  obtenerTerminosDelEdificio,
  publicarTerminosDelEdificio,
} from "../../services/condominio.repo";

/**
 * Los términos y condiciones del edificio, que acepta el huésped de renta
 * corta en su preregistro (16/10/2026).
 *
 * No había dónde escribirlos: el edificio sembrado tenía unos de ejemplo y uno
 * nuevo ninguno. Guardar publica una versión nueva --la anterior queda como
 * constancia de lo que aceptó cada huésped--, y por eso se dice la versión.
 */
export function TerminosDelEdificio({ condominioId }: { condominioId: string }) {
  const cliente = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const [abierto, setAbierto] = useState(false);
  const [titulo, setTitulo] = useState("");
  const [contenido, setContenido] = useState("");
  // Al intentar publicar sin título o sin texto, el error sale debajo de cada uno.
  const [intento, setIntento] = useState(false);

  const vigentes = useQuery({
    queryKey: ["condominio", "terminos", condominioId],
    queryFn: () => obtenerTerminosDelEdificio(condominioId),
    enabled: Boolean(condominioId),
    // Publicados desde otro dispositivo no se veían hasta recargar (QA 23/10/2026).
    refetchInterval: 30_000,
  });

  const publicar = useMutation({
    mutationFn: () => publicarTerminosDelEdificio(condominioId, titulo, contenido),
    onSuccess: (version) => {
      addToast(tx`Términos publicados (versión ${version})`, "success");
      setAbierto(false);
      void cliente.invalidateQueries({ queryKey: ["condominio", "terminos"] });
    },
    onError: (fallo) =>
      addToast(mensajeDeError(fallo, tx("No se pudieron publicar")), "error"),
  });

  const abrir = () => {
    setTitulo(vigentes.data?.titulo ?? tx("Términos y condiciones del edificio"));
    setContenido(vigentes.data?.contenido ?? "");
    setIntento(false);
    setAbierto(true);
  };

  return (
    <View className="gap-3">
      {/* «Todavía no hay términos» solo cuando se sabe (13/11/2026). */}
      <SegunLaCarga estado={estadoDe(vigentes)} texto={tx("los términos")} enLinea>
        <Text className="text-sm leading-5 text-gray-700">
          {vigentes.data
            ? tx`«${vigentes.data.titulo}», versión ${vigentes.data.version}.`
            : tx("Todavía no hay términos publicados.")}
        </Text>
      </SegunLaCarga>
      <Text className="text-xs leading-5 text-gray-500">
        {tx("Los acepta cada huésped de renta corta al preregistrarse.")}
      </Text>
      <Button
        variant="secondary"
        fullWidth
        disabled={vigentes.isLoading || vigentes.isError}
        onPress={abrir}
      >
        {vigentes.data ? tx("Editar términos") : tx("Escribir términos")}
      </Button>

      <Modal
        visible={abierto}
        onClose={() => setAbierto(false)}
        title={tx("Términos del edificio")}
      >
        <View className="gap-3">
          <Input
            label={tx("Título *")}
            value={titulo}
            onChangeText={setTitulo}
            showEditIcon={false}
            error={intento && !titulo.trim() ? tx("Escribe el título") : undefined}
          />
          <Input
            label={tx("Texto *")}
            value={contenido}
            onChangeText={setContenido}
            multiline
            showEditIcon={false}
            error={intento && !contenido.trim() ? tx("Escribe el texto de los términos") : undefined}
          />
          <Text className="text-xs leading-5 text-gray-500">
            {tx("Se publica como versión nueva. Los huéspedes que ya aceptaron la anterior la conservan.")}
          </Text>
          <Button
            fullWidth
            loading={publicar.isPending}
            onPress={() => {
              if (!titulo.trim() || !contenido.trim()) {
                setIntento(true);
                return;
              }
              publicar.mutate();
            }}
          >
            {tx("Publicar")}
          </Button>
        </View>
      </Modal>
    </View>
  );
}
