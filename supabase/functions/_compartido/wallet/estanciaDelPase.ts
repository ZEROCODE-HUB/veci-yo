/**
 * Lo que lleva el pase de Wallet del huésped temporal (30/12/2026), igual
 * para Google y para Apple.
 *
 * Solo lo que ya enseñan el QR de la app («Mi alojamiento») y el correo de
 * ingreso aprobado: edificio, vivienda, nombre, fechas y el código. Nada más.
 */
import { traducir } from "../idioma/index.ts";

export interface EstanciaDelPase {
  /** `visita.codigo_acceso`, en mayúsculas. */
  codigo: string;
  nombre: string;
  condominio: string;
  unidad: string;
  /** `visita.fecha_desde` y `fecha_hasta`: columnas `date`, `AAAA-MM-DD`. */
  fechaDesde: string;
  fechaHasta: string;
  /** La zona del edificio (`zona_horaria_del_condominio`). */
  zonaHoraria: string;
  idioma: string;
  /**
   * Falso si la estancia se canceló, terminó o se rechazó a esta persona: el
   * pase guardado se anula (Apple `voided`, Google `EXPIRED`).
   */
  vigente: boolean;
  /**
   * El número de serie que ya tiene el pase guardado. Se fija al emitirlo y
   * no cambia aunque cambie el nombre: Apple y Google identifican el pase por
   * él. Sin él (el primero), sale de `idDelPase`.
   */
  serial?: string;
}

/**
 * Lo que codifica el QR: lo mismo que el de la app (`PREFIJO_QR` en
 * `compartirQr.ts`). La portería acepta este y el código pelado del correo.
 */
export const valorDelQr = (codigo: string) => `VECIYO:${codigo.toUpperCase()}`;

/** «2026-12-30» a «30/12/2026» (formato canónico del proyecto). */
export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}

/** El día siguiente de una fecha `AAAA-MM-DD`, sin zonas de por medio. */
export function diaSiguiente(iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10);
}

/** El desfase de la zona ese día («-04:00»), contando el horario de verano. */
export function desfase(zona: string, iso: string): string {
  const [a, m, d] = iso.split("-").map(Number);
  const partes = new Intl.DateTimeFormat("en-US", { timeZone: zona, timeZoneName: "longOffset" })
    .formatToParts(new Date(Date.UTC(a, m - 1, d, 12)));
  const gmt = partes.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  return gmt === "GMT" ? "+00:00" : gmt.replace("GMT", "");
}

/** Las 00:00 de ese día en el edificio, en ISO 8601 con su desfase. */
export const comienzoDelDia = (iso: string, zona: string) => `${iso}T00:00:00${desfase(zona, iso)}`;

/** El día de hoy en el edificio, `AAAA-MM-DD`. */
export function hoyEn(zona: string, ahoraMs: number): string {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: zona,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(ahoraMs));
  const parte = (t: string) => partes.find((p) => p.type === t)?.value ?? "";
  return `${parte("year")}-${parte("month")}-${parte("day")}`;
}

/**
 * Un identificador por estancia **y persona**: el grupo comparte el código y
 * cada uno guarda su pase con su nombre. Si fuese solo el código, el segundo
 * en guardarlo se quedaría con el pase del primero.
 */
export async function idDelPase(e: Pick<EstanciaDelPase, "codigo" | "nombre">): Promise<string> {
  const resumen = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${e.codigo}:${e.nombre.trim().toLowerCase()}`),
  );
  const hex = [...new Uint8Array(resumen)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${e.codigo.toUpperCase()}-${hex}`;
}

/** Los rótulos del pase, en el idioma de quien lo guarda. */
export function rotulos(idioma: string) {
  const t = (texto: string) => traducir(texto, idioma);
  return {
    huesped: t("Huésped"),
    llegada: t("Día de llegada"),
    salida: t("Día de salida"),
    vivienda: t("Tu vivienda"),
    codigo: t("Código de entrada"),
    instrucciones: t("Muéstralo en la portería al llegar. Lleva tus documentos."),
    nota: t("El QR solo sirve para encontrar tu reserva en recepción; no abre ninguna puerta."),
    descripcion: (condominio: string) => t(`QR de entrada a ${condominio}`),
  };
}
