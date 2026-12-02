import { tx } from "@/shared/idioma";
import React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, CampoFecha, EtiquetaDelCampo, Modal, Select, Toggle } from "@/shared/components";
import { Text, View } from "react-native";
import type { Guardia, TurnoOverride } from "@/shared/types";
import { recurringScheduleSchema, turnoOverrideSchema } from "../../schemas";
import {
  emptyOverride,
  HORAS_DEL_DIA,
  weekDays,
  type RecurringScheduleFormValues,
} from "../../types";
import { ahora, formatRangoHoras } from "@/shared/utils";

type Props = {
  guardia: Guardia | null;
  onClose: () => void;
  /*
    Las tres esperan a la base y devuelven `false` si falló (13/11/2026):
    sin eso, dos toques rápidos mandaban dos horarios que se pisaban, y un
    fallo dejaba el formulario vacío como si se hubiera guardado.
  */
  onUpdate: (guardia: Guardia) => Promise<boolean>;
  /** El ajuste de un día concreto. Va aparte: se guarda en su propia tabla. */
  onOverride: (guardia: Guardia, ajuste: TurnoOverride) => Promise<boolean>;
  /** Quita un ajuste que ya estaba guardado. */
  onQuitarOverride: (uuid: string) => Promise<boolean>;
};

