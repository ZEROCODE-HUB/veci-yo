import { tx } from "@/shared/idioma";
import { grupoDeConfiguracion, type GrupoDePasos } from "./seccionesDeConfiguracion";
import type { NavegacionApp } from "@/shared/types/navigation";
import { PESTANA } from "@/features/administrador/helpers/pestanasDeArquitectura";

/**
 * «Tu edificio, paso a paso» (pedido del cliente, 16/11/2026): «que en su
 * pantalla principal haya una card indicando la lista de cosas que debe hacer
 * para tener su edificio ya listo… algo sencillo… que le lleve a la pantalla».
 *
 * Aquí solo se decide **qué pasos hay y cuáles están hechos**, con datos ya
 * cargados: así se prueba sin red y sin montar nada. Las consultas viven en
 * `usePasosParaEmpezar.ts` y el dibujo en `ListaParaEmpezar.tsx`.
 */

/** A dónde lleva la fila al tocarla. */
export interface DestinoDelPaso {
  ruta: keyof NavegacionApp;
  params?: object;
}

export interface PasoParaEmpezar {
  /** Estable: es la `key` de la fila y lo que miran las pruebas. */
  id: string;
  texto: string;
  hecho: boolean;
  /** El grupo con título bajo el que se pinta; sin él, la lista va suelta. */
  grupo?: GrupoDePasos;
  /** Una línea debajo: «12 de 20», «Pídeselo a la administración». */
  nota?: string;
  /** La pantalla donde se hace el paso. */
  destino?: DestinoDelPaso;
  /** O una acción en el sitio, como pedir el permiso de avisos. */
  accion?: () => void;
}

// ---------------------------------------------------------------------------
// Administración
// ---------------------------------------------------------------------------

export interface DatosDelAdministrador {
  /** Dirección e identificación fiscal del edificio puestas (ver `datosDelCondominioCompletos`). */
  condominioCompleto: boolean;
  torres: number;
  viviendas: number;
  /** Las viviendas que ya tienen propietario (o invitado): estado distinto de `disponible`. */
  viviendasConPropietario: number;
  /** Todos los estacionamientos, privados y de visita. */
  estacionamientos: number;
  garitas: number;
  guardias: number;
  zonas: number;
  /** Reglamentos vigentes del edificio. */
  reglamentos: number;
}

/**
 * Lo que la administración tiene que poner del edificio: lo que Arquitectura ›
 * Condominio le deja escribir, la dirección y el NIT/RUC. Pedía también ciudad
 * y teléfono, que ese formulario no tiene desde el 13/11/2026 (la ciudad la
 * pone la plataforma; el contacto es el de la cuenta del administrador), y el
 * paso no se podía terminar nunca (23/12/2026, hoja de Aidee).
 */
export function datosDelCondominioCompletos(
  valores: { direccion?: string | null; ruc?: string | null } | undefined,
): boolean {
  return Boolean(valores?.direccion?.trim() && valores.ruc?.trim());
}

const arquitectura = (pestana: string): DestinoDelPaso => ({
  ruta: "AdministradorArquitectura",
  params: { pestana },
});

