import { tx } from "@/shared/idioma";
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  Button,
  CampoFecha,
  Input,
  Modal,
  Select,
  Toggle,
} from "@/shared/components";
import { ahora, formatDateInput } from "@/shared/utils";
import { montoDesdeTexto } from "@/shared/utils/monto";
import { useParametrosDeLaBase } from "@/shared/hooks/useParametrosDeLaBase";

/**
 * Registrar un contrato de arrendamiento.
 *
 * Estos campos los pedía `PropietarioCrearRol` y los escribía en un store de
 * Zustand, mezclados con el alta de la persona. Son dos cosas distintas: dar
 * de alta a alguien en una vivienda es una invitación, y el contrato se firma
 * con quien ya está. Por eso se piden aquí, en la pantalla del contrato.
 *
 * La moneda no se pide: la pone el condominio, que es quien sabe en qué cobra.
 */
export function ContratoAltaModal({
  visible,
  candidatos,
  guardando,
  onGuardar,
  onClose,
}: {
  visible: boolean;
  /** Las personas de la vivienda que pueden figurar como inquilinos. */
  candidatos: Array<{ id: string; nombre: string; rol: string }>;
  guardando: boolean;
  onGuardar: (datos: {
    membresiaId: string | null;
    fechaInicio: string;
    duracionMeses: number | null;
    monto: number | null;
    monitoreaPago: boolean;
  }) => void;
  onClose: () => void;
}) {
  const parametros = useParametrosDeLaBase();
  const [membresiaId, setMembresiaId] = useState("");
  // En ISO, elegida en un calendario: «31/02/2026» pasaba el formato y
  // reventaba en la base.
  const [fechaInicio, setFechaInicio] = useState(formatDateInput(ahora()));
  const [duracion, setDuracion] = useState("12");
  const [monto, setMonto] = useState("");
  const [monitorea, setMonitorea] = useState(false);

  // Cada vez que se abre, limpio: guardaba y al volver seguía lo de antes.
  useEffect(() => {
    if (!visible) return;
    setMembresiaId("");
    setFechaInicio(formatDateInput(ahora()));
    setDuracion("12");
    setMonto("");
    setMonitorea(false);
  }, [visible]);

  const montoNumero = montoDesdeTexto(monto);
  const meses = duracion ? Number(duracion) : null;
  // La duración permitida es de la base (`contrato_meses_*`, 28/10/2026).
  const mesesMin = parametros.listo ? parametros.numero("contrato_meses_minimo") : null;
  const mesesMax = parametros.listo ? parametros.numero("contrato_meses_maximo") : null;

  /*
    Lo que falta, dicho bajo cada campo: el botón se apagaba sin explicar nada,
    y después el motivo salía al final, lejos del campo (23/11/2026).
  */
  const errorFecha = !fechaInicio ? tx("Elige la fecha de inicio.") : "";
  const errorDuracion =
    mesesMin !== null && mesesMax !== null && meses !== null && (meses < mesesMin || meses > mesesMax)
      ? tx`La duración va de ${mesesMin} a ${mesesMax} meses, o vacía si no tiene fin.`
      : "";
  const errorMonto =
    montoNumero !== null && Number.isNaN(montoNumero)
      ? tx("Revisa el monto: solo números, como 850.000.")
      : "";
  const motivo = errorFecha || errorDuracion || errorMonto;
  // Hasta tener el rango no se guarda; la base lo comprueba igual.
  const puedeGuardar = !motivo && !guardando && mesesMin !== null;

  return (
    <Modal visible={visible} onClose={onClose} title={tx("Registrar contrato")}>
      <View className="flex-col gap-3">
        <Select
          label={tx("Inquilino (opcional)")}
          value={membresiaId}
          options={[
            { label: tx("Sin asignar"), value: "" },
            ...candidatos.map((c) => ({
              label: `${c.nombre} · ${c.rol}`,
              value: c.id,
            })),
          ]}
          onChange={(valor) => setMembresiaId(String(valor))}
          placeholder={tx("¿Con quién es el contrato?")}
        />

        <CampoFecha
          label={tx("Fecha de inicio *")}
          enLinea
          value={fechaInicio}
          onChange={setFechaInicio}
          error={errorFecha}
        />

        <Input
          label={tx("Duración en meses (opcional)")}
          explicacion={tx("Cuántos meses dura el contrato. Déjala vacía si no tiene fecha de fin.")}
          value={duracion}
          onChangeText={(v) => setDuracion(v.replace(/\D/g, ""))}
          placeholder="12"
          error={errorDuracion}
        />

        <Input
          label={tx("Monto del alquiler (opcional)")}
          value={monto}
          onChangeText={setMonto}
          placeholder={tx("Sin monto")}
          type="numeric"
          error={errorMonto}
        />

        <View className="flex-row items-center justify-between">
          <Text className="shrink text-sm text-gray-900">{tx("Monitorear el pago")}</Text>
          <Toggle value={monitorea} onChange={() => setMonitorea(!monitorea)} />
        </View>

        <Button
          variant="primary"
          fullWidth
          loading={guardando}
          disabled={!puedeGuardar}
          onPress={() =>
            onGuardar({
              membresiaId: membresiaId || null,
              fechaInicio,
              duracionMeses: meses,
              monto: montoNumero,
              monitoreaPago: monitorea,
            })
          }
        >
          {tx("Registrar contrato")}
        </Button>
      </View>
    </Modal>
  );
}
