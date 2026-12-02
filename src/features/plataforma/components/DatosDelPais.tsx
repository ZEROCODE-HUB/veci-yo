import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { Text, View } from "react-native";
import { Button, Card, Input, Select } from "@/shared/components/ui";
import { FilaDeCampos } from "@/shared/layouts";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import { FilaConInterruptor } from "./FilaConInterruptor";
import { ConfirmarCambio, type CambioAConfirmar } from "./ConfirmarCambio";
import type { CambiosDePais, PaisDelPanel } from "../services/plataforma.repo";

interface Props {
  pais: PaisDelPanel;
  monedas: { codigo: string; nombre: string }[];
  esDueno: boolean;
  guardando: boolean;
  guardar: (cambios: CambiosDePais) => Promise<void>;
}

/**
 * Los datos de un país. Lo que ya existe en él no cambia al guardar: un
 * edificio guarda su moneda y su zona horaria al nacer, así que esto vale para
 * los edificios nuevos. La base comprueba la zona, la moneda y el resto.
 */
export function DatosDelPais({ pais, monedas, esDueno, guardando, guardar }: Props) {
  const addToast = useUIStore((s) => s.addToast);
  const [nombre, setNombre] = useState(pais.nombre);
  const [prefijo, setPrefijo] = useState(pais.prefijo);
  const [moneda, setMoneda] = useState(pais.moneda);
  const [zona, setZona] = useState(pais.zonaHoraria);
  const [policia, setPolicia] = useState(pais.policia);
  const [fiscal, setFiscal] = useState(pais.etiquetaFiscal);
  const [mayoria, setMayoria] = useState(String(pais.mayoriaDeEdad));
  const [sire, setSire] = useState(pais.reportaSire);
  const [alta, setAlta] = useState(pais.altaDeEdificio);
  const [activo, setActivo] = useState(pais.activo);

  // Solo lo que cambió: lo demás no viaja, y la bitácora dice qué se tocó.
  const cambios: CambiosDePais = {};
  if (nombre.trim() !== pais.nombre) cambios.nombre = nombre.trim();
  if (prefijo.trim() !== pais.prefijo) cambios.prefijo = prefijo.trim();
  if (moneda !== pais.moneda) cambios.moneda = moneda;
  if (zona.trim() !== pais.zonaHoraria) cambios.zona_horaria = zona.trim();
  if (policia.trim() !== pais.policia) cambios.policia = policia.trim();
  if (fiscal.trim() !== pais.etiquetaFiscal) cambios.etiqueta_fiscal = fiscal.trim();
  if (Number(mayoria) !== pais.mayoriaDeEdad) cambios.mayoria_de_edad = Number(mayoria);
  if (sire !== pais.reportaSire) cambios.reporta_sire = sire;
  if (alta !== pais.altaDeEdificio) cambios.alta_de_edificio = alta;
  if (activo !== pais.activo) cambios.activo = activo;
  const hayCambios = Object.keys(cambios).length > 0;
  // Lo mismo que exige la base (panel_cambiar_pais), dicho debajo de cada campo.
  const errorNombre = nombre.trim() === "" ? tx("Escribe el nombre del país") : undefined;
  const errorPrefijo = /^[0-9]{1,4}$/.test(prefijo.trim()) ? undefined : tx("De 1 a 4 cifras, sin el +");
  const edad = Number(mayoria);
  const errorMayoria =
    mayoria.trim() !== "" && edad >= 14 && edad <= 25 ? undefined : tx("Entre 14 y 25 años");
  const hayErrores = Boolean(errorNombre || errorPrefijo || errorMayoria);
  const [confirmando, setConfirmando] = useState(false);

  // Lo que se enseña al confirmar (28/10/2026): de qué a qué cambia cada dato.
  const si = (b: boolean) => (b ? "Sí" : "No");
  const resumen: CambioAConfirmar[] = [
    ["nombre", "Nombre", pais.nombre, nombre.trim()],
    ["prefijo", "Prefijo telefónico", pais.prefijo, prefijo.trim()],
    ["moneda", "Moneda", pais.moneda, moneda],
    ["zona_horaria", "Zona horaria", pais.zonaHoraria, zona.trim()],
    ["policia", "Emergencias", pais.policia, policia.trim()],
    ["etiqueta_fiscal", "Identificación fiscal", pais.etiquetaFiscal, fiscal.trim()],
    ["mayoria_de_edad", "Mayoría de edad", String(pais.mayoriaDeEdad), mayoria],
    ["reporta_sire", "Reporta al SIRE", si(pais.reportaSire), si(sire)],
    ["alta_de_edificio", "Alta de edificios", si(pais.altaDeEdificio), si(alta)],
    ["activo", "País activo", si(pais.activo), si(activo)],
  ]
    .filter(([clave]) => clave in cambios)
    .map(([, que, antes, despues]) => ({ que, antes, despues }));

  const alGuardar = async () => {
    try {
      await guardar(cambios);
      addToast(tx("Datos del país guardados"), "success");
    } catch (e) {
      addToast(mensajeDeError(e, tx("No se pudieron guardar los datos")), "error");
    }
    setConfirmando(false);
  };

  return (
    <Card className="gap-3 p-4">
      <Text className="text-base font-semibold text-gray-900">{tx("Datos del país")}</Text>
      <Input label={tx("Nombre *")} value={nombre} onChangeText={setNombre} editable={esDueno} error={errorNombre} />
      <FilaDeCampos gap={12}>
        <Input
          label={tx("Prefijo telefónico *")}
          explicacion={tx("El código para llamar a este país desde fuera, sin el +. Por ejemplo, 57 para Colombia.")}
          value={prefijo}
          onChangeText={setPrefijo}
          soloCifras
          editable={esDueno}
          error={errorPrefijo}
        />
        <Input
          label={tx("Mayoría de edad (años) *")}
          explicacion={tx("La edad desde la que una persona es adulta en este país. La app la usa para saber quién es menor de edad.")}
          value={mayoria}
          onChangeText={setMayoria}
          soloCifras
          editable={esDueno}
          error={errorMayoria}
        />
      </FilaDeCampos>
      <Select
        label={tx("Moneda (opcional)")}
        value={moneda}
        options={monedas.map((m) => ({ value: m.codigo, label: `${m.codigo} · ${m.nombre}` }))}
        onChange={(v) => setMoneda(String(v))}
        placeholder={tx("Sin moneda")}
      />
      <Input
        label={tx("Zona horaria (opcional)")}
        explicacion={tx("La hora oficial del país, escrita como America/Bogota. Los edificios nuevos del país usan esa hora.")}
        value={zona}
        onChangeText={setZona}
        placeholder={tx("America/Bogota")}
        editable={esDueno}
      />
      <FilaDeCampos gap={12}>
        <Input
          label={tx("Emergencias, policía (opcional)")}
          explicacion={tx("El número al que la portería llama en una emergencia en los edificios de este país.")}
          value={policia}
          onChangeText={setPolicia}
          editable={esDueno}
        />
        <Input
          label={tx("Identificación fiscal (opcional)")}
          explicacion={tx("Cómo se llama en este país el número fiscal del edificio, por ejemplo NIT o RUC.")}
          value={fiscal}
          onChangeText={setFiscal}
          placeholder="NIT"
          editable={esDueno}
        />
      </FilaDeCampos>
      <FilaConInterruptor
        texto={tx("Se pueden dar de alta edificios")}
        value={alta}
        onChange={setAlta}
        disabled={!esDueno}
      />
      <FilaConInterruptor
        texto={tx("Reporta huéspedes extranjeros a Migración (SIRE)")}
        value={sire}
        onChange={setSire}
        disabled={!esDueno}
      />
      <FilaConInterruptor texto={tx("País activo")} value={activo} onChange={setActivo} disabled={!esDueno} />
      <Text className="text-xs text-gray-500">
        {tx("La moneda y la zona horaria se aplican a los edificios que se den de alta desde ahora. Los que ya existen guardan las suyas.")}
      </Text>
      {esDueno && confirmando ? (
        <ConfirmarCambio
          cambios={resumen}
          riesgoAlto
          guardando={guardando}
          onConfirmar={() => void alGuardar()}
          onVolver={() => setConfirmando(false)}
        />
      ) : esDueno ? (
        <View>
          <Button onPress={() => setConfirmando(true)} disabled={!hayCambios || hayErrores} fullWidth>
            {tx("Guardar datos")}
          </Button>
        </View>
      ) : null}
    </Card>
  );
}
