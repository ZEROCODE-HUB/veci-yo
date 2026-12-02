import { tx } from "@/shared/idioma";
import { supabase } from "@/shared/services/supabase";
import { ahora, haciaLaBase } from "@/shared/utils/reloj.util";
import type { Guardia, Turno, TurnoOverride } from "@/shared/types";
import type { Porteria } from "@/stores/admin-store";
import type { Actualizacion, Fila } from "@/shared/types";
import { crearInvitacion } from "@/shared/services/invitaciones";

/*
  Lo que PostgREST devuelve con un `select` anidado es la fila de la tabla --solo
  las columnas pedidas-- mas las relaciones, y eso es lo que se compone con `&`.
*/
type FilaDeGuardia = Pick<
  Fila<"membresia_condominio">,
  | "id"
  | "porteria_id"
  | "documento"
  | "permisos"
  | "rotacion_activa"
  | "tipo_rotacion"
  | "activo"
  | "nombre"
  | "cargo"
> & {
  porteria: Pick<Fila<"porteria">, "id" | "nombre"> | null;
  turnos: Pick<
    Fila<"turno_guardia">,
    "id" | "dia_semana" | "hora_inicio" | "hora_fin"
  >[];
  overrides: Pick<
    Fila<"turno_override">,
    "id" | "fecha" | "hora_inicio" | "hora_fin"
  >[];
};

/**
 * Guardias del condominio.
 *
 * Un guardia es una `membresia_condominio` con rol 'guardia', no una tabla
 * aparte: es una persona con un rol, igual que el administrador. Su portería es
 * una FK, lo que resuelve el campo `garita` que era texto libre y que la sesión
 * del 22/07/2026 pidió renombrar por ser un término regional — al ser relación,
 * el nombre visible pasa a ser un dato y la decisión deja de bloquear.
 *
 * Los turnos eran arrays embebidos con el día de la semana como texto
 * ('Lunes', 'Miercoles' sin tilde). Ahora son tablas con el día como entero.
 */

const DIAS = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];

export const DIA_A_NUMERO: Record<string, number> = {
  Domingo: 0,
  Lunes: 1,
  Martes: 2,
  "Miércoles": 3,
  Miercoles: 3,
  Jueves: 4,
  Viernes: 5,
  "Sábado": 6,
  Sabado: 6,
};

const hhmm = (v?: string | null) => (v ? v.slice(0, 5) : "");

