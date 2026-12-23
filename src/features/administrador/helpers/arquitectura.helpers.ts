import { tx } from "@/shared/idioma";
import { etiquetaDePiso } from "@/shared/utils/piso.util";
/**
 * Las cuentas de la arquitectura que se pueden hacer sin la base (16/11/2026):
 * qué departamentos salen de una torre y qué códigos llevan los
 * estacionamientos de un nivel.
 *
 * Puras a propósito: la vista previa del formulario y el guardado usan la
 * misma función, así que lo que se promete en pantalla es lo que se crea.
 */

// ---------------------------------------------------------------------------
// Departamentos de una torre
// ---------------------------------------------------------------------------

/** `numero`: 501, 502, 503… · `letra`: 5A, 5B, 5C… */
export type Numeracion = "numero" | "letra";

export interface PedidoDeTorre {
  desde: string | number;
  hasta: string | number;
  porPiso: string | number;
  numeracion: Numeracion;
  /** Lo que va delante del número desde la segunda torre: «B-» (11/12/2026). */
  prefijo?: string;
}

export interface ViviendaPlaneada {
  codigo: string;
  piso: number;
}

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

const vacio = (v: string | number) => `${v}`.trim() === "";

/**
 * Los departamentos que salen de «del piso X al Y, N por piso».
 *
 * El cliente (16/11/2026): «pone 3 departamentos del piso 5 al 7, ah entonces
 * se van a crear 9». Antes se pedía un rango de códigos («101 a 105») y el
 * piso se sacaba dividiendo el código entre 100, que con letras (5A) no
 * funciona y con un rango largo creaba «150» en el piso 1. Ahora cada
 * departamento sale con su piso escrito.
 *
 * Todo vacío es válido: una torre se puede crear sin departamentos. Lo que no
 * vale es escribir algo y que no genere nada sin decir por qué.
 */
export function planDeTorre(
  pedido: PedidoDeTorre,
  tope: number,
  /** `torre_viviendas_por_piso_maximo` (17/11/2026). */
  topePorPiso = 99,
): { viviendas: ViviendaPlaneada[]; motivo: string } {
  const { desde, hasta, porPiso, numeracion, prefijo = "" } = pedido;
  if (vacio(desde) && vacio(hasta) && vacio(porPiso)) return { viviendas: [], motivo: "" };

  const inicio = Number(desde);
  const fin = Number(hasta);
  const cuantos = Number(porPiso);
  if (vacio(desde) || vacio(hasta) || vacio(porPiso)) {
    return { viviendas: [], motivo: tx("Completa los tres datos: desde qué piso, hasta qué piso y cuántos por piso.") };
  }
  if (![inicio, fin, cuantos].every(Number.isInteger) || inicio < 0 || fin < 0 || cuantos < 1) {
    return {
      viviendas: [],
      motivo: tx("Los pisos van desde el 0 (mezanine) y la cantidad por piso, desde 1. Los sótanos son niveles de estacionamiento, no pisos con departamentos."),
    };
  }
  if (fin < inicio) {
    return { viviendas: [], motivo: tx("El último piso no puede ser menor que el primero.") };
  }
  const maximoPorPiso = Math.min(numeracion === "letra" ? LETRAS.length : 99, topePorPiso);
  if (cuantos > maximoPorPiso) {
    return {
      viviendas: [],
      motivo:
        maximoPorPiso === topePorPiso
          ? tx`Caben ${topePorPiso} departamentos por piso como mucho.`
          : tx`Con letras caben ${LETRAS.length} por piso (de la A a la Z).`,
    };
  }
  const total = (fin - inicio + 1) * cuantos;
  if (total > tope) {
    return {
      viviendas: [],
      motivo: tx`Son demasiados departamentos de una vez (${total}; máximo ${tope}). Revisa los pisos.`,
    };
  }

  const viviendas: ViviendaPlaneada[] = [];
  for (let piso = inicio; piso <= fin; piso++) {
    for (let n = 1; n <= cuantos; n++) {
      const puerta = numeracion === "letra" ? LETRAS[n - 1] : String(n).padStart(2, "0");
      viviendas.push({ codigo: `${prefijo}${piso}${puerta}`, piso });
    }
  }
  return { viviendas, motivo: "" };
}

/**
 * Cómo se nombra una torre: por su nombre («Torre A»); el número solo si no
 * tiene. La pantalla de la torre se titulaba «Torre 1» aunque se llamara
 * «Torre A» (23/12/2026, hoja de Aidee).
 */
export function nombreDeTorre(torre: { nombre?: string | null; numero: number }): string {
  return torre.nombre?.trim() || tx`Torre ${torre.numero}`;
}

/**
 * Lo que va delante de los números de una torre que no es la primera.
 *
 * El número de una vivienda es único en todo el edificio, así que la segunda
 * torre no podía tener su 101 (11/12/2026, el cliente lo topó). Con la letra
 * delante --«B-101»-- cada torre tiene sus números y en la portería no se
 * confunde uno con otro. Sale de la última palabra del nombre si es corta
 * («Torre B» → «B-», «Bloque 2» → «2-»); si no, del número de torre («T3-»).
 */
