import {
  CLAVE_SERVICIO,
  CUENTA,
  MARCA_PRUEBA,
  URL,
  api,
  entrar,
  type Respuesta,
  type Sesion,
} from "./apoyo";

/**
 * Borra las reservas de prueba antes de que arranque la suite.
 *
 * Estaba como una función que cada archivo tenía que acordarse de llamar, y
 * `huesped.test.ts` no la llamaba: dejó **cincuenta y nueve reservas
 * idénticas** en la piscina, todas el 15/11/2026 de 10 a 12. Nadie se enteró
 * hasta que el disparador de cupos simultáneos empezó a rechazar la número
 * sesenta y las dos pruebas se pusieron rojas.
 *
 * Aquí corre una sola vez, antes que todo, y ningún archivo puede olvidarla.
 *
 * **Lo que no se barre nunca: `condominio`, `torre`, `unidad` ni las
 * membresías.** El segundo condominio de prueba --«[prueba] Mirador del Este»,
 * el que existe para poder comprobar el aislamiento entre edificios-- lleva la
 * marca en el nombre, y es **semilla, no basura**: si alguien añade esas tablas
 * a este barrido, se lleva por delante los 14 casos de
 * `aislamiento-entre-condominios.test.ts` y vuelve a dejar sin probar el
 * requisito de seguridad central. Se siembra con
 * `supabase/herramientas/sembrar-segundo-condominio.mjs`.
 */
/**
 * El prefijo por el que se barre.
 *
 * `MARCA_PRUEBA` es `[prueba]`, con corchete de cierre, pero no todas las
 * pruebas marcan igual: la de correspondencia escribe
 * `[prueba correspondencia] DHL`, que **no** casa con `[prueba]%`. Se barre por
 * `[prueba`, que las cubre todas y sigue sin poder confundirse con un dato del
 * cliente.
 */
const PREFIJO = MARCA_PRUEBA.replace("]", "");

/** `like.` de PostgREST, ya codificado. */
const like = encodeURIComponent(PREFIJO + "%");

/*
  `setup` y `teardown` con nombre, no un `default`: vitest solo reconoce el
  cierre si se exporta asi, y con `export default` el barrido del final **no
  llegaba a ejecutarse** --comprobado contando: un reclamo de la corrida seguia
  en la base despues de terminar--.
*/
/** Los barridos de avisos huérfanos se quedan en el edificio de prueba. */
const CONDOMINIO_DE_PRUEBA = "11111111-1111-1111-1111-111111111111";

/**
 * Las filas de una lectura, o ninguna diciendo por qué.
 *
 * Una lectura rechazada --un 429 del cupo de inicios, una sesión caída--
 * devuelve un objeto de error, no una lista, y el `.map` de detrás tumbaba el
 * cierre entero de la suite (04/12/2026: «map is not a function»). Se avisa y
 * se sigue: la próxima corrida lo vuelve a barrer.
 */
function filas<T>(r: Respuesta<T[]>, que: string): T[] {
  if (Array.isArray(r.datos)) return r.datos;
  console.warn(`[limpieza] no se pudieron leer ${que}: ${r.estado} ${r.mensaje ?? ""}`);
  return [];
}

export async function setup() {
  await barrer();
}

/**
 * Y otra vez al terminar.
 *
 * Barriendo solo al empezar, la basura de **la ultima corrida** se queda en la
 * base hasta que alguien vuelva a lanzar la suite: si nadie lo hace, ahi sigue.
 * Asi se acumularon sesenta y ocho anuncios de prueba, que son los que se ven
 * en la aplicacion.
 *
 * Al empezar tambien, no solo al terminar: una corrida que se interrumpe --el
 * sistema mato una esta tarde por falta de memoria-- no llega a su teardown.
 */
export async function teardown() {
  await barrer();
}

