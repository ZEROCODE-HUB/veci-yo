import { tx } from "@/shared/idioma";
import { supabase } from "@/shared/services/supabase";
import { subirArchivo, urlTemporal, type ArchivoElegido } from "@/shared/services/archivos";
import {
  ahora as ahoraEnElEdificio,
  desdeLaBase,
  desdeLaBaseSiHay,
  formatDate,
  formatTime,
  haciaLaBase,
} from "@/shared/utils";
import type { Conversation, MensajeChat } from "@/shared/types";
import type { Database } from "@/shared/types/database.types";

type AreaConversacion = Database["public"]["Enums"]["area_conversacion"];
type AmbitoGrupo = Database["public"]["Enums"]["ambito_grupo"];

/**
 * Chat.
 *
 * Los mensajes se agrupaban por el nombre de la otra persona y `leido` era un
 * booleano compartido. Ahora cada conversación es una fila y hasta dónde leyó
 * cada quien vive en `participante_conversacion` (migración 20260922140000).
 */

/** El emoji es presentación; lo decide el tipo de conversación. */
const EMOJI_AREA: Record<AreaConversacion, string> = {
  seguridad: "👮",
  administracion: "🛡️",
};

const EMOJI_AMBITO: Record<AmbitoGrupo, string> = {
  residentes: "🏘️",
  propietarios: "🏠",
};

const NOMBRE_AREA: Record<AreaConversacion, string> = {
  seguridad: "Seguridad",
  administracion: "Administración",
};

const EMOJI_DIRECTA = "💬";

export async function obtenerConversaciones(params: {
  usuarioId: string;
  /**
   * Si se consulta con rol de portería o administración. La política mira la
   * identidad, no el rol activo, así que quien administra el condominio y
   * además vive en él veía los hilos de portería de sus vecinos mientras
   * operaba como propietario (regla 8 de AGENTS.md).
   */
  comoPersonal: boolean;
  /** Unidades propias; con ellas se limita el ámbito cuando no es personal. */
  unidadIds: string[];
  /**
   * El edificio del rol activo (11/12/2026): quien es personal o vecino de
   * varios edificios veía en uno los hilos de todos.
   */
  condominioId?: string;
}): Promise<Conversation[]> {
  const { usuarioId } = params;

  let consulta = supabase
    .from("conversacion")
    .select(
      `id, tipo, area, ambito, nombre, archivado_en,
       unidad:unidad_id ( codigo, torre:torre_id ( numero ) ),
       participantes:participante_conversacion ( usuario_id, ultimo_leido_en, silenciado ),
       mensajes:mensaje ( id, texto, enviado_en, autor_id, autor_nombre )`,
    )
    .is("mensajes.deleted_at", null);

  if (params.condominioId) consulta = consulta.eq("condominio_id", params.condominioId);

  if (!params.comoPersonal) {
    // Los grupos y las directas no llevan unidad; los hilos de área, sí, y
    // entonces solo interesan los de las viviendas propias.
    const unidades = params.unidadIds.length
      ? `unidad_id.in.(${params.unidadIds.join(",")})`
      : "unidad_id.is.null";
    consulta = consulta.or(`tipo.neq.area,${unidades}`);
  }

  /*
    El nombre de la otra persona en las directas de la oficina (Para Claude
    208, 03/11/2026): su perfil no se puede leer desde aquí, así que lo da la
    base, y solo de las conversaciones propias.
  */
  const [{ data, error }, { data: directas, error: errorDirectas }] = await Promise.all([
    consulta,
    supabase.rpc("con_quien_hablo"),
  ]);

  if (error) throw error;
  if (errorDirectas) throw errorDirectas;
  const nombreDeLaDirecta = new Map(
    (directas ?? []).map((d) => [d.conversacion_id, d.nombre]),
  );

  return (data ?? [])
    .map((fila) => {
      const mensajes = [...(fila.mensajes ?? [])].sort(
        (a, b) => +desdeLaBase(a.enviado_en) - +desdeLaBase(b.enviado_en),
      );
      const ultimo = mensajes[mensajes.length - 1];

      const propio = (fila.participantes ?? []).find(
        (p) => p.usuario_id === usuarioId,
      );
      const leidoHasta = desdeLaBaseSiHay(propio?.ultimo_leido_en);

      // Sin marca de lectura, todo lo ajeno cuenta como no leído.
      const sinLeer = mensajes.filter(
        (m) =>
          m.autor_id !== usuarioId &&
          (!leidoHasta || desdeLaBase(m.enviado_en) > leidoHasta),
      ).length;

      /*
        Silenciado: cero. Es lo único que Veciyo avisa hoy de un mensaje --un
        mensaje de chat no genera notificación-- así que apagar la bolita ES
        silenciar. El día que el chat avise de verdad, lo que hay que mirar
        antes es `participante_conversacion.silenciado`, y está dicho en el
        comentario de la columna.
      */
      const silenciado = propio?.silenciado ?? false;
      const noLeidos = silenciado ? 0 : sinLeer;

      const nombre =
        fila.tipo === "area"
          ? NOMBRE_AREA[fila.area as AreaConversacion]
          : (fila.nombre ??
            nombreDeLaDirecta.get(fila.id) ??
            ultimo?.autor_nombre ??
            "Conversación");

      return {
        id: fila.id,
        tipo: fila.tipo === "grupo" ? "grupo" : "individual",
        nombre:
          // La portería habla con viviendas, no con nombres sueltos.
          fila.tipo === "area" && fila.unidad?.codigo
            ? tx`${nombre} · Depto ${fila.unidad.codigo}`
            : nombre,
        ultimoMensaje: ultimo?.texto ?? "",
        ultimaHora: ultimo ? formatTime(desdeLaBase(ultimo.enviado_en)) : "",
        ultimaFecha: ultimo ? formatDate(desdeLaBase(ultimo.enviado_en)) : "",
        avatarEmoji:
          fila.tipo === "area"
            ? EMOJI_AREA[fila.area as AreaConversacion]
            : fila.tipo === "grupo"
              ? EMOJI_AMBITO[fila.ambito as AmbitoGrupo]
              : EMOJI_DIRECTA,
        noLeidos,
        grupoId: fila.tipo === "grupo" ? fila.id : undefined,
        ultimoEnviadoEn: ultimo?.enviado_en ?? null,
        silenciado,
        archivado: fila.archivado_en !== null,
        /*
          Los dos venian en la fila y se tiraban al componer el titulo. Quien
          filtra necesita el **dato**, no la etiqueta: ver `Conversation.area`.
        */
        area: fila.tipo === "area" ? (fila.area as string) : null,
        unidadCodigo: fila.unidad?.codigo ?? null,
        // Como la pinta el selector: «Torre 2». Antes el filtro la buscaba
        // dentro del título de la conversación, que no la lleva.
        unidadTorre:
          fila.unidad?.torre?.numero != null
            ? `Torre ${fila.unidad.torre.numero}`
            : null,
      } as Conversation;
    })
    // Las más recientes arriba; las vacías al final.
    .sort((a, b) =>
      (b.ultimoEnviadoEn ?? "").localeCompare(a.ultimoEnviadoEn ?? ""),
    );
}