export function GuardiaTurnosModal({
  guardia,
  onClose,
  onUpdate,
  onOverride,
  onQuitarOverride,
}: Props) {
  const [recurring, setRecurring] = React.useState(false);
  const [recurrenceDays, setRecurrenceDays] = React.useState<string[]>([]);
  const [overrideOpen, setOverrideOpen] = React.useState(false);
  const [aviso, setAviso] = React.useState("");
  /*
    El turno que se está editando, con sus horas de ahora ya puestas
    (09/11/2026, el cliente: «no me aparece con la hora en la que están, y al
    editar no me permite modificar sino solo quitar; debería permitir
    gestionar y modificar el horario individualmente»).
  */
  const [editando, setEditando] = React.useState<{
    indice: number;
    horaInicio: string;
    horaFin: string;
  } | null>(null);
  const [avisoEdicion, setAvisoEdicion] = React.useState("");
  /** Qué se está guardando: solo gira ese botón y los demás esperan. */
  const [enCurso, setEnCurso] = React.useState<string | null>(null);
  const hacer = async (clave: string, accion: () => Promise<boolean>) => {
    if (enCurso) return false;
    setEnCurso(clave);
    try {
      return await accion();
    } finally {
      setEnCurso(null);
    }
  };
  const recurringForm = useForm<RecurringScheduleFormValues>({
    resolver: zodResolver(recurringScheduleSchema),
    defaultValues: { horaInicio: "", horaFin: "", tipoRotacion: "" },
  });
  const overrideForm = useForm<TurnoOverride>({
    resolver: zodResolver(turnoOverrideSchema),
    defaultValues: emptyOverride,
  });
  const recurrenceStart = recurringForm.watch("horaInicio");
  const recurrenceEnd = recurringForm.watch("horaFin");

  /*
    Al cambiar de guardia el modal se queda montado, asi que hay que vaciarlo a
    mano. Se toman los `reset` sueltos y no los formularios enteros:
    react-hook-form garantiza que esas funciones son las mismas entre renders
    y los objetos que las llevan no, asi que depender del formulario completo
    vaciaria el modal en cada render.
  */
  const { reset: reiniciarRecurrente } = recurringForm;
  const { reset: reiniciarAjuste } = overrideForm;

  React.useEffect(() => {
    setRecurring(false);
    setRecurrenceDays([]);
    setOverrideOpen(false);
    setAviso("");
    setEditando(null);
    setAvisoEdicion("");
    reiniciarRecurrente();
    reiniciarAjuste(emptyOverride);
  }, [guardia?.id, reiniciarRecurrente, reiniciarAjuste]);

  const addRecurringSchedule = async (values: RecurringScheduleFormValues) => {
    if (!guardia || !recurrenceDays.length || !values.horaInicio) return;
    /*
      Llevaba `hora: values.horaInicio` --solo la de entrada-- aunque el
      formulario recoge las dos, asi que la hora de salida del turno se perdia
      antes de llegar a ningun sitio.
    */
    const nextTurns = recurrenceDays.map((dia) => ({
      dia,
      horaInicio: values.horaInicio,
      horaFin: values.horaFin,
    }));
    /*
      Un día y hora que ya tiene no se añade otra vez. La base tampoco lo
      admite, y antes de que el guardado fuera una sola transacción eso dejaba
      al guardia sin ningún turno.
    */
    const repetido = nextTurns.find((nuevo) =>
      guardia.turnos.some(
        (t) => t.dia === nuevo.dia && t.horaInicio === nuevo.horaInicio,
      ),
    );
    if (repetido) {
      setAviso(
        tx`Ya tiene un turno el ${repetido.dia} a las ${repetido.horaInicio}.`,
      );
      return;
    }
    setAviso("");
    const ok = await hacer("recurrente", () =>
      onUpdate({
        ...guardia,
        turnos: [...guardia.turnos, ...nextTurns],
      }),
    );
    if (!ok) return;
    setRecurring(false);
    setRecurrenceDays([]);
    recurringForm.reset();
  };

  /** Guarda el turno editado: mismo día, horas nuevas. */
  const guardarEdicion = async () => {
    if (!guardia || !editando) return;
    const { indice, horaInicio, horaFin } = editando;
    if (!horaInicio || !horaFin) {
      setAvisoEdicion(tx("Elige la hora de inicio y la de fin."));
      return;
    }
    if (horaInicio === horaFin) {
      setAvisoEdicion(tx("La hora de fin tiene que ser distinta de la de inicio."));
      return;
    }
    const dia = guardia.turnos[indice]?.dia;
    const choca = guardia.turnos.some(
      (t, i) => i !== indice && t.dia === dia && t.horaInicio === horaInicio,
    );
    if (choca) {
      setAvisoEdicion(tx`Ya tiene otro turno el ${dia} a las ${horaInicio}.`);
      return;
    }
    setAvisoEdicion("");
    const ok = await hacer("edicion", () =>
      onUpdate({
        ...guardia,
        turnos: guardia.turnos.map((t, i) => (i === indice ? { ...t, horaInicio, horaFin } : t)),
      }),
    );
    if (ok) setEditando(null);
  };

  const quitarTurno = (indice: number) => {
    if (!guardia) return;
    void hacer(`quitar-${indice}`, () =>
      onUpdate({
        ...guardia,
        turnos: guardia.turnos.filter((_, i) => i !== indice),
      }),
    );
  };

  /*
    El ajuste se metía en el objeto del guardia y quien lo recibía solo
    guardaba permisos, rotación y turnos: «Guardar modificación» cerraba la
    ventana y no existía (13/10/2026). Ahora sale por su propio camino.
  */
  const saveOverride = async (data: TurnoOverride) => {
    if (!guardia) return;
    if (!(await hacer("puntual", () => onOverride(guardia, data)))) return;
    overrideForm.reset(emptyOverride);
    setOverrideOpen(false);
  };

  return (
    <>
      <Modal
        visible={!!guardia}
        onClose={onClose}
        title={tx`Turnos: ${guardia?.nombre || ""}`}
      >
        <View className="gap-4">
          <View className="rounded-2xl bg-gray-50 p-3 gap-2">
            <Text className="text-sm font-semibold text-gray-900">
              {tx("Turnos actuales")}
            </Text>
            {guardia?.turnos.length === 0 && (
              <Text className="text-sm text-gray-500">{tx("Todavía no tiene.")}</Text>
            )}
            {guardia?.turnos.map((turno, index) =>
              editando?.indice === index ? (
                <View
                  key={turno.uuid ?? `${turno.dia}-${turno.horaInicio}`}
                  className="gap-2 rounded-xl border border-gray-200 bg-white p-2"
                >
                  <Text className="text-sm font-semibold text-gray-900">{turno.dia}</Text>
                  <View className="flex-row gap-2">
                    <View className="flex-1">
                      <Select
                        label={tx("Hora inicio *")}
                        value={editando.horaInicio}
                        options={HORAS_DEL_DIA}
                        onChange={(valor) => setEditando({ ...editando, horaInicio: String(valor) })}
                      />
                    </View>
                    <View className="flex-1">
                      <Select
                        label={tx("Hora fin *")}
                        value={editando.horaFin}
                        options={HORAS_DEL_DIA}
                        onChange={(valor) => setEditando({ ...editando, horaFin: String(valor) })}
                      />
                    </View>
                  </View>
                  {avisoEdicion ? (
                    <Text className="text-xs text-red-600">{avisoEdicion}</Text>
                  ) : null}
                  <View className="flex-row gap-2">
                    <View className="flex-1">
                      <Button
                        size="sm"
                        fullWidth
                        loading={enCurso === "edicion"}
                        disabled={Boolean(enCurso)}
                        onPress={() => void guardarEdicion()}
                      >
                        {tx("Guardar")}
                      </Button>
                    </View>
                    <View className="flex-1">
                      <Button
                        size="sm"
                        variant="secondary"
                        fullWidth
                        onPress={() => {
                          setEditando(null);
                          setAvisoEdicion("");
                        }}
                      >
                        {tx("Cancelar")}
                      </Button>
                    </View>
                  </View>
                </View>
              ) : (
                <View
                  key={turno.uuid ?? `${turno.dia}-${turno.horaInicio}`}
                  className="flex-row items-center justify-between border-b border-gray-200 py-1"
                >
                  <Text className="flex-1 text-sm text-gray-700">
                    {turno.dia} ·{" "}
                    {formatRangoHoras(turno.horaInicio, turno.horaFin)}
                  </Text>
                  <Button
                    size="sm"
                    variant="ghost"
                    onPress={() => {
                      setAvisoEdicion("");
                      setEditando({
                        indice: index,
                        // Las horas que tiene, en el formato de las opciones (08:00).
                        horaInicio: turno.horaInicio.slice(0, 5),
                        horaFin: (turno.horaFin ?? "").slice(0, 5),
                      });
                    }}
                  >
                    <Text>{tx("Editar")}</Text>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    loading={enCurso === `quitar-${index}`}
                    disabled={Boolean(enCurso)}
                    onPress={() => quitarTurno(index)}
                  >
                    <Text>{tx("Quitar")}</Text>
                  </Button>
                </View>
              ),
            )}
          </View>
          {Boolean(guardia?.overrides?.length) && (
            <View className="rounded-2xl bg-gray-50 p-3 gap-2">
              <Text className="text-sm font-semibold text-gray-900">
                {tx("Ajustes de días concretos")}
              </Text>
              {guardia?.overrides?.map((ajuste) => (
                <View
                  key={ajuste.uuid ?? ajuste.fecha}
                  className="flex-row items-center justify-between border-b border-gray-200 py-1"
                >
                  <Text className="text-sm text-gray-700">
                    {ajuste.fecha} ·{" "}
                    {ajuste.horaInicio
                      ? formatRangoHoras(ajuste.horaInicio, ajuste.horaFin)
                      : tx("No trabaja")}
                  </Text>
                  {ajuste.uuid ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={enCurso === `ajuste-${ajuste.uuid}`}
                      disabled={Boolean(enCurso)}
                      onPress={() =>
                        void hacer(`ajuste-${ajuste.uuid}`, () =>
                          onQuitarOverride(ajuste.uuid ?? ""),
                        )
                      }
                    >
                      <Text>{tx("Quitar")}</Text>
                    </Button>
                  ) : null}
                </View>
              ))}
            </View>
          )}
          <View className="flex-row items-center justify-between">
            <Text className="shrink text-sm text-gray-700">
              {tx("Configurar horario recurrente")}
            </Text>
            <Toggle value={recurring} onChange={setRecurring} />
          </View>
          {recurring && (
            <View className="rounded-2xl bg-gray-50 p-3 gap-3">
              <EtiquetaDelCampo label={tx("Días de la semana *")} />
              <View className="flex-row flex-wrap gap-2">
                {weekDays.map((day) => (
                  <Button
                    key={day}
                    size="sm"
                    variant={
                      recurrenceDays.includes(day) ? "primary" : "secondary"
                    }
                    onPress={() =>
                      setRecurrenceDays((current) =>
                        current.includes(day)
                          ? current.filter((item) => item !== day)
                          : [...current, day],
                      )
                    }
                  >
                    {day.slice(0, 3)}
                  </Button>
                ))}
              </View>
              <Select
                label={tx("Hora inicio *")}
                placeholder={tx("Inicio")}
                value={recurrenceStart}
                options={HORAS_DEL_DIA}
                onChange={(value) => recurringForm.setValue("horaInicio", String(value), { shouldValidate: recurringForm.formState.isSubmitted })}
                error={recurringForm.formState.errors.horaInicio?.message}
              />
              <Select
                label={tx("Hora fin *")}
                placeholder={tx("Fin")}
                value={recurrenceEnd}
                options={HORAS_DEL_DIA}
                onChange={(value) => recurringForm.setValue("horaFin", String(value), { shouldValidate: recurringForm.formState.isSubmitted })}
                error={recurringForm.formState.errors.horaFin?.message}
              />
              {aviso ? <Text className="text-xs text-red-600">{aviso}</Text> : null}
              <Button
                fullWidth
                loading={enCurso === "recurrente"}
                disabled={Boolean(enCurso)}
                onPress={() => {
                  if (!recurrenceDays.length) {
                    setAviso(tx("Elige al menos un día."));
                    return;
                  }
                  void recurringForm.handleSubmit(addRecurringSchedule)();
                }}
              >
                {tx("Guardar horario recurrente")}
              </Button>
            </View>
          )}
          {/*
            «Programar rotación de turnos» se quitó (hueco 13, 28/10/2026): se
            guardaba y no generaba ningún turno. El horario recurrente y los
            ajustes de días concretos cubren lo mismo, y de verdad.
          */}
          <Button
            variant="secondary"
            fullWidth
            onPress={() => setOverrideOpen(true)}
          >
            {tx("Modificar turno puntual")}
          </Button>
          <Button variant="ghost" fullWidth onPress={onClose}>
            {tx("Cerrar")}
          </Button>
        </View>
      </Modal>
      <Modal
        visible={overrideOpen}
        onClose={() => setOverrideOpen(false)}
        title={tx("Modificar turno puntual")}
      >
        <View className="gap-4">
          <Text className="text-sm text-center text-gray-500">
            {tx("Cambia el horario de un día concreto. Sin horas, ese día no trabaja.")}
          </Text>
          <CampoFecha
            label={tx("Fecha *")}
            enLinea
            error={overrideForm.formState.errors.fecha?.message}
            minima={ahora()}
            value={overrideForm.watch("fecha")}
            onChange={(iso) =>
              overrideForm.setValue("fecha", iso, { shouldValidate: true })
            }
          />
          <View className="flex-row gap-2">
            <View className="flex-1">
              <Select
                label={tx("Hora inicio (opcional)")}
                placeholder={tx("No trabaja")}
                value={overrideForm.watch("horaInicio")}
                options={HORAS_DEL_DIA}
                onChange={(valor) =>
                  overrideForm.setValue("horaInicio", String(valor))
                }
              />
            </View>
            <View className="flex-1">
              <Select
                label={tx("Hora fin (opcional)")}
                placeholder={tx("No trabaja")}
                value={overrideForm.watch("horaFin")}
                options={HORAS_DEL_DIA}
                onChange={(valor) =>
                  overrideForm.setValue("horaFin", String(valor))
                }
              />
            </View>
          </View>
          {overrideForm.formState.errors.horaFin?.message ? (
            <Text className="text-xs text-red-600">
              {overrideForm.formState.errors.horaFin.message}
            </Text>
          ) : null}
          <Button
            fullWidth
            loading={enCurso === "puntual"}
            disabled={Boolean(enCurso)}
            onPress={() => void overrideForm.handleSubmit(saveOverride)()}
          >
            {tx("Guardar modificación")}
          </Button>
        </View>
      </Modal>
    </>
  );
}
