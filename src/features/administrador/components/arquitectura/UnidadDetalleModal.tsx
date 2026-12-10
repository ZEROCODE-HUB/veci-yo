import { tx } from "@/shared/idioma";
import { useState } from "react";
import { Text, View } from "react-native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Modal, SegunLaCarga, estadoDe, juntarCargas } from "@/shared/components";
import { useUIStore } from "@/stores/ui-store";
import { mensajeDeError } from "@/shared/utils/error.util";
import { ESTADO_UNIDAD } from "@/shared/constants";
import { desdeLaBase, etiquetaDePiso, formatDate } from "@/shared/utils";
import { useAdminStore, type Deposito, type Torre, type Unidad } from "@/stores/admin-store";
import { obtenerContactosDeLaVivienda } from "@/features/directorio/services/contactos.repo";
import { PAPEL_EN_LA_VIVIENDA } from "@/features/directorio/helpers/contactos";
import { PersonalPermanenteDeLaVivienda } from "@/features/directorio/components/PersonalPermanenteDeLaVivienda";
import {
  propietarioPendiente,
  quitarPropietario,
  revocarInvitacion,
} from "@/features/propietario/services/invitacionesUnidad.repo";
import type { EstacionamientoDeTorre } from "../../types";
import { codigoConNivel } from "../../helpers/arquitectura.helpers";

/**
 * «Ver detalle» de un departamento (29/10/2026), según el prototipo
 * (`UnidadDetalleModal` de la maqueta), con lo que de verdad hay en la base:
 * estado, torre, piso y tipología; el propietario (o el que está asignado y
 * todavía no creó su cuenta); quiénes viven o figuran; sus estacionamientos y
 * depósitos. Lo que la maqueta inventaba y la base no tiene, no se pinta.
 */
