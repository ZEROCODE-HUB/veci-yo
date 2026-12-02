import { tx } from "@/shared/idioma";
import { theme } from "@/config";
import { elegirDocumento } from "@/shared/services/elegir-archivo";
import React from "react";
import { Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  Controller,
  type Control,
  type FieldPath,
} from "react-hook-form";
import { ahora, formatAmount } from "@/shared/utils";
import { Button, Cargando, Checkbox, Input, Modal, SegunLaCarga, Select } from "@/shared/components";
import { useParametrosDeLaBase } from "@/shared/hooks";
import { useCamposApilados } from "@/shared/layouts";
import type { ZonaComun } from "@/shared/types";
import type { ReservaZonaFormData } from "../schemas/reserva.schema";
import { useZonaReservaForm, type ReservaHecha } from "../hooks";
import { ZonaBanner } from "./ZonaBanner";
import { DocumentoDelReglamento } from "./DocumentoDelReglamento";
import { diaEnLetra } from "../services/tiraDeDias";
import { textoDelPlazo } from "../helpers/textoDelPlazo";

interface Props {
  zona: ZonaComun;
  rol: string | null;
  initialHour?: string;
  initialDate?: string;
  initialDepartment?: string;
  initialComments?: string;
  /** Lo que se enseña en la tarjeta de la reserva (18/11/2026). */
  onSuccess: (result: ReservaHecha) => void;
}

/*
  El formulario arma sus horas, su duración y sus puestos con los parámetros
  del edificio (cuando la zona no los tiene). Hasta que llegan no se monta:
  la hora que viene de la grilla se elige al montarlo y, sin las franjas,
  quedaría en blanco.
*/
export function ZonaReservaForm(props: Props) {
  const { listo } = useParametrosDeLaBase();
  if (!listo) return <Cargando variante="enLinea" texto={tx("el formulario")} />;
  return <FormularioDeReserva {...props} />;
}

