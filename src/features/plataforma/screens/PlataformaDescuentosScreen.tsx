import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { DesplazableConTeclado } from "@/shared/layouts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, CampoFecha, Card, Input, SegunLaCarga, estadoDe } from "@/shared/components/ui";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import { ahora } from "@/shared/utils/reloj.util";
import {
  activarCodigoDeDescuento,
  crearCodigoDeDescuento,
  listarCodigosDeDescuento,
} from "../services/plataforma.repo";

const CLAVE = ["plataforma", "descuentos"];

/**
 * Los códigos de descuento de la suscripción de renta corta (QA 23/10/2026).
 *
 * Los crea quien opera Veciyo, con un porcentaje, el último día en que valen
 * y cuántas suscripciones los pueden usar. El anfitrión lo escribe al
 * suscribirse y la base lo aplica al importe. No se borran: se desactivan,
 * porque los periodos que los usaron los referencian.
 */
export function PlataformaDescuentosScreen() {
  const addToast = useUIStore((s) => s.addToast);
  const cliente = useQueryClient();
  const consulta = useQuery({
    queryKey: CLAVE,
    queryFn: listarCodigosDeDescuento,
  });
  const codigos = consulta.data ?? [];

  const [codigo, setCodigo] = useState("");
  const [porcentaje, setPorcentaje] = useState("");
  const [venceEn, setVenceEn] = useState("");
  const [usos, setUsos] = useState("");
  // «Crear código» con algo mal: el error sale debajo de su campo.
  const [intento, setIntento] = useState(false);

  const crear = useMutation({
    mutationFn: () =>
      crearCodigoDeDescuento({
        codigo,
        porcentaje: Number(porcentaje),
        venceEn,
        usosMaximos: usos ? Number(usos) : null,
      }),
    onSuccess: () => {
      addToast(tx("Código creado"), "success");
      setCodigo("");
      setPorcentaje("");
      setVenceEn("");
      setUsos("");
      setIntento(false);
      void cliente.invalidateQueries({ queryKey: CLAVE });
    },
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo crear el código")), "error"),
  });

  const activar = useMutation({
    mutationFn: ({ id, activo }: { id: string; activo: boolean }) =>
      activarCodigoDeDescuento(id, activo),
    onSuccess: () => void cliente.invalidateQueries({ queryKey: CLAVE }),
    onError: (e) => addToast(mensajeDeError(e, tx("No se pudo cambiar el código")), "error"),
  });

  const pct = Number(porcentaje);
  const errorCodigo = codigo.trim().length >= 3 ? undefined : tx("Escribe un código de al menos 3 letras o cifras");
  const errorPorcentaje = pct >= 1 && pct <= 100 ? undefined : tx("Escribe un número del 1 al 100");
  const valido = !errorCodigo && !errorPorcentaje;

  return (
    <DesplazableConTeclado className="flex-1 bg-bg-app" contentContainerStyle={{ padding: 16, gap: 16 }}>
      <Card>
        <View className="gap-3">
          <Text className="text-base font-bold text-gray-900">{tx("Nuevo código de descuento")}</Text>
          <Text className="text-xs text-gray-600">
            {tx("Lo escribe el anfitrión al suscribirse a Huéspedes Temporales.")}
          </Text>
          <Input
            label={tx("Código *")}
            value={codigo}
            onChangeText={(t) => setCodigo(t.toUpperCase().replace(/\s/g, ""))}
            placeholder={tx("Ej.: BIENVENIDA20")}
            showEditIcon={false}
            error={intento ? errorCodigo : undefined}
          />
          <Input
            label={tx("Porcentaje de descuento *")}
            value={porcentaje}
            onChangeText={setPorcentaje}
            placeholder={tx("Ej.: 20")}
            soloCifras
            showEditIcon={false}
            error={intento ? errorPorcentaje : undefined}
          />
          <CampoFecha
            label={tx("Último día en que vale (opcional)")}
            value={venceEn}
            onChange={setVenceEn}
            minima={ahora()}
          />
          <Input
            label={tx("Cuántas suscripciones lo pueden usar (opcional)")}
            value={usos}
            onChangeText={setUsos}
            placeholder={tx("Sin tope")}
            soloCifras
            showEditIcon={false}
          />
          <Button
            loading={crear.isPending}
            onPress={() => {
              if (!valido) {
                setIntento(true);
                return;
              }
              crear.mutate();
            }}
          >
            {tx("Crear código")}
          </Button>
        </View>
      </Card>

      {/* Si la lista no llega, no se dice «Todavía no hay códigos» (13/11/2026). */}
      <SegunLaCarga estado={estadoDe(consulta)} texto={tx("los códigos")} forma="tarjetas" cuantos={2} enLinea>
        {codigos.length === 0 ? (
          <Text className="text-sm text-gray-500 text-center">{tx("Todavía no hay códigos.")}</Text>
        ) : (
          codigos.map((c) => (
            <Card key={c.id}>
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-1 gap-0.5">
                  <Text className="text-base font-bold text-gray-900">{c.codigo}</Text>
                  <Text className="text-xs text-gray-600">
                    {c.porcentaje} % · {c.venceEn ? tx`hasta el ${c.venceEn}` : tx("no vence")} ·{" "}
                    {c.usosMaximos ? tx`hasta ${c.usosMaximos} usos` : tx("sin tope de usos")}
                  </Text>
                </View>
                <Badge status={c.activo ? "Aceptado" : "Pendiente"}>
                  {c.activo ? tx("Activo") : tx("Inactivo")}
                </Badge>
              </View>
              <View className="flex-row mt-2">
                <Button
                  size="sm"
                  variant="secondary"
                  // Solo gira la fila que se está cambiando; las demás esperan sin pulsarse dos veces.
                  loading={activar.isPending && activar.variables?.id === c.id}
                  disabled={activar.isPending}
                  onPress={() => activar.mutate({ id: c.id, activo: !c.activo })}
                >
                  {c.activo ? tx("Desactivar") : tx("Activar")}
                </Button>
              </View>
            </Card>
          ))
        )}
      </SegunLaCarga>
    </DesplazableConTeclado>
  );
}