async function barrer() {
  const marcela = await entrar(CUENTA.admin);

  /*
    Lo que una corrida interrumpida deja atras.

    Cada prueba limpia lo suyo al terminar, pero un `afterAll` no corre si el
    proceso muere a medias --y paso: el sistema mato la suite por falta de
    memoria y dejo ocho paquetes, diez reclamos y **sesenta y ocho anuncios** de
    prueba en el Supabase del cliente, que son los que se ven en la aplicacion--.

    Todas estas tablas cascadean lo suyo (incidencias, adjuntos, opciones y
    votos), asi que basta con borrar la fila de cabecera.
  */
  await api(marcela, `/rest/v1/reserva_zona?comentarios=like.${like}`, { metodo: "DELETE" });
  await api(marcela, `/rest/v1/correspondencia?empresa=like.${like}`, { metodo: "DELETE" });
  await api(marcela, `/rest/v1/publicacion?titulo=like.${like}`, { metodo: "DELETE" });
  /*
    Las invitaciones. Cada corrida deja unas cuantas --el control positivo de
    administracion, las del coadministrador, las del huesped-- y no las borraba
    nadie: 188 filas acumuladas el 30/09/2026.

    No se ven en la aplicacion --todas acaban `aceptada` o `revocada`, y la
    pantalla solo lista las pendientes-- pero crecen sin freno en la base del
    cliente, que es lo mismo que pasaba con los reclamos antes de marcarlos.

    Y con la clave de servicio, por el mismo motivo que los reclamos:
    `invitacion` **no tiene politica de DELETE** --solo lectura y revocacion--
    asi que con sesion de persona el borrado responde exito y no borra nada. Se
    vio contando: la primera version dejo las filas marcadas ahi.
  */
  await borrarConLaClaveDeServicio(`invitacion?nombre=like.${like}`);
  await barrerAvisosDeAnuncio();
  await barrerReclamosDePrueba(marcela);
  await barrerVisitasDePrueba(marcela);
  await barrerAvisosDeEstanciasQueYaNoEstan();
  await barrerAvisosDeReservasQueYaNoEstan();
  await devolverLaPorteria();

  await comprobarQueNoQuedaNada(marcela);
}

/**
 * Los avisos de los anuncios de prueba.
 *
 * Apareció el 05/10/2026, el mismo día que se conectó el aviso: desde que
 * publicar un anuncio **notifica**, cada anuncio que crea una prueba deja una
 * fila de `notificacion` por cada vecino de la audiencia. Tres por anuncio, y
 * `anuncios.test.ts` y `votacion.test.ts` crean una docena entre los dos.
 *
 * Borrar el anuncio no se las lleva: `notificacion.entidad_id` **no es una
 * clave foránea** --apunta a tablas distintas según el motivo-- así que quedan
 * huérfanas, y huérfanas se ven igual en la campana del cliente.
 *
 * Es exactamente lo que ya pasó con `anotaciones_ingreso`, que el barrido no
 * miraba: trece en un día, todas en la lista de la 102.
 *
 * Se barren por el **mensaje**, que lleva el título del anuncio y por tanto la
 * marca `[prueba`. Y con la clave de servicio: `notificacion` solo tiene
 * política de lectura y de marcar leída, así que con sesión de persona el
 * borrado responde éxito y no borra nada.
 */
async function barrerAvisosDeAnuncio() {
  await borrarConLaClaveDeServicio(`notificacion?mensaje=like.${like}`);
}

/**
 * Los avisos al anfitrión de estancias que ya no existen (15/10/2026).
 *
 * Desde el 14/10/2026 el anfitrión recibe avisos de sus huéspedes —«un huésped
 * necesita tu aprobación», salidas, preregistros pendientes—, y las pruebas
 * que crean estancias en la 102 se los mandan a Sofía. Su mensaje lleva el
 * nombre del huésped, no la marca `[prueba`, así que el barrido de arriba no
 * los veía; y las pruebas que usan su propia limpieza en vez de
 * `retirarEstancia` no los borraban. Aparecieron siete en su Inicio.
 *
 * Una estancia de verdad no se borra nunca, así que un aviso de estancia que
 * apunta a una visita que ya no está solo puede venir de una prueba.
 */
async function barrerAvisosDeEstanciasQueYaNoEstan() {
  const cabeceras = {
    apikey: CLAVE_SERVICIO,
    Authorization: `Bearer ${CLAVE_SERVICIO}`,
  };
  const motivos =
    "huesped_salida_parcial,huesped_salida,verificacion_requiere_revision,menor_por_revisar,preregistro_incompleto";
  const avisos = (await (
    await fetch(
      `${URL}/rest/v1/notificacion?select=id,entidad_id&entidad_tipo=eq.visita&tipo=in.(${motivos})&condominio_id=eq.${CONDOMINIO_DE_PRUEBA}`,
      { headers: cabeceras },
    )
  ).json()) as Array<{ id: string; entidad_id: string | null }>;
  const visitas = [...new Set(avisos.map((a) => a.entidad_id).filter(Boolean))];
  if (visitas.length === 0) return;
  const siguen = new Set(
    ((await (
      await fetch(`${URL}/rest/v1/visita?select=id&id=in.(${visitas.join(",")})`, {
        headers: cabeceras,
      })
    ).json()) as Array<{ id: string }>).map((v) => v.id),
  );
  const huerfanos = avisos.filter((a) => a.entidad_id && !siguen.has(a.entidad_id));
  if (huerfanos.length > 0) {
    await borrarConLaClaveDeServicio(
      `notificacion?id=in.(${huerfanos.map((a) => a.id).join(",")})`,
    );
  }
}

