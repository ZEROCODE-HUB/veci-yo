import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { View } from "react-native";
import { z } from "zod";
import { Button, CampoTelefono, Input, Select } from "@/shared/components";
import { paisPorDefecto } from "@/shared/constants/paises";
import { useLista } from "@/shared/hooks/useLista";
import type { ContactoDelCondominio, TipoContacto } from "../../services/contactos.repo";

interface Props {
  tipo: TipoContacto;
  /** Vacío: es un alta. */
  inicial?: ContactoDelCondominio;
  guardando: boolean;
  onGuardar: (
    contacto: Omit<ContactoDelCondominio, "id"> & { id?: string },
  ) => void;
  onCancelar: () => void;
}

/** Los datos de una persona del equipo o de una empresa del edificio. */
export function ContactoForm({
  tipo,
  inicial,
  guardando,
  onGuardar,
  onCancelar,
}: Props) {
  const esEquipo = tipo === "equipo";
  const [nombre, setNombre] = useState(inicial?.nombre ?? "");
  const [cargo, setCargo] = useState(inicial?.cargo ?? "");
  /*
    Los cargos son la lista `cargos_equipo_admin` de la base (Panel › Más ›
    Listas, 28/10/2026). Se guarda el nombre, como siempre: un cargo que
    después se renombró u ocultó sigue saliendo para quien ya lo tenía.
  */
  const cargos = useLista("cargos_equipo_admin").opciones.map((o) => o.etiqueta);
  const opcionesDeCargo = cargo && !cargos.includes(cargo) ? [...cargos, cargo] : cargos;
  const [telefono, setTelefono] = useState(inicial?.telefono ?? "");
  // El país lo pone quien monta el campo, no el campo (regla de `CampoTelefono`).
  const [codigoPais, setCodigoPais] = useState(
    inicial?.codigoPais || paisPorDefecto(),
  );
  const [correo, setCorreo] = useState(inicial?.correo ?? "");
  // El correo es opcional, pero si se escribe tiene que ser uno de verdad: se
  // guardaba cualquier texto (Para Claude, 20/10/2026). La base lo exige igual.
  // Sin nombre no se guarda: el error sale debajo del campo al intentar.
  const [intento, setIntento] = useState(false);
  const faltaNombre = !nombre.trim();
  const correoMalo =
    correo.trim() !== "" && !z.string().email().safeParse(correo.trim()).success;

  return (
    <View className="gap-3">
      <Input
        label={esEquipo ? tx("Nombre completo *") : tx("Nombre de la empresa *")}
        value={nombre}
        onChangeText={setNombre}
        placeholder={esEquipo ? tx("Nombre completo") : tx("Ej: Seguridad Total S.A.")}
        error={intento && faltaNombre ? (esEquipo ? tx("Escribe el nombre") : tx("Escribe el nombre de la empresa")) : ""}
      />
      {esEquipo ? (
        <Select
          label={tx("Cargo (opcional)")}
          value={cargo || null}
          options={opcionesDeCargo}
          onChange={(v) => setCargo(String(v))}
          placeholder={tx("Seleccionar cargo")}
        />
      ) : null}
      <CampoTelefono
        label={tx("Teléfono (opcional)")}
        codigoPais={codigoPais}
        onCodigoPaisChange={setCodigoPais}
        telefono={telefono}
        onTelefonoChange={setTelefono}
      />
      <Input
        label={tx("Correo (opcional)")}
        value={correo}
        onChangeText={setCorreo}
        placeholder={esEquipo ? tx("correo@ejemplo.com") : tx("correo@empresa.com")}
        type="email"
        error={correoMalo ? tx("Escribe un correo válido, como nombre@dominio.com") : ""}
      />
      <View className="flex-row gap-2">
        <View className="flex-1">
          <Button
            fullWidth
            disabled={guardando || correoMalo}
            onPress={() => {
              if (faltaNombre) {
                setIntento(true);
                return;
              }
              onGuardar({
                id: inicial?.id,
                tipo,
                nombre,
                cargo,
                telefono,
                codigoPais,
                correo: correo.trim(),
              });
            }}
          >
            {guardando ? tx("Guardando…") : tx("Guardar")}
          </Button>
        </View>
        <Button variant="secondary" onPress={onCancelar}>
          {tx("Cancelar")}
        </Button>
      </View>
    </View>
  );
}
