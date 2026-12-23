import { tx } from "@/shared/idioma";
import { useRellenoParaElFlotante } from "@/shared/layouts";
import { theme } from "@/config";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Linking,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  BottomSheet,
  BottomSheetOption,
  Button,
  CampoFecha,
  CampoHora,
  Input,
  Modal,
  SegunLaCarga,
  Select,
} from "@/shared/components";
import { BitacoraDeReserva } from "./BitacoraDeReserva";
import { FotoDeZona } from "@/features/zonas/components/FotoDeZona";
import { useZonas } from "@/features/zonas/hooks";
import { urlComprobante } from "@/features/zonas/services/zonas.repo";
import { useCondominioActivo, useUnidadesDisponibles } from "@/shared/hooks";
import { useAuthStore } from "@/stores";
import { ReservaDeQuien } from "./ReservaDeQuien";
import { ReglamentoAceptado } from "./ReglamentoAceptado";
import { useAdministradorReservasZona } from "../../hooks/useAdministradorReservasZona";
import { reservaZonaEditSchema } from "../../schemas/reservasZona.schema";
import type { ReservaZonaEditValues } from "../../types/reservasZona";
import type { ReservaZona } from "@/shared/types";
import { ahora, formatDateInput, formatDateShortMonth } from "@/shared/utils";

type ReservaVista = ReservaZona & {
  fechaISO: string;
  horaInicio: string;
  horaFin: string;
  estadoVista: string;
};

const ESTADO_STYLES: Record<
  string,
  { color: string; backgroundColor: string }
> = {
  Confirmada: {
    color: theme.colors.success,
    backgroundColor: theme.colors.successLight,
  },
  Pendiente: {
    color: theme.colors.warningDark,
    backgroundColor: theme.colors.warningSoft,
  },
  Cancelada: {
    color: theme.colors.dangerDark,
    backgroundColor: theme.colors.dangerLight,
  },
  Cancelado: {
    color: theme.colors.dangerDark,
    backgroundColor: theme.colors.dangerLight,
  },
  Rechazada: {
    color: theme.colors.dangerDark,
    backgroundColor: theme.colors.dangerLight,
  },
  Aprobado: {
    color: theme.colors.success,
    backgroundColor: theme.colors.successLight,
  },
  Reservado: {
    color: theme.colors.secondary,
    backgroundColor: theme.colors.infoBg,
  },
  Disponible: {
    color: theme.colors.textSecondary,
    backgroundColor: theme.colors.borderLight,
  },
  "No disponible": {
    color: theme.colors.dangerDark,
    backgroundColor: theme.colors.dangerLight,
  },
};

/*
  Aqui habia una lista de residentes escrita a mano —"Alberto Manual", "Sofia
  Martinez", "Luis Torres"— que no existe en ningun condominio, y un selector
  que la ofrecia para "cambiar" el residente de una reserva. Quien reserva es
  una clave foranea (`solicitada_por`); no se reasigna desde aqui, igual que
  no se reasigna la vivienda. El propio archivo ya lo decia en `saveEdit` y el
  formulario seguia pidiendolo.
*/

function parseHorario(horario = "") {
  const match = horario.match(/(\w+)\s+(\d+)\s*hs\s*a\s*(\d+[\d:]*)\s*hs/);
  if (!match) {
    const [horaInicio = "", horaFin = ""] = horario
      .split("-")
      .map((value) => value.trim());
    return {
      fechaISO: "",
      horaInicio: horaInicio.slice(0, 5),
      horaFin: horaFin.slice(0, 5),
    };
  }
  const dias: Record<string, number> = {
    Domingo: 0,
    Lunes: 1,
    Martes: 2,
    Miércoles: 3,
    Viernes: 5,
    Sábado: 6,
    Sabado: 6,
    Jueves: 4,
  };
  const day = dias[match[1]];
  if (day === undefined) return { fechaISO: "", horaInicio: "", horaFin: "" };
  const now = ahora();
  const date = new Date(now);
  date.setDate(date.getDate() + ((day + 7 - date.getDay()) % 7));
  const fechaISO = formatDateInput(date);
  const horaInicio = `${match[2].padStart(2, "0")}:00`;
  const horaFinParts = match[3].split(":");
  const horaFin = `${horaFinParts[0].padStart(2, "0")}:${(horaFinParts[1] || "00").padStart(2, "0")}`;
  return { fechaISO, horaInicio, horaFin };
}

