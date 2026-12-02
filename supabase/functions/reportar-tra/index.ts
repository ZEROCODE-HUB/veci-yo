/**
 * reportar-tra · manda la Tarjeta de Registro de Alojamiento al MinCIT
 *
 * Resolución 409 de 2022. El huésped principal va a `/one/` y devuelve un
 * `code`; cada acompañante va a `/two/` llevando ese `code` como `padre`.
 *
 * ----------------------------------------------------------------------------
 * Modo prueba
 * ----------------------------------------------------------------------------
 * Hay **tres** llaves, y las tres tienen que estar puestas para que algo salga
 * a internet. Ausente es apagado en todas:
 *
 *   1. El ajuste `tra_envio_real` — la llave maestra de todo Veciyo. Apagado,
 *      **nadie reporta nada**, tenga token o no. Decisión del cliente del
 *      09/10/2026: la pantalla del token ya existe, el envío todavía no. Era
 *      el secreto `TRA_ACTIVO`; desde el 28/10/2026 se cambia en Panel ›
 *      Ajustes, con confirmación.
 *   2. `suscripcion_renta_corta.tra_armado` — por vivienda, la enciende su
 *      anfitrión a mano.
 *   3. Un token guardado para esa vivienda.
 *
 * Sin alguna de las tres: **se arma el reporte y se devuelve entero, sin
 * salir.** Es la misma decisión que `enviar-correo` toma con el SMTP, y por el
 * mismo motivo: el flujo tiene que poder recorrerse de principio a fin.
 *
 * El ministerio **no tiene ambiente de pruebas** --su propio manual te manda
 * probar con Postman contra producción y tu token real-- así que esto no es
 * una comodidad: es el único sitio donde se puede probar sin declarar.
 *
 * Lo que se habría mandado queda guardado en `reporte_legal` con estado
 * `simulado`, así que se puede mirar exactamente qué iba a recibir el
 * ministerio. No es un doble: es el cuerpo de verdad, armado por el mismo
 * código, al que solo le falta salir.
 *
 * ----------------------------------------------------------------------------
 * Lo que no hace, a propósito
 * ----------------------------------------------------------------------------
 * No reintenta solo. Un reporte al Estado que se repite sin que nadie lo mire
 * puede acabar declarando dos veces la misma estancia, y deshacer eso no se
 * hace por API. Si falla, queda el error escrito y el anfitrión vuelve a
 * pulsar.
 */
import { createClient } from "jsr:@supabase/supabase-js@2";
import {
  cuerpoAcompanante,
  cuerpoPrincipal,
  loQueFalta,
  nombresTraDe,
  type FilaDeLista,
  type NombresTra,
} from "../_compartido/tra.ts";
import { parametro, type ClienteConRpc } from "../_compartido/parametros.ts";
import { CORS, responderPreflight } from "../_compartido/cors.ts";
import { sinCupo } from "../_compartido/cupo.ts";

const json = (cuerpo: unknown, status: number) =>
  new Response(JSON.stringify(cuerpo), {
    status,
    headers: { "Content-Type": "application/json", ...CORS },
  });

