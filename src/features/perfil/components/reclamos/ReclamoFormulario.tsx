import { tx } from "@/shared/idioma";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCondominioActivo } from "@/shared/hooks";
import { tieneCorreoDePostventa } from "@/features/administrador/services/constructora.repo";
import { Text } from "react-native";
import { Controller, type Control, type FieldErrors } from "react-hook-form";
import { Button, CampoTelefono, Input, Select } from "@/shared/components";
import { useLista } from "@/shared/hooks/useLista";
import { DESTINATARIOS, MEDIOS_CONTACTO } from "../../services";
import { tiposDelArea } from "../../helpers/tiposDePqrs";
import type { ReclamoFormularioValores } from "../../schemas/reclamo.schema";

const ETIQUETAS_DESTINATARIO = Object.values(DESTINATARIOS);
const ETIQUETAS_MEDIO = Object.values(MEDIOS_CONTACTO);

interface Props {
  control: Control<ReclamoFormularioValores>;
  errors: FieldErrors<ReclamoFormularioValores>;
  /** El código del área elegida. */
  area: string;
  onAreaChange: (value: string) => void;
  onSubmit: () => void;
  enviando: boolean;
  /** El bloque de adjuntos; lo arma la pantalla, que es quien los retiene. */
  adjuntos?: React.ReactNode;
  /**
   * Las viviendas del edificio, para poder señalar una.
   *
   * Las trae la pantalla: este componente no sabe pedir datos, y la lista ya
   * la tiene quien lo monta.
   */
  viviendas?: Array<{ value: string; label: string }>;
}