function toISO(fecha = "") {
  if (/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return fecha;
  const match = fecha.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : fecha;
}

function formatFecha(fecha = "") {
  const iso = toISO(fecha);
  if (!iso) return "";
  const date = new Date(`${iso}T12:00:00`);
  return formatDateShortMonth(date);
}

function normalizeReserva(reserva: ReservaZona): ReservaVista {
  const horario = parseHorario(reserva.horario);
  return {
    ...reserva,
    fechaISO: toISO(reserva.fecha || horario.fechaISO),
    horaInicio: (reserva.horario.includes("hs")
      ? horario.horaInicio
      : reserva.horario.split("-")[0]?.trim() || ""
    ).slice(0, 5),
    horaFin: (reserva.horario.includes("hs")
      ? horario.horaFin
      : reserva.horario.split("-")[1]?.trim() || ""
    ).slice(0, 5),
    estadoVista:
      reserva.estado === "Reservado"
        ? "Confirmada"
        : reserva.estado === "Rechazado"
          ? "Rechazada"
          : reserva.estado || "Pendiente",
  };
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between gap-4">
      <Text className="text-sm text-gray-500">{label}</Text>
      <Text className="flex-1 text-right text-base font-medium text-gray-900">
        {value || "—"}
      </Text>
    </View>
  );
}


