import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { Tabs } from "@/shared/components";
import type { VisitaItem } from "@/shared/types";
import { VerificacionesConsumo } from "../VerificacionesConsumo";
import type { useVisitasHistorial } from "../../hooks";
import type { useVisitasPermisos } from "../../hooks/useVisitasPermisos";
import { AvisoSinRentaCorta } from "./AvisoSinRentaCorta";
import { ResumenDeRentaCorta } from "../ResumenDeRentaCorta";
import { AccesosRapidosDeVisita } from "./AccesosRapidosDeVisita";
import { ListaOCalendario } from "./ListaOCalendario";
import { FiltrosDelHistorial } from "./FiltrosDelHistorial";

interface Props {
  permisos: ReturnType<typeof useVisitasPermisos>;
  historial: ReturnType<typeof useVisitasHistorial>;
  onElegirTipo: (tipo: VisitaItem["tipo"]) => void;
  /** El consumo del paquete de verificaciones, en la pestaña de huéspedes. */
  verificaciones: React.ComponentProps<typeof VerificacionesConsumo>;
  /** La vivienda con la que se entró: de ella es el plan que resume el atajo. */
  unidadId?: string;
  /**
   * Si el edificio permite la renta corta (13/11/2026). Si no, ni la tarjeta
   * «Huésped Temporal» ni el aviso de que hace falta suscribirse.
   */
  rentaCortaPermitida?: boolean;
  /** Abre «Mi plan de renta corta»; solo para quien configura una vivienda suscrita. */
  onVerPlan?: () => void;
  /** Abre la configuración de la renta corta; va junto al plan. */
  onConfigurar?: () => void;
}

/**
 * Lo que va encima de la lista de visitas: avisos, accesos rápidos, pestañas,
 * lista o calendario, filtros y el consumo de verificaciones.
 *
 * Salió de `VisitasHistorialScreen` el 26/10/2026; hace lo mismo que hacía allí.
 */
export function CabeceraDelHistorial({
  permisos: p,
  historial,
  onElegirTipo,
  verificaciones,
  unidadId,
  rentaCortaPermitida = true,
  onVerPlan,
  onConfigurar,
}: Props) {
  const { tipoTab, setTipoTab, vistaSub, setVistaSub } = historial;
  return (
    <View className="gap-2.5">
      {!p.huespedDisponible && rentaCortaPermitida && <AvisoSinRentaCorta />}

      {p.huespedSinPermisoDeVisitas ? (
        <Text className="text-sm text-gray-500">
          {tx("Tu anfitrión no permite registrar visitas durante tu estancia.")}
        </Text>
      ) : null}

      {p.puedeCrear && (
        <AccesosRapidosDeVisita
          tipos={
            rentaCortaPermitida
              ? p.tiposDisponibles
              : p.tiposDisponibles.filter((t) => t !== "huesped-temporal")
          }
          huespedDisponible={p.huespedDisponible}
          onElegir={onElegirTipo}
        />
      )}

      {/*
        Visitas / Huéspedes. Al huésped temporal le salía **una sola pestaña**:
        se pintaba «Visitas», se pulsaba «Visitas», y seguía en «Visitas». Una
        barra de una pestaña no puede hacer nada.
      */}
      {p.mostrarTipoTabs && (
        <Tabs
          tabs={p.tipoTabs}
          active={tipoTab}
          onChange={(v) => setTipoTab(v || p.tipoTabs[0].value)}
          centered
        />
      )}

      {tipoTab === "huespedes" && !p.esGuardia && onVerPlan && onConfigurar && unidadId ? (
        <ResumenDeRentaCorta unidadId={unidadId} onVerPlan={onVerPlan} onConfigurar={onConfigurar} />
      ) : null}

      {!p.sinCalendario && <ListaOCalendario valor={vistaSub} onChange={setVistaSub} />}

      {vistaSub === "lista" && (
        <FiltrosDelHistorial
          historial={historial}
          puedeFiltrarTorrePiso={p.puedeFiltrarTorrePiso}
        />
      )}

      {/*
        Se dice, para que una lista corta no parezca un fallo: desde el
        09/10/2026 la base solo le entrega esto a la porteria.
      */}
      {p.esGuardia && (
        <Text className="text-xs text-gray-500">
          {tx("La portería ve las visitas de hoy, las de mañana y a quien sigue dentro.")}
        </Text>
      )}

      {tipoTab === "huespedes" && !p.esGuardia && <VerificacionesConsumo {...verificaciones} />}
    </View>
  );
}
