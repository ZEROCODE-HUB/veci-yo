import React from "react";
import { ponerVocabulario, vocabularioActual } from "@/shared/idioma";
import { claveDelVocabulario, mismoVocabulario } from "@/shared/idioma/vocabulario";
import { useVocabularioDelEdificio } from "@/shared/hooks/useVocabularioDelEdificio";
import { AppTabs } from "./AppTabs";

/**
 * Las pantallas del edificio con sus palabras: «Apartamento» o
 * «Departamento», «Edificio» o «Condominio» (22/12/2026, FigJam #1).
 *
 * `tx` lee el vocabulario al pintar, así que se fija antes de pintar a los
 * hijos, y la `key` los vuelve a montar cuando cambia --al entrar, o al pasar
 * a un edificio que habla distinto--: sin eso, lo ya pintado seguiría con las
 * palabras del anterior.
 */
export function AppConVocabulario() {
  const vocabulario = useVocabularioDelEdificio();
  if (!mismoVocabulario(vocabulario, vocabularioActual())) ponerVocabulario(vocabulario);
  return <AppTabs key={claveDelVocabulario(vocabulario)} />;
}
