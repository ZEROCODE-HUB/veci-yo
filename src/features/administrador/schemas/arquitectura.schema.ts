import { tx } from "@/shared/idioma";
import { z } from "zod";
import { Constants } from "@/shared/types/database.types";
import { problemaDelIndice } from "../helpers/indiceDeVotacion";

const contactSchema = z.object({
  nombre: z.string(),
  telefono: z.string(),
  correo: z.string(),
});

const teamMemberSchema = contactSchema.extend({
  cargo: z.string(),
});

export const condominioSchema = z.object({
  nombre: z.string().min(1, tx("El nombre es requerido")),
  direccion: z.string(),
  ruc: z.string(),
  foto: z.string().nullable(),
  numTorres: z.string(),
  sotanosCompartidos: z.string(),
  porteriaCompartida: z.string(),
  ingresosVehiculares: z.string(),
  ingresosPeatonales: z.string(),
  team: z.array(teamMemberSchema),
  security: contactSchema,
  cleaning: contactSchema,
});

// Un conteo de la torre: vacío o un número entero, sin letras.
const conteo = z.string().regex(/^\d{0,3}$/, tx("Escribe solo un número"));

export const towerSchema = z.object({
  nombre: z.string().min(1, tx("El nombre es requerido")),
  depto: conteo,
  penthouse: conteo,
  tipo: z.string(),
  nomenclaturaDesde: z.string(),
  nomenclaturaHasta: z.string(),
  pisos: conteo,
  almacenPrivados: conteo,
  ubicacionParkingVisitas: z.string(),
  // Lo que se construye al crear (16/11/2026). Que el conjunto tenga sentido
  // --hasta no menor que desde, cuántos caben-- lo dice `planDeTorre`, que es
  // lo mismo que enseña la vista previa.
  pisoDesde: conteo,
  pisoHasta: conteo,
  porPiso: conteo,
  numeracion: z.enum(["numero", "letra"]),
  // Las casillas «¿Qué garitas la atienden?» y «¿Qué niveles usa?» (10/12/2026).
  garitaIds: z.array(z.string()),
  nivelIds: z.array(z.string()),
});

export const unitSchema = z.object({
  codigo: z.string().min(1, tx("El codigo es requerido")),
  // Desde el 0 (mezanine); sin pisos negativos: los sótanos son niveles de
  // estacionamiento, no pisos con viviendas (10/12/2026).
  piso: z
    .string()
    .min(1, tx("El piso es requerido"))
    .regex(/^\d{1,3}$/, tx("El piso va desde 0, solo con números")),
  estado: z.enum(Constants.public.Enums.estado_unidad),
  tipologiaId: z.string(),
  // Índice de votación en % del edificio (18/11/2026): vacío, o de más de 0 a 100.
  indiceVotacion: z.string().superRefine((v, ctx) => {
    const problema = problemaDelIndice(v);
    if (problema) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problema });
  }),
});

export const depositSchema = z.object({
  codigo: z.string().min(1, tx("El codigo es requerido")),
  ubicacion: z.string(),
  unidadId: z.string(),
});

export const estacionamientoSchema = z.object({
  codigo: z.string().min(1, tx("El codigo es requerido")),
  tipo: z.enum(["visitante", "privado"]),
  // «Ubicación obligatoria al crear Estacionamiento» (16/11/2026): el nivel.
  nivelId: z.string().min(1, tx("Elige el nivel")),
  ubicacion: z.string(),
  unidadId: z.string(),
});

export const porteriaSchema = z.object({
  nombre: z.string().min(1, tx("El nombre es requerido")),
  tipo: z.enum(Constants.public.Enums.tipo_porteria),
  // El nombre del tipo cuando es «Personalizado» (14/12/2026); la base lo exige y lo limita a 40.
  tipoPersonalizado: z.string().max(40, tx("Máximo 40 letras")),
  ubicacion: z.string(),
  telefono: z.string(),
  codigoPais: z.string(),
  // La casilla «¿Qué torres atiende?» (10/12/2026). Puede quedar vacía: la
  // garita se crea primero y las torres la enlazan después.
  torreIds: z.array(z.string()),
}).superRefine((datos, ctx) => {
  if (datos.tipo === "personalizado" && !datos.tipoPersonalizado.trim()) {
    ctx.addIssue({
      code: "custom",
      path: ["tipoPersonalizado"],
      message: tx("Escribe qué tipo de acceso es"),
    });
  }
});
