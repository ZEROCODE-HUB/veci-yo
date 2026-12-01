import { tx } from "@/shared/idioma";
import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Text } from "react-native";
import { DesplazableConTeclado } from "@/shared/layouts";
import { Button, Card, Input, SegunLaCarga, Select, estadoDe } from "@/shared/components/ui";
import { useUIStore } from "@/stores";
import { mensajeDeError } from "@/shared/utils/error.util";
import { useNavegacionPlataforma } from "../hooks/useNavegacionPlataforma";
import { usePlataforma } from "../hooks/usePlataforma";
import { paisesParaAltaDeEdificio } from "../services/plataforma.repo";
import { paisPorDefecto } from "@/shared/constants";

/**
 * Dar de alta un edificio.
 *
 * Si se da un correo, a esa persona le llega la invitación a administrarlo,
 * que se acepta en la app como todas (16/11/2026). La app le dice si tiene
 * que iniciar sesión o crear su cuenta: la plataforma no elige claves de otros.
 */

export function PlataformaEdificioNuevoScreen() {
  const navegacion = useNavegacionPlataforma();
  const addToast = useUIStore((s) => s.addToast);
  const { crear, edificios } = usePlataforma();
  /*
    Los países donde se puede dar de alta un edificio, con su moneda: de la
    tabla `pais` (`alta_de_edificio`). Solo los que tienen moneda, porque un
    edificio nace con la suya y el dinero es lo que menos se puede suponer.
  */
  const consultaDePaises = useQuery({
    queryKey: ["plataforma", "paises-de-alta"],
    queryFn: paisesParaAltaDeEdificio,
  });
  const paises = consultaDePaises.data ?? [];
  /*
    Sin los países no se sabe la moneda del edificio: mientras llegan, o si
    fallan, el selector no se ofrece vacío y el alta espera (13/11/2026).
  */
  const estadoDePaises = estadoDe(consultaDePaises);
  const sinPaises = estadoDePaises.cargando || Boolean(estadoDePaises.fallo);

  const [nombre, setNombre] = useState("");
  const [direccion, setDireccion] = useState("");
  const [ciudad, setCiudad] = useState("");
  const [pais, setPais] = useState(paisPorDefecto);
  const [correoAdmin, setCorreoAdmin] = useState("");
  const [nombreAdmin, setNombreAdmin] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});

  const [listo, setListo] = useState<Awaited<
    ReturnType<typeof crear.mutateAsync>
  > | null>(null);

  const guardar = async () => {
    const nuevos: Record<string, string> = {};
    if (!nombre.trim()) nuevos.nombre = tx("¿Cómo se llama el edificio?");
    /*
      Dos edificios con el mismo nombre en la misma ciudad casi siempre son el
      mismo, dado de alta otra vez porque el primero se quedó sin
      administración y no había otra forma de asignarla. Ya la hay, en el
      resumen.
    */
    const igual = (a?: string | null, b?: string | null) =>
      (a ?? "").trim().toLowerCase() === (b ?? "").trim().toLowerCase();
    if (
      nombre.trim() &&
      edificios.some((e) => igual(e.nombre, nombre) && igual(e.ciudad, ciudad))
    ) {
      nuevos.nombre =
        tx("Ya hay un edificio con ese nombre en esa ciudad. Si le falta administración, asígnala desde el resumen.");
    }
    if (!direccion.trim()) nuevos.direccion = tx("Hace falta la dirección");
    /*
      Si se da un correo, se pide el nombre: el correo que recibe esa persona
      empieza con él. Sin nombre llegaría «Hola,».
    */
    if (correoAdmin.trim() && !nombreAdmin.trim()) {
      nuevos.nombreAdmin = tx("¿Cómo se llama quien lo administra?");
    }
    if (
      correoAdmin.trim() &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correoAdmin.trim())
    ) {
      nuevos.correoAdmin = tx("Ese correo no parece válido");
    }
    setErrores(nuevos);
    if (Object.keys(nuevos).length > 0) return;

    try {
      const resultado = await crear.mutateAsync({
        nombre: nombre.trim(),
        direccion: direccion.trim(),
        pais,
        ciudad: ciudad.trim() || undefined,
        moneda: paises.find((p) => p.codigo === pais)?.moneda || undefined,
        correoAdmin: correoAdmin.trim() || undefined,
        nombreAdmin: nombreAdmin.trim() || undefined,
      });

      setListo(resultado);
    } catch (error) {
      addToast(
        mensajeDeError(error, tx("No se pudo dar de alta el edificio")),
        "error",
      );
    }
  };

  if (listo) {
    return (
      <DesplazableConTeclado
        className="flex-1 bg-gray-50"
        contentContainerClassName="p-4 gap-4"
      >
        <Card className="p-4">
          <Text className="text-base font-semibold text-gray-900">
            {tx`${nombre} ya existe`}
          </Text>
          {listo.administracion ? (
            <>
              {/*
                Desde el 16/11/2026 la administración es una invitación que se
                acepta en la app, como la del guardia: hasta entonces el
                edificio sigue sin nadie.
              */}
              <Text className="mt-2 text-sm text-gray-900">
                {tx`Invitamos a ${nombreAdmin.trim()} a administrar el edificio.`}
              </Text>
              {listo.administracion.correo.enviado ? (
                <Text className="mt-2 text-sm text-gray-600">
                  {tx`Le llegó un correo a ${correoAdmin.trim()}: al abrirlo, la app le dice si tiene que iniciar sesión o crear su cuenta, y acepta la invitación.`}
                </Text>
              ) : (
                <Text selectable className="mt-2 text-sm text-danger">
                  {tx`No salió el correo: ${listo.administracion.correo.motivo}. Pásale tú este enlace: ${listo.administracion.enlace ?? ""}`}
                </Text>
              )}
            </>
          ) : listo.fallo ? (
            <Text className="mt-2 text-sm text-danger">
              {tx`No se pudo asignar la administración: ${listo.fallo}. Vuelve a intentarlo desde el resumen.`}
            </Text>
          ) : (
            <Text className="mt-2 text-sm text-gray-600">
              {tx("Todavía no tiene administración. Cuando sepas a quién dársela, hazlo desde el resumen: junto al edificio sale «Asignar su administración».")}
            </Text>
          )}
          <Button
            variant="secondary"
            onPress={() => navegacion.goBack()}
            fullWidth
            style={{ marginTop: 8 }}
          >
            {tx("Volver al panel")}
          </Button>
        </Card>
      </DesplazableConTeclado>
    );
  }

  return (
    <DesplazableConTeclado
      className="flex-1 bg-gray-50"
      contentContainerClassName="p-4 gap-4"
    >
      <Card className="gap-4 p-4">
        <Text className="text-base font-semibold text-gray-900">
          {tx("El edificio")}
        </Text>
        <Input
          label={tx("Nombre *")}
          value={nombre}
          onChangeText={setNombre}
          placeholder={tx("Las Barranqueras 246")}
          error={errores.nombre}
        />
        <Input
          label={tx("Dirección *")}
          value={direccion}
          onChangeText={setDireccion}
          placeholder={tx("Carrera 5 #26-10")}
          error={errores.direccion}
        />
        <Input
          label={tx("Ciudad (opcional)")}
          value={ciudad}
          onChangeText={setCiudad}
          placeholder={tx("Bogotá")}
        />
        <SegunLaCarga estado={estadoDePaises} texto={tx("los países")} forma="lineas" cuantos={1} enLinea>
          <Select
            label={tx("País *")}
            value={pais}
            options={paises.map((p) => ({ label: p.nombre, value: p.codigo }))}
            onChange={(valor) => setPais(String(valor))}
          />
        </SegunLaCarga>
      </Card>

      <Card className="gap-4 p-4">
        <Text className="text-base font-semibold text-gray-900">
          {tx("Su administración")}
        </Text>
        <Text className="text-xs leading-5 text-gray-500">
          {tx("Queda de administración en el acto y le avisamos por correo; si no tiene cuenta, se la creamos. A partir de ahí el edificio es suyo: las torres, las viviendas y la gente los da de alta ella, no la plataforma.")}
        </Text>
        <Input
          label={tx("Correo (opcional)")}
          value={correoAdmin}
          onChangeText={setCorreoAdmin}
          type="email"
          placeholder={tx("administracion@eledificio.com")}
          error={errores.correoAdmin}
        />
        <Input
          label={correoAdmin.trim() ? tx("A nombre de *") : tx("A nombre de (opcional)")}
          value={nombreAdmin}
          onChangeText={setNombreAdmin}
          placeholder={tx("Nombre de quien va a administrar")}
          error={errores.nombreAdmin}
        />
      </Card>

      <Button onPress={guardar} fullWidth loading={crear.isPending} disabled={sinPaises}>
        {tx("Dar de alta el edificio")}
      </Button>
    </DesplazableConTeclado>
  );
}