export function GestionZonaReservasView({
  id,
  onCreate,
}: {
  id: string;
  onCreate: (depto: string) => void;
}) {
  const relleno = useRellenoParaElFlotante(24);
  const { gestionZonas } = useZonas();
  const { codigosDe } = useUnidadesDisponibles();
  const zona = gestionZonas[id];
  const {
    data: allReservations = [],
    estadoZona,
    estado: cargaDeReservas,
    updateEstado,
    resolviendo,
    updateReserva,
    guardando,
    deleteReserva,
    eliminando,
  } = useAdministradorReservasZona(id);
  const [filter, setFilter] = useState<"todas" | "futuras" | "pasadas">(
    "todas",
  );
  const [sortAsc, setSortAsc] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [department, setDepartment] = useState("");
  // «Continuar» sin departamento: el error sale debajo del campo.
  const [faltaDepartamento, setFaltaDepartamento] = useState(false);
  const [detail, setDetail] = useState<ReservaVista | null>(null);
  const [editing, setEditing] = useState<ReservaVista | null>(null);
  const [canceling, setCanceling] = useState<ReservaVista | null>(null);
  const [deleting, setDeleting] = useState<ReservaVista | null>(null);
  /** «Más…»: editar, cancelar y eliminar, en un menú (18/11/2026: había muchos botones). */
  const [masDe, setMasDe] = useState<ReservaVista | null>(null);
  // Rechazar pide el motivo: el vecino tiene que saber por qué.
  const [rechazando, setRechazando] = useState<ReservaVista | null>(null);
  /*
    Aprobar y rechazar: el administrador siempre; un coadministrador, con el
    permiso «Aceptar reservas de zonas comunes» (Para Claude 175,
    30/10/2026). La base lo exige igual al guardar.
  */
  const condominioActivo = useCondominioActivo();
  const membresias = useAuthStore((s) => s.condominios);
  const miMembresia = membresias.find(
    (c) =>
      c.condominioId === condominioActivo &&
      (c.rol === "administrador" || c.rol === "coadministrador"),
  );
  const puedeResolver =
    miMembresia?.rol === "administrador" ||
    (miMembresia?.rol === "coadministrador" &&
      (miMembresia.permisos as Record<string, unknown> | null | undefined)?.aceptarReservasZonas !== false);
  const [motivoRechazo, setMotivoRechazo] = useState("");
  const [errorMotivo, setErrorMotivo] = useState("");
  const [formError, setFormError] = useState("");

  /*
    El bucket es privado: no vale con la ruta, hace falta una URL firmada. Solo
    la devuelve a quien ya podia ver la reserva.
  */
  const verComprobante = async (ruta: string) => {
    try {
      const url = await urlComprobante(ruta);
      await Linking.openURL(url);
    } catch {
      setFormError(tx("No se pudo abrir el comprobante"));
    }
  };
  const { control, handleSubmit, reset, watch } =
    useForm<ReservaZonaEditValues>({
      resolver: zodResolver(reservaZonaEditSchema),
      defaultValues: {
        fecha: "",
        horaInicio: "",
        horaFin: "",
        comentarios: "",
      },
    });
  const reservations = useMemo(() => {
    const today = formatDateInput(ahora());
    const list = allReservations
      .map(normalizeReserva)
      .filter(
        (item) =>
          filter === "todas" ||
          (filter === "futuras"
            ? item.fechaISO >= today
            : item.fechaISO < today),
      );
    return list.sort((a, b) => {
      /*
        Arriba lo que está por aprobar y más cerca de vencer (18/11/2026,
        pedido del cliente): las pendientes primero, la más próxima antes.
      */
      const pendienteA = a.estado === "Pendiente" ? 0 : 1;
      const pendienteB = b.estado === "Pendiente" ? 0 : 1;
      if (pendienteA !== pendienteB) return pendienteA - pendienteB;
      const comparison = `${a.fechaISO}${a.horaInicio}`.localeCompare(
        `${b.fechaISO}${b.horaInicio}`,
      );
      if (pendienteA === 0) return comparison;
      return sortAsc ? comparison : -comparison;
    });
  }, [allReservations, filter, sortAsc]);

  const startEdit = (reservation: ReservaVista) => {
    setEditing(reservation);
    reset({
      fecha: reservation.fechaISO || "",
      horaInicio: reservation.horaInicio || "",
      horaFin: reservation.horaFin || "",
      comentarios: reservation.comentarios || "",
    });
    setFormError("");
  };
  const saveEdit = async (values: ReservaZonaEditValues) => {
    const { horaInicio, horaFin } = values;
    if (!values.fecha || !horaInicio || !horaFin)
      return setFormError(tx("Completa todos los campos obligatorios"));
    if (horaInicio >= horaFin)
      return setFormError(tx("La hora de fin debe ser posterior a la de inicio"));
    // El nombre y el departamento no se editan aqui: salen de la zona y de la
    // unidad reservada, que son claves foraneas.
    // Se espera: si falla, la ventana sigue abierta con lo escrito.
    if (
      editing &&
      !(await updateReserva(editing.uuid ?? "", {
        fecha: values.fecha,
        horaInicio,
        horaFin,
        comentarios: values.comentarios,
      }))
    )
      return;
    setEditing(null);
    setFormError("");
  };

  // «Zona no encontrada» salía mientras las zonas cargaban (13/11/2026).
  if (estadoZona.cargando || estadoZona.fallo)
    return (
      <SegunLaCarga estado={estadoZona} texto={tx("la zona")} forma="tarjetas">
        {null}
      </SegunLaCarga>
    );
  if (!zona)
    return (
      <View className="items-center px-4 py-10">
        <Text className="text-base text-gray-500">{tx("Zona no encontrada")}</Text>
      </View>
    );

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingBottom: relleno }} className="flex-1" contentContainerClassName="pb-6">
        <View
          className="h-[150px] overflow-hidden"
          style={{ backgroundColor: theme.colors.zonaSinFotoClara }}
        >
          <FotoDeZona
            imagen={zona.imagen}
            icono={zona.emoji}
            nombre={zona.nombre}
            alto={150}
          />
          <View className="absolute inset-0 justify-end bg-black/30 px-4 py-3">
            <Text className="text-2xl font-bold text-white">{zona.nombre}</Text>
          </View>
        </View>
        <View className="mb-4 gap-2.5 px-4 pt-3">
          <View className="flex-row flex-wrap gap-2">
            <Text className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-900">
              {zona.tipo}
            </Text>
            <Text
              className={`rounded-full px-3 py-1 text-xs ${zona.activa ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
            >
              {zona.activa ? "Activa" : tx("Inactiva")}
            </Text>
            <Text className="rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-900">
              🕐 {zona.horarioApertura} - {zona.horarioCierre}
            </Text>
          </View>
        </View>
        <View className="mb-3 gap-2.5 px-4">
          <View className="flex-row flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={filter === "todas" ? "primary" : "secondary"}
              onPress={() => setFilter("todas")}
            >
              {tx("Todas")}
            </Button>
            <Button
              size="sm"
              variant={filter === "futuras" ? "primary" : "secondary"}
              onPress={() => setFilter("futuras")}
            >
              {tx("Futuras")}
            </Button>
            <Button
              size="sm"
              variant={filter === "pasadas" ? "primary" : "secondary"}
              onPress={() => setFilter("pasadas")}
            >
              {tx("Pasadas")}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onPress={() => setSortAsc((value) => !value)}
            >
              {sortAsc ? tx("↑ Fecha") : tx("↓ Fecha")}
            </Button>
          </View>
          <Button
            fullWidth
            onPress={() => {
              setDepartment("");
              setFaltaDepartamento(false);
              setCreateOpen(true);
            }}
          >
            {tx("+ Crear Reserva")}
          </Button>
        </View>
        <View className="gap-2.5 px-4">
          {cargaDeReservas.cargando || cargaDeReservas.fallo ? (
            <SegunLaCarga
              estado={cargaDeReservas}
              texto={tx("las reservas")}
              forma="tarjetas"
              enLinea
            >
              {null}
            </SegunLaCarga>
          ) : reservations.length === 0 ? (
            <Text className="px-4 py-10 text-center text-base text-gray-500">
              {tx`No hay reservas${filter !== "todas"
                ? ` ${filter === "futuras" ? "futuras" : "pasadas"}`
                : ""} para esta zona.`}
            </Text>
          ) : (
            reservations.map((reservation) => {
              const status =
                ESTADO_STYLES[reservation.estadoVista] ||
                ESTADO_STYLES.Disponible;
              return (
                <View
                  key={reservation.id}
                  className="gap-2 rounded-2xl bg-white p-4"
                  style={{
                    elevation: 3,
                    shadowColor: theme.colors.shadow,
                    shadowOpacity: 0.08,
                    shadowRadius: 8,
                    shadowOffset: { width: 0, height: 2 },
                  }}
                >
                  <View className="flex-row items-start gap-2">
                    <View className="flex-1">
                      <Text className="text-base font-semibold text-gray-900">
                        {reservation.solicitante ||
                          reservation.depto ||
                          tx("Reserva")}
                      </Text>
                      <Text className="mt-0.5 text-sm text-gray-500">
                        {reservation.depto}{" "}
                        {reservation.reservaNum
                          ? tx`· N° ${reservation.reservaNum}`
                          : ""}
                      </Text>
                    </View>
                    <Text
                      className="rounded-full px-2.5 py-1 text-xs font-semibold"
                      style={status}
                    >
                      {reservation.estadoVista}
                    </Text>
                  </View>
                  <View className="flex-row flex-wrap gap-2.5">
                    <Text className="text-xs text-gray-400">
                      📅{" "}
                      {reservation.fechaISO
                        ? formatFecha(reservation.fechaISO)
                        : "—"}
                    </Text>
                    {Boolean(reservation.horaInicio) && (
                      <Text className="text-xs text-gray-400">
                        ⏰ {reservation.horaInicio} - {reservation.horaFin}
                      </Text>
                    )}
                    {/* Cuántas personas van (Para Claude 144, 29/10/2026). */}
                    <Text className="text-xs text-gray-400">
                      {`👥 ${(reservation.acompanantes ?? 0) + 1} ${(reservation.acompanantes ?? 0) === 0 ? "persona" : "personas"}`}
                    </Text>
                  </View>
                  {Boolean(reservation.comentarios) && (
                    <Text className="text-xs leading-4 text-gray-500">
                      💬 {reservation.comentarios}
                    </Text>
                  )}
                  <View className="flex-row flex-wrap gap-1.5">
                    {/*
                      Aprobar y rechazar, que es lo que se viene a hacer a una
                      pantalla llamada «Gestión de Zonas Comunes» y era justo
                      lo unico que no se podia hacer aqui (R-37): las dos
                      opciones existian solo en `ZonaDetallesScreen`, la
                      pantalla del residente, escondidas tras el menu de una
                      reserva y condicionadas al rol.

                      Solo con la reserva pendiente: una ya resuelta se cambia
                      editandola, no volviendola a resolver.
                    */}
                    {reservation.estado === "Pendiente" && puedeResolver && (
                      <>
                        <View className="min-w-[45%] flex-1">
                          <Button
                            size="sm"
                            fullWidth
                            loading={resolviendo === reservation.uuid}
                            disabled={Boolean(resolviendo)}
                            onPress={() =>
                              void updateEstado(reservation.uuid ?? "", "Aprobado")
                            }
                          >
                            {tx("Aprobar")}
                          </Button>
                        </View>
                        <View className="min-w-[45%] flex-1">
                          <Button
                            size="sm"
                            variant="danger"
                            fullWidth
                            onPress={() => {
                              setMotivoRechazo("");
                              setErrorMotivo("");
                              setRechazando(reservation);
                            }}
                          >
                            {tx("Rechazar")}
                          </Button>
                        </View>
                      </>
                    )}
                    <View className="min-w-[45%] flex-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        fullWidth
                        onPress={() => setDetail(reservation)}
                      >
                        {tx("Detalle")}
                      </Button>
                    </View>
                    <View className="min-w-[45%] flex-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        fullWidth
                        onPress={() => setMasDe(reservation)}
                      >
                        {tx("Más…")}
                      </Button>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>

      <Modal
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        title={tx("Nueva Reserva")}
      >
        <View className="gap-4">
          <Select
            label={tx("¿Para qué departamento es la reserva? *")}
            value={department}
            options={codigosDe()}
            onChange={(value) => {
              setDepartment(String(value));
              setFaltaDepartamento(false);
            }}
            placeholder={tx("Elige el departamento")}
            error={faltaDepartamento ? tx("Elige el departamento") : undefined}
          />
          <Button
            fullWidth
            onPress={() => {
              if (!department) {
                setFaltaDepartamento(true);
                return;
              }
              setCreateOpen(false);
              onCreate(department);
            }}
          >
            {tx("Continuar")}
          </Button>
        </View>
      </Modal>
      <Modal
        visible={!!editing}
        onClose={() => {
          setEditing(null);
          setFormError("");
        }}
        title={tx("Editar Reserva")}
      >
        <View className="gap-4">
          <ReservaDeQuien
            solicitante={editing?.solicitante}
            depto={editing?.depto}
          />
          {/*
            Fecha y horas en linea: este formulario ya vive dentro de un modal.
            Antes habia tres `PickerField` que encendian un `DateTimePicker`,
            **que en web devuelve `null`**: la administracion no podia editar ni
            la fecha ni las horas de una reserva.
          */}
          <Controller
            control={control}
            name="fecha"
            render={({ field, fieldState }) => (
              <CampoFecha
                enLinea
                label={tx("Fecha *")}
                value={field.value ?? ""}
                onChange={field.onChange}
                placeholder={tx("Seleccionar fecha")}
                error={fieldState.error?.message}
              />
            )}
          />
          <View className="flex-row gap-2.5">
            <Controller
              control={control}
              name="horaInicio"
              render={({ field }) => (
                <View className="flex-1">
                  <CampoHora
                    enLinea
                    label={tx("Hora inicio *")}
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    placeholder={tx("Seleccionar hora")}
                  />
                </View>
              )}
            />
            <Controller
              control={control}
              name="horaFin"
              render={({ field }) => (
                <View className="flex-1">
                  <CampoHora
                    enLinea
                    label={tx("Hora fin *")}
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    /* No deja elegir un fin anterior al inicio. */
                    minima={watch("horaInicio") || undefined}
                    placeholder={tx("Seleccionar hora")}
                  />
                </View>
              )}
            />
          </View>
          <Controller
            control={control}
            name="comentarios"
            render={({ field, fieldState }) => (
              <Input
                label={tx("Observaciones (opcional)")}
                value={field.value}
                onChangeText={field.onChange}
                placeholder={tx("Opcional")}
                multiline
                rows={3}
              error={fieldState.error?.message}
              />
            )}
          />
          {Boolean(formError) && (
            <Text className="text-center text-sm text-red-600">
              {formError}
            </Text>
          )}
          <Button
            fullWidth
            loading={guardando}
            onPress={() => void handleSubmit(saveEdit)()}
          >
            {tx("Guardar Cambios")}
          </Button>
        </View>
      </Modal>
      <Modal
        visible={!!detail}
        onClose={() => setDetail(null)}
        title={tx("Detalle de Reserva")}
      >
        {detail && (
          <View className="gap-3">
            <InfoRow label={tx("N° Reserva")} value={detail.reservaNum} />
            <InfoRow label="Residente" value={detail.solicitante ?? "—"} />
            <InfoRow label={tx("Apartamento")} value={detail.depto} />
            <InfoRow label={tx("Fecha")} value={formatFecha(detail.fechaISO)} />
            <InfoRow
              label={tx("Horario")}
              value={
                detail.horaInicio
                  ? `${detail.horaInicio} - ${detail.horaFin}`
                  : ""
              }
            />
            <View className="flex-row items-center justify-between gap-4">
              <Text className="text-sm text-gray-500">{tx("Estado")}</Text>
              <Text
                className="rounded-full px-2.5 py-1 text-xs font-semibold"
                style={
                  ESTADO_STYLES[detail.estadoVista] || ESTADO_STYLES.Disponible
                }
              >
                {detail.estadoVista}
              </Text>
            </View>
            {Boolean(detail.comentarios) && (
              <View>
                <Text className="mb-1 text-sm text-gray-500">
                  {tx("Observaciones")}
                </Text>
                <Text className="text-sm leading-5 text-gray-900">
                  {detail.comentarios}
                </Text>
              </View>
            )}
            <ReglamentoAceptado
              aceptadoEn={detail.reglamentoAceptadoEn}
              texto={detail.reglamentoAceptado}
            />
            {/*
              El comprobante de pago, que es lo que el KT (flujo 4.4) manda
              mirar antes de aprobar: «el Administrador revisa el comprobante y
              aprueba manualmente — no hay verificacion automatica contra el
              banco».

              `subirComprobante` y las dos politicas del bucket estaban hechas
              desde hacia dias y no las llamaba ninguna pantalla, asi que la
              aprobacion se hacia a ciegas.
            */}
            <View>
              {/* No siempre es un comprobante de pago (18/11/2026). */}
              <Text className="mb-1 text-sm text-gray-500">
                {tx("Documento adjunto")}
              </Text>
              {detail.comprobante ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onPress={() => void verComprobante(detail.comprobante!)}
                >
                  {tx("Ver documento adjunto")}
                </Button>
              ) : (
                <Text className="text-sm leading-5 text-gray-500">
                  {tx("Todavía no lo envió. El pago se hace fuera de la aplicación y se aprueba a mano.")}
                </Text>
              )}
            </View>
            {detail.uuid ? <BitacoraDeReserva reservaId={detail.uuid} /> : null}
          </View>
        )}
      </Modal>
      <BottomSheet visible={Boolean(masDe)} onClose={() => setMasDe(null)}>
        <BottomSheetOption
          label={tx("Editar")}
          onPress={() => {
            const r = masDe;
            setMasDe(null);
            if (r) startEdit(r);
          }}
        />
        <BottomSheetOption
          label={tx("Cancelar la reserva")}
          onPress={() => {
            const r = masDe;
            setMasDe(null);
            if (r) setCanceling(r);
          }}
        />
        <BottomSheetOption
          label={tx("Eliminar")}
          variant="danger"
          onPress={() => {
            const r = masDe;
            setMasDe(null);
            if (r) setDeleting(r);
          }}
        />
      </BottomSheet>
      <Modal
        visible={!!canceling}
        onClose={() => setCanceling(null)}
        title={tx("Cancelar Reserva")}
      >
        <View className="gap-4">
          <Text className="text-center text-base leading-6 text-gray-900">
            {tx("¿Deseas cancelar esta reserva?")}
          </Text>
          {canceling && (
            <View className="gap-1 rounded-xl bg-gray-100 p-3">
              <Text className="text-sm text-gray-900">
                <Text className="font-bold">{tx("Residente:")}</Text>{" "}
                {canceling.solicitante || canceling.depto}
              </Text>
              <Text className="text-sm text-gray-900">
                <Text className="font-bold">{tx("Fecha:")}</Text>{" "}
                {formatFecha(canceling.fechaISO)}
              </Text>
              <Text className="text-sm text-gray-900">
                <Text className="font-bold">{tx("Horario:")}</Text>{" "}
                {canceling.horaInicio} - {canceling.horaFin}
              </Text>
            </View>
          )}
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                variant="secondary"
                fullWidth
                onPress={() => setCanceling(null)}
              >
                {tx("Volver")}
              </Button>
            </View>
            <View className="flex-1">
              <Button
                variant="danger"
                fullWidth
                loading={Boolean(canceling) && resolviendo === canceling?.uuid}
                onPress={() => {
                  if (!canceling) return;
                  void updateEstado(canceling.uuid ?? "", "Cancelada").then(
                    (ok) => ok && setCanceling(null),
                  );
                }}
              >
                {tx("Cancelar Reserva")}
              </Button>
            </View>
          </View>
        </View>
      </Modal>
      {/*
        «Rechazar» era un toque, sin confirmar y sin motivo: la reserva
        desaparecía de la lista del vecino y nadie le decía por qué
        (13/10/2026). La columna del motivo existía y nadie la escribía.
      */}
      <Modal
        visible={!!rechazando}
        onClose={() => setRechazando(null)}
        title={tx("Rechazar reserva")}
      >
        <View className="gap-4">
          <Text className="text-sm leading-5 text-gray-700">
            {tx("Dile al vecino por qué no se puede. Lo verá en «Mis reservas».")}
          </Text>
          <Input
            label={tx("Motivo *")}
            value={motivoRechazo}
            onChangeText={(texto) => {
              setMotivoRechazo(texto);
              setErrorMotivo("");
            }}
            placeholder={tx("Ej.: ese día la zona está en mantenimiento")}
            multiline
            showEditIcon={false}
            error={errorMotivo || undefined}
          />
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                variant="secondary"
                fullWidth
                onPress={() => setRechazando(null)}
              >
                {tx("Volver")}
              </Button>
            </View>
            <View className="flex-1">
              <Button
                variant="danger"
                fullWidth
                loading={Boolean(rechazando) && resolviendo === rechazando?.uuid}
                onPress={() => {
                  const motivo = motivoRechazo.trim();
                  if (!motivo) {
                    setErrorMotivo(tx("Escribe el motivo del rechazo."));
                    return;
                  }
                  if (!rechazando) return;
                  void updateEstado(rechazando.uuid ?? "", "Rechazado", motivo).then(
                    (ok) => ok && setRechazando(null),
                  );
                }}
              >
                {tx("Rechazar")}
              </Button>
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        visible={!!deleting}
        onClose={() => setDeleting(null)}
        title={tx("Eliminar Reserva")}
      >
        <View className="gap-4">
          <Text className="text-center text-base leading-6 text-gray-900">
            {tx("¿Deseas eliminar permanentemente esta reserva?")}
          </Text>
          <Text className="text-center text-sm text-gray-500">
            {tx("Esta acción no puede deshacerse.")}
          </Text>
          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                variant="secondary"
                fullWidth
                onPress={() => setDeleting(null)}
              >
                {tx("Cancelar")}
              </Button>
            </View>
            <View className="flex-1">
              <Button
                variant="danger"
                fullWidth
                loading={Boolean(deleting) && eliminando === deleting?.uuid}
                onPress={() => {
                  if (!deleting) return;
                  void deleteReserva(deleting.uuid ?? "").then(
                    (ok) => ok && setDeleting(null),
                  );
                }}
              >
                {tx("Eliminar")}
              </Button>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
