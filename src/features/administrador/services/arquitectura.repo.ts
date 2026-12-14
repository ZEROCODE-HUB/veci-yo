import { tx } from "@/shared/idioma";
import { supabase } from "@/shared/services/supabase";
import { ahora, haciaLaBase } from "@/shared/utils/reloj.util";
import { paisPorDefecto } from "@/shared/constants";
import type { Fila } from "@/shared/types";
import type {
  Deposito,
  Porteria,
  Torre,
  Unidad,
} from "@/stores/admin-store";
import type { Database } from "@/shared/types/database.types";
import { planDeTorre, type PedidoDeTorre } from "../helpers/arquitectura.helpers";

type TipoPorteriaDB = Database["public"]["Enums"]["tipo_porteria"];
type EstadoUnidadDB = Database["public"]["Enums"]["estado_unidad"];
type TipoEstacionamientoDB = Database["public"]["Enums"]["tipo_estacionamiento"];

/**
 * Arquitectura del condominio: torres, unidades, depósitos, estacionamientos y
 * porterías.
 *
 * Dos cosas cambian respecto del prototipo:
 *
 * 1. Los conteos (pisos, sótanos, cocheras, entradas) eran `string`. En la base
 *    son enteros, así que la traducción ocurre aquí y no en cada pantalla.
 * 2. Los estacionamientos eran un contador global `{total, ocupados}` más un
 *    mapa `spot -> clave`. Ahora son filas, así que la ocupación se puede
 *    auditar y liberar sin condiciones de carrera.
 */

const txt = (v?: number | null) => (v === null || v === undefined ? "" : String(v));

