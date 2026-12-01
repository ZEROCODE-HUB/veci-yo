import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { theme } from "@/config";
import { Button, Cargando, SegunLaCarga } from "@/shared/components";
import { useParametrosDeLaBase } from "@/shared/hooks";
import { useLista } from "@/shared/hooks/useLista";
import { useUIStore } from "@/stores";
import { errorDePlaca } from "@/features/visitas/helpers/validarVisita";
import {
  useVehiculosResidente,
  type VehiculoResidente,
} from "../../hooks/useVehiculosResidente";
import { ModalesConfiguracion } from "./ModalesConfiguracion";
import { ESTILO_DE_TARJETA } from "./gruposDeResidentes";

/**
 * Los vehículos de la vivienda, con su alta.
 *
 * Vivían en un `useState` de la pantalla: se perdían al salir y no llegaban a
 * la portería. Las cocheras son las **de verdad** de la vivienda: se buscaba la
 * vivienda comparando dos identificadores que nunca coinciden, así que salía
 * siempre «0 de 0» y no había forma de registrar un vehículo (13/10/2026).
 */
export function MisVehiculos({ unidadId }: { unidadId: string }) {
  const parametrosDeLaBase = useParametrosDeLaBase();
  const { addToast } = useUIStore();
  const { carga, vehiculos, agregar, quitar, quitandoId, guardando, cocheras } =
    useVehiculosResidente(unidadId);
  const [mostrarAlta, setMostrarAlta] = useState(false);
  const tipos = useLista("tipos_de_vehiculo");
  const [form, setForm] = useState({ placa: "", tipo: "" });
  // Lo que falta se dice bajo el campo, además del aviso (23/11/2026).
  const [errores, setErrores] = useState<{ placa?: string; tipo?: string }>({});
  // Sin elegir, el primero que ofrezca la lista: es el orden que puso el
  // administrador, no uno escrito aquí.
  const tipoElegido = form.tipo || tipos.opciones[0]?.codigo || "";

  const agregarVehiculo = () => {
    if (!form.placa.trim()) {
      setErrores({ placa: tx("Escribe la placa del vehículo.") });
      addToast(tx("Ingresa la placa del vehículo"), "error");
      return;
    }
    if (vehiculos.length >= cocheras) {
      addToast(tx`Esta vivienda tiene ${cocheras} cochera(s): no caben más vehículos.`, "error");
      return;
    }
    // La regla de todas las placas, con el largo de la base: aquí eran 4 a
    // 10 con un mensaje que decía 8 (Parametrización, 25/10/2026).
    const errorPlaca = parametrosDeLaBase.listo
      ? errorDePlaca(form.placa, {
          minimo: parametrosDeLaBase.numero("placa_largo_minimo"),
          maximo: parametrosDeLaBase.numero("placa_largo_maximo"),
        })
      : "";
    if (errorPlaca) {
      setErrores({ placa: errorPlaca });
      addToast(errorPlaca, "error");
      return;
    }
    if (!tipoElegido) {
      setErrores({ tipo: tx("Elige el tipo de vehículo.") });
      addToast(tx("Elige el tipo de vehículo"), "error");
      return;
    }
    // El código sale de la lista `tipos_de_vehiculo`, cuyos códigos son los
    // del enum: la lista no admite códigos nuevos.
    // La ventana se cierra cuando se guardó; si falla, sigue abierta con lo escrito.
    agregar({ placa: form.placa, tipo: tipoElegido as VehiculoResidente["tipo"] })
      .then(() => {
        setForm({ placa: "", tipo: "" });
        setMostrarAlta(false);
      })
      .catch(() => undefined);
  };

  return (
    <>
      <Text className="text-sm font-bold text-gray-900 mt-2">{tx("Mis Vehículos")}</Text>
      <View className="rounded-2xl p-4" style={ESTILO_DE_TARJETA}>
        <SegunLaCarga estado={carga} texto={tx("tus vehículos")} forma="filas" cuantos={2} enLinea>
          <Text className="text-xs text-center mb-3" style={{ color: theme.colors.textMuted }}>
            {tx`${vehiculos.length} de ${cocheras} estacionamiento(s) asignado(s)`}
          </Text>
          {vehiculos.length > 0 && (
            <View className="flex-col gap-2 mb-3">
              {vehiculos.map((v: VehiculoResidente) => (
                <View
                  key={v.uuid}
                  className="flex-row justify-between items-center p-2.5 rounded-xl"
                  style={{ backgroundColor: theme.colors.bgMuted }}
                >
                  <View>
                    <Text className="text-base font-bold text-gray-900">{v.placa}</Text>
                    <Text className="text-xs" style={{ color: theme.colors.textSecondary }}>
                      {tipos.etiquetaDe(v.tipo)}
                    </Text>
                  </View>
                  {quitandoId === v.uuid ? (
                    <Cargando variante="control" texto={tx("quitando el vehículo")} />
                  ) : (
                    <Pressable
                      onPress={() => quitar(v.uuid)}
                      disabled={quitandoId !== undefined}
                      aria-disabled={quitandoId !== undefined}
                      style={{ opacity: quitandoId !== undefined ? 0.5 : 1 }}
                    >
                      <Text className="text-xs font-medium" style={{ color: theme.colors.danger }}>
                        {tx("Eliminar")}
                      </Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </View>
          )}
          {vehiculos.length < cocheras && (
            <Button variant="primary" onPress={() => setMostrarAlta(true)}>
              {tx("+ Agregar vehículo")}
            </Button>
          )}
          {/*
            Sin cocheras no hay botón, y hay que decir por qué. Salía «0 de 0
            estacionamiento(s) asignado(s)» y nada más: indistinguible de una
            pantalla rota (13/10/2026).
          */}
          {cocheras === 0 && (
            <Text className="text-xs text-gray-500">
              {tx("Esta vivienda no tiene cocheras asignadas. Se asignan desde la administración del edificio.")}
            </Text>
          )}
        </SegunLaCarga>
      </View>

      <ModalesConfiguracion
        showAgregarVehiculo={mostrarAlta}
        setShowAgregarVehiculo={setMostrarAlta}
        formVehiculo={{ ...form, tipo: tipoElegido }}
        tiposDeVehiculo={tipos.opciones.map((o) => ({ label: o.etiqueta, value: o.codigo }))}
        setFormVehiculo={(cambio) => {
          setForm(cambio);
          setErrores({});
        }}
        erroresVehiculo={errores}
        handleAgregarVehiculo={agregarVehiculo}
        cantidadVehiculos={vehiculos.length}
        maxEstacionamientos={cocheras}
        guardandoVehiculo={guardando}
      />
    </>
  );
}
