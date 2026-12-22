import { tx, txTal } from "@/shared/idioma";
import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { theme } from "@/config";
import { Button, SegunLaCarga, Select, estadoDe } from "@/shared/components";
import { useCondominioActivo } from "@/shared/hooks";
import { claveDeVocabulario } from "@/shared/hooks/useVocabularioDelEdificio";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import type { PalabraDeVivienda, TipoDeConjunto } from "@/shared/idioma/vocabulario";
import { guardarVocabulario, obtenerVocabularioElegido } from "../../services/condominio.repo";

/**
 * Cómo llama la app al conjunto y a sus viviendas (22/12/2026, FigJam #1),
 * dentro de Arquitectura › Condominio. Las opciones van con `txTal`: nombran
 * las palabras mismas y no las cambia el vocabulario que se está eligiendo.
 */
export function NombresDelEdificio() {
  const condominioId = useCondominioActivo() ?? "";
  const addToast = useUIStore((s) => s.addToast);
  const client = useQueryClient();
  const clave = ["vocabulario-elegido", condominioId];
  const guardado = useQuery({
    queryKey: clave,
    queryFn: () => obtenerVocabularioElegido(condominioId),
    enabled: Boolean(condominioId),
  });
  const [conjunto, setConjunto] = useState<TipoDeConjunto | null>(null);
  const [vivienda, setVivienda] = useState<PalabraDeVivienda>("departamento");
  useEffect(() => {
    if (!guardado.data) return;
    setConjunto(guardado.data.conjunto);
    setVivienda(guardado.data.vivienda ?? guardado.data.viviendaDelPais);
  }, [guardado.data]);

  const guardar = useMutation({
    mutationFn: () => guardarVocabulario(condominioId, { conjunto, vivienda }),
    onSuccess: () => {
      addToast(tx("Nombres guardados: la app ya los usa"), "success");
      void client.invalidateQueries({ queryKey: clave });
      void client.invalidateQueries({ queryKey: claveDeVocabulario(condominioId) });
    },
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo guardar")), "error"),
  });

  const carga = estadoDe(guardado);
  if (carga.cargando || carga.fallo) {
    return <SegunLaCarga estado={carga} texto={tx("los nombres")} forma="formulario" enLinea>{null}</SegunLaCarga>;
  }

  return (
    <View className="gap-3 rounded-2xl p-4" style={{ backgroundColor: theme.colors.bgCard }}>
      <Text className="text-base font-bold text-gray-900">{tx("Cómo lo llama la app")}</Text>
      <Select
        label={tx("Tipo de conjunto")}
        value={conjunto}
        placeholder={tx("Sin elegir")}
        options={[
          { label: txTal("Edificio"), value: "edificio" },
          { label: txTal("Condominio"), value: "condominio" },
        ]}
        onChange={(v) => setConjunto(v === "condominio" ? "condominio" : "edificio")}
      />
      <Select
        label={tx("Cada vivienda se llama")}
        explicacion={tx("Si no lo cambias, se usa la palabra de tu país.")}
        value={vivienda}
        options={[
          { label: txTal("Departamento"), value: "departamento" },
          { label: txTal("Apartamento"), value: "apartamento" },
        ]}
        onChange={(v) => setVivienda(v === "apartamento" ? "apartamento" : "departamento")}
      />
      <Button onPress={() => guardar.mutate()} disabled={guardar.isPending} loading={guardar.isPending}>
        {tx("Guardar nombres")}
      </Button>
    </View>
  );
}
