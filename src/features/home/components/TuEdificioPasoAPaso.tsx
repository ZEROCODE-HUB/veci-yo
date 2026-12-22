import { tx } from "@/shared/idioma";
import React from "react";
import { useAuthStore } from "@/stores";
import { ListaParaEmpezar } from "./ListaParaEmpezar";
import { sinLosDescartados, TARJETA_ENTERA } from "../helpers/pasosParaEmpezar";
import { usePasosDescartados } from "../hooks/usePasosDescartados";
import {
  usePasosDelAdministrador,
  usePasosDelGuardia,
  usePasosDelPropietario,
} from "../hooks/usePasosParaEmpezar";

/**
 * Elige la lista del rol activo (16/11/2026). Un componente por rol para que
 * cada uno pida solo sus datos: los hooks no se pueden llamar a medias.
 */
export function TuEdificioPasoAPaso() {
  const rolActivo = useAuthStore((s) => s.rolActivo);
  if (rolActivo === "administrador") return <DelAdministrador />;
  if (rolActivo === "guardia") return <DelGuardia />;
  // Desde el 18/11/2026 también el inquilino líder, el residente y el anfitrión.
  if (rolActivo === "propietario" || rolActivo === "propietario-no-residente" || rolActivo === "inquilino-lider") {
    return <DelPropietario />;
  }
  return null;
}

/*
  Cada uno puede quitar un paso que no le aplica, u ocultar la tarjeta
  (18/11/2026, pedido del cliente). Se recuerda en la base, por edificio.
*/
function ConDescartes({
  titulo,
  aviso,
  conNoAplica,
  pasos,
  carga,
}: { titulo: string; aviso?: string; conNoAplica: boolean } & ReturnType<typeof usePasosDelAdministrador>) {
  const { descartados, descartar } = usePasosDescartados();
  return (
    <ListaParaEmpezar
      titulo={titulo}
      aviso={aviso}
      pasos={sinLosDescartados(pasos, descartados)}
      carga={carga}
      onQuitarPaso={conNoAplica ? descartar : undefined}
      onOcultar={() => descartar(TARJETA_ENTERA)}
    />
  );
}

/*
  Sin «No aplica» (22/12/2026, FigJam #10): todos los pasos del edificio le
  aplican, y el botón quitaba el paso al primer toque y sin forma de
  recuperarlo.
*/
function DelAdministrador() {
  return (
    <ConDescartes
      titulo={tx("Tu edificio, paso a paso")}
      aviso={tx("Esta sección desaparecerá cuando termines todos los pasos para configurar tu edificio. Después podrás editarlo desde el menú Viviendas.")}
      conNoAplica={false}
      {...usePasosDelAdministrador()}
    />
  );
}

function DelPropietario() {
  return <ConDescartes titulo={tx("Tu vivienda, paso a paso")} conNoAplica {...usePasosDelPropietario()} />;
}

function DelGuardia() {
  return <ConDescartes titulo={tx("Tu puesto, paso a paso")} conNoAplica {...usePasosDelGuardia()} />;
}
