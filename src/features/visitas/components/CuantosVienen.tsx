import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "@/config";
import { Button, Contador } from "@/shared/components";
import { useParametrosDeLaBase } from "@/shared/hooks";

interface Props {
  /** Cuantas personas dijo el anfitrion que vienen, contando al titular. */
  previstas?: number;
  /** Cuantas de ellas son menores. */
  menores?: number;
  /** Cuantas fichas existen ya. */
  registradas: number;
  /** Cuántas personas caben en el alojamiento (hueco 28); nulo = sin fijar. */
  aforo?: number | null;
  /** Si el preregistro ya se cerro: entonces no se toca. */
  cerrado: boolean;
  /**
   * Si devuelve una promesa, el editor espera a que se guarde y solo se
   * cierra si salió bien (`false` = no se guardó; el aviso lo da quien guarda).
   */
  onGuardar: (previstas: number, menores: number) => Promise<unknown> | void;
  guardando: boolean;
}

/**
 * Cuántas personas vienen, y poder cambiarlo.
 *
 * El número se guarda desde el 09/10/2026 y hasta hoy **no se podía
 * corregir**: se elegía al reservar y ahí se quedaba. Eso importa porque desde
 * la misma fecha el preregistro **no se cierra** con menos gente de la que
 * dice la reserva, así que una reserva para cuatro a la que al final vienen
 * dos dejaba al huésped sin poder terminar y sin nada que hacer desde donde
 * está.
 *
 * Lo decidió así el cliente, frente a dejar que lo bajara el huésped: *«si
 * vienen menos gente pues el anfitrión edita el número y en el mismo enlace se
 * actualiza»*. Es lo correcto —el huésped no debería poder cambiar lo que otro
 * reservó— y además deja constancia de quién lo cambió.
 *
 * Cerrado no se toca: lo declarado ya pasó, y en una estancia reportada a la
 * autoridad cambiarlo sería contradecir una declaración.
 */
export function CuantosVienen({
  previstas,
  menores = 0,
  registradas,
  cerrado,
  onGuardar,
  guardando,
  aforo,
}: Props) {
  const [editando, setEditando] = useState(false);
  const [cuantas, setCuantas] = useState(previstas ?? registradas);
  const [cuantosMenores, setCuantosMenores] = useState(menores);
  const parametros = useParametrosDeLaBase();

  // Sin número declarado no hay nada que corregir: es lo que pasa con las
  // reservas de antes y con las que entran por el calendario de Airbnb.
  const faltan = previstas ? Math.max(0, previstas - registradas) : 0;

  if (cerrado) {
    return (
      <View
        className="rounded-2xl p-4"
        style={{ backgroundColor: theme.colors.bgMuted }}
      >
        <Text className="text-sm text-gray-600">
          {tx`${registradas} ${registradas === 1 ? tx("persona") : tx("personas")} · preregistro cerrado`}
        </Text>
      </View>
    );
  }

  if (!editando) {
    return (
      <View
        className="rounded-2xl p-4 gap-1"
        /*
          Sin ambar. Que falte gente recien reservado **es lo normal**: las
          demas personas se registran desde el enlace, no las pone el
          anfitrion. Pintarlo como un aviso hace que parezca que algo salio
          mal justo despues de crear la reserva, y eso fue lo primero que
          pregunto el cliente el 09/10/2026: «¿por que dice 1 de 2? no
          entiendo».
        */
        style={{
          backgroundColor: theme.colors.bgMuted,
          borderWidth: 1,
          borderColor: theme.colors.border,
        }}
      >
        <View className="flex-row items-center gap-2">
          <Text className="text-sm font-semibold text-gray-900 flex-1">
            {/*
              Sin número fijado, «1 persona» parecía el número que no se puso
              (cliente, 16/10/2026): lo que hay es cuántas van registradas.
            */}
            {previstas
              ? tx`${registradas} de ${previstas} personas`
              : tx`Sin número fijado · ${registradas} ${registradas === 1 ? tx("registrada") : tx("registradas")}`}
            {menores > 0
              ? menores === 1
                ? tx` · ${menores} menor`
                : tx` · ${menores} menores`
              : ""}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tx("Cambiar cuántas personas vienen")}
            onPress={() => setEditando(true)}
            className="flex-row items-center gap-1 py-1 px-2"
          >
            <Ionicons name="pencil" size={13} color={theme.colors.secondary} />
            <Text
              className="text-xs font-semibold"
              style={{ color: theme.colors.secondary }}
            >
              {tx("Cambiar")}
            </Text>
          </Pressable>
        </View>
        {faltan > 0 ? (
          <Text className="text-xs leading-5 text-gray-600">
            {tx`${faltan === 1 ? tx("La otra persona se registra") : tx`Las otras ${faltan} se registran`} desde el enlace del huésped, no hace falta que las cargues tú. Hasta que estén todas no puede terminar su preregistro; si al final vienen menos, cambia el número aquí.`}
          </Text>
        ) : null}
        {/*
          Sin número (15/10/2026): el anfitrión puede dejarlo en blanco al
          crear la estancia, y entonces lo dice el huésped.
        */}
        {!previstas ? (
          <Text className="text-xs leading-5 text-gray-600">
            {registradas === 1
              ? tx("Por ahora solo está el titular. Él agrega a quienes vienen con él desde su enlace, hasta el aforo del alojamiento.")
              : tx("El titular agrega a quienes vienen con él desde su enlace, hasta el aforo del alojamiento.")}
          </Text>
        ) : null}
      </View>
    );
  }

  // El tope de personas es un parámetro del edificio: sin él, se espera.
  if (!parametros.listo) return null;

  return (
    <View
      className="rounded-2xl p-4 gap-3"
      style={{
        backgroundColor: theme.colors.bgMuted,
        borderWidth: 1,
        borderColor: theme.colors.border,
      }}
    >
      <Contador
        emoji="👥"
        label={tx("Personas")}
        ayuda={tx("Incluye al titular de la reserva.")}
        valor={cuantas}
        /*
          No por debajo de las que ya estan registradas: bajarlo no borra a
          nadie, y dejaria una reserva para dos con tres personas dentro.
        */
        minimo={Math.max(1, registradas)}
        maximo={aforo ? Math.max(aforo, registradas) : parametros.numero("personas_vehiculos_tope")}
        onCambiar={(v) => {
          setCuantas(v);
          if (cuantosMenores > v - 1) setCuantosMenores(Math.max(0, v - 1));
        }}
      />
      <View style={{ height: 1, backgroundColor: theme.colors.borderLight }} />
      <Contador
        emoji="👶"
        label={tx("Menores")}
        ayuda={tx("De las personas de arriba, cuántas son menores de edad.")}
        valor={cuantosMenores}
        maximo={Math.max(0, cuantas - 1)}
        onCambiar={setCuantosMenores}
      />
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button
            fullWidth
            disabled={guardando}
            loading={guardando}
            onPress={async () => {
              const resultado = await onGuardar(cuantas, cuantosMenores);
              if (resultado !== false) setEditando(false);
            }}
          >
            {guardando ? tx("Guardando…") : tx("Guardar")}
          </Button>
        </View>
        <Button
          variant="secondary"
          onPress={() => {
            setCuantas(previstas ?? registradas);
            setCuantosMenores(menores);
            setEditando(false);
          }}
        >
          {tx("Cancelar")}
        </Button>
      </View>
    </View>
  );
}