/**
 * Los avisos de reservas que ya no existen (15/10/2026).
 *
 * Desde ese día una reserva que la portería o la administración crea, cambia o
 * cancela avisa a la vivienda, y aprobar o rechazar ya avisaba. Las pruebas
 * crean reservas a montones y las borran al terminar, pero el aviso se queda:
 * `entidad_id` no es clave foránea. Se encontraron más de cinco mil en la
 * campana de Sofía.
 *
 * Una reserva de verdad no se borra --se cancela, que deja constancia--, así
 * que un aviso cuya reserva ya no está solo puede venir de una prueba. Va por
 * tandas: los `in.(...)` con miles de ids no caben en una URL.
 */
async function barrerAvisosDeReservasQueYaNoEstan() {
  /*
    Desde el 11/11/2026 la misma pasada, para todo lo que avisa y las pruebas
    borran: PQRS, paquetes, reconocimientos y llamadas. Y solo en el edificio
    de prueba: hasta ese día miraba la base entera, y en la base hay edificios
    de verdad, con avisos de sus vecinos.
  */
  for (const tabla of ["reserva_zona", "reclamo", "correspondencia", "reconocimiento", "llamada_internet"]) {
    await barrerAvisosHuerfanos(tabla);
  }
}

async function barrerAvisosHuerfanos(tabla: string) {
  const cabeceras = {
    apikey: CLAVE_SERVICIO,
    Authorization: `Bearer ${CLAVE_SERVICIO}`,
  };
  const avisos = (await (
    await fetch(
      `${URL}/rest/v1/notificacion?select=id,entidad_id&entidad_tipo=eq.${tabla}&condominio_id=eq.${CONDOMINIO_DE_PRUEBA}&order=created_at.desc&limit=1000`,
      { headers: cabeceras },
    )
  ).json()) as Array<{ id: string; entidad_id: string | null }>;
  const reservas = [...new Set(avisos.map((a) => a.entidad_id).filter(Boolean))] as string[];
  const siguen = new Set<string>();
  for (let i = 0; i < reservas.length; i += 100) {
    const tanda = reservas.slice(i, i + 100);
    const filas = (await (
      await fetch(`${URL}/rest/v1/${tabla}?select=id&id=in.(${tanda.join(",")})`, {
        headers: cabeceras,
      })
    ).json()) as Array<{ id: string }>;
    for (const f of filas) siguen.add(f.id);
  }
  const huerfanos = avisos.filter((a) => a.entidad_id && !siguen.has(a.entidad_id));
  for (let i = 0; i < huerfanos.length; i += 100) {
    await borrarConLaClaveDeServicio(
      `notificacion?id=in.(${huerfanos.slice(i, i + 100).map((a) => a.id).join(",")})`,
    );
  }
}

/**
 * Que el guardia vuelva a estar de alta.
 *
 * `administracion-guardias-y-turnos` da de baja al guardia de verdad --no hay
 * otro con quien probarlo-- y lo devuelve en su `afterAll`. Si la corrida muere
 * antes, se queda dado de baja, y entonces **el condominio se queda sin
 * porteria**: `es_guardia_de_condominio` mira `activo`, asi que deja de ver las
 * visitas, la paqueteria, los chats, los vehiculos y el tablon.
 *
 * Lo caro es como se lee. La siguiente corrida saca cincuenta y cinco casos
 * rojos repartidos por dieciocho archivos --403 al insertar, listas vacias,
 * «expected 0 to be greater than 0»-- y ninguno menciona al guardia. Parece que
 * alguien rompio media aplicacion, y lo unico que pasa es que la porteria esta
 * despedida desde una corrida que alguien corto.
 *
 * Con la clave de servicio, que no pasa por RLS: si la porteria esta caida,
 * tampoco se puede arreglar desde la sesion de nadie.
 *
 * Solo en el edificio de prueba. Hasta el 04/12/2026 el filtro no llevaba
 * condominio, y con edificios reales en la base cada corrida habria devuelto
 * el alta a un guardia que su administracion dio de baja.
 */