export async function obtenerMensajes(
  conversacionId: string,
  usuarioId: string,
): Promise<MensajeChat[]> {
  /*
    Por la función y no por la tabla, desde el 07/10/2026: un mensaje retirado
    deja **lápida**, o sea que su fila tiene que llegar aunque su texto no.

    Eso no se puede hacer con la tabla: RLS decide qué filas se ven, no qué
    columnas, así que dejar pasar la fila retirada dejaría su texto legible por
    PostgREST --y la moderación quedaría en un adorno de la pantalla--. La
    política sigue escondiéndola; `mensajes_de_conversacion` devuelve el hueco
    con `retirado_por` y el texto en null.
  */
  const { data, error } = await supabase.rpc("mensajes_de_conversacion", {
    p_conversacion_id: conversacionId,
  });

  if (error) throw error;

  return (data ?? []).map((fila) => ({
    id: fila.id,
    de: fila.autor_nombre,
    // La burbuja se pinta a un lado u otro según quién escribió. Esto iba
    // dentro de `de` como el literal "yo", y en los grupos ese "yo" salía
    // escrito como el nombre del autor.
    esMio: fila.autor_id === usuarioId,
    // Vacío cuando está retirado: la base no lo manda, y el texto de la lápida
    // lo pone la pantalla a partir de `retiradoPor`.
    texto: fila.texto ?? "",
    hora: formatTime(desdeLaBase(fila.enviado_en)),
    fecha: formatDate(desdeLaBase(fila.enviado_en)),
    leido: true,
    persona: fila.autor_nombre,
    unidad: fila.autor_unidad,
    retiradoPor: (fila.retirado_por as MensajeChat["retiradoPor"]) ?? null,
    adjunto: fila.adjunto_path
      ? { ruta: fila.adjunto_path, nombre: fila.adjunto_nombre ?? "Archivo", tipo: fila.adjunto_tipo ?? "" }
      : null,
  }));
}

