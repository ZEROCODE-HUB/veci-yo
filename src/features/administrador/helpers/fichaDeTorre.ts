import { tx } from "@/shared/idioma";
import { conteoDeTorre } from "./enlacesDeArquitectura";

/**
 * Lo que enseña la tarjeta de una torre (10/12/2026, pedido de Mijael):
 * solo lo importante, en lenguaje simple y sin una sola línea vacía. Todo sale
 * de lo que existe de verdad --viviendas, garitas, niveles y plazas creadas--;
 * lo que alguien tecleó al dar de alta la torre se queda en el formulario.
 * Puro, para comprobarlo sin montar pantallas.
 */
export interface LineaDeFicha {
  clave: "pisos" | "departamentos" | "garitas" | "estacionamientos" | "niveles";
  etiqueta: string;
  valor: string;
}

interface DatosDeFicha {
  torre: { uuid?: string; numero: number; pisos?: string; garitaIds?: string[]; nivelIds?: string[] };
  unidades: Array<{ torreNumero?: number | null; piso?: number | null }>;
  estacionamientos: Array<{ torreId: string | null; tipo: "visitante" | "privado" }>;
  garitas: Array<{ uuid?: string; nombre: string }>;
  niveles: Array<{ uuid: string; nombre: string }>;
}

const sinVacios = (textos: Array<string | undefined>): string[] =>
  textos.map((t) => t?.trim() ?? "").filter((t) => t !== "");

/** Los nombres de lo enlazado, en el orden de la lista; un enlace que ya no existe no sale. */
const nombresDe = (ids: string[] | undefined, lista: Array<{ uuid?: string; nombre: string }>): string[] =>
  sinVacios(lista.filter((i) => i.uuid && (ids ?? []).includes(i.uuid)).map((i) => i.nombre));

function lineaDePisos(pisosDeLasViviendas: number[], declarados: string | undefined): LineaDeFicha | null {
  if (pisosDeLasViviendas.length > 0) {
    const primero = Math.min(...pisosDeLasViviendas);
    const ultimo = Math.max(...pisosDeLasViviendas);
    return primero === ultimo
      ? { clave: "pisos", etiqueta: tx("Piso"), valor: String(primero) }
      : { clave: "pisos", etiqueta: tx("Pisos"), valor: tx`${primero} a ${ultimo}` };
  }
  const cantidad = Number.parseInt(declarados ?? "", 10);
  if (!Number.isFinite(cantidad) || cantidad <= 0) return null;
  return { clave: "pisos", etiqueta: tx("Pisos"), valor: String(cantidad) };
}

function textoDePlazas(privadas: number, deVisita: number): string | null {
  if (privadas === 0 && deVisita === 0) return null;
  const privados = privadas === 1 ? tx("1 privado") : tx`${privadas} privados`;
  return tx`${privados} · ${deVisita} de visita`;
}

export function fichaDeTorre({ torre, unidades, estacionamientos, garitas, niveles }: DatosDeFicha): LineaDeFicha[] {
  const suyas = unidades.filter((u) => u.torreNumero === torre.numero);
  const pisos = lineaDePisos(
    suyas.flatMap((u) => (typeof u.piso === "number" ? [u.piso] : [])),
    torre.pisos,
  );
  const plazas = conteoDeTorre(torre, estacionamientos);
  const nombresDeGaritas = nombresDe(torre.garitaIds, garitas);
  const nombresDeNiveles = nombresDe(torre.nivelIds, niveles);
  const estacionamientosTexto = textoDePlazas(plazas.cocherasPrivadas, plazas.cocherasDeVisita);

  const lineas: Array<LineaDeFicha | null> = [
    pisos,
    suyas.length > 0 ? { clave: "departamentos", etiqueta: tx("Departamentos"), valor: String(suyas.length) } : null,
    nombresDeGaritas.length > 0
      ? { clave: "garitas", etiqueta: tx("Garitas"), valor: nombresDeGaritas.join(", ") }
      : null,
    estacionamientosTexto
      ? { clave: "estacionamientos", etiqueta: tx("Estacionamientos"), valor: estacionamientosTexto }
      : null,
    nombresDeNiveles.length > 0
      ? { clave: "niveles", etiqueta: tx("Niveles de estacionamiento"), valor: nombresDeNiveles.join(", ") }
      : null,
  ];
  return lineas.filter((l): l is LineaDeFicha => l !== null);
}