async function devolverLaPorteria() {
  await fetch(
    `${URL}/rest/v1/membresia_condominio?condominio_id=eq.${CONDOMINIO_DE_PRUEBA}&rol=eq.guardia&activo=is.false`,
    {
      method: "PATCH",
      headers: {
        apikey: CLAVE_SERVICIO,
        Authorization: `Bearer ${CLAVE_SERVICIO}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ activo: true }),
    },
  );
}

/**
 * Borrar saltandose RLS.
 *
 * Varias tablas de este proyecto **no tienen politica de DELETE** a proposito
 * --`reclamo` porque una PQRS se resuelve y no se hace desaparecer,
 * `invitacion` porque es constancia de a quien se invito-- y eso esta bien. Lo
 * que no vale es que la limpieza crea que borro: sin politica, el `delete`
 * responde exito y no toca ninguna fila.
 */
async function borrarConLaClaveDeServicio(ruta: string) {
  await fetch(`${URL}/rest/v1/${ruta}`, {
    method: "DELETE",
    headers: {
      apikey: CLAVE_SERVICIO,
      Authorization: `Bearer ${CLAVE_SERVICIO}`,
      "Content-Type": "application/json",
    },
  });
}

/**
 * Los reclamos, que no se pueden borrar y ademas dejan archivos.
 *
 * `reclamo` solo tiene politicas de alta, gestion y lectura: **no de borrado**,
 * y esta bien que asi sea --una PQRS se resuelve, no se hace desaparecer--. Con
 * sesion de persona el `delete` responde exito y no borra nada, que es como se
 * acumularon diez sin que ninguna corrida se pusiera roja: el `afterAll` del
 * recorrido de PQRS llevaba dias sin borrar y nadie lo veia.
 *
 * `adjunto_reclamo` cascadea, pero el fichero del bucket `pqrs` no se va con la
 * fila: quedaria un archivo privado que ya no puede ver ni referenciar nadie.
 * Se retiran primero los ficheros y despues las filas.
 */
async function barrerReclamosDePrueba(marcela: Sesion) {
  const reclamos = await api<Array<{ id: string }>>(
    marcela,
    `/rest/v1/reclamo?titulo=like.${like}&select=id`,
  );
  const ids = filas(reclamos, "reclamos").map((r) => r.id);
  if (!ids.length) return;

  const adjuntos = await api<Array<{ ruta: string }>>(
    marcela,
    `/rest/v1/adjunto_reclamo?reclamo_id=in.(${ids.join(",")})&select=ruta`,
  );
  const rutas = filas(adjuntos, "adjuntos").map((a) => a.ruta).filter(Boolean);
  if (rutas.length) {
    await fetch(`${URL}/storage/v1/object/pqrs`, {
      method: "DELETE",
      headers: {
        apikey: CLAVE_SERVICIO,
        Authorization: `Bearer ${CLAVE_SERVICIO}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefixes: rutas }),
    });
  }

  await fetch(`${URL}/rest/v1/reclamo?titulo=like.${like}`, {
    method: "DELETE",
    headers: {
      apikey: CLAVE_SERVICIO,
      Authorization: `Bearer ${CLAVE_SERVICIO}`,
      "Content-Type": "application/json",
    },
  });
}

/**
 * Cuenta lo que quedo y lo dice en voz alta.
 *
 * Un `delete` que no borra responde exito igual --ya paso con `reporte_legal`--,
 * asi que lo unico que no miente es contar despues. No se lanza: una limpieza
 * que tumba la suite entera por una fila huerfana seria peor que el problema.
 */
async function comprobarQueNoQuedaNada(marcela: Sesion) {
  const sitios: Array<[string, string]> = [
    ["reserva_zona", "comentarios"],
    ["correspondencia", "empresa"],
    ["publicacion", "titulo"],
    ["reclamo", "titulo"],
    ["visita", "profesion"],
    ["invitacion", "nombre"],
    /*
      Y los avisos de los anuncios de prueba. Van aquí porque es donde se
      cuenta: contar antes y después es lo único que no miente, y ya pasó que
      la primera versión de un barrido dejara las filas marcadas ahí.
    */
    ["notificacion", "mensaje"],
  ];
  for (const [tabla, columna] of sitios) {
    const r = await api<Array<{ id: string }>>(
      marcela,
      `/rest/v1/${tabla}?${columna}=like.${like}&select=id`,
    );
    const n = filas(r, tabla).length;
    if (n > 0) {
      console.warn(`[limpieza] quedaron ${n} fila(s) de prueba en ${tabla}`);
    }
  }
}

