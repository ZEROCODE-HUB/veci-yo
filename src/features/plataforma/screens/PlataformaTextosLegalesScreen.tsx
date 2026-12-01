import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { DesplazableConTeclado } from "@/shared/layouts";
import { Button, Card, Cargando, Input } from "@/shared/components/ui";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import { TEXTOS_LEGALES_DE_LA_APP } from "../services/plataforma.repo";
import { useTextosLegalesDeLaApp } from "../hooks/usePanelDeLaApp";

/**
 * Los textos legales de la app (23/10/2026): términos, privacidad,
 * tratamiento de datos y la autorización de antecedentes. Publicar deja una
 * versión nueva y la anterior queda guardada. El texto lo da el abogado; esto
 * solo lo publica. Los términos de cada edificio los publica su administración.
 */
export function PlataformaTextosLegalesScreen() {
  const addToast = useUIStore((s) => s.addToast);
  const { textos, cargando, error, esDueno, publicar } = useTextosLegalesDeLaApp();
  const [tipo, setTipo] = useState<string | null>(null);
  const [titulo, setTitulo] = useState("");
  const [contenido, setContenido] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  // Publicar sin título o sin texto: el error sale debajo de cada campo.
  const [intento, setIntento] = useState(false);

  if (cargando) return <Cargando texto={tx("los textos legales")} />;

  const abrir = (t: string) => {
    const vigente = textos.find((x) => x.tipo === t);
    setTipo(t);
    setTitulo(vigente?.titulo ?? TEXTOS_LEGALES_DE_LA_APP[t]);
    setContenido(vigente?.contenido ?? "");
    setConfirmando(false);
    setIntento(false);
  };

  const enviar = async () => {
    if (!tipo) return;
    if (!titulo.trim() || !contenido.trim()) {
      setIntento(true);
      setConfirmando(false);
      return;
    }
    if (!confirmando) {
      setConfirmando(true);
      return;
    }
    try {
      const version = await publicar.mutateAsync({ tipo, titulo, contenido });
      addToast(tx`Publicada la versión ${version}`, "success");
      setTipo(null);
    } catch (e) {
      addToast(mensajeDeError(e, tx("No se pudo publicar")), "error");
    }
  };

  return (
    <DesplazableConTeclado className="flex-1 bg-gray-50" contentContainerClassName="p-4 gap-3">
      {error ? (
        <Card className="p-4">
          <Text className="text-sm text-danger">{mensajeDeError(error, tx("No se pudieron cargar los textos"))}</Text>
        </Card>
      ) : null}

      {Object.entries(TEXTOS_LEGALES_DE_LA_APP).map(([t, nombre]) => {
        const vigente = textos.find((x) => x.tipo === t);
        return (
          <Card key={t} className="gap-2 p-4">
            <Text className="text-base font-semibold text-gray-900">{nombre}</Text>
            <Text className="text-xs text-gray-500">
              {vigente ? tx`Versión ${vigente.version} · ${vigente.actualizadoEn}` : tx("Sin publicar todavía")}
            </Text>

            {tipo === t ? (
              <View className="gap-2">
                <Input
                  label={tx("Título *")}
                  value={titulo}
                  onChangeText={setTitulo}
                  error={intento && !titulo.trim() ? tx("Escribe el título") : undefined}
                />
                <Input
                  label={tx("Texto *")}
                  value={contenido}
                  onChangeText={setContenido}
                  multiline
                  rows={12}
                  error={intento && !contenido.trim() ? tx("Escribe el texto") : undefined}
                />
                <Button
                  fullWidth
                  variant={confirmando ? "danger" : "primary"}
                  onPress={enviar}
                  loading={publicar.isPending}
                >
                  {confirmando ? tx("Confirmar: publicar para todos") : tx("Publicar versión nueva")}
                </Button>
                <Button variant="secondary" fullWidth onPress={() => setTipo(null)}>
                  {tx("Cancelar")}
                </Button>
              </View>
            ) : (
              <>
                {vigente ? (
                  <Text className="text-sm text-gray-700" numberOfLines={4}>
                    {vigente.contenido}
                  </Text>
                ) : null}
                {esDueno ? (
                  <Button size="sm" variant="secondary" onPress={() => abrir(t)} style={{ alignSelf: "flex-start" }}>
                    {vigente ? tx("Editar y publicar") : tx("Escribir y publicar")}
                  </Button>
                ) : null}
              </>
            )}
          </Card>
        );
      })}
    </DesplazableConTeclado>
  );
}
