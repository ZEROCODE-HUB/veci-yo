/**
 * Reconocer un texto que ya viene armado: «Te quedan 3 de TRA» con la clave
 * «Te quedan {0} de {1}». Sin dependencias: lo usan la app y las funciones del
 * servidor (`npm run idiomas` lo copia a `supabase/functions/_compartido`).
 */
export interface Patron {
  forma: RegExp;
  /** En qué orden aparecen los datos en el español. */
  orden: number[];
  traduccion: string;
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Los textos con datos, de más a menos concretos. */
export function compilarPatrones(textos: Record<string, string>): Patron[] {
  return Object.entries(textos)
    .filter(([clave, traduccion]) => /\{\d+\}/.test(clave) && traduccion)
    // Sin letras fijas de sobra, «{0} {1}» se comería cualquier frase.
    .filter(([clave]) => clave.replace(/\{\d+\}/g, "").replace(/[^\p{L}]/gu, "").length >= 6)
    .sort(([a], [b]) => b.replace(/\{\d+\}/g, "").length - a.replace(/\{\d+\}/g, "").length)
    .map(([clave, traduccion]) => ({
      forma: new RegExp(
        `^${clave.split(/\{\d+\}/).map(escapar).join("([\\s\\S]*?)")}$`,
        "u",
      ),
      orden: [...clave.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1])),
      traduccion,
    }));
}

export function traducirConPatrones(
  texto: string,
  patrones: readonly Patron[],
  dato: (valor: string) => string = (v) => v,
): string {
  for (const p of patrones) {
    const m = p.forma.exec(texto);
    if (!m) continue;
    const valores = new Map(p.orden.map((n, i) => [n, dato(m[i + 1])]));
    return p.traduccion.replace(/\{(\d+)\}/g, (_, n: string) => valores.get(Number(n)) ?? "");
  }
  return texto;
}