export function UnidadDetalleModal({
  unit,
  tower,
  parkings,
  deposits,
  onClose,
}: {
  unit: Unidad | null;
  tower: Torre;
  parkings: EstacionamientoDeTorre[];
  deposits: Deposito[];
  onClose: () => void;
}) {
  const tipologias = useAdminStore((s) => s.tipologias);
  const unidadId = unit?.uuid ?? "";
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  // A quién se va a quitar, para confirmar antes (29/10/2026).
  const [porQuitar, setPorQuitar] = useState<{ membresiaId: string; nombre: string } | null>(null);
  const refrescar = () => {
    void queryClient.invalidateQueries({ queryKey: ["unidad"] });
    void queryClient.invalidateQueries({ queryKey: ["administrador"] });
    void queryClient.invalidateQueries({ queryKey: ["directorio"] });
  };
  const quitar = useMutation({
    mutationFn: (membresiaId: string) => quitarPropietario(membresiaId, unidadId),
    onSuccess: () => {
      setPorQuitar(null);
      refrescar();
      addToast(tx("Propietario quitado de la vivienda"), "success");
    },
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo quitar al propietario")), "error"),
  });
  const cancelarAsignacion = useMutation({
    mutationFn: (invitacionId: string) => revocarInvitacion(invitacionId),
    onSuccess: () => {
      refrescar();
      addToast(tx("Asignación cancelada"), "success");
    },
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo cancelar la asignación")), "error"),
  });

  const personas = useQuery({
    queryKey: ["unidad", "detalle", "personas", unidadId],
    queryFn: () => obtenerContactosDeLaVivienda(unidadId),
    enabled: Boolean(unidadId),
  });
  const pendiente = useQuery({
    queryKey: ["unidad", "detalle", "propietario-pendiente", unidadId],
    queryFn: () => propietarioPendiente(unidadId),
    enabled: Boolean(unidadId),
  });

  if (!unit) return null;
  const tipologia = tipologias.find((t) => t.uuid === unit.tipologiaId);
  const suyos = parkings.filter((p) => p.unidadId === unidadId);
  const susDepositos = deposits.filter((d) => String(d.unidadId ?? "") === unidadId);
  const cargaDelPropietario = juntarCargas(estadoDe(personas), estadoDe(pendiente));
  const propietarios = (personas.data ?? []).filter((p) => p.rol === "propietario");
  const otros = (personas.data ?? []).filter((p) => p.rol !== "propietario");

  return (
    <Modal visible onClose={onClose} title={tx`Departamento ${unit.codigo}`}>
      <View className="gap-4">
        <View className="flex-row items-center gap-2">
          <Text className="text-sm text-gray-500">{tx("Estado:")}</Text>
          <Badge status={ESTADO_UNIDAD[unit.estado]}>{ESTADO_UNIDAD[unit.estado]}</Badge>
        </View>

        <Seccion titulo={tx("Información general")}>
          <Dato etiqueta={tx("Torre")} valor={tower.nombre || `Torre ${tower.numero}`} />
          <Dato etiqueta={tx("Piso")} valor={etiquetaDePiso(unit.piso, true)} />
          <Dato
            etiqueta={tx("Tipología")}
            valor={
              tipologia
                ? tx`${tipologia.nombre} · ${tipologia.habitaciones} hab. · ${tipologia.banos} baños · ${tipologia.metrosCuadrados} m²`
                : "Sin tipología"
            }
          />
        </Seccion>

        <Seccion titulo="Propietario">
          {/*
            «Sin propietario asignado» solo cuando las dos consultas
            respondieron: salía mientras la asignación pendiente llegaba, o
            para siempre si fallaba (13/11/2026).
          */}
          {cargaDelPropietario.cargando || cargaDelPropietario.fallo ? (
            <SegunLaCarga estado={cargaDelPropietario} texto={tx("el propietario")} enLinea>
              {null}
            </SegunLaCarga>
          ) : propietarios.length > 0 ? (
            propietarios.map((p) => (
              <View key={p.membresiaId} className="flex-row items-center gap-2">
                <View className="flex-1">
                  <Dato etiqueta={p.esAnfitrionPrimario ? tx("Anfitrión primario") : "Propietario"} valor={p.nombre} />
                </View>
                <Button
                  size="sm"
                  variant="ghost"
                  onPress={() => setPorQuitar({ membresiaId: p.membresiaId, nombre: p.nombre })}
                >
                  {tx("Quitar")}
                </Button>
              </View>
            ))
          ) : pendiente.data ? (
            <View className="gap-2">
              <Text className="text-sm text-gray-900">
                {tx`${pendiente.data.nombre} (${pendiente.data.correo}): asignado el ${formatDate(desdeLaBase(pendiente.data.desde))}, todavía no creó su cuenta.`}
              </Text>
              <Button
                size="sm"
                variant="ghost"
                loading={cancelarAsignacion.isPending}
                onPress={() => pendiente.data && cancelarAsignacion.mutate(pendiente.data.id)}
              >
                {tx("Cancelar la asignación")}
              </Button>
            </View>
          ) : (
            <Text className="text-sm text-gray-500">{tx("Sin propietario asignado.")}</Text>
          )}
        </Seccion>

        {otros.length > 0 ? (
          <Seccion titulo={tx("Personas registradas")}>
            {otros.map((p) => (
              <Dato
                key={p.membresiaId}
                etiqueta={PAPEL_EN_LA_VIVIENDA[p.rol] ?? p.rol}
                valor={p.tieneCuenta ? p.nombre : tx`${p.nombre} · Sin app`}
              />
            ))}
          </Seccion>
        ) : null}

        <Seccion titulo={tx("Estacionamientos y depósitos")}>
          <Dato
            etiqueta="Estacionamientos"
            valor={suyos.length ? suyos.map((p) => codigoConNivel(p.codigo, p.nivel)).join(", ") : "Ninguno"}
          />
          <Dato
            etiqueta="Depósitos"
            valor={susDepositos.length ? susDepositos.map((d) => d.codigo).join(", ") : "Ninguno"}
          />
        </Seccion>

        {/* Quien trabaja ahí de forma fija, con sus datos (16/11/2026). */}
        <Seccion titulo={tx("Personal permanente")}>
          <PersonalPermanenteDeLaVivienda unidadId={unidadId} />
        </Seccion>
      </View>
      <Modal visible={Boolean(porQuitar)} onClose={() => setPorQuitar(null)} title={tx("Quitar propietario")}>
        <View className="gap-4">
          <Text className="text-base text-center text-gray-900">
            {tx`¿Quitar a ${porQuitar?.nombre ?? ""} como propietario del departamento ${unit.codigo}? Deja de ver la vivienda en la app.`}
          </Text>
          <Button
            variant="danger"
            fullWidth
            loading={quitar.isPending}
            onPress={() => porQuitar && quitar.mutate(porQuitar.membresiaId)}
          >
            <Text>{tx("Quitar")}</Text>
          </Button>
          <Button variant="ghost" fullWidth onPress={() => setPorQuitar(null)}>
            <Text>{tx("Cancelar")}</Text>
          </Button>
        </View>
      </Modal>
    </Modal>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View className="gap-1.5 rounded-xl border border-gray-200 p-3">
      <Text className="text-sm font-bold text-gray-900">{titulo}</Text>
      {children}
    </View>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <Text className="text-sm text-gray-500">
      {`${etiqueta}: `}
      <Text className="text-gray-900">{valor}</Text>
    </Text>
  );
}