export function ReclamoFormulario({
  control,
  errors,
  area,
  onAreaChange,
  onSubmit,
  enviando,
  adjuntos,
  viviendas = [],
}: Props) {
  // Cada área ofrece sus propios tipos; "Constructora" y "Documentos
  // antiguos" no piden ninguno. Las dos listas son de la base, y lo que viaja
  // es el código.
  const areas = useLista("areas_de_pqrs");
  const tipos = useLista("tipos_de_pqrs");
  /*
    «Constructora» solo si el edificio tiene correo de postventa (Para Claude
    194, 30/10/2026): sin él no hay a quién mandársela.
  */
  const condominioId = useCondominioActivo() ?? "";
  const postventa = useQuery({
    queryKey: ["postventa", condominioId],
    queryFn: () => tieneCorreoDePostventa(condominioId),
    enabled: Boolean(condominioId),
  });
  /*
    Desde el 06/11/2026 (Correcciones) se ve siempre, con «(Por configurar)»
    mientras la administración no llene la constructora en Configuración ›
    Arquitectura. Elegirla así no se deja: no habría a quién mandarla.
  */
  const constructoraSinConfigurar = postventa.data !== true;
  /*
    Mientras no se sabe, ni «(Por configurar)» ni el aviso: lo afirmaban antes
    de que la base contestara (13/11/2026). Elegirla sigue sin dejarse.
  */
  const sabeLaPostventa = postventa.data !== undefined;
  const [avisoConstructora, setAvisoConstructora] = useState(false);
  const opcionesDeArea = areas.opciones.map((o) => ({
    label:
      o.codigo === "constructora" && constructoraSinConfigurar && sabeLaPostventa
        ? tx`${o.etiqueta} (Por configurar)`
        : o.etiqueta,
    value: o.codigo,
  }));
  const tiposDisponibles = tiposDelArea(areas.opcion(area), tipos.opciones).map((o) => ({
    label: o.etiqueta,
    value: o.codigo,
  }));
  const esAppVeciyo = area === "aplicacion";

  return (
    <>
      <Controller
        control={control}
        name="titulo"
        render={({ field }) => (
          <Input
            label={tx("Título *")}
            value={field.value}
            onChangeText={field.onChange}
            placeholder={tx("Describe brevemente el motivo")}
            error={errors.titulo?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="descripcion"
        render={({ field }) => (
          <Input
            label={tx("Descripción *")}
            value={field.value}
            onChangeText={field.onChange}
            placeholder={tx("Describe el problema con el mayor detalle posible")}
            multiline
            error={errors.descripcion?.message}
          />
        )}
      />

      <Controller
        control={control}
        name="area"
        render={({ field }) => (
          <Select
            label={tx("Categoría *")}
            value={field.value}
            options={opcionesDeArea}
            onChange={(value) => {
              const next = String(value) || "";
              if (next === "constructora" && constructoraSinConfigurar) {
                setAvisoConstructora(sabeLaPostventa);
                return;
              }
              setAvisoConstructora(false);
              field.onChange(next);
              onAreaChange(next);
            }}
            placeholder={tx("Elige una categoría")}
            error={errors.area?.message}
          />
        )}
      />
      {avisoConstructora ? (
        <Text className="text-xs text-amber-800 -mt-2">
          {tx("La administración todavía no ha puesto los datos de la constructora (Configuración › Arquitectura). Hasta entonces no se le puede mandar una PQRS.")}
        </Text>
      ) : null}

      {tiposDisponibles.length > 0 && (
        <>
          <Controller
            control={control}
            name="tipo"
            render={({ field }) => (
              <Select
                label={tx("Subcategoría *")}
                value={field.value}
                options={tiposDisponibles}
                onChange={(value) => field.onChange(String(value) || "")}
                placeholder={tx("Elige una subcategoría")}
                error={errors.tipo?.message}
              />
            )}
          />
        </>
      )}

      {/*
        Contra quien va la queja, si va contra alguien.

        `reclamo.unidad_denunciada` existe desde la primera migracion, esta
        indexada y **no la escribia ni la leia nadie**: una queja de convivencia
        --ruido, humedades, un huesped que molesta-- no tenia donde decir contra
        quien iba.

        Señala a la **vivienda**, no a la persona: es menos invasivo y es lo que
        la administracion necesita para actuar. Y solo en las quejas del
        condominio; en un reporte sobre la aplicacion no significa nada.

        Quien lo lee no cambia: la politica ya dice «quien la escribio y la
        administracion», asi que el denunciado no la ve ni sabe que existe.
      */}
      {!esAppVeciyo && viviendas.length > 0 && (
        <Controller
          control={control}
          name="unidadDenunciada"
          render={({ field }) => (
            <Select
              label={tx("¿Va contra una vivienda? (opcional)")}
              value={field.value ?? ""}
              options={[
                { value: "", label: tx("No va contra ninguna") },
                ...viviendas,
              ]}
              onChange={(valor) => field.onChange(String(valor))}
            />
          )}
        />
      )}

      {esAppVeciyo && (
        <Controller
          control={control}
          name="modelo"
          render={({ field }) => (
            <Input
              label={tx("Modelo del dispositivo *")}
              value={field.value}
              onChangeText={field.onChange}
              placeholder={tx("Ej. iPhone 15 Pro, Samsung Galaxy S24, Pixel 9")}
              error={errors.modelo?.message}
            />
          )}
        />
      )}

      <Controller
        control={control}
        name="destinatario"
        render={({ field }) => (
          <Select
            label={tx("Destinatario (opcional)")}
            value={field.value}
            options={ETIQUETAS_DESTINATARIO}
            onChange={(value) => field.onChange(String(value))}
            placeholder={tx("Elige un destinatario")}
          />
        )}
      />

      <Controller
        control={control}
        name="correo"
        render={({ field, fieldState }) => (
          <Input
            label={tx("Correo electrónico (opcional)")}
            value={field.value}
            onChangeText={field.onChange}
            placeholder={tx("correo@ejemplo.com")}
            type="email"
            error={fieldState.error?.message}
          />
        )}
      />

      {/*
        El teléfono con su país. `reclamo.codigo_pais_contacto` existe desde la
        primera migración y **nadie la escribía**: el número quedaba como texto
        libre, con o sin prefijo según quien lo escribiera, y en una PQRS ese
        teléfono es para que la administración llame.

        Dos `Controller` anidados porque este componente recibe el `control` de
        fuera --la pantalla es la que tiene el formulario-- y el campo compuesto
        necesita los dos valores a la vez. Es más feo que un `setValue`, y es lo
        que hay sin cambiar la frontera del componente.
      */}
      <Controller
        control={control}
        name="codigoPais"
        render={({ field: pais, fieldState }) => (
          <Controller
            control={control}
            name="telefono"
            render={({ field: numero }) => (
              <CampoTelefono
                label={tx("Teléfono (opcional)")}
                codigoPais={pais.value}
                onCodigoPaisChange={pais.onChange}
                telefono={numero.value}
                onTelefonoChange={numero.onChange}
                error={fieldState.error?.message}
              />
            )}
          />
        )}
      />

      <Controller
        control={control}
        name="medioContacto"
        render={({ field }) => (
          <Select
            label={tx("Medio de contacto preferido (opcional)")}
            explicacion={tx("Por dónde prefieres que te respondan. Si eliges correo o teléfono, escríbelo arriba.")}
            value={field.value}
            options={ETIQUETAS_MEDIO}
            onChange={(value) => field.onChange(String(value))}
            placeholder={tx("Elige un medio")}
          />
        )}
      />

      {adjuntos}

      <Button variant="primary" fullWidth onPress={onSubmit} disabled={enviando}>
        {enviando ? tx("Enviando...") : tx("Enviar")}
      </Button>
    </>
  );
}