export async function enviarMensaje(params: {
  conversacionId: string;
  texto: string;
  usuarioId: string;
  nombre: string;
  /** Una foto o un PDF (hueco 8). Se sube a la carpeta de la conversación. */
  adjunto?: ArchivoElegido | null;
}) {
  let adjunto: { ruta: string; nombre: string; tipo: string } | null = null;
  if (params.adjunto) {
    const { ruta } = await subirArchivo({
      bucket: "chat",
      carpeta: params.conversacionId,
      archivo: params.adjunto,
    });
    adjunto = { ruta, nombre: params.adjunto.nombre, tipo: params.adjunto.tipoMime };
  }
  // Un mensaje lleva texto siempre (la base lo exige): si solo va el archivo,
  // el texto es su nombre.
  const texto = params.texto.trim() || (adjunto ? `📎 ${adjunto.nombre}` : "");

  const { error } = await supabase.from("mensaje").insert({
    conversacion_id: params.conversacionId,
    autor_id: params.usuarioId,
    autor_nombre: params.nombre,
    texto,
    adjunto_path: adjunto?.ruta ?? null,
    adjunto_nombre: adjunto?.nombre ?? null,
    adjunto_tipo: adjunto?.tipo ?? null,
  });

  if (error) throw error;
}

/** El enlace temporal para abrir el adjunto de un mensaje. */
export function abrirAdjuntoDelChat(ruta: string): Promise<string> {
  return urlTemporal({ bucket: "chat", ruta });
}

/**
 * Marca hasta dónde leyó esta persona.
 *
 * `upsert` sobre (conversacion_id, usuario_id): la fila de participante se
 * crea al entrar por primera vez. En las conversaciones de área y en los
 * grupos la pertenencia la da el rol, así que la fila existe solo para esto.
 */
/**
 * Retira un mensaje: el suyo, o cualquiera de un canal si quien pide modera.
 *
 * Por RPC y no con un `update`, y no es un capricho: `mensaje_lectura` exige
 * `deleted_at is null`, y Postgres aplica las políticas de SELECT sobre la
 * fila **nueva** de un UPDATE, así que el borrado lógico se rechazaba a sí
 * mismo con un error que no menciona la lectura por ninguna parte. La función
 * comprueba el permiso por dentro.
 *
 * Quién puede lo decide la base. La pantalla esconde el botón donde no toca,
 * pero eso es comodidad: un RPC es público y se puede llamar sin pasar por
 * ninguna pantalla.
 */
export async function retirarMensaje(mensajeId: string): Promise<void> {
  const { error } = await supabase.rpc("retirar_mensaje", {
    p_mensaje_id: mensajeId,
  });
  if (error) throw error;
}

export async function marcarLeida(params: {
  conversacionId: string;
  usuarioId: string;
}) {
  const { error } = await supabase
    .from("participante_conversacion")
    .upsert(
      {
        conversacion_id: params.conversacionId,
        usuario_id: params.usuarioId,
        ultimo_leido_en: haciaLaBase(ahoraEnElEdificio()),
      },
      { onConflict: "conversacion_id,usuario_id" },
    );

  if (error) throw error;
}

/**
 * Silencia una conversación, o vuelve a oírla.
 *
 * Lo pidió el cliente el 02/10/2026. Lo que apaga, hoy, es el contador de no
 * leídos: un mensaje de chat **no genera notificación** en Veciyo, así que esa
 * cifra es lo único que avisa. La lista lo dice en gris, que es lo que hace que
 * el interruptor se note.
 *
 * La fila de participante puede no existir --nace al entrar a leer-- así que lo
 * hace un `upsert` en la base, con `auth.uid()`, y no la aplicación.
 */
export async function silenciarConversacion(params: {
  conversacionId: string;
  silenciar: boolean;
}): Promise<boolean> {
  const { data, error } = await supabase.rpc("silenciar_conversacion", {
    p_conversacion_id: params.conversacionId,
    p_silenciar: params.silenciar,
  });

  if (error) throw error;
  return data ?? params.silenciar;
}

/**
 * Abre —o recupera— la conversación con alguien de la oficina del edificio
 * (Para Claude 208, 03/11/2026). La base comprueba que quien la abre es de la
 * administración y que esa persona recibe mensajes.
 */
