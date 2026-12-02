import { tx } from "@/shared/idioma";
import React from "react";
import { Text, View } from "react-native";
import { theme } from "@/config";
import { Input } from "@/shared/components";
import { numeroEntreIguales } from "../../helpers/numeroEntreIguales";
import type { AltaDeVisita } from "./tipos";
import { ConQuienViene } from "./ConQuienViene";

/** Una ficha por acompañante, y el aviso legal si alguno es menor. */
export function AcompanantesDeLaVisita({ alta: v }: { alta: AltaDeVisita }) {
  const { acompanantes, setAcompanantes } = v;
  const esTemporal = v.tipoSeleccionado === "temporal";
  const identificacionObligatoria = (esMenor: boolean) =>
    esTemporal || (Boolean(v.porteriaPideDocumento) && !esMenor);
  const cambiar = (idx: number, campo: "nombre" | "ci", valor: string) => {
    const updated = [...acompanantes];
    updated[idx] = { ...updated[idx], [campo]: valor };
    setAcompanantes(updated);
  };
  const elegirAdulto = (
    idx: number,
    cambio: { conQuien?: number; parentesco?: "padre" | "madre" | "tutor_legal" | "otro" },
  ) => {
    const updated = [...acompanantes];
    updated[idx] = { ...updated[idx], ...cambio };
    setAcompanantes(updated);
  };
  // En una estancia de huésped lo declara el huésped en su preregistro.
  const preguntaConQuien = v.tipoSeleccionado !== "huesped-temporal";
  const adultos = [
    { valor: -1, nombre: v.nombre.trim() || "El titular" },
    ...acompanantes.flatMap((a, i) =>
      !a.esMenor && a.nombre.trim() ? [{ valor: i, nombre: a.nombre.trim() }] : [],
    ),
  ];

  return (
    <>
      {acompanantes.length > 0 && (
        <View className="gap-3">
          {acompanantes.map((acc, idx) => (
            <View
              key={idx}
              className="rounded-2xl p-4 gap-3"
              style={{ backgroundColor: theme.colors.bgMuted, boxShadow: theme.shadows.card }}
            >
              {/*
                El titulo dice **que** es cada ficha, porque eso ya lo decidio el
                contador de arriba. Antes todas se llamaban «Acompañante N» y
                cada una preguntaba otra vez, con un interruptor, algo que
                acababa de responderse.
              */}
              <Text className="text-sm font-semibold text-gray-900">
                {acc.esMenor
                  ? tx`👶 Menor ${numeroEntreIguales(acompanantes, idx)}`
                  : tx`Adulto ${numeroEntreIguales(acompanantes, idx) + 1}`}
              </Text>
              {/* Con su rótulo y el asterisco rojo de lo obligatorio, también en el menor (Para Claude 216). */}
              <Input
                label={tx("Nombre y apellido *")}
                soloLetras
                value={acc.nombre}
                onChangeText={(x) => cambiar(idx, "nombre", x)}
                placeholder={tx("Nombre y Apellido")}
              />
              {/*
                Obligatoria en el profesional temporal, y en los adultos que
                acompañan a un amigo cuando el edificio pide documento en la
                portería (16/11/2026).
              */}
              <Input
                label={identificacionObligatoria(acc.esMenor) ? tx("Identificación *") : tx("Identificación (opcional)")}
                value={acc.ci}
                onChangeText={(x) => cambiar(idx, "ci", x)}
                placeholder={identificacionObligatoria(acc.esMenor) ? tx("Obligatorio") : tx("Opcional")}
              />
              {acc.esMenor && preguntaConQuien ? (
                <ConQuienViene
                  adultos={adultos}
                  elegido={adultos.some((a) => a.valor === acc.conQuien) ? acc.conQuien! : -1}
                  onElegir={(valor) => elegirAdulto(idx, { conQuien: valor })}
                  parentesco={acc.parentesco}
                  onParentesco={(parentesco) => elegirAdulto(idx, { parentesco })}
                />
              ) : null}
            </View>
          ))}
        </View>
      )}

      {acompanantes.some((a) => a.esMenor) && (
        <View className="rounded-xl p-3" style={{ backgroundColor: theme.colors.warningLight }}>
          <Text className="text-xs leading-5" style={{ color: theme.colors.iconAmberDark }}>
            {tx("Advertencia legal: Si el invitado es menor de edad, debe ingresar con su padre/madre/tutor legal con la documentación respectiva. Este condominio está comprometido en proteger la integridad de los menores de edad y prevenir la explotación comercial sexual de las niñas, niños y adolescentes.")}
          </Text>
        </View>
      )}
    </>
  );
}