/**
 * Retira las visitas marcadas que sobrevivieron a corridas anteriores.
 *
 * Cada recorrido limpia lo suyo en su `afterAll`, pero eso **se traga los
 * fallos**: `supabase-js` no lanza cuando el borrado se rechaza, asi que la
 * suite sigue en verde y la fila se queda. Se vieron mirando la aplicacion, no
 * la suite.
 *
 * Y el borrado se rechaza de verdad. `reporte_legal` y
 * `verificacion_antecedentes` apuntan al invitado con `on delete restrict` --y
 * esta bien que asi sea: una presentacion a TRA/SIRE y un chequeo de
 * antecedentes son constancias que no deben desaparecer porque alguien borre
 * una visita--. El resultado es un 409 que nadie miraba.
 *
 * A la aplicacion no le afecta: `eliminarVisita` es un borrado **logico**. Es
 * la limpieza de las pruebas la que borra en duro y tiene que abrirse paso.
 *
 * Se barre por las dos marcas que usan los recorridos --la profesion de la
 * visita y el nombre del invitado--, porque no todos marcan la misma. Lo que no
 * lleve `[prueba]` no se toca: es dato del cliente.
 */
async function barrerVisitasDePrueba(marcela: Sesion) {
  const marca = like;

  const porProfesion = await api<Array<{ id: string }>>(
    marcela,
    `/rest/v1/visita?profesion=like.${marca}&select=id`,
  );
  /*
    Y por la anotacion de ingreso, que es donde marcan los recorridos del
    huesped. Sin esto no las barria nadie: sus invitados se llaman «Camila» o
    «Andres», no «[prueba] algo», asi que no casaban por ninguno de los dos
    filtros de arriba. Se acumularon trece en un dia --y se vieron, porque
    salen en la lista de visitas de la 102--.
  */
  const porAnotacion = await api<Array<{ id: string }>>(
    marcela,
    `/rest/v1/visita?anotaciones_ingreso=like.${marca}&select=id`,
  );
  // `api` devuelve `{ estado, datos, mensaje }`, no el array pelado.
  const porInvitado = await api<Array<{ visita_id: string | null }>>(
    marcela,
    `/rest/v1/invitado?nombre=like.${marca}&select=visita_id`,
  );

  const ids = [
    ...new Set([
      ...filas(porProfesion, "visitas por profesión").map((v) => v.id),
      ...filas(porAnotacion, "visitas por anotación").map((v) => v.id),
      ...filas(porInvitado, "invitados").map((i) => i.visita_id).filter(Boolean),
    ]),
  ] as string[];

  for (const id of ids) {
    const invitados = await api<Array<{ id: string }>>(
      marcela,
      `/rest/v1/invitado?visita_id=eq.${id}&select=id`,
    );
    for (const { id: invitadoId } of filas(invitados, "invitados de la visita")) {
      /*
        El reporte legal se retira con la clave de **servicio**, y no por
        comodidad: `reporte_legal` solo tiene politicas de alta, cambio y
        lectura. No tiene borrado, y esta bien que no lo tenga --una
        presentacion a TRA/SIRE es una constancia ante una autoridad--. Con
        sesion de persona el `delete` responde exito y no borra nada, y la
        visita se queda atascada en un 409 que nadie mira.

        Estrecho a proposito: por `invitado_id`, y solo de los invitados de una
        visita ya marcada `[prueba]`.
      */
      await fetch(
        `${URL}/rest/v1/reporte_legal?invitado_id=eq.${invitadoId}`,
        {
          method: "DELETE",
          headers: {
            apikey: CLAVE_SERVICIO,
            Authorization: `Bearer ${CLAVE_SERVICIO}`,
            "Content-Type": "application/json",
          },
        },
      );
      /*
        La verificacion tambien con la clave de servicio, y por el mismo
        motivo que el reporte legal: `verificacion_antecedentes` apunta al
        invitado con RESTRICT --es constancia de un hecho y de un cobro-- asi
        que mientras siga ahi la visita no se puede borrar, y el `delete` de
        una persona responde exito sin borrar nada.
      */
      await fetch(
        `${URL}/rest/v1/verificacion_antecedentes?invitado_id=eq.${invitadoId}`,
        {
          method: "DELETE",
          headers: {
            apikey: CLAVE_SERVICIO,
            Authorization: `Bearer ${CLAVE_SERVICIO}`,
            "Content-Type": "application/json",
          },
        },
      );
    }
    await api(marcela, `/rest/v1/visita?id=eq.${id}`, { metodo: "DELETE" });
  }

}
