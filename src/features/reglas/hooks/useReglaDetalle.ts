import { tx } from "@/shared/idioma";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/stores";
import { useUIStore } from "@/stores/ui-store";
import { useCondominioActivo } from "@/shared/hooks";
import { estadoDe } from "@/shared/components";
import {
  type ArchivoElegido,
} from "@/shared/services/archivos";
import {
  elegirDocumento,
} from "@/shared/services/elegir-archivo";
import {
  obtenerReglamento,
  subirReglamento,
  urlDelReglamento,
} from "../services/reglamentos.repo";
import { abrirArchivoDelReglamento } from "../services/abrirReglamento";
import type { TipoRegla } from "../types/reglas";
import { mensajeDeError } from "@/shared/utils/error.util";
import { useFormatoDeArchivo } from "@/shared/hooks/useFormatoDeArchivo";

/**
 * El reglamento que se está leyendo, y su PDF.
 *
 * Salía de `reglasContenido.ts`, un archivo TypeScript con el texto dentro:
 * el mismo reglamento para todos los edificios, y para cambiar una línea había
 * que publicar la aplicación. Ahora es la fila de `reglamento` de ese
 * condominio, que es donde el KT lo quiere —el de renta corta es el que el RNT
 * exige presentar—.
 *
 * Y el archivo: `archivo_path` existía desde el primer día y estaba vacía en
 * todos los condominios porque nadie subía nada. "Elegir archivo" no tenía más
 * acción que cerrar el modal, y el botón de descarga abría un cartel con el
 * nombre de un PDF que no existía en ningún sitio.
 */
export function useReglaDetalle(tipo?: string) {
  const role = useAuthStore((state) => state.rolActivo);
  const condominioId = useCondominioActivo() ?? "";
  const client = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const formatoDelReglamento = useFormatoDeArchivo("reglamento");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [elegido, setElegido] = useState<ArchivoElegido | null>(null);

  const tipoRegla = (tipo as TipoRegla) || "residente-permanente";

  const consulta = useQuery({
    queryKey: ["reglamento", condominioId, tipoRegla],
    queryFn: () => obtenerReglamento(condominioId, tipoRegla),
    enabled: Boolean(condominioId),
    /*
      La edita la administración desde otro dispositivo: con la pantalla
      abierta, lo borrado o corregido seguía ahí hasta cerrar sesión (QA
      23/10/2026). Se relee cada medio minuto mientras se mira.
    */
    refetchInterval: 30_000,
  });
  const { data } = consulta;
  const estado = estadoDe(consulta);

  const avisar = (error: unknown, respaldo: string) =>
    addToast(mensajeDeError(error, respaldo), "error");

  /** Abre el selector. El bucket no acepta imágenes: un reglamento es un documento. */
  const elegirArchivo = async () => {
    try {
      const archivo = await elegirDocumento(formatoDelReglamento.tiposMime);
      if (archivo) setElegido(archivo);
    } catch (error) {
      avisar(error, tx("No se pudo abrir el selector de archivos"));
    }
  };

  const subir = useMutation({
    mutationFn: () => {
      if (!elegido) throw new Error(tx("Elige un archivo primero."));
      return subirReglamento(condominioId, tipoRegla, elegido);
    },
    /*
      Se espera a releerlo antes de cerrar la ventana (17/11/2026): así, al
      cerrarse, la pantalla ya enseña el archivo nuevo con su nombre y su
      fecha, y no el anterior durante un momento.
    */
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["reglamento", condominioId] });
      void client.invalidateQueries({ queryKey: ["home", "reglamentos-vigentes", condominioId] });
      addToast(tx("Reglamento actualizado"), "success");
      setElegido(null);
      setUploadOpen(false);
    },
    onError: (error) => avisar(error, tx("No se pudo subir el reglamento")),
  });

  /**
   * Abre el PDF o el Word con una URL firmada (el bucket es privado): se
   * descarga y se ofrece a las aplicaciones del celular que saben abrirlo.
   */
  const descargar = useMutation({
    mutationFn: async () => {
      if (!data?.file) throw new Error(tx("Este reglamento no tiene archivo."));
      const url = await urlDelReglamento(data.file);
      await abrirArchivoDelReglamento({ url, ruta: data.file, nombre: data.fileName });
    },
    onError: (error) => avisar(error, tx("No se pudo abrir el reglamento")),
  });

  const cerrarCarga = () => {
    setElegido(null);
    setUploadOpen(false);
  };

  return {
    role,
    content: data ?? null,
    cargando: estado.cargando,
    /** No se pudo pedir: no es lo mismo que «no tiene reglamento» (13/11/2026). */
    fallo: Boolean(estado.fallo),
    reintentar: estado.reintentar,
    uploadOpen,
    setUploadOpen,
    cerrarCarga,
    // El reglamento del edificio lo pone la administración, igual que la
    // política de la tabla y la del bucket. El botón no se le ofrecía solo al
    // huésped temporal, así que cualquier residente lo veía y no funcionaba.
    puedeSubir: role === "administrador",
    elegido,
    elegirArchivo,
    subir,
    descargar,
  };
}