function idNumerico(uuid: string): number {
  let hash = 0;
  for (let i = 0; i < uuid.length; i += 1) hash = (hash * 31 + uuid.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

/**
 * Una clave del `jsonb` de permisos.
 *
 * La columna es `jsonb`, asi que puede ser cualquier cosa --y en las filas
 * viejas es `null`--. Se leia como `fila.permisos?.chat`, que con `any` pasaba y
 * con el tipo generado no: `Json` puede ser un numero o una lista.
 *
 * Estos dos permisos ya estuvieron decorativos una vez: la base los guardaba y
 * la pantalla no los miraba.
 */
function permisoPuesto(permisos: unknown, clave: string): boolean {
  if (!permisos || typeof permisos !== "object" || Array.isArray(permisos)) {
    return false;
  }
  return Boolean((permisos as Record<string, unknown>)[clave]);
}

function mapearGuardia(fila: FilaDeGuardia): Guardia {
  const turnos: Turno[] = (fila.turnos ?? [])
    .slice()
    .sort((a, b) => a.dia_semana - b.dia_semana)
    .map((t) => ({
      uuid: t.id,
      dia: DIAS[t.dia_semana] ?? "",
      horaInicio: hhmm(t.hora_inicio),
      horaFin: hhmm(t.hora_fin),
    }));

  const overrides: TurnoOverride[] = (fila.overrides ?? []).map((o) => ({
    uuid: o.id,
    fecha: o.fecha,
    horaInicio: hhmm(o.hora_inicio),
    horaFin: hhmm(o.hora_fin),
  }));

  return {
    uuid: fila.id,
    id: idNumerico(fila.id),
    // El nombre viaja en la membresia: `perfil` es privado y guarda el
    // documento de identidad, que el administrador no tiene por que ver.
    nombre: fila.nombre ?? "Sin nombre",
    cargo: fila.cargo ?? "",
    correo: "",
    cedula: fila.documento ?? "",
    garita: fila.porteria?.nombre ?? "",
    porteriaId: fila.porteria_id ?? undefined,
    diasCalendario: turnos.map((t) => t.dia).join(", "),
    turnos,
    overrides,
    permisoChat: permisoPuesto(fila.permisos, "chat"),
    permisoLlamadas: permisoPuesto(fila.permisos, "llamadas"),
    permisoReservas: permisoPuesto(fila.permisos, "reservas"),
    rotacionActiva: fila.rotacion_activa ?? false,
    tipoRotacion: fila.tipo_rotacion ?? "",
  } as Guardia;
}

const SELECT = `
  id, porteria_id, documento, permisos, rotacion_activa, tipo_rotacion, activo, nombre, cargo,
  porteria:porteria_id ( id, nombre ),
  turnos:turno_guardia ( id, dia_semana, hora_inicio, hora_fin ),
  overrides:turno_override ( id, fecha, hora_inicio, hora_fin )
` as const;

/** Un guardia invitado que todavía no aceptó: no es miembro, no tiene turnos. */
export interface InvitacionDeGuardia {
  uuid: string;
  nombre: string;
  correo: string;
  /** Hasta cuándo vale el enlace. */
  expiraEn: string;
}

export interface Seguridad {
  guardias: Guardia[];
  porterias: Porteria[];
  invitaciones: InvitacionDeGuardia[];
}

export async function obtenerSeguridad(
  condominioId: string,
): Promise<Seguridad> {
  const [guardias, porterias, invitaciones] = await Promise.all([
    supabase
      .from("membresia_condominio")
      .select(SELECT)
      .eq("condominio_id", condominioId)
      .eq("rol", "guardia")
      .eq("activo", true),
    supabase
      .from("porteria")
      .select("id, nombre, tipo, ubicacion, telefono")
      .eq("condominio_id", condominioId)
      .is("deleted_at", null)
      .order("nombre"),
    supabase
      .from("invitacion")
      .select("id, nombre, correo, expira_en")
      .eq("condominio_id", condominioId)
      .eq("ambito", "condominio")
      .eq("rol_condominio", "guardia")
      .eq("estado", "pendiente")
      .gt("expira_en", haciaLaBase(ahora()))
      .order("created_at"),
  ]);

  if (guardias.error) throw guardias.error;
  if (porterias.error) throw porterias.error;
  if (invitaciones.error) throw invitaciones.error;

  return {
    guardias: (guardias.data ?? []).map(mapearGuardia),
    porterias: (porterias.data ?? []).map(
      (p): Porteria => ({
        uuid: p.id,
        id: idNumerico(p.id),
        nombre: p.nombre,
        tipo: p.tipo,
        ubicacion: p.ubicacion ?? "",
        telefono: p.telefono ?? "",
      }),
    ),
    invitaciones: (invitaciones.data ?? []).map((i) => ({
      uuid: i.id,
      nombre: i.nombre ?? "",
      correo: i.correo,
      expiraEn: i.expira_en,
    })),
  };
}

export interface NuevoGuardia {
  condominioId: string;
  nombre: string;
  correo: string;
  documento?: string;
  porteriaId?: string;
  permisoChat: boolean;
  permisoLlamadas: boolean;
  permisoReservas?: boolean;
}

/**
 * Da de alta a un guardia: una invitación, como la de un coadministrador.
 *
 * Necesita cuenta para iniciar sesión, así que no es un `insert`. Hasta el
 * 13/10/2026 el formulario pedía todo y terminaba en «invítalo desde
 * Coadministradores», donde solo se invita a coadministradores: **no había
 * forma de dar de alta un guardia**.
 *
 * La portería, el documento y los dos permisos viajan con la invitación y la
 * base los copia a la membresía al aceptar. Los turnos no: se ponen después,
 * cuando ya hay membresía a la que colgárselos.
 */
export async function invitarGuardia(datos: NuevoGuardia) {
  return crearInvitacion({
    ambito: "condominio",
    condominioId: datos.condominioId,
    rol: "guardia",
    correo: datos.correo.trim(),
    nombre: datos.nombre.trim(),
    documento: datos.documento?.trim(),
    porteriaId: datos.porteriaId,
    permisos: {
      chat: datos.permisoChat,
      llamadas: datos.permisoLlamadas,
      reservas: datos.permisoReservas ?? false,
    },
  });
}

/** Revoca una invitación de guardia que nadie aceptó todavía. */
export async function revocarInvitacionDeGuardia(invitacionUuid: string) {
  const { data, error } = await supabase
    .from("invitacion")
    .update({ estado: "revocada" })
    .eq("id", invitacionUuid)
    .eq("estado", "pendiente")
    .select("id");
  if (error) throw error;
  // Un `update` de cero filas no es un error, y tampoco es haberla revocado.
  if (!data?.length) {
    throw new Error(tx("Esa invitación ya no estaba pendiente."));
  }
}

/** Permisos que el administrador concede al guardia: chat y llamadas. */
export async function actualizarGuardia(
  membresiaUuid: string,
  datos: {
    porteriaId?: string | null;
    documento?: string;
    permisoChat?: boolean;
    permisoLlamadas?: boolean;
    permisoReservas?: boolean;
    rotacionActiva?: boolean;
    tipoRotacion?: string;
    /** Código de `cargos_de_porteria`; vacío vuelve a «Seguridad». */
    cargo?: string;
  },
) {
  const cambios: Actualizacion<"membresia_condominio"> = {};
  if (datos.porteriaId !== undefined) cambios.porteria_id = datos.porteriaId;
  if (datos.documento !== undefined) cambios.documento = datos.documento;
  if (datos.rotacionActiva !== undefined)
    cambios.rotacion_activa = datos.rotacionActiva;
  if (datos.tipoRotacion !== undefined) cambios.tipo_rotacion = datos.tipoRotacion;
  if (datos.cargo !== undefined) cambios.cargo = datos.cargo || null;

  if (
    datos.permisoChat !== undefined ||
    datos.permisoLlamadas !== undefined ||
    datos.permisoReservas !== undefined
  ) {
    const { data: actual } = await supabase
      .from("membresia_condominio")
      .select("permisos")
      .eq("id", membresiaUuid)
      .maybeSingle();

    cambios.permisos = {
      ...((actual?.permisos as Record<string, unknown>) ?? {}),
      ...(datos.permisoChat !== undefined ? { chat: datos.permisoChat } : {}),
      ...(datos.permisoLlamadas !== undefined
        ? { llamadas: datos.permisoLlamadas }
        : {}),
      ...(datos.permisoReservas !== undefined ? { reservas: datos.permisoReservas } : {}),
    };
  }

  const { error } = await supabase
    .from("membresia_condominio")
    .update(cambios as never)
    .eq("id", membresiaUuid);
  if (error) throw error;
}

/** Baja logica: el historial de visitas sigue apuntando a quien las registro. */
export async function darDeBajaGuardia(membresiaUuid: string) {
  const { error } = await supabase
    .from("membresia_condominio")
    .update({ activo: false })
    .eq("id", membresiaUuid);
  if (error) throw error;
}

export async function guardarTurnos(
  membresiaUuid: string,
  turnos: Array<{ dia: string; horaInicio: string; horaFin: string }>,
) {
  /*
    Se reemplaza el horario completo, que es como lo edita la pantalla, y **en
    una sola transacción**. Eran dos llamadas --borrar todo, insertar lo
    nuevo--, y con un día y hora repetidos la segunda fallaba con la primera
    ya hecha: el guardia se quedaba sin ningún turno (13/10/2026).
  */
  const { error } = await supabase.rpc("guardar_turnos_guardia", {
    p_membresia_id: membresiaUuid,
    p_turnos: turnos.map((t) => ({
      dia_semana: DIA_A_NUMERO[t.dia] ?? 0,
      hora_inicio: t.horaInicio,
      hora_fin: t.horaFin,
    })),
  });
  if (error) throw error;
}

/** Ajuste puntual de un dia. Sin horas significa que ese dia no trabaja. */
export async function guardarOverride(
  membresiaUuid: string,
  fecha: string,
  horaInicio?: string,
  horaFin?: string,
  motivo?: string,
) {
  const { data: existente } = await supabase
    .from("turno_override")
    .select("id")
    .eq("membresia_id", membresiaUuid)
    .eq("fecha", fecha)
    .maybeSingle();

  const valores = {
    hora_inicio: horaInicio || null,
    hora_fin: horaFin || null,
    motivo: motivo || null,
  };

  if (existente) {
    const { error } = await supabase
      .from("turno_override")
      .update(valores)
      .eq("id", existente.id);
    if (error) throw error;
    return;
  }

  const { error } = await supabase
    .from("turno_override")
    .insert({ membresia_id: membresiaUuid, fecha, ...valores });
  if (error) throw error;
}

export async function quitarOverride(overrideUuid: string) {
  const { error } = await supabase
    .from("turno_override")
    .delete()
    .eq("id", overrideUuid);
  if (error) throw error;
}