Deno.serve(async (req: Request) => {
  /*
    El `OPTIONS` primero. La aplicacion corre hoy **en el navegador**, y
    `functions.invoke` manda `authorization` y `content-type`, asi que el
    navegador pregunta antes de llamar. Sin esto la respuesta es 405 sin
    cabeceras y lo que llega al codigo es `Failed to fetch`.

    Los recorridos no lo veian porque corren en Node, donde no hay preflight.
  */

  const previo = responderPreflight(req);
  if (previo) return previo;

  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);

  const autorizacion = req.headers.get("Authorization");
  if (!autorizacion) return json({ error: "Falta la sesión" }, 401);

  /*
    `invitadoId`: reportar a **una** persona (QA 23/10/2026, responsable de
    producto: «botón para disparar el TRA por cada persona, y que se vea si
    quedó»). Sin él, toda la estancia, como antes.
  */
  /*
    `vistaPrevia`: devuelve lo que se va a declarar, sin anotar ni enviar
    nada. El anfitrión lo revisa y lo corrige en una ventana antes de
    confirmar (cliente, 26/10/2026), así que lo que falta no es un error
    aquí: es lo que esa ventana le pide.
  */
  let peticion: { visitaId?: string; invitadoId?: string; vistaPrevia?: boolean };
  try {
    peticion = await req.json();
  } catch {
    return json({ error: "Cuerpo inválido" }, 400);
  }
  if (!peticion.visitaId) return json({ error: "Falta visitaId" }, 400);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
  const servicio = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  /*
    Con la sesión de quien llama: es lo que decide si puede reportar esta
    estancia. La RPC comprueba que mande en la vivienda y devuelve, de paso,
    todo lo que el reporte necesita.
  */
  const comoLaPersona = createClient(url, anon, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false },
  });

  const { data: datos, error: errorDatos } = await comoLaPersona.rpc(
    "datos_para_la_tra",
    { p_visita_id: peticion.visitaId },
  );
  if (errorDatos) return json({ error: errorDatos.message }, 403);

  const filas = (datos ?? []) as Array<{
    invitado_id: string;
    es_titular: boolean;
    nombres: string;
    apellidos: string | null;
    tipo_documento: string | null;
    documento: string | null;
    ciudad_residencia: string | null;
    ciudad_procedencia: string | null;
    numero_habitacion: string;
    check_in: string;
    check_out: string;
    motivo: string | null;
    tipo_acomodacion: string;
    costo: number | null;
    nombre_establecimiento: string;
    rnt: string | null;
    tiene_token: boolean;
  }>;

  if (filas.length === 0) {
    return json({ error: "Esa estancia no tiene huéspedes que reportar" }, 400);
  }

  const titular = filas.find((f) => f.es_titular);
  if (!titular) {
    return json({ error: "Esa estancia no tiene un huésped principal" }, 400);
  }

  /*
    **No se reporta a quien todavia no ha llegado.**

    Es una regla del KT, explicita: la TRA solo se reporta «una vez confirmado
    el ingreso real del huesped», nunca antes de la reserva. Una tarjeta de
    registro de alojamiento declara que alguien **se alojo**, asi que mandarla
    el dia que se reserva es declarar un hecho que no ha pasado.

    Hasta el 09/10/2026 lo unico que la sujetaba era la condicion de un boton
    --`invitado.llego`-- en la pantalla del anfitrion. O sea la decision
    viviendo en la interfaz y no en el dato, que es el defecto mas repetido de
    este proyecto, y aqui con un agravante: lo de abajo es una declaracion
    ante el Estado que no se deshace por API.

    Se comprueba tambien en modo simulado, a proposito: ensayar un reporte que
    todavia no se puede hacer no sirve para nada, y lo que se quiere probar es
    el reporte de verdad.
  */
  const { data: visitaFila } = await comoLaPersona
    .from("visita")
    .select("ingreso_en, salida_en, moneda_costo")
    .eq("id", peticion.visitaId)
    .maybeSingle();

  if (!visitaFila?.ingreso_en) {
    return json(
      {
        error:
          "Todavía no se puede reportar: la TRA declara que el huésped se alojó, " +
          "y la portería no ha registrado su ingreso.",
      },
      409,
    );
  }
  const acompanantes = filas.filter((f) => !f.es_titular);
  const soloUno = peticion.invitadoId
    ? filas.find((f) => f.invitado_id === peticion.invitadoId) ?? null
    : null;
  if (peticion.invitadoId && !soloUno) {
    return json({ error: "Esa persona no es de esta estancia" }, 400);
  }

  const estancia = {
    numeroHabitacion: titular.numero_habitacion,
    checkIn: titular.check_in,
    checkOut: titular.check_out,
    motivo: titular.motivo,
    numeroAcompanantes: acompanantes.length,
    tipoAcomodacion: titular.tipo_acomodacion,
    costo: titular.costo,
    nombreEstablecimiento: titular.nombre_establecimiento,
    rnt: titular.rnt,
  };

  const persona = (f: typeof titular) => ({
    nombres: f.nombres,
    apellidos: f.apellidos,
    tipoDocumento: f.tipo_documento,
    documento: f.documento,
    ciudadResidencia: f.ciudad_residencia,
    ciudadProcedencia: f.ciudad_procedencia,
  });

  const monedaCosto = (visitaFila.moneda_costo as string | null) ?? null;

  const admin = createClient(url, servicio, { auth: { persistSession: false } });
  const envioReal = (await parametro(admin as unknown as ClienteConRpc, "tra_envio_real")) === "true";

  if (peticion.vistaPrevia) {
    const { data: yaReportados } = await comoLaPersona
      .from("reporte_legal")
      .select("invitado_id, estado")
      .in("invitado_id", filas.map((f) => f.invitado_id))
      .eq("tipo", "tra")
      .eq("momento", "entrada");
    const estadoDe = new Map(
      (yaReportados ?? []).map((r) => [r.invitado_id as string, r.estado as string]),
    );
    const deQuien = soloUno ? [soloUno] : filas;
    return json(
      {
        vistaPrevia: true,
        simulado: !envioReal || !titular.tiene_token,
        costo: titular.costo,
        monedaCosto,
        motivo: titular.motivo,
        numeroHabitacion: titular.numero_habitacion,
        checkIn: titular.check_in,
        checkOut: titular.check_out,
        tipoAcomodacion: titular.tipo_acomodacion,
        nombreEstablecimiento: titular.nombre_establecimiento,
        rnt: titular.rnt,
        personas: deQuien.map((f) => ({
          invitadoId: f.invitado_id,
          esTitular: f.es_titular,
          nombres: f.nombres,
          apellidos: f.apellidos,
          tipoDocumento: f.tipo_documento,
          documento: f.documento,
          ciudadResidencia: f.ciudad_residencia,
          ciudadProcedencia: f.ciudad_procedencia,
          estado: estadoDe.get(f.invitado_id) ?? null,
        })),
      },
      200,
    );
  }

  /*
    **Un costo que no está en pesos no sale como si lo estuviera.** El
    ministerio pide pesos colombianos y el huésped puede haber escrito el
    suyo en dólares o en soles. Lo convierte el anfitrión, en la ventana de
    confirmación, y al guardarlo queda en COP. Va aquí y no solo en la
    pantalla porque esta es la última puerta antes de declarar.
  */
  const llevaElCosto = !soloUno || soloUno.es_titular;
  if (llevaElCosto && titular.costo !== null && monedaCosto && monedaCosto !== "COP") {
    return json(
      {
        error:
          `El costo de la estancia está en ${monedaCosto} y el ministerio lo pide ` +
          "en pesos colombianos. Confírmalo en pesos antes de reportar.",
      },
      400,
    );
  }

  /*
    Lo que falta se comprueba **antes** de salir a internet, y entero: el error
    del ministerio no distingue qué campo está mal, así que descubrirlo de uno
    en uno serían cinco viajes para cinco faltas.
  */
  const faltan = loQueFalta(persona(soloUno ?? titular), estancia);
  if (faltan.length > 0) {
    return json(
      {
        error: `Antes de reportar al ministerio falta: ${faltan.join(", ")}.`,
        faltan,
      },
      400,
    );
  }

  // El cupo de TRA de la suscripción (01/12/2026), antes de salir a internet.
  const agotado = await sinCupo(
    admin as unknown as ClienteConRpc,
    peticion.visitaId,
    "tra",
    (soloUno ? [soloUno] : filas).map((f) => f.invitado_id),
    !envioReal || !titular.tiene_token,
  );
  if (agotado) return json({ error: agotado }, 409);

  // Quién envía: la base no acepta un reporte «enviado» sin firma.
  const { data: quien } = await comoLaPersona.auth.getUser(
    autorizacion.replace(/^Bearer /i, ""),
  );
  const enviadoPor = quien.user?.id ?? null;

  const nombres = await leerNombresTra(admin);
  const cuerpoDelTitular = cuerpoPrincipal(persona(titular), estancia, nombres);

  /** Deja constancia de lo que se mandó y de cómo fue. */
  const anotar = async (
    invitadoId: string,
    estado: string,
    enviado: unknown,
    respuesta: unknown,
    error: string | null,
  ) => {
    const { error: errorConstancia } = await admin.from("reporte_legal").upsert(
      {
        invitado_id: invitadoId,
        tipo: "tra",
        momento: "entrada",
        estado,
        rnt_referencia: titular.rnt,
        enviado,
        respuesta,
        error_detalle: error,
        enviado_por: estado === "enviado" ? enviadoPor : null,
        enviado_en: estado === "enviado" ? new Date().toISOString() : null,
      },
      { onConflict: "invitado_id,tipo,momento" },
    );
    // Ya salió (o ya falló): no se deshace, pero que conste en el registro.
    if (errorConstancia) {
      console.error(`reporte_legal de ${invitadoId} (${estado}): ${errorConstancia.message}`);
    }
  };

  /*
    La llave maestra de todo Veciyo, por encima de la de cada vivienda.

    Decision del cliente del 09/10/2026: «por ahora que esté en SIMULACIÓN,
    pero que deje escribir el TRA; eso debe funcionar SIMULADO PARA TODOS».
    O sea que un anfitrion ya puede guardar su token --la pantalla existe
    desde hoy-- y aun asi no sale nada al ministerio.

    Va **aqui y no en la pantalla**, que es el unico sitio donde sirve: es la
    ultima puerta antes de `fetch`, asi que la cierra tambien para quien llame
    a la funcion por su cuenta. Un limite que solo vive en la interfaz no es un
    limite, y aqui lo que hay al otro lado es una declaracion ante el Estado
    que no se deshace.

    Se enciende con el ajuste `tra_envio_real` (Panel › Ajustes). Nace
    apagado, a proposito: es el cuarto interruptor de esta familia
    --`invitaciones_por_correo`, `tra_armado`, `tusdatos_activo`-- y lo que hay
    detras cuesta dinero o es irreversible.
  */
  const simulacionGlobal = !envioReal;

  // ------------------------------------------------------------------------
  // Simulado: se arma, se guarda y se devuelve. No se sale a internet.
  // ------------------------------------------------------------------------
  if (simulacionGlobal || !titular.tiene_token) {
    const motivoSimulado = simulacionGlobal
      ? "Veciyo está en modo simulación: todavía no se envía nada al ministerio."
      : "Todavía no hay token del ministerio para este alojamiento";
    // Una sola persona: se anota solo la suya.
    if (soloUno) {
      const cuerpo = soloUno.es_titular
        ? cuerpoDelTitular
        : cuerpoAcompanante(persona(soloUno), estancia, 0, nombres);
      await anotar(soloUno.invitado_id, "simulado", cuerpo, null, null);
      return json(
        { enviado: false, simulado: true, motivo: motivoSimulado, principal: cuerpo },
        200,
      );
    }
    await anotar(titular.invitado_id, "simulado", cuerpoDelTitular, null, null);

    const cuerposAcompanantes = acompanantes.map((a) =>
      cuerpoAcompanante(persona(a), estancia, 0, nombres),
    );
    for (const [i, a] of acompanantes.entries()) {
      await anotar(a.invitado_id, "simulado", cuerposAcompanantes[i], null, null);
    }

    /*
      **Cual de las dos falta**, no un «no se mando» a secas. Son dos causas
      con arreglos distintos --una la resuelve el anfitrion, la otra no-- y
      adivinar cual es ya costo una tarde con el 409 del precheckin.
    */
    return json(
      {
        enviado: false,
        simulado: true,
        motivo: simulacionGlobal
          ? "Veciyo está en modo simulación: todavía no se envía nada al ministerio."
          : "Todavía no hay token del ministerio para este alojamiento",
        principal: cuerpoDelTitular,
        acompanantes: cuerposAcompanantes,
      },
      200,
    );
  }

  // ------------------------------------------------------------------------
  // Con token: el principal primero, porque su `code` agrupa a los demás.
  // ------------------------------------------------------------------------
  const rpc = admin as unknown as ClienteConRpc;
  const urlPrincipal = await parametro(rpc, "tra_url_principal");
  const urlAcompanante = await parametro(rpc, "tra_url_acompanante");

  const { data: token, error: errorToken } = await admin.rpc("token_tra_de_visita", {
    p_visita_id: peticion.visitaId,
  });
  if (errorToken || !token) {
    return json({ error: "No se pudo leer el token del alojamiento" }, 500);
  }

  /*
    Un acompañante solo: va colgado del `code` del titular, que tiene que
    estar ya reportado. Mandarlo sin `padre` lo declararía como una estancia
    suelta, y eso no se deshace.
  */
  if (soloUno && !soloUno.es_titular) {
    const { data: previo } = await admin
      .from("reporte_legal")
      .select("respuesta")
      .eq("invitado_id", titular.invitado_id)
      .eq("tipo", "tra")
      .eq("momento", "entrada")
      .eq("estado", "enviado")
      .maybeSingle();
    const codigoDelTitular = Number(
      (previo?.respuesta as Record<string, unknown> | null)?.code ??
        (previo?.respuesta as Record<string, unknown> | null)?.Code ??
        NaN,
    );
    if (!Number.isFinite(codigoDelTitular)) {
      return json(
        { error: "Primero reporta al huésped principal: los acompañantes van con su código." },
        409,
      );
    }
    const cuerpo = cuerpoAcompanante(persona(soloUno), estancia, codigoDelTitular, nombres);
    try {
      const respuesta = await fetch(urlAcompanante, {
        method: "POST",
        headers: { Authorization: `token ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(30_000),
      });
      const texto = await respuesta.text();
      if (!respuesta.ok) {
        await anotar(soloUno.invitado_id, "fallido", cuerpo, { crudo: texto }, `HTTP ${respuesta.status}`);
        return json({ error: `El ministerio rechazó el reporte (${respuesta.status})` }, 502);
      }
      await anotar(soloUno.invitado_id, "enviado", cuerpo, { crudo: texto }, null);
      return json({ enviado: true, code: codigoDelTitular }, 200);
    } catch {
      await anotar(soloUno.invitado_id, "fallido", cuerpo, null, "No se pudo hablar con el ministerio");
      return json({ error: "No se pudo hablar con el ministerio" }, 502);
    }
  }

  let code: number;
  try {
    const respuesta = await fetch(urlPrincipal, {
      method: "POST",
      headers: {
        Authorization: `token ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cuerpoDelTitular),
      signal: AbortSignal.timeout(30_000),
    });

    const texto = await respuesta.text();
    let cuerpo: Record<string, unknown> = {};
    try {
      cuerpo = JSON.parse(texto);
    } catch {
      cuerpo = { crudo: texto };
    }

    if (!respuesta.ok) {
      await anotar(
        titular.invitado_id,
        "fallido",
        cuerpoDelTitular,
        cuerpo,
        `El ministerio respondió ${respuesta.status}`,
      );
      return json(
        { error: `El ministerio rechazó el reporte (${respuesta.status})`, respuesta: cuerpo },
        502,
      );
    }

    /*
      El `code` es lo que agrupa a los acompañantes con su titular. Si no viene,
      no se sigue: mandarlos sin `padre` los declararía como estancias sueltas,
      y eso no se deshace por API.
    */
    const devuelto = Number(cuerpo.code ?? cuerpo.Code ?? NaN);
    if (!Number.isFinite(devuelto)) {
      await anotar(
        titular.invitado_id,
        "fallido",
        cuerpoDelTitular,
        cuerpo,
        "El ministerio aceptó el reporte pero no devolvió el código que agrupa a los acompañantes",
      );
      return json(
        { error: "El ministerio no devolvió el código del huésped principal", respuesta: cuerpo },
        502,
      );
    }

    code = devuelto;
    await anotar(titular.invitado_id, "enviado", cuerpoDelTitular, cuerpo, null);
    // Solo el titular: los acompañantes, cada uno con su botón.
    if (soloUno) return json({ enviado: true, code }, 200);
  } catch (error) {
    const motivo =
      error instanceof Error && error.name === "TimeoutError"
        ? "El ministerio tardó demasiado en responder"
        : "No se pudo hablar con el ministerio";
    await anotar(titular.invitado_id, "fallido", cuerpoDelTitular, null, motivo);
    return json({ error: motivo }, 502);
  }

  const problemas: string[] = [];
  for (const acompanante of acompanantes) {
    const cuerpo = cuerpoAcompanante(persona(acompanante), estancia, code, nombres);
    try {
      const respuesta = await fetch(urlAcompanante, {
        method: "POST",
        headers: {
          Authorization: `token ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(30_000),
      });
      const texto = await respuesta.text();

      if (!respuesta.ok) {
        problemas.push(`${acompanante.nombres}: el ministerio respondió ${respuesta.status}`);
        await anotar(acompanante.invitado_id, "fallido", cuerpo, { crudo: texto }, `HTTP ${respuesta.status}`);
        continue;
      }
      await anotar(acompanante.invitado_id, "enviado", cuerpo, { crudo: texto }, null);
    } catch {
      problemas.push(`${acompanante.nombres}: no se pudo mandar`);
      await anotar(acompanante.invitado_id, "fallido", cuerpo, null, "No se pudo hablar con el ministerio");
    }
  }

  return json({ enviado: true, code, acompanantes: acompanantes.length, problemas }, 200);
});

/** Las siglas de los documentos y los motivos, como los nombra el ministerio. */
async function leerNombresTra(
  admin: ReturnType<typeof createClient>,
): Promise<NombresTra> {
  const { data, error } = await admin
    .from("catalogo_opcion")
    .select("catalogo, codigo, extra")
    .in("catalogo", ["tipos_de_documento", "motivos_de_viaje"])
    .is("pais", null);
  if (error) throw new Error(`No se pudieron leer las listas de la TRA: ${error.message}`);
  const filas = (data ?? []) as Array<FilaDeLista & { catalogo: string }>;
  return nombresTraDe(
    filas.filter((f) => f.catalogo === "tipos_de_documento"),
    filas.filter((f) => f.catalogo === "motivos_de_viaje"),
    await parametro(admin as unknown as ClienteConRpc, "tra_documento_sin_equivalente"),
  );
}