function idNumerico(uuid: string): number {
  let hash = 0;
  for (let i = 0; i < uuid.length; i += 1) hash = (hash * 31 + uuid.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

// ---------------------------------------------------------------------------
// Torres
// ---------------------------------------------------------------------------

function mapearTorre(fila: Fila<"torre">): Torre {
  return {
    uuid: fila.id,
    id: idNumerico(fila.id),
    numero: fila.numero,
    nombre: fila.nombre,
    descripcion: fila.descripcion ?? "",
    pisos: txt(fila.pisos),
    almacenPrivados: txt(fila.almacenes_privados),
    depto: txt(fila.departamentos_declarados),
    penthouse: txt(fila.penthouses),
    nomenclaturaDesde: fila.nomenclatura_desde ?? "",
    nomenclaturaHasta: fila.nomenclatura_hasta ?? "",
    ubicacionParkingVisitas: fila.ubicacion_cocheras_visitas ?? "",
  } as Torre;
}

/*
  Sótanos, cocheras y entradas ya no se escriben (10/12/2026): eran cifras
  tecleadas que no tenían por qué coincidir con lo creado. Se cuentan de los
  estacionamientos, niveles y garitas que de verdad existen. Las columnas se
  quedan en la base porque las apps instaladas todavía las leen.

  Lo mismo con pisos, departamentos por torre, penthouse, almacenes y la
  ubicación del estacionamiento de visitas (11/12/2026, el cliente no entendía
  para qué estaban): no se escriben más. Al no mandarlos, editar una torre no
  borra lo que ya había.
*/
function torreHaciaFila(datos: Partial<Torre>) {
  return {
    nombre: datos.nombre,
    descripcion: datos.descripcion || null,
    nomenclatura_desde: datos.nomenclaturaDesde || null,
    nomenclatura_hasta: datos.nomenclaturaHasta || null,
  };
}

// ---------------------------------------------------------------------------
// Consulta única
// ---------------------------------------------------------------------------

/** Un nivel de estacionamiento del edificio (16/11/2026). */
export interface NivelDeEstacionamiento {
  uuid: string;
  nombre: string;
  nomenclatura: string;
  orden: number;
  /** Las torres que usan este nivel (10/12/2026). Vacío = todavía sin enlazar. */
  torreIds: string[];
}

/** Garita ↔ torre y nivel ↔ torre, tal como están en la base. */
export interface EnlacesDeArquitectura {
  garitasDeTorre: Array<{ porteriaId: string; torreId: string }>;
  nivelesDeTorre: Array<{ nivelId: string; torreId: string }>;
}

export interface Arquitectura {
  torres: Torre[];
  unidades: Unidad[];
  depositos: Deposito[];
  porterias: Porteria[];
  niveles: NivelDeEstacionamiento[];
  enlaces: EnlacesDeArquitectura;
  estacionamientos: Array<{
    uuid: string;
    codigo: string;
    ubicacion: string;
    tipo: TipoEstacionamientoDB;
    unidadId: string | null;
    torreNumero: number | null;
    ocupado: boolean;
    torreId: string | null;
    /** El nivel donde está; vacío en los de antes del 16/11/2026. */
    nivelId: string | null;
    /** Su nombre («Sótano 1»), para enseñarlo junto al código. */
    nivel: string;
  }>;
}

/**
 * `condominioId`: el edificio del rol activo. Sin él trae **todo lo que RLS
 * deja ver**, y quien administra un edificio y además vive o es guardia en
 * otro veía las torres y viviendas de los dos mezcladas: varios «101», y el
 * índice de votación se editaba en la vivienda del otro edificio (20/11/2026,
 * cuenta multirol del cliente).
 */
export async function obtenerArquitectura(condominioId?: string): Promise<Arquitectura> {
  let torreQ = supabase.from("torre").select("*").is("deleted_at", null);
  let unidadQ = supabase
    .from("unidad")
    .select("id, codigo, piso, estado, tipologia_id, indice_votacion, torre:torre_id ( id, numero )")
    .is("deleted_at", null);
  let depositoQ = supabase
    .from("deposito")
    .select("id, codigo, ubicacion, unidad_id, torre:torre_id ( numero ), unidad:unidad_id ( codigo )");
  let porteriaQ = supabase.from("porteria").select("*").is("deleted_at", null);
  let estacionamientoQ = supabase
    .from("estacionamiento")
    /*
      En una sola pieza y no concatenando: Supabase deduce el tipo de la
      respuesta **del literal** del `select`.
    */
    .select(
      `id, codigo, ubicacion, tipo, unidad_id, nivel_id, torre_id,
       torre:torre_id ( numero ),
       asignaciones:asignacion_estacionamiento ( liberado_en )`,
    );
  let nivelQ = supabase.from("nivel_estacionamiento").select("id, nombre, nomenclatura, orden");
  let garitaTorreQ = supabase.from("torre_porteria").select("porteria_id, torre_id");
  let nivelTorreQ = supabase.from("nivel_torre").select("nivel_id, torre_id");
  if (condominioId) {
    torreQ = torreQ.eq("condominio_id", condominioId);
    unidadQ = unidadQ.eq("condominio_id", condominioId);
    depositoQ = depositoQ.eq("condominio_id", condominioId);
    porteriaQ = porteriaQ.eq("condominio_id", condominioId);
    estacionamientoQ = estacionamientoQ.eq("condominio_id", condominioId);
    nivelQ = nivelQ.eq("condominio_id", condominioId);
    garitaTorreQ = garitaTorreQ.eq("condominio_id", condominioId);
    nivelTorreQ = nivelTorreQ.eq("condominio_id", condominioId);
  }

  const [torres, unidades, depositos, porterias, estacionamientos, niveles, garitaTorre, nivelTorre] =
    await Promise.all([
      torreQ.order("numero"),
      unidadQ.order("codigo"),
      depositoQ.order("codigo"),
      porteriaQ.order("nombre"),
      estacionamientoQ.order("codigo"),
      nivelQ.order("orden").order("nombre"),
      garitaTorreQ,
      nivelTorreQ,
    ]);
  for (const r of [torres, unidades, depositos, porterias, estacionamientos, niveles, garitaTorre, nivelTorre]) {
    if (r.error) throw r.error;
  }

  const enlaces: EnlacesDeArquitectura = {
    garitasDeTorre: (garitaTorre.data ?? []).map((e) => ({ porteriaId: e.porteria_id, torreId: e.torre_id })),
    nivelesDeTorre: (nivelTorre.data ?? []).map((e) => ({ nivelId: e.nivel_id, torreId: e.torre_id })),
  };
  const torresDe = (lista: Array<{ id: string; torreId: string }>, id: string) =>
    lista.filter((e) => e.id === id).map((e) => e.torreId);
  const deGarita = enlaces.garitasDeTorre.map((e) => ({ id: e.porteriaId, torreId: e.torreId }));
  const deNivel = enlaces.nivelesDeTorre.map((e) => ({ id: e.nivelId, torreId: e.torreId }));

  // El nombre del nivel va junto al código en todas partes (16/11/2026): se
  // pide aparte y se cruza aquí, una vez.
  const nombreDelNivel = new Map((niveles.data ?? []).map((n) => [n.id, n.nombre]));

  /*
    Los estacionamientos privados de cada vivienda (09/11/2026, Correcciones
    fila 8): ya se cargaban aquí, pero a la vivienda no le llegaban y el
    directorio decía «Estac: 0» en todas.
  */
  const privadosPorUnidad = new Map<string, { codigo: string; ubicacion: string; nivel: string }[]>();
  for (const e of estacionamientos.data ?? []) {
    if (e.tipo === "visitante" || !e.unidad_id) continue;
    const lista = privadosPorUnidad.get(e.unidad_id) ?? [];
    lista.push({
      codigo: e.codigo,
      ubicacion: e.ubicacion ?? "",
      nivel: e.nivel_id ? nombreDelNivel.get(e.nivel_id) ?? "" : "",
    });
    privadosPorUnidad.set(e.unidad_id, lista);
  }

  return {
    torres: (torres.data ?? []).map((f) => ({
      ...mapearTorre(f),
      garitaIds: enlaces.garitasDeTorre.filter((e) => e.torreId === f.id).map((e) => e.porteriaId),
      nivelIds: enlaces.nivelesDeTorre.filter((e) => e.torreId === f.id).map((e) => e.nivelId),
    })),
    unidades: (unidades.data ?? []).map((f) => {
      const privados = privadosPorUnidad.get(f.id) ?? [];
      return {
        uuid: f.id,
        id: idNumerico(f.id),
        codigo: f.codigo,
        torreNumero: f.torre?.numero ?? 0,
        torreId: f.torre?.id,
        piso: f.piso,
        tipologiaId: f.tipologia_id ?? undefined,
        indiceVotacion: f.indice_votacion == null ? null : Number(f.indice_votacion),
        estado: f.estado,
        estacionamientos: privados.length,
        codigosEstacionamiento: privados.map((p) => p.codigo),
        // En el mismo orden que los códigos (16/11/2026).
        nivelesEstacionamiento: privados.map((p) => p.nivel),
        ubicacionParking: privados.map((p) => p.ubicacion).filter(Boolean).join(", "),
      };
    }) as Unidad[],
    depositos: (depositos.data ?? []).map((f) => ({
      uuid: f.id,
      id: idNumerico(f.id),
      codigo: f.codigo,
      torreNumero: f.torre?.numero ?? 0,
      ubicacion: f.ubicacion ?? "",
      unidadId: f.unidad_id,
      departamentoCodigo: f.unidad?.codigo ?? "",
    })) as unknown as Deposito[],
    porterias: (porterias.data ?? []).map((f) => ({
      uuid: f.id,
      id: idNumerico(f.id),
      nombre: f.nombre,
      tipo: f.tipo,
      tipoPersonalizado: f.tipo_personalizado ?? "",
      ubicacion: f.ubicacion ?? "",
      telefono: f.telefono ?? "",
      codigoPais: f.codigo_pais ?? paisPorDefecto(),
      torreIds: torresDe(deGarita, f.id),
    })) as unknown as Porteria[],
    niveles: (niveles.data ?? []).map((n) => ({
      uuid: n.id,
      nombre: n.nombre,
      nomenclatura: n.nomenclatura,
      orden: n.orden,
      torreIds: torresDe(deNivel, n.id),
    })),
    enlaces,
    estacionamientos: (estacionamientos.data ?? []).map((f) => ({
      uuid: f.id,
      codigo: f.codigo,
      ubicacion: f.ubicacion ?? "",
      tipo: f.tipo,
      unidadId: f.unidad_id,
      torreNumero: f.torre?.numero ?? null,
      // Ocupado = tiene una asignacion sin liberar.
      ocupado: (f.asignaciones ?? []).some((a) => a.liberado_en === null),
      torreId: f.torre_id,
      nivelId: f.nivel_id,
      nivel: f.nivel_id ? nombreDelNivel.get(f.nivel_id) ?? "" : "",
    })),
  };
}

// ---------------------------------------------------------------------------
// Torres
// ---------------------------------------------------------------------------

/**
 * La regla con que se genera una torre. La pone la base y la pasa quien
 * llama: era un 500 escrito aquí.
 *
 * `torre_divisor_piso` ya no se usa al crear (16/11/2026): el piso de cada
 * departamento sale escrito del formulario, no de dividir el código.
 */
export interface ReglasDeTorre {
  /** Cuántas viviendas se generan como mucho de una vez (`torre_viviendas_maximo`). */
  viviendasMaximo: number;
}

/** Lo que el alta de una torre construye además de la torre. */
export interface ConstruccionDeTorre {
  /** «Del piso X al Y, N por piso», con números o letras. */
  departamentos?: PedidoDeTorre;
  /** Las garitas que la atienden (10/12/2026). */
  garitaIds?: string[];
  /** Los niveles o sótanos de estacionamiento que usa (10/12/2026). */
  nivelIds?: string[];
}

/** Lo que se enlaza al editar una torre; lo que no viene no se toca. */
export interface EnlacesDeTorre {
  garitaIds?: string[];
  nivelIds?: string[];
}

/**
 * Deja la lista de enlaces de `tabla` para `ladoFijo = id` igual a `quieren`:
 * agrega los que faltan y quita los que sobran. Un solo camino para las seis
 * combinaciones (garita, nivel y torre desde cada lado).
 */
async function sincronizarEnlaces(
  tabla: "torre_porteria" | "nivel_torre",
  ladoFijo: "torre_id" | "porteria_id" | "nivel_id",
  id: string,
  otroLado: "torre_id" | "porteria_id" | "nivel_id",
  quieren: string[],
  condominioId: string,
) {
  const { data: hay, error } = await supabase.from(tabla).select("*").eq(ladoFijo as never, id);
  if (error) throw error;
  const actuales = new Map(
    ((hay ?? []) as unknown as Array<Record<string, string>>).map((f) => [f[otroLado], f.id]),
  );
  const nuevos = [...new Set(quieren)].filter((x) => !actuales.has(x));
  const sobran = [...actuales.entries()].filter(([otro]) => !quieren.includes(otro)).map(([, fila]) => fila);

  if (sobran.length) {
    const { error: errorQuitar } = await supabase.from(tabla).delete().in("id", sobran);
    if (errorQuitar) throw errorQuitar;
  }
  if (nuevos.length) {
    const { error: errorAgregar } = await supabase
      .from(tabla)
      .insert(
        nuevos.map((otro) => ({ condominio_id: condominioId, [ladoFijo]: id, [otroLado]: otro })) as never,
      );
    if (errorAgregar) throw errorAgregar;
  }
}

async function enlazarTorre(condominioId: string, torreId: string, enlaces: EnlacesDeTorre) {
  if (enlaces.garitaIds) {
    await sincronizarEnlaces("torre_porteria", "torre_id", torreId, "porteria_id", enlaces.garitaIds, condominioId);
  }
  if (enlaces.nivelIds) {
    await sincronizarEnlaces("nivel_torre", "torre_id", torreId, "nivel_id", enlaces.nivelIds, condominioId);
  }
}

export async function crearTorre(
  condominioId: string,
  datos: Partial<Torre>,
  reglas: ReglasDeTorre,
  construccion: ConstruccionDeTorre = {},
) {
  /*
    Antes de crear nada, se mira si los departamentos caben.

    La torre se insertaba primero y las viviendas después. El código de una
    vivienda es único en todo el condominio, no por torre, así que «Torre B,
    101 a 110» con la Torre A ya numerada así dejaba **la torre creada y sin
    viviendas**, un «no se pudo guardar», y otra torre igual al reintentar
    (13/10/2026). Las dadas de baja cuentan: su código sigue ocupado.
  */
  const plan = construccion.departamentos
    ? planDeTorre(construccion.departamentos, reglas.viviendasMaximo)
    : { viviendas: [], motivo: "" };
  if (plan.motivo) throw new Error(plan.motivo);
  if (plan.viviendas.length > 0) {
    const { data: ocupados, error: errorOcupados } = await supabase
      .from("unidad")
      .select("codigo")
      .eq("condominio_id", condominioId)
      .in("codigo", plan.viviendas.map((v) => v.codigo));
    if (errorOcupados) throw errorOcupados;
    if (ocupados?.length) {
      const lista = ocupados
        .map((u) => u.codigo)
        .sort()
        .slice(0, 6)
        .join(", ");
      throw new Error(
        tx`Ya hay viviendas con esos números en el edificio (${lista}${
          ocupados.length > 6 ? "…" : ""
        }). Cambia el nombre de la torre o los pisos.`,
      );
    }
  }

  // El numero es correlativo dentro del condominio; lo calcula la base al leer
  // el maximo actual, no el cliente.
  const { data: ultimas } = await supabase
    .from("torre")
    .select("numero")
    .eq("condominio_id", condominioId)
    .order("numero", { ascending: false })
    .limit(1);

  const siguiente = (ultimas?.[0]?.numero ?? 0) + 1;
  const primera = plan.viviendas[0]?.codigo;
  const ultima = plan.viviendas[plan.viviendas.length - 1]?.codigo;

  const { data: creada, error } = await supabase
    .from("torre")
    .insert({
      ...torreHaciaFila(datos),
      condominio_id: condominioId,
      numero: siguiente,
      nombre: datos.nombre || `Torre ${siguiente}`,
      // Lo que la tarjeta de la torre enseña; ya no genera nada por sí solo.
      nomenclatura_desde: primera ?? null,
      nomenclatura_hasta: ultima ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;

  /*
    Se generan **solo al crear**, nunca al editar. Reconciliar un numero con
    filas que ya existen es destructivo --bajar de diez a cinco tendria que
    borrar cinco plazas, quiza asignadas-- y nadie pidio eso. Para un piso con
    otra cantidad, se agregan o quitan departamentos uno a uno en la torre.
  */
  if (plan.viviendas.length > 0) {
    const { error: errorViviendas } = await supabase.from("unidad").insert(
      plan.viviendas.map((v) => ({
        condominio_id: condominioId,
        torre_id: creada.id,
        codigo: v.codigo,
        piso: v.piso,
      })),
    );
    if (errorViviendas) throw errorViviendas;
  }

  await enlazarTorre(condominioId, creada.id, {
    garitaIds: construccion.garitaIds ?? [],
    nivelIds: construccion.nivelIds ?? [],
  });
}

export async function actualizarTorre(
  uuid: string,
  datos: Partial<Torre>,
  enlaces: EnlacesDeTorre = {},
) {
  const { data, error } = await supabase
    .from("torre")
    .update(torreHaciaFila(datos))
    .eq("id", uuid)
    .select("condominio_id")
    .single();
  if (error) throw error;
  await enlazarTorre(data.condominio_id, uuid, enlaces);
}

/** Borrado logico: las unidades historicas siguen apuntando a la torre. */
export async function eliminarTorre(uuid: string) {
  const { error } = await supabase
    .from("torre")
    .update({ deleted_at: haciaLaBase(ahora()) })
    .eq("id", uuid);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Unidades
// ---------------------------------------------------------------------------

/**
 * Da de alta un departamento y devuelve su id.
 *
 * El código es único en el edificio aunque el departamento esté eliminado
 * (eliminar es un borrado lógico). Volver a crear el 102 después de
 * eliminarlo fallaba con «no se pudo guardar» (29/10/2026): ahora se recupera
 * el eliminado, en esta torre y con estos datos. Si existe y está vivo, se dice.
 */
export async function crearUnidad(
  condominioId: string,
  datos: { torreId: string; codigo: string; piso: number; tipologiaId?: string; indiceVotacion?: number | null },
): Promise<string> {
  const codigo = datos.codigo.trim();
  const { data: existente, error: errorExistente } = await supabase
    .from("unidad")
    .select("id, deleted_at")
    .eq("condominio_id", condominioId)
    .eq("codigo", codigo)
    .maybeSingle();
  if (errorExistente) throw errorExistente;

  if (existente && !existente.deleted_at) {
    throw new Error(tx`Ya existe un departamento ${codigo} en el edificio.`);
  }
  if (existente) {
    const { error } = await supabase
      .from("unidad")
      .update({
        torre_id: datos.torreId,
        piso: datos.piso,
        tipologia_id: datos.tipologiaId ?? null,
        indice_votacion: datos.indiceVotacion ?? null,
        estado: "disponible",
        deleted_at: null,
      })
      .eq("id", existente.id);
    if (error) throw error;
    return existente.id;
  }

  const { data, error } = await supabase
    .from("unidad")
    .insert({
      condominio_id: condominioId,
      torre_id: datos.torreId,
      codigo,
      piso: datos.piso,
      tipologia_id: datos.tipologiaId ?? null,
      indice_votacion: datos.indiceVotacion ?? null,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

export async function actualizarUnidad(
  uuid: string,
  datos: {
    codigo?: string;
    piso?: number;
    estado?: EstadoUnidadDB;
    tipologiaId?: string | null;
    /** Índice de votación, en % (18/11/2026). `undefined` no lo toca; `null` lo vacía. */
    indiceVotacion?: number | null;
  },
) {
  const { error } = await supabase
    .from("unidad")
    .update({
      codigo: datos.codigo,
      piso: datos.piso,
      estado: datos.estado,
      tipologia_id: datos.tipologiaId,
      indice_votacion: datos.indiceVotacion,
    })
    .eq("id", uuid);
  if (error) throw error;
}

export async function eliminarUnidad(uuid: string) {
  /*
    Una vivienda con gente dentro no se da de baja. La torre ya tenía este
    guarda; la vivienda no, y se borraba a un toque con sus residentes
    colgando de una fila que deja de verse (13/10/2026).
  */
  const { count, error: errorConteo } = await supabase
    .from("membresia_unidad")
    .select("id", { count: "exact", head: true })
    .eq("unidad_id", uuid)
    .eq("activo", true);
  if (errorConteo) throw errorConteo;
  if ((count ?? 0) > 0) {
    throw new Error(
      tx("Esta vivienda tiene residentes. Dalos de baja antes de eliminarla."),
    );
  }

  const { data, error } = await supabase
    .from("unidad")
    .update({ deleted_at: haciaLaBase(ahora()) })
    .eq("id", uuid)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error(tx("No tienes permiso para eliminar esa vivienda."));
}

// ---------------------------------------------------------------------------
// Depositos
// ---------------------------------------------------------------------------

export async function crearDeposito(
  condominioId: string,
  datos: { codigo: string; torreId?: string; ubicacion?: string; unidadId?: string },
) {
  const { error } = await supabase.from("deposito").insert({
    condominio_id: condominioId,
    codigo: datos.codigo,
    torre_id: datos.torreId ?? null,
    ubicacion: datos.ubicacion || null,
    unidad_id: datos.unidadId ?? null,
  });
  if (error) throw error;
}

export async function actualizarDeposito(
  uuid: string,
  datos: { codigo?: string; ubicacion?: string; unidadId?: string | null },
) {
  const { error } = await supabase
    .from("deposito")
    .update({
      codigo: datos.codigo,
      ubicacion: datos.ubicacion,
      unidad_id: datos.unidadId,
    })
    .eq("id", uuid);
  if (error) throw error;
}

export async function eliminarDeposito(uuid: string) {
  const { error } = await supabase.from("deposito").delete().eq("id", uuid);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Porterias
// ---------------------------------------------------------------------------

export interface DatosPorteria {
  nombre?: string;
  tipo?: TipoPorteriaDB;
  /** Solo cuenta con el tipo «personalizado»; con otro tipo se borra (14/12/2026). */
  tipoPersonalizado?: string;
  ubicacion?: string;
  telefono?: string;
  /**
   * El pais del telefono. `porteria.codigo_pais` existe desde el primer dia y
   * **nadie la escribia**: el numero se guardaba como texto suelto, asi que
   * llamar a la garita desde fuera del pais era imposible.
   */
  codigoPais?: string;
  /**
   * Las torres que atiende (10/12/2026). `undefined` no toca los enlaces. La
   * columna vieja `porteria.torre_id` ya no se escribe: la leen las apps
   * instaladas, pero lo que manda es `torre_porteria`.
   */
  torreIds?: string[];
}

/** La base exige el nombre con «personalizado» y lo prohíbe con los demás tipos. */
function tipoPersonalizadoDe(tipo: TipoPorteriaDB, escrito: string | undefined): string | null {
  return tipo === "personalizado" ? (escrito ?? "").trim() || null : null;
}

export async function crearPorteria(
  condominioId: string,
  datos: DatosPorteria & { nombre: string; tipo: TipoPorteriaDB },
) {
  const { data, error } = await supabase
    .from("porteria")
    .insert({
      condominio_id: condominioId,
      nombre: datos.nombre,
      tipo: datos.tipo,
      tipo_personalizado: tipoPersonalizadoDe(datos.tipo, datos.tipoPersonalizado),
      ubicacion: datos.ubicacion || null,
      telefono: datos.telefono || null,
      codigo_pais: datos.codigoPais || null,
    })
    .select("id")
    .single();
  if (error) throw error;
  await sincronizarEnlaces("torre_porteria", "porteria_id", data.id, "torre_id", datos.torreIds ?? [], condominioId);
  return data.id;
}

export async function actualizarPorteria(uuid: string, datos: DatosPorteria) {
  /*
    Columna a columna y no `update(datos)`: ese atajo exige que cada campo del
    formulario se llame **igual** que su columna, y `codigoPais` no se llama
    `codigo_pais`. Un campo que no coincide no da error: se ignora en silencio,
    que es como la mitad de los defectos de este proyecto llegaron a produccion.
  */
  const fila: Partial<Fila<"porteria">> = {};
  if (datos.nombre !== undefined) fila.nombre = datos.nombre;
  if (datos.tipo !== undefined) {
    fila.tipo = datos.tipo;
    fila.tipo_personalizado = tipoPersonalizadoDe(datos.tipo, datos.tipoPersonalizado);
  }
  if (datos.ubicacion !== undefined) fila.ubicacion = datos.ubicacion || null;
  if (datos.telefono !== undefined) fila.telefono = datos.telefono || null;
  if (datos.codigoPais !== undefined) fila.codigo_pais = datos.codigoPais || null;

  /*
    Un `update` sin columnas no devuelve fila y `.single()` revienta: corregir
    solo las torres de una garita es un caso legitimo (las casillas).
  */
  const consulta =
    Object.keys(fila).length > 0
      ? supabase.from("porteria").update(fila).eq("id", uuid).select("condominio_id").single()
      : supabase.from("porteria").select("condominio_id").eq("id", uuid).single();
  const { data, error } = await consulta;
  if (error) throw error;
  if (datos.torreIds) {
    await sincronizarEnlaces("torre_porteria", "porteria_id", uuid, "torre_id", datos.torreIds, data.condominio_id);
  }
}

export async function eliminarPorteria(uuid: string) {
  const { error } = await supabase
    .from("porteria")
    .update({ deleted_at: haciaLaBase(ahora()) })
    .eq("id", uuid);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Estacionamientos
// ---------------------------------------------------------------------------

/*
  Estaba escrita desde el primer dia y **nadie la llamaba**: el hook la exponia
  como `createEstacionamiento` y ninguna pantalla la usaba. Es la cadena de tres
  eslabones rota en el ultimo, otra vez.

  Mientras tanto la ficha de la torre pedia «cocheras de visitas» y «cocheras
  privadas», y ese numero se guardaba en `torre` sin crear nada: en todo el
  condominio habia una sola cochera, metida a mano, y la portada decia «1 de 1
  disponibles» sin que nadie pudiera anadir otra. El numero declarado se retira
  (REVISAR-A-OJO 72).
*/
export async function crearEstacionamiento(
  condominioId: string,
  datos: {
    codigo: string;
    tipo: TipoEstacionamientoDB;
    torreId?: string;
    /**
     * Obligatorio desde el 16/11/2026 (el cliente: «Ubicación obligatoria al
     * crear Estacionamiento»). La base lo deja vacío por las filas de antes;
     * la puerta se cierra aquí, no solo en el formulario.
     */
    nivelId: string;
    ubicacion?: string;
    unidadId?: string;
  },
) {
  if (!datos.nivelId) throw new Error(tx("Elige el nivel del estacionamiento."));
  const { error } = await supabase.from("estacionamiento").insert({
    condominio_id: condominioId,
    codigo: datos.codigo,
    tipo: datos.tipo,
    torre_id: datos.torreId ?? null,
    nivel_id: datos.nivelId,
    ubicacion: datos.ubicacion || null,
    unidad_id: datos.unidadId ?? null,
  });
  if (error) throw error;
}

export async function actualizarEstacionamiento(
  uuid: string,
  datos: {
    codigo?: string;
    tipo?: TipoEstacionamientoDB;
    /** Sin tocar si no viene; una cochera de antes puede seguir sin nivel. */
    nivelId?: string | null;
    ubicacion?: string;
    unidadId?: string | null;
  },
) {
  const { error } = await supabase
    .from("estacionamiento")
    .update({
      codigo: datos.codigo,
      tipo: datos.tipo,
      nivel_id: datos.nivelId === undefined ? undefined : datos.nivelId || null,
      ubicacion: datos.ubicacion,
      unidad_id: datos.unidadId,
    })
    .eq("id", uuid);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Niveles de estacionamiento (16/11/2026)
// ---------------------------------------------------------------------------

export interface DatosNivel {
  nombre: string;
  nomenclatura: string;
  /**
   * Las torres que usan el nivel (10/12/2026). `undefined` no toca los
   * enlaces. La columna vieja `nivel_estacionamiento.torre_id` ya no se escribe.
   */
  torreIds?: string[];
}

/** Crea uno o varios («Crear los sugeridos»), al final del orden. */
export async function crearNiveles(condominioId: string, niveles: DatosNivel[]): Promise<string[]> {
  if (!niveles.length) return [];
  const { data: hay, error: errorHay } = await supabase
    .from("nivel_estacionamiento")
    .select("orden")
    .eq("condominio_id", condominioId);
  if (errorHay) throw errorHay;
  let orden = Math.max(0, ...(hay ?? []).map((n) => n.orden));
  const { data: creados, error } = await supabase
    .from("nivel_estacionamiento")
    .insert(
      niveles.map((n) => ({
        condominio_id: condominioId,
        nombre: n.nombre.trim(),
        nomenclatura: n.nomenclatura,
        orden: (orden += 1),
      })),
    )
    .select("id, nomenclatura");
  if (error?.code === "23505") {
    throw new Error(tx("Ya hay un nivel con esa nomenclatura en el edificio."));
  }
  if (error) throw error;
  for (const nivel of creados ?? []) {
    const torreIds = niveles.find((n) => n.nomenclatura === nivel.nomenclatura)?.torreIds;
    if (torreIds?.length) {
      await sincronizarEnlaces("nivel_torre", "nivel_id", nivel.id, "torre_id", torreIds, condominioId);
    }
  }
  return (creados ?? []).map((n) => n.id);
}

export async function actualizarNivel(uuid: string, datos: DatosNivel) {
  const { data, error } = await supabase
    .from("nivel_estacionamiento")
    .update({ nombre: datos.nombre.trim(), nomenclatura: datos.nomenclatura })
    .eq("id", uuid)
    .select("condominio_id")
    .single();
  if (error?.code === "23505") {
    throw new Error(tx("Ya hay un nivel con esa nomenclatura en el edificio."));
  }
  if (error) throw error;
  if (datos.torreIds) {
    await sincronizarEnlaces("nivel_torre", "nivel_id", uuid, "torre_id", datos.torreIds, data.condominio_id);
  }
}

/** Un nivel con estacionamientos no se quita: se dice cuántos tiene. */
export async function eliminarNivel(uuid: string) {
  const { count, error: errorConteo } = await supabase
    .from("estacionamiento")
    .select("id", { count: "exact", head: true })
    .eq("nivel_id", uuid);
  if (errorConteo) throw errorConteo;
  if ((count ?? 0) > 0) {
    throw new Error(
      tx`Este nivel tiene ${count} ${count === 1 ? tx("estacionamiento") : tx("estacionamientos")}. Muévelos o elimínalos antes.`,
    );
  }
  const { data, error } = await supabase
    .from("nivel_estacionamiento")
    .delete()
    .eq("id", uuid)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error(tx("No tienes permiso para quitar ese nivel."));
}

export async function eliminarEstacionamiento(uuid: string) {
  // Ocupada no se borra: quien está dentro se queda sin sitio registrado, y
  // el borrado arrastra el historial de asignaciones.
  const { count, error: errorConteo } = await supabase
    .from("asignacion_estacionamiento")
    .select("id", { count: "exact", head: true })
    .eq("estacionamiento_id", uuid)
    .is("liberado_en", null);
  if (errorConteo) throw errorConteo;
  if ((count ?? 0) > 0) {
    throw new Error(tx("Esa cochera está ocupada ahora. Libérala antes de eliminarla."));
  }

  const { error } = await supabase
    .from("estacionamiento")
    .delete()
    .eq("id", uuid);
  if (error) throw error;
}

/**
 * Asigna un lugar de visita. El índice único parcial de la base impide que dos
 * visitas ocupen el mismo lugar a la vez, cosa que el mapa en memoria del
 * prototipo no podía garantizar.
 */
export async function asignarEstacionamiento(
  estacionamientoUuid: string,
  visitaUuid: string,
) {
  const { error } = await supabase.from("asignacion_estacionamiento").insert({
    estacionamiento_id: estacionamientoUuid,
    visita_id: visitaUuid,
  });
  if (error) throw error;
}

export async function liberarEstacionamiento(estacionamientoUuid: string) {
  const { error } = await supabase
    .from("asignacion_estacionamiento")
    .update({ liberado_en: haciaLaBase(ahora()) })
    .eq("estacionamiento_id", estacionamientoUuid)
    .is("liberado_en", null);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Tipologias y personal de porteria
// ---------------------------------------------------------------------------
// No estaban aqui porque la pantalla de Arquitectura no las edita, pero el
// store las servia desde `adminMockData` y las leen el directorio, el
// alojamiento del huesped y el perfil del guardia.

export async function obtenerTipologias(condominioId: string) {
  const { data, error } = await supabase
    .from("tipologia")
    .select("id, nombre, metros_cuadrados, habitaciones, banos")
    .eq("condominio_id", condominioId)
    .order("nombre");

  if (error) throw error;

  return (data ?? []).map((f) => ({
    uuid: f.id,
    id: idNumerico(f.id),
    nombre: f.nombre,
    metrosCuadrados: Number(f.metros_cuadrados ?? 0),
    habitaciones: f.habitaciones ?? 0,
    banos: f.banos ?? 0,
  }));
}

/** Lo que se escribe de una tipología. Vacío = no se dice. */
export interface DatosTipologia {
  nombre: string;
  habitaciones: number | null;
  banos: number | null;
  metrosCuadrados: number | null;
}

/*
  Las tipologías se leían y nadie las podía crear (16/10/2026): el edificio
  sembrado tenía una, «2 ambientes», y cualquier otro ninguna.
*/
export async function crearTipologia(condominioId: string, datos: DatosTipologia) {
  const { error } = await supabase.from("tipologia").insert({
    condominio_id: condominioId,
    nombre: datos.nombre.trim(),
    habitaciones: datos.habitaciones,
    banos: datos.banos,
    metros_cuadrados: datos.metrosCuadrados,
  });
  if (error) throw error;
}

export async function actualizarTipologia(uuid: string, datos: DatosTipologia) {
  const { error } = await supabase
    .from("tipologia")
    .update({
      nombre: datos.nombre.trim(),
      habitaciones: datos.habitaciones,
      banos: datos.banos,
      metros_cuadrados: datos.metrosCuadrados,
    })
    .eq("id", uuid);
  if (error) throw error;
}

/** Las viviendas que la tenían se quedan sin tipología (`on delete set null`). */
export async function eliminarTipologia(uuid: string) {
  const { error } = await supabase.from("tipologia").delete().eq("id", uuid);
  if (error) throw error;
}

const DIAS_SEMANA = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

/**
 * Los guardias no son una tabla aparte: son membresias de condominio con rol
 * 'guardia'. En el prototipo eran dos personas fijas ("Roberto Hornado" y
 * "Juan Franco") con cedula y correo inventados, y la garita era texto libre.
 */
export async function obtenerGuardias(condominioId: string) {
  const { data, error } = await supabase
    .from("membresia_condominio")
    .select(
      `id, nombre, telefono,
       porteria:porteria_id ( nombre ),
       turnos:turno_guardia ( dia_semana, hora_inicio, hora_fin )`,
    )
    .eq("condominio_id", condominioId)
    .eq("rol", "guardia")
    .eq("activo", true)
    .order("nombre");

  if (error) throw error;

  const hhmm = (h: string | null) => (h ? h.slice(0, 5) : "");

  return (data ?? []).map((f) => ({
    uuid: f.id,
    id: idNumerico(f.id),
    nombre: f.nombre ?? "",
    telefono: f.telefono ?? "",
    garita: f.porteria?.nombre ?? "",
    turnos: [...(f.turnos ?? [])]
      .sort((a, b) => a.dia_semana - b.dia_semana)
      .map((t) => ({
        dia: DIAS_SEMANA[t.dia_semana] ?? "",
        horaInicio: hhmm(t.hora_inicio),
        horaFin: hhmm(t.hora_fin),
      })),
  }));
}

/**
 * Quien responde por cada unidad: propietario, anfitrion primario y admin
 * primario, con su telefono.
 *
 * El directorio los mostraba fijos -- "Juan Lopez", "Maria Perez" y "Carlos
 * Gomez" con tres telefonos peruanos -- en TODAS las unidades, asi que la
 * pantalla de contactos de la administracion no servia para llamar a nadie.
 *
 * Solo lo lee el personal del condominio: la politica de `membresia_unidad`
 * ya lo impone.
 */
export async function obtenerContactosPorUnidad(condominioId: string) {
  const { data, error } = await supabase
    .from("membresia_unidad")
    .select(
      `unidad_id, usuario_id, nombre, telefono, rol,
       es_anfitrion_primario, es_admin_primario,
       unidad:unidad_id ( condominio_id )`,
    )
    .eq("activo", true);

  if (error) throw error;

  // El nombre completo sale del perfil de quien tiene cuenta (10/11/2026: la
  // lista decía «Xander» y el detalle «Xander Montes»); el de la membresía es
  // lo que se escribió al invitarlo, a veces solo el nombre de pila.
  const ids = [...new Set((data ?? []).map((f) => f.usuario_id).filter((id): id is string => Boolean(id)))];
  const completos = new Map<string, string>();
  if (ids.length) {
    const perfiles = await supabase.from("perfil").select("id, nombre, apellido").in("id", ids);
    if (perfiles.error) throw perfiles.error;
    for (const p of perfiles.data ?? []) {
      const completo = [p.nombre, p.apellido].filter(Boolean).join(" ").trim();
      if (completo) completos.set(p.id, completo);
    }
  }

  const vacio = { nombre: "Sin asignar", telefono: "" };
  const porUnidad: Record<
    string,
    {
      propietario: typeof vacio;
      anfitrion: typeof vacio;
      administrador: typeof vacio;
      /** Todas, con su rol: propietarios, copropietarios, residentes, huéspedes... */
      personas: { nombre: string; rol: string }[];
    }
  > = {};

  for (const f of data ?? []) {
    if (f.unidad?.condominio_id !== condominioId) continue;
    const actual = (porUnidad[f.unidad_id] ??= {
      propietario: { ...vacio },
      anfitrion: { ...vacio },
      administrador: { ...vacio },
      personas: [],
    });
    const nombre = (f.usuario_id ? completos.get(f.usuario_id) : undefined) ?? f.nombre ?? "";
    const contacto = { nombre, telefono: f.telefono ?? "" };
    if (nombre) actual.personas.push({ nombre, rol: f.rol });
    // El primero que aparezca; los demás son copropietarios y salen en `personas`.
    if (f.rol === "propietario" && actual.propietario.nombre === vacio.nombre) actual.propietario = contacto;
    if (f.es_anfitrion_primario) actual.anfitrion = contacto;
    if (f.es_admin_primario) actual.administrador = contacto;
  }

  return porUnidad;
}

/**
 * El propietario de cada departamento de una torre, para la lista (29/10/2026).
 * La fila decía siempre «Sin propietario»: leía un campo que nadie llenaba.
 */
export async function propietariosDeLaTorre(torreId: string): Promise<Record<string, string>> {
  const { data, error } = await supabase
    .from("membresia_unidad")
    .select("unidad_id, nombre, unidad:unidad_id!inner ( torre_id )")
    .eq("rol", "propietario")
    .eq("activo", true)
    .eq("unidad.torre_id", torreId);
  if (error) throw error;
  const porUnidad: Record<string, string> = {};
  for (const fila of data ?? []) {
    porUnidad[fila.unidad_id] = porUnidad[fila.unidad_id]
      ? `${porUnidad[fila.unidad_id]}, ${fila.nombre}`
      : fila.nombre;
  }
  return porUnidad;
}