export function prefijoDeTorre(nombre: string, numero: number): string {
  const ultima = nombre.trim().split(/\s+/).pop() ?? "";
  const limpia = ultima.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const base = limpia && limpia.length <= 3 ? limpia : `T${numero}`;
  return `${base}-`;
}

/**
 * «Se crearán 9 departamentos: pisos 5 a 7, 3 por piso (501–503, 601–603,
 * 701–703)». Con muchos pisos se recorta el medio con «…».
 */
export function resumenDeTorre(viviendas: ViviendaPlaneada[]): string {
  if (!viviendas.length) return "";
  const porPiso = new Map<number, string[]>();
  for (const v of viviendas) porPiso.set(v.piso, [...(porPiso.get(v.piso) ?? []), v.codigo]);
  const pisos = [...porPiso.keys()];
  const cuantos = porPiso.get(pisos[0])?.length ?? 0;
  const tramo = (piso: number) => {
    const codigos = porPiso.get(piso) ?? [];
    return codigos.length > 1 ? `${codigos[0]}–${codigos[codigos.length - 1]}` : codigos[0];
  };
  const tramos =
    pisos.length > 4
      ? [tramo(pisos[0]), tramo(pisos[1]), "…", tramo(pisos[pisos.length - 1])]
      : pisos.map(tramo);
  const deLosPisos =
    pisos.length === 1
      ? etiquetaDePiso(pisos[0]).toLowerCase()
      : tx`pisos ${etiquetaDePiso(pisos[0], true)} a ${pisos[pisos.length - 1]}`;
  const palabra = viviendas.length === 1 ? tx("departamento") : tx("departamentos");
  return tx`Se crearán ${viviendas.length} ${palabra}: ${deLosPisos}, ${cuantos} por piso (${tramos.join(", ")})`;
}

// ---------------------------------------------------------------------------
// Estacionamientos por nivel
// ---------------------------------------------------------------------------

/** Mayúsculas, sin espacios ni guiones: es lo que acepta la base. */
export function limpiarNomenclatura(texto: string): string {
  return texto.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

/**
 * El código que se propone al escribir el nombre de un nivel: la inicial de
 * cada palabra y los números («Sótano 1» → «S1», «Planta baja» → «PB»).
 * Se puede cambiar; es para no hacer pensar a quien no sabe qué poner.
 */
export function sugerirNomenclatura(nombre: string): string {
  const sinTildes = nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const partes = sinTildes.trim().split(/\s+/).filter(Boolean);
  const codigo = partes.map((p) => (/^\d+$/.test(p) ? p : p[0])).join("");
  return limpiarNomenclatura(codigo);
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * El número más alto ya usado con ese prefijo: «S1-07» → 7 para privados,
 * «S1-V03» → 3 para los de visita. Lo que no sigue la forma no cuenta.
 */
function ultimoNumero(prefijo: string, existentes: Iterable<string>): number {
  const forma = new RegExp(`^${escapar(prefijo)}(\\d+)$`);
  let maximo = 0;
  for (const codigo of existentes) {
    const n = Number(forma.exec(codigo)?.[1] ?? 0);
    if (n > maximo) maximo = n;
  }
  return maximo;
}

const prefijoDe = (nomenclatura: string, tipo: "privado" | "visitante") =>
  tipo === "privado" ? `${nomenclatura}-` : `${nomenclatura}-V`;

/**
 * Los próximos `cuantos` códigos de un nivel, siguiendo la numeración que ya
 * haya: con S1-01…S1-20 creados, los siguientes son S1-21… (el cliente: «la
 * nomenclatura del nivel»). Los privados van «S1-01», los de visita «S1-V01».
 */
export function siguientesCodigos(
  nomenclatura: string,
  tipo: "privado" | "visitante",
  cuantos: number,
  existentes: Iterable<string>,
): string[] {
  const usados = new Set(existentes);
  const prefijo = prefijoDe(nomenclatura, tipo);
  let n = ultimoNumero(prefijo, usados);
  const codigos: string[] = [];
  while (codigos.length < cuantos) {
    n += 1;
    const codigo = `${prefijo}${String(n).padStart(2, "0")}`;
    if (usados.has(codigo)) continue;
    usados.add(codigo);
    codigos.push(codigo);
  }
  return codigos;
}

/** «S1-03 · Sótano 1», o solo el código si no tiene nivel. */
export function codigoConNivel(codigo: string, nivel?: string | null): string {
  return nivel ? `${codigo} · ${nivel}` : codigo;
}

// ---------------------------------------------------------------------------
// Orden de los departamentos
// ---------------------------------------------------------------------------

/**
 * Por torre, por piso y después por código, con los números como números
 * (22/12/2026, FigJam #8): la base los ordenaba por código como texto y
 * «3201» iba antes que «501», así que la lista saltaba del piso 32 al 5.
 */
export function ordenDeViviendas(
  a: { torreNumero: number; piso: number; codigo: string },
  b: { torreNumero: number; piso: number; codigo: string },
): number {
  return (
    a.torreNumero - b.torreNumero ||
    a.piso - b.piso ||
    a.codigo.localeCompare(b.codigo, "es", { numeric: true })
  );
}