export function pasosDelAdministrador(d: DatosDelAdministrador): PasoParaEmpezar[] {
  /*
    Agrupados y en el orden de «Configuración» (pedido del cliente,
    10/12/2026): Arquitectura, Zonas comunes, Permisos y Seguridad. Antes era
    una lista corrida; «Asigna los propietarios» se hace en Arquitectura, así que
    ahora va con ella en vez de al final.
  */
  const arq = grupoDeConfiguracion("arquitectura");
  const zonas = grupoDeConfiguracion("zonas");
  const permisos = grupoDeConfiguracion("permisos");
  const seguridad = grupoDeConfiguracion("seguridad");
  /*
    Arquitectura en el orden de sus pestañas (22/12/2026, FigJam #1):
    Condominio, Garitas, Torres y Niveles de estacionamiento, con las mismas
    palabras. Cada paso se marca en verde cuando está hecho, pero todos entran
    a Arquitectura entera --«entro en bloque, no subsegmentado»--, abierta en
    el primero que falta.
  */
  const deArquitectura: Array<Omit<PasoParaEmpezar, "grupo" | "destino"> & { pestana: string }> = [
    {
      id: "condominio",
      texto: tx("Completa los datos del condominio"),
      hecho: d.condominioCompleto,
      pestana: PESTANA.condominio,
    },
    { id: "garitas", texto: tx("Registra las garitas"), hecho: d.garitas > 0, pestana: PESTANA.garitas },
    {
      id: "torres",
      texto: tx("Crea las torres y sus departamentos"),
      hecho: d.torres > 0 && d.viviendas > 0,
      pestana: PESTANA.torres,
    },
    {
      id: "niveles",
      texto: tx("Crea los niveles de estacionamiento"),
      hecho: d.estacionamientos > 0,
      pestana: PESTANA.niveles,
    },
    {
      /*
        Sin viviendas no hay a quién asignar: no está hecho, aunque «todas las
        que hay» (cero) tengan propietario.
      */
      id: "propietarios",
      texto: tx("Asigna los propietarios"),
      hecho: d.viviendas > 0 && d.viviendasConPropietario >= d.viviendas,
      nota: d.viviendas > 0 ? tx`${d.viviendasConPropietario} de ${d.viviendas} departamentos` : undefined,
      pestana: PESTANA.torres,
    },
  ];
  const entrada = arquitectura(deArquitectura.find((p) => !p.hecho)?.pestana ?? PESTANA.condominio);
  return [
    ...deArquitectura.map((p) => ({ id: p.id, texto: p.texto, hecho: p.hecho, nota: p.nota, grupo: arq, destino: entrada })),
    {
      id: "reglamento",
      grupo: permisos,
      texto: tx("Sube el reglamento"),
      hecho: d.reglamentos > 0,
      destino: { ruta: "AdministradorPermisos" },
    },
    {
      id: "guardias",
      grupo: seguridad,
      texto: tx("Invita a los conserjes y guardias"),
      hecho: d.guardias > 0,
      destino: { ruta: "AdministradorSeguridad" },
    },
    {
      id: "zonas",
      grupo: zonas,
      texto: tx("Crea las zonas comunes"),
      hecho: d.zonas > 0,
      destino: { ruta: "GestionZonas" },
    },
  ];
}

// ---------------------------------------------------------------------------
// Lo que comparten propietario y guardia
// ---------------------------------------------------------------------------

export interface AvisosDelCelular {
  /** En la web no hay avisos push: el paso no se pide. */
  disponible: boolean;
  permiso: boolean;
  activar: () => void;
}

/*
  Sin paso del teléfono (17/11/2026, cliente: «¿acaso eso no se pide al
  crear cuenta?»). Se pide: el registro lo exige, quien entra con Google lo da
  en «Completa tus datos», y a las cuentas viejas sin él se les puso uno.
*/

function pasoDeAvisos(avisos: AvisosDelCelular): PasoParaEmpezar[] {
  if (!avisos.disponible) return [];
  return [
    {
      id: "avisos",
      texto: tx("Activa los avisos en este celular"),
      hecho: avisos.permiso,
      // Ya activados, tocar no hace nada útil: sin acción.
      accion: avisos.permiso ? undefined : avisos.activar,
    },
  ];
}

// ---------------------------------------------------------------------------
// Propietario
// ---------------------------------------------------------------------------

export interface DatosDelPropietario {
  /** Sin vivienda activa no hay residentes ni vehículos que pedir. */
  tieneVivienda: boolean;
  /**
   * La vivienda se alquila (renta corta en marcha): ahí nadie es residente
   * (D-70), así que «quién vive» no aplica.
   */
  enAlquiler: boolean;
  /** Alguien de la vivienda vive en ella, o hay alguien más que el propietario. */
  hayQuienViva: boolean;
  /** Estacionamientos privados de la vivienda: es el tope de vehículos. */
  cocheras: number;
  vehiculos: number;
  avisos: AvisosDelCelular;
  /**
   * Desde el 18/11/2026 la tarjeta es de todos los de la vivienda (pedido del
   * cliente): el propietario y el inquilino líder agregan el grupo familiar y
   * el contacto de emergencia; el residente y el anfitrión, sus placas y los
   * avisos. Sin decirlo, como el propietario.
   */
  gestiona?: boolean;
  /** Si ya hay un contacto de emergencia en su ficha. */
  tieneContacto?: boolean;
}