function FormularioDeReserva({
  zona,
  rol,
  initialHour,
  initialDate,
  initialDepartment,
  initialComments,
  onSuccess,
}: Props) {
  const apilados = useCamposApilados();
  const {
    control,
    submit,
    creandoReserva,
    queHace,
    errors,
    falta,
    numbers,
    estadoPuestos,
    cantidadPersonas,
    participantTypes,
    hora,
    asistentes,
    pideNumero,
    genteDeMiEstancia,
    opcionesDuracion,
    duracion,
    elegirDuracion,
    horaConDuracion,
    pideComprobante,
    guardiaNoPuede,
    esGuardia,
    comprobante,
    elegirComprobante,
    plazoAdjuntoMinutos,
    form,
    nombresDeMiVivienda,
    sumarAsistente,
  } = useZonaReservaForm({
    zona,
    rol,
    initialHour,
    initialDate,
    initialDepartment,
    initialComments,
    onSuccess,
  });
  // Estos dos campos se decidian con una lista de ids literales
  // (["bbq","coworking","tenis","lavanderia"]). Con las zonas en la base el id
  // es un uuid, asi que la lista no acertaba nunca: se decide por como esta
  // configurada la zona.
  const zonaConfig = zona as typeof zona & {
    cuposSimultaneos?: number;
    capacidadMaxima?: number;
    costoReserva?: number;
    costoLimpieza?: number;
    reglas?: string;
    reglamentoArchivo?: string | null;
    reglamentoArchivoNombre?: string | null;
    requiereAprobacion?: boolean;
    condicionesAprobacion?: string;
    montoGarantia?: number;
    moneda?: string | null;
  };
  const fields = {
    // El numero de puesto solo tiene sentido si hay mas de uno que elegir.
    numero: pideNumero,
    // Y los acompañantes, solo si la zona admite mas de una persona. Ojo:
    // `capacidad_maxima` es ambigua en el modelo -- en la lavanderia parece
    // contar maquinas y no personas --, asi que este criterio conviene
    // revisarlo con el cliente.
    personas: (zonaConfig.capacidadMaxima ?? 0) > 1,
  };

  const moneda = zonaConfig.moneda ?? "";
  /*
    Estas etiquetas decian otra cosa que la pantalla donde se escriben.

    La administracion rellena «Monto de garantía», «Costo de limpieza» y
    «Costo de reserva». Aqui se leia «Costo: 30.000 COP **por persona**»,
    que no es lo que nadie escribio: `costo_reserva` es lo que cuesta la
    reserva, y el esquema no dice nada de personas. Marcela pone 30.000
    pensando en la piscina y Tomas entiende 30.000 por cabeza; con cuatro, la
    diferencia es cuatro veces el precio.

    Y «Costo de limpieza» se configuraba y **no se enseñaba a quien reserva**,
    que es justo quien lo paga.
  */
  const importes = [
    zonaConfig.costoReserva
      ? tx`Costo de reserva: ${formatAmount(zonaConfig.costoReserva)} ${moneda}`
      : null,
    zonaConfig.costoLimpieza
      ? tx`Costo de limpieza: ${formatAmount(zonaConfig.costoLimpieza)} ${moneda}`
      : null,
    zonaConfig.montoGarantia
      ? tx`Monto de garantía: ${formatAmount(zonaConfig.montoGarantia)} ${moneda}`
      : null,
  ].filter((texto): texto is string => !!texto);

  const { setValue } = form;
  const [reglamentoAbierto, setReglamentoAbierto] = React.useState(false);
  /** Se abrió desde «Reservar»: lleva «Aceptar» y «Rechazar» (18/11/2026). */
  const [paraReservar, setParaReservar] = React.useState(false);

  const handleSubmit = () => {
    // La portería marca la casilla por el vecino; a los demás se les abre el reglamento.
    if (!esGuardia) {
      setParaReservar(true);
      setReglamentoAbierto(true);
      return;
    }
    submit();
  };

  return (
    <View className="p-4 gap-3.5">
      <ZonaBanner zona={zona} />
      {/*
        La hora y el dia se eligieron en la grilla, que es la unica puerta a
        este formulario. Se enseñan; no se vuelven a preguntar.

        Aqui habia dos desplegables. El de la hora repetia la pregunta que
        acababa de contestarse en la pantalla anterior. El de «Duración» era
        peor: **no se usaba al guardar**. La hora de fin sale del texto de la
        franja --«07:30 - 08:30»--, asi que elegir «2 horas» no cambiaba nada.
        Reservar menos de la franja no es algo que la app sepa hacer hoy; si
        se quiere, es trabajo nuevo y no un desplegable.
      */}
      <Controller
        control={control}
        name="fecha"
        render={({ field: { value } }) => (
          <View
            className="rounded-xl px-3 py-2.5 gap-1"
            style={{
              backgroundColor: theme.colors.bgMuted,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <View className="flex-row items-center gap-2">
              <Ionicons
                name="calendar-outline"
                size={16}
                color={theme.colors.textSecondary}
              />
              <Text className="text-sm text-gray-900">
                {diaEnLetra(value instanceof Date ? value : ahora())}
              </Text>
            </View>
            <View className="flex-row items-center gap-2">
              <Ionicons
                name="time-outline"
                size={16}
                color={theme.colors.textSecondary}
              />
              <Text className="text-sm font-semibold text-gray-900">
                {horaConDuracion || hora || tx("Sin hora")}
              </Text>
            </View>
          </View>
        )}
      />
      {guardiaNoPuede ? (
        <View className="rounded-xl px-3 py-2.5" style={{ backgroundColor: theme.colors.warningLight }}>
          <Text className="text-sm text-amber-800">
            {tx("Esta zona es de pago: la portería no puede reservarla. La reserva la hace la vivienda o la administración.")}
          </Text>
        </View>
      ) : null}
      {/* Cuánto tiempo (pedido del cliente, 29/10/2026). */}
      {opcionesDuracion.length > 1 ? (
        <Select
          label={tx("¿Cuánto tiempo? *")}
          value={duracion}
          options={opcionesDuracion}
          onChange={(valor) => elegirDuracion(Number(valor))}
        />
      ) : null}
      {fields.numero && (
        // Sin la ocupación del día no se sabe qué puesto queda libre.
        <SegunLaCarga estado={estadoPuestos} texto={tx("los puestos libres")} forma="lineas" cuantos={1} enLinea>
          <SelectField
            control={control}
            name="numero"
            label={tx`Elige el N° de ${zona.nombre}`}
            options={numbers}
          />
        </SegunLaCarga>
      )}

      {fields.personas && (
        <SelectField
          control={control}
          name="peopleCount"
          /*
            La lista empieza por «Solo yo». Antes iba de «1 persona» en
            adelante y no habia forma de decir «ninguna»: ir solo era dejarlo
            en blanco. La etiqueta llego a explicarlo entre parentesis, que es
            la señal de que faltaba una opcion, no una aclaracion.
          */
          label={tx("¿Cuántas personas van contigo?")}
          options={cantidadPersonas}
        />
      )}
      {/*
        Quienes viven contigo, para sumarlos con un toque (18/11/2026). Los
        demás («Otro») se escriben a mano abajo.
      */}
      {fields.personas && nombresDeMiVivienda.length > 0 ? (
        <View className="gap-1.5">
          <Text className="text-sm text-gray-500">{tx("Suma a quien vive contigo")}</Text>
          <View className="flex-row flex-wrap gap-2">
            {nombresDeMiVivienda.map((nombre) => {
              const puesto = asistentes.some((a) => a.nombre === nombre);
              return (
                <Pressable
                  key={nombre}
                  onPress={() => sumarAsistente(nombre)}
                  disabled={puesto}
                  accessibilityRole="button"
                  accessibilityLabel={puesto ? tx`${nombre}, ya va` : tx`Sumar a ${nombre}`}
                  aria-disabled={puesto}
                  className="rounded-full px-3 py-1.5"
                  style={{
                    borderWidth: 1,
                    borderColor: puesto ? theme.colors.success : theme.colors.border,
                    backgroundColor: puesto ? theme.colors.successSoft : theme.colors.bgCard,
                  }}
                >
                  <Text className="text-xs text-gray-800">{puesto ? `✓ ${nombre}` : `+ ${nombre}`}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}
      {asistentes.length > 0 && (
        <View className="gap-2">
          <Text className="text-sm text-gray-500">
            {tx("Nombres de los asistentes (opcional - puedes agregarlos ahora o después editando la reserva)")}
          </Text>
          {asistentes.map((_, index) => (
            <View
              key={index}
              className="gap-2"
              style={
                apilados
                  ? undefined
                  : { flexDirection: "row", alignItems: "flex-end" }
              }
            >
              <View style={apilados ? undefined : { flex: 1 }}>
                <Controller
                  control={control}
                  name={`asistentes.${index}.nombre`}
                  render={({ field: { value, onChange }, fieldState }) =>
                    /*
                      Un huésped elige entre la gente de su estancia: no puede
                      meter a alguien de fuera (hueco 42, 27/10/2026).
                    */
                    genteDeMiEstancia ? (
                      <Select
                        value={value}
                        options={genteDeMiEstancia}
                        onChange={(nombre) => onChange(String(nombre))}
                        placeholder={tx`Asistente ${index + 1}: elige de tu reserva`}
                        error={fieldState.error?.message}
                      />
                    ) : (
                      <Input
                        soloLetras
                        value={value}
                        onChangeText={onChange}
                        placeholder={tx`Nombre del asistente ${index + 1}${index === 0 ? ` ${tx("(Titular)")}` : ""}`}
                        error={fieldState.error?.message}
                      />
                    )
                  }
                />
              </View>
              {/* En 320 el nombre se quedaba en 130 px: ahí van uno bajo el otro. */}
              {genteDeMiEstancia ? null : (
              <View style={apilados ? undefined : { width: 150 }}>
                <Controller
                  control={control}
                  name={`asistentes.${index}.tipoParticipante`}
                  render={({ field: { value, onChange } }) => (
                    <Select
                      value={value}
                      options={[...participantTypes]}
                      onChange={onChange}
                    />
                  )}
                />
              </View>
              )}
            </View>
          ))}
        </View>
      )}
      <Controller
        control={control}
        name="comments"
        render={({ field: { value, onChange }, fieldState }) => (
          <Input
            label={esGuardia ? tx("Anotaciones (opcional)") : tx("Comentarios u observaciones (opcional)")}
            value={value || ""}
            onChangeText={onChange}
            placeholder={tx("Escribe aquí tus comentarios…")}
            multiline
            rows={3}
          error={fieldState.error?.message}
          />
        )}
      />
      {/* Una zona gratuita no muestra importes en lugar de mostrar cero. */}
      {importes.length > 0 && (
        <View className="gap-2">
          <View className="flex-row flex-wrap gap-2">
            {importes.map((texto) => (
              <Text
                key={texto}
                className="rounded-full px-3.5 py-2 text-sm text-gray-500 border border-gray-200"
              >
                {texto}
              </Text>
            ))}
          </View>
          {/*
            Como se paga. Habia tres cifras sueltas y ni una palabra de que
            hacer con ellas: el cliente lo pregunto tal cual --«¿como hace el
            huesped para pagar eso?»-- y la respuesta era que no podia (R-27).

            Lo dice el KT, flujo 4.4, y esta [DECIDIDO]: el pago se hace fuera
            de la aplicacion, se manda el comprobante por el chat con la
            administracion, y la administracion aprueba a mano. No hay
            verificacion automatica contra el banco.
          */}
          <Text className="text-sm leading-5 text-gray-500">
            {tx("El pago se hace fuera de la aplicación. Envía el comprobante por el chat con administración y ellos aprueban la reserva. La garantía se devuelve después del uso, si no hubo daños.")}
          </Text>
        </View>
      )}
      {/*
        El comprobante, al final y opcional (18/11/2026, pedido del cliente):
        primero se reserva, queda pendiente, y se adjunta ahora o después
        desde «Mis reservas», dentro del plazo de la zona.
      */}
      {pideComprobante ? (
        <View className="gap-2 rounded-xl border border-gray-200 p-3">
          <Text className="text-sm font-bold text-gray-900">{tx("Comprobante de pago (opcional)")}</Text>
          <Text className="text-xs leading-4 text-gray-500">
            {plazoAdjuntoMinutos > 0
              ? tx`Puedes reservar ahora y adjuntarlo después desde «Mis reservas». Tienes ${textoDelPlazo(plazoAdjuntoMinutos)}; si no llega, la reserva se cancela sola.`
              : tx("Puedes reservar ahora y adjuntarlo después desde «Mis reservas».")}
          </Text>
          <Button
            size="sm"
            variant="secondary"
            onPress={() =>
              void elegirDocumento().then((archivo) => {
                if (archivo) elegirComprobante(archivo);
              })
            }
          >
            {comprobante ? tx`Cambiar (${comprobante.nombre || "archivo elegido"})` : tx("Adjuntar comprobante")}
          </Button>
        </View>
      ) : null}
      {/*
        El departamento ya estaba decidido antes de abrir esto: a un vecino se
        le toma el de su ubicacion activa --la del selector de la cabecera-- y
        a la porteria se le pregunta en un modal antes de navegar. Este campo
        era una tercera forma de cambiarlo, de texto libre, y para un huesped
        no tenia ningun sentido: escribir el numero del vecino de al lado no
        le reserva nada, le devuelve un error de permisos de la base. Quien
        tiene dos viviendas cambia en la cabecera, como en el resto de la app.
      */}
      <Controller
        control={control}
        name="depto"
        render={({ field: { value } }) => (
          <View
            className="flex-row items-center gap-2 rounded-xl px-3 py-2.5"
            style={{
              backgroundColor: theme.colors.bgMuted,
              borderWidth: 1,
              borderColor: theme.colors.border,
            }}
          >
            <Ionicons
              name="home-outline"
              size={16}
              color={theme.colors.textSecondary}
            />
            <Text className="text-sm text-gray-900">
              {tx`Departamento ${value}`}
            </Text>
          </View>
        )}
      />
      {/*
        Aqui habia un interruptor, «El costo se carga automaticamente a su
        cuota de mantenimiento», que **no se leia en ningun sitio**: no entra
        en el guardado ni en ninguna otra cuenta. Ademas le salia al huesped
        temporal, que no paga cuota de mantenimiento. Cobrar una reserva en la
        cuota no es algo que la app sepa hacer; si se quiere, es trabajo nuevo
        y no un interruptor.
      */}
      {/*
        Se pedia aceptar unos terminos que **no habia forma de leer**. Son el
        reglamento de la zona, que la administracion publica y que hasta ahora
        solo se alcanzaba desde la pantalla anterior.
      */}
      {/*
        Una casilla y no un interruptor (09/11/2026, Correcciones fila 12:
        «al guardia no le sale el check para aceptar el reglamento»). Cuando
        reserva la portería, lo acepta en nombre de la vivienda.
      */}
      {esGuardia ? (
        <Controller
          control={control}
          name="acceptTerms"
          render={({ field: { value, onChange } }) => (
            <Checkbox
              checked={Boolean(value)}
              onChange={onChange}
              label={tx("El vecino acepta el reglamento de la zona")}
            />
          )}
        />
      ) : null}
      <Pressable
        onPress={() => {
          setParaReservar(false);
          setReglamentoAbierto(true);
        }}
      >
        <Text className="text-xs underline" style={{ color: theme.colors.primary }}>
          {tx`Leer el reglamento de ${zona.nombre}`}
        </Text>
      </Pressable>

      {/*
        Qué hace falta para que se la aprueben, cuando la zona lo pide.

        Hasta el 03/10/2026 la reserva quedaba «Pendiente» y quien la hacía no
        tenía forma de saber qué cumplir: ni aquí ni en ninguna otra pantalla.
        Esperaba sin saber a qué. Va **antes** de reservar y no en un correo
        después, que es cuando todavía se puede hacer algo al respecto.
      */}
      {zonaConfig.requiereAprobacion && (
        <View
          className="rounded-xl p-3"
          style={{ backgroundColor: theme.colors.warningLight }}
        >
          <Text className="text-xs font-bold text-gray-900">
            {tx("Esta reserva la tiene que aprobar la administración")}
          </Text>
          <Text className="mt-1 text-xs leading-5 text-gray-700">
            {zonaConfig.condicionesAprobacion?.trim()
              ? zonaConfig.condicionesAprobacion
              : tx("La administración no ha publicado qué condiciones hay que cumplir. Quedará pendiente hasta que la revisen.")}
          </Text>
        </View>
      )}
      <Modal
        visible={reglamentoAbierto}
        onClose={() => setReglamentoAbierto(false)}
        title={tx`Reglamento de ${zona.nombre}`}
      >
        <View className="gap-3">
          {zonaConfig.reglas?.trim() || !zonaConfig.reglamentoArchivo ? (
            <Text className="text-sm text-gray-700" style={{ lineHeight: 20 }}>
              {zonaConfig.reglas?.trim()
                ? zonaConfig.reglas
                : tx("La administración todavía no ha publicado el reglamento de esta zona.")}
            </Text>
          ) : null}
          {/* El documento, si lo subió la administración (Para Claude 201). */}
          <DocumentoDelReglamento
            ruta={zonaConfig.reglamentoArchivo}
            nombre={zonaConfig.reglamentoArchivoNombre}
          />
          {/*
            Antes de reservar se lee y se acepta (18/11/2026, pedido del
            cliente): sin aceptar no se reserva; «Rechazar» solo cierra.
          */}
          {paraReservar ? (
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Button variant="secondary" fullWidth onPress={() => setReglamentoAbierto(false)}>
                  {tx("Rechazar")}
                </Button>
              </View>
              <View className="flex-1">
                <Button
                  fullWidth
                  onPress={() => {
                    setValue("acceptTerms", true, { shouldValidate: true });
                    setReglamentoAbierto(false);
                    submit();
                  }}
                >
                  {tx("Aceptar y reservar")}
                </Button>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>
      {errors.acceptTerms && (
        <Text className="text-xs text-red-500">
          {errors.acceptTerms.message}
        </Text>
      )}
      {/* Mientras se crea, el botón se bloquea y dice que carga: se podía
          pulsar muchas veces seguidas (Para Claude 126, 28/10/2026). */}
      <Button
        fullWidth
        onPress={handleSubmit}
        disabled={Boolean(falta) || guardiaNoPuede}
        loading={creandoReserva}
      >
        {tx("Aceptar")}
      </Button>
      {queHace ? (
        <Text className="text-center text-xs text-gray-500">{queHace}</Text>
      ) : null}
      {/*
        Un boton apagado sin motivo no se distingue de uno roto. Se dice lo
        que falta, que ademas es lo unico que hace falta saber.
      */}
      {!!falta && (
        <Text className="text-xs text-center" style={{ color: theme.colors.textMuted }}>
          {falta}
        </Text>
      )}
    </View>
  );
}

function SelectField({
  control,
  name,
  label,
  options,
}: {
  control: Control<ReservaZonaFormData>;
  name: FieldPath<ReservaZonaFormData>;
  label: string;
  options: string[];
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange } }) => (
        <Select
          label={label}
          /*
            El selector solo entiende cadenas, y este formulario tiene campos que
            son fechas y listas de participantes. Con `any` en el `control`
            cualquiera de ellos entraba aqui y se pintaba mal; ahora se dice que
            solo una cadena vale.
          */
          value={typeof value === "string" ? value || null : null}
          options={options}
          onChange={onChange}
        />
      )}
    />
  );
}
