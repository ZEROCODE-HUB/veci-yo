import { tx } from "@/shared/idioma";

/**
 * «¿Cuadra todo?» (10/12/2026): lo que quedó suelto en la arquitectura del
 * edificio, calculado con lo que la pantalla ya carga. Puro, para poder
 * comprobar cada aviso por separado.
 *
 * Verde: nada suelto. Amarillo: falta un enlace, nada se rompe. Rojo: un dato
 * se contradice con otro.
 */

export type Semaforo = "verde" | "amarillo" | "rojo";

/** La pestaña de Arquitectura donde se arregla cada aviso. */
export type PestanaDeArquitectura = "Garitas" | "Niveles" | "Torres";

export interface Hallazgo {
  clave: string;
  semaforo: Exclude<Semaforo, "verde">;
  texto: string;
  /** Quiénes son: «Torre A, Torre B». */
  detalle: string;
  pestana: PestanaDeArquitectura;
}

export interface ResumenDeCuadra {
  semaforo: Semaforo;
  hallazgos: Hallazgo[];
}

export interface DatosParaCuadrar {
  torres: Array<{ uuid?: string; numero: number; nombre: string }>;
  porterias: Array<{ uuid?: string; nombre: string; torreIds?: string[] }>;
  niveles: Array<{ uuid: string; nombre: string; torreIds: string[] }>;
  estacionamientos: Array<{
    codigo: string;
    torreId: string | null;
    nivelId: string | null;
  }>;
}

const nombreDeTorre = (t: { numero: number; nombre: string }) =>
  t.nombre?.trim() || tx`Torre ${t.numero}`;

const lista = (nombres: string[], tope = 4) =>
  nombres.length > tope
    ? `${nombres.slice(0, tope).join(", ")}… (+${nombres.length - tope})`
    : nombres.join(", ");

export function cuadraTodo(datos: DatosParaCuadrar): ResumenDeCuadra {
  const hallazgos: Hallazgo[] = [];
  const torresVivas = datos.torres.filter((t) => t.uuid);

  // Torres sin garita (o el edificio sin ninguna garita).
  if (torresVivas.length > 0 && datos.porterias.length === 0) {
    hallazgos.push({
      clave: "sin-garitas",
      semaforo: "amarillo",
      texto: tx("El edificio todavía no tiene garitas"),
      detalle: tx("Créalas y marca qué torres atiende cada una."),
      pestana: "Garitas",
    });
  } else {
    const atendidas = new Set(datos.porterias.flatMap((p) => p.torreIds ?? []));
    const sinGarita = torresVivas.filter((t) => !atendidas.has(t.uuid ?? ""));
    if (sinGarita.length > 0) {
      hallazgos.push({
        clave: "torres-sin-garita",
        semaforo: "amarillo",
        texto:
          sinGarita.length === 1
            ? tx("Una torre no tiene garita")
            : tx`${sinGarita.length} torres no tienen garita`,
        detalle: lista(sinGarita.map(nombreDeTorre)),
        pestana: "Torres",
      });
    }
  }

  const garitasSinTorre = datos.porterias.filter((p) => (p.torreIds ?? []).length === 0);
  if (garitasSinTorre.length > 0) {
    hallazgos.push({
      clave: "garitas-sin-torre",
      semaforo: "amarillo",
      texto:
        garitasSinTorre.length === 1
          ? tx("Una garita no atiende ninguna torre")
          : tx`${garitasSinTorre.length} garitas no atienden ninguna torre`,
      detalle: `${lista(garitasSinTorre.map((p) => p.nombre))}. ${tx("Su guardia ve todo el edificio hasta que la enlaces.")}`,
      pestana: "Garitas",
    });
  }

  const nivelesSinTorre = datos.niveles.filter((n) => n.torreIds.length === 0);
  if (nivelesSinTorre.length > 0) {
    hallazgos.push({
      clave: "niveles-sin-torre",
      semaforo: "amarillo",
      texto:
        nivelesSinTorre.length === 1
          ? tx("Un nivel o sótano no tiene torre")
          : tx`${nivelesSinTorre.length} niveles o sótanos no tienen torre`,
      detalle: lista(nivelesSinTorre.map((n) => n.nombre)),
      pestana: "Niveles",
    });
  }

  const sinNivel = datos.estacionamientos.filter((e) => !e.nivelId);
  if (sinNivel.length > 0) {
    hallazgos.push({
      clave: "estacionamientos-sin-nivel",
      semaforo: "amarillo",
      texto:
        sinNivel.length === 1
          ? tx("Un estacionamiento no tiene nivel")
          : tx`${sinNivel.length} estacionamientos no tienen nivel`,
      detalle: lista(sinNivel.map((e) => e.codigo)),
      pestana: "Niveles",
    });
  }

  // Un cupo de una torre dentro de un nivel que esa torre no usa. La base ya
  // no deja crearlos; quedan los de antes.
  const nivelPorId = new Map(datos.niveles.map((n) => [n.uuid, n]));
  const contradicen = datos.estacionamientos.filter((e) => {
    const nivel = e.nivelId ? nivelPorId.get(e.nivelId) : undefined;
    return Boolean(
      nivel && e.torreId && nivel.torreIds.length > 0 && !nivel.torreIds.includes(e.torreId),
    );
  });
  if (contradicen.length > 0) {
    hallazgos.push({
      clave: "estacionamientos-contradicen-su-nivel",
      semaforo: "rojo",
      texto:
        contradicen.length === 1
          ? tx("Un estacionamiento es de una torre que no usa su nivel")
          : tx`${contradicen.length} estacionamientos son de una torre que no usa su nivel`,
      detalle: lista(contradicen.map((e) => e.codigo)),
      pestana: "Niveles",
    });
  }

  const semaforo: Semaforo = hallazgos.some((h) => h.semaforo === "rojo")
    ? "rojo"
    : hallazgos.length > 0
      ? "amarillo"
      : "verde";
  return { semaforo, hallazgos };
}

/**
 * Lo que una torre tiene de verdad, contado de lo creado y no de lo que
 * alguien tecleó (10/12/2026).
 */
export interface ConteoDeTorre {
  garitas: number;
  niveles: number;
  cocherasPrivadas: number;
  cocherasDeVisita: number;
}

export function conteoDeTorre(
  torre: { uuid?: string; garitaIds?: string[]; nivelIds?: string[] },
  estacionamientos: Array<{ torreId: string | null; tipo: "visitante" | "privado" }>,
): ConteoDeTorre {
  const suyos = estacionamientos.filter((e) => e.torreId && e.torreId === torre.uuid);
  return {
    garitas: torre.garitaIds?.length ?? 0,
    niveles: torre.nivelIds?.length ?? 0,
    cocherasPrivadas: suyos.filter((e) => e.tipo === "privado").length,
    cocherasDeVisita: suyos.filter((e) => e.tipo === "visitante").length,
  };
}