export function pasosDelPropietario(d: DatosDelPropietario): PasoParaEmpezar[] {
  const gestiona = d.gestiona ?? true;
  const pasos: PasoParaEmpezar[] = [];
  if (gestiona && d.tieneVivienda && !d.enAlquiler) {
    pasos.push({
      id: "residentes",
      texto: tx("Agrega tu grupo familiar"),
      nota: tx("Quiénes viven contigo, con o sin app."),
      hecho: d.hayQuienViva,
      destino: { ruta: "PropietarioConfiguracion" },
    });
  }
  if (gestiona && d.tieneVivienda && d.tieneContacto !== undefined) {
    pasos.push({
      id: "contacto",
      texto: tx("Agrega un contacto de emergencia"),
      nota: tx("A quién llamar si pasa algo y no se te puede ubicar."),
      hecho: d.tieneContacto,
      destino: { ruta: "PropietarioConfiguracion" },
    });
  }
  // Sin estacionamiento la vivienda no puede declarar vehículos.
  if (d.tieneVivienda && d.cocheras > 0) {
    pasos.push({
      id: "vehiculos",
      texto: tx("Registra las placas de tus vehículos"),
      hecho: d.vehiculos > 0,
      destino: { ruta: "PropietarioConfiguracion" },
    });
  }
  return [...pasos, ...pasoDeAvisos(d.avisos)];
}

/**
 * Lo que cada uno quitó de la tarjeta (18/11/2026): esos pasos no salen, y con
 * «tarjeta» no sale ninguno.
 */
export const TARJETA_ENTERA = "tarjeta";

export function sinLosDescartados(pasos: PasoParaEmpezar[], descartados: readonly string[]): PasoParaEmpezar[] {
  if (descartados.includes(TARJETA_ENTERA)) return [];
  return pasos.filter((p) => !descartados.includes(p.id));
}

// ---------------------------------------------------------------------------
// Guardia
// ---------------------------------------------------------------------------

export interface DatosDelGuardia {
  /** El nombre de su garita; vacío si no tiene. */
  garita: string;
  turnos: number;
  avisos: AvisosDelCelular;
}

/** La garita y el turno los pone la administración: el guardia no puede hacerlo. */
const PEDIRSELO = tx("Pídeselo a la administración");

export function pasosDelGuardia(d: DatosDelGuardia): PasoParaEmpezar[] {
  const garita = d.garita.trim();
  return [
    {
      id: "garita",
      texto: garita ? tx`Tu garita: ${garita}` : tx("Tu garita asignada"),
      hecho: garita !== "",
      nota: garita ? undefined : PEDIRSELO,
    },
    {
      id: "turno",
      texto: tx("Tu turno de trabajo"),
      hecho: d.turnos > 0,
      nota: d.turnos > 0 ? undefined : PEDIRSELO,
    },
    ...pasoDeAvisos(d.avisos),
  ];
}

export interface TramoDePasos {
  /** Sin grupo: la lista va suelta, sin título. */
  grupo?: GrupoDePasos;
  pasos: PasoParaEmpezar[];
}

/**
 * Junta los pasos que siguen uno detrás de otro con el mismo grupo, sin
 * reordenar: el orden lo decide quien arma la lista. Un grupo que se quedó sin
 * pasos (todos descartados) no deja título huérfano.
 */
export function agruparPasos(pasos: PasoParaEmpezar[]): TramoDePasos[] {
  const tramos: TramoDePasos[] = [];
  for (const paso of pasos) {
    const ultimo = tramos[tramos.length - 1];
    if (ultimo && ultimo.grupo?.id === paso.grupo?.id) ultimo.pasos.push(paso);
    else tramos.push({ grupo: paso.grupo, pasos: [paso] });
  }
  return tramos;
}

/** «4 de 7 listos». */
export function cuentaDePasos(pasos: PasoParaEmpezar[]) {
  const hechos = pasos.filter((p) => p.hecho).length;
  return { hechos, total: pasos.length, completa: pasos.length > 0 && hechos === pasos.length };
}