export async function abrirChatConLaOficina(params: {
  condominioId: string;
  usuarioId: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("abrir_chat_con_la_oficina", {
    p_condominio_id: params.condominioId,
    p_usuario_id: params.usuarioId,
  });
  if (error) throw error;
  return data;
}

/**
 * Abre —o recupera— el chat de quien vive en una vivienda con UNA persona de
 * la portería (18/11/2026), esté o no de turno. La base comprueba que vive
 * ahí y que esa persona atiende el chat.
 */
export async function abrirChatConLaPorteria(params: {
  unidadId: string;
  membresiaId: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc("abrir_chat_con_la_porteria", {
    p_unidad_id: params.unidadId,
    p_membresia_id: params.membresiaId,
  });
  if (error) throw error;
  return data;
}

/**
 * Abre —o recupera— la conversación de una vivienda con un área.
 *
 * `conversacion_area_unica` garantiza que no haya dos hilos con la portería
 * para la misma unidad, así que se busca antes de insertar.
 */
export async function abrirConversacionArea(params: {
  condominioId: string;
  unidadId: string;
  area: AreaConversacion;
  usuarioId: string;
}): Promise<string> {
  const { data: existente, error: errorBusqueda } = await supabase
    .from("conversacion")
    .select("id")
    .eq("tipo", "area")
    .eq("unidad_id", params.unidadId)
    .eq("area", params.area)
    .maybeSingle();

  if (errorBusqueda) throw errorBusqueda;
  if (existente) return existente.id;

  const { data, error } = await supabase
    .from("conversacion")
    .insert({
      condominio_id: params.condominioId,
      tipo: "area",
      area: params.area,
      unidad_id: params.unidadId,
      creada_por: params.usuarioId,
    })
    .select("id")
    .single();

  if (error) throw error;
  return data.id;
}

export interface LlamadaHistorial {
  id: string;
  tipo: "entrante" | "saliente" | "perdida";
  contacto: string;
  duracion: string;
  hora: string;
  fecha: string;
}

/** mm:ss a partir de los segundos que guarda la base. */
function formatearDuracion(segundos: number): string {
  const minutos = Math.floor(segundos / 60);
  const resto = segundos % 60;
  return `${String(minutos).padStart(2, "0")}:${String(resto).padStart(2, "0")}`;
}

export async function obtenerHistorialLlamadas(): Promise<LlamadaHistorial[]> {
  // `llamada_propia` ya limita a las llamadas en las que se participó.
  const { data, error } = await supabase
    .from("llamada")
    .select("id, tipo, a_nombre, duracion_segundos, iniciada_en")
    .order("iniciada_en", { ascending: false })
    .limit(50);

  if (error) throw error;

  return (data ?? []).map((fila) => ({
    id: fila.id,
    tipo: fila.tipo,
    contacto: fila.a_nombre,
    duracion: formatearDuracion(fila.duracion_segundos),
    hora: formatTime(desdeLaBase(fila.iniciada_en)),
    fecha: formatDate(desdeLaBase(fila.iniciada_en)),
  }));
}

export async function registrarLlamada(params: {
  condominioId: string;
  usuarioId: string;
  aNombre: string;
  aUsuarioId?: string | null;
  unidadId?: string | null;
  tipo?: "entrante" | "saliente" | "perdida";
  duracionSegundos?: number;
}) {
  const { error } = await supabase.from("llamada").insert({
    condominio_id: params.condominioId,
    de_usuario: params.usuarioId,
    a_usuario: params.aUsuarioId ?? null,
    a_nombre: params.aNombre,
    unidad_id: params.unidadId ?? null,
    tipo: params.tipo ?? "saliente",
    duracion_segundos: params.duracionSegundos ?? 0,
  });

  if (error) throw error;
}

/**
 * Marca como leídas todas las conversaciones visibles.
 *
 * Una fila de participante por conversación: la lectura es de cada persona.
 */
export async function marcarTodasLeidas(params: {
  conversacionIds: string[];
  usuarioId: string;
}) {
  if (params.conversacionIds.length === 0) return;

  const ahora = haciaLaBase(ahoraEnElEdificio());
  const { error } = await supabase.from("participante_conversacion").upsert(
    params.conversacionIds.map((id) => ({
      conversacion_id: id,
      usuario_id: params.usuarioId,
      ultimo_leido_en: ahora,
    })),
    { onConflict: "conversacion_id,usuario_id" },
  );

  if (error) throw error;
}

/**
 * Quién está de turno ahora mismo en la portería.
 *
 * Lo decide la base (`guardias_de_turno`), no el cliente. La versión anterior
 * comparaba los turnos contra la hora del teléfono e **ignoraba los ajustes
 * puntuales**: un guardia con el día libre marcado seguía apareciendo de
 * turno. Ahora la hora es la local del condominio y el override manda.
 */
export async function obtenerGuardiasDeTurno(
  condominioId: string,
): Promise<string[]> {
  /*
    Solo los nombres (hueco 33, 15/10/2026). Se leían de `membresia_condominio`,
    que traía también el documento y el teléfono de cada guardia, y por eso
    cualquier vecino podía verlos. Esa tabla ya no la lee un vecino.
  */
  const { data, error } = await supabase.rpc("nombres_de_guardias_de_turno", {
    p_condominio_id: condominioId,
  });
  if (error) throw error;
  return (data ?? [])
    .map((fila) => fila.nombre)
    .filter((nombre): nombre is string => Boolean(nombre));
}
