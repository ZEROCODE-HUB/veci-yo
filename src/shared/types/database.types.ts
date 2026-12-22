export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      abono_cuota: {
        Row: {
          created_at: string
          cuota_id: string
          id: string
          monto: number
          origen: Database["public"]["Enums"]["origen_pago"]
          pagado_en: string
          pago_id: string | null
          registrado_por: string | null
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cuota_id: string
          id?: string
          monto: number
          origen?: Database["public"]["Enums"]["origen_pago"]
          pagado_en: string
          pago_id?: string | null
          registrado_por?: string | null
          unidad_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cuota_id?: string
          id?: string
          monto?: number
          origen?: Database["public"]["Enums"]["origen_pago"]
          pagado_en?: string
          pago_id?: string | null
          registrado_por?: string | null
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "abono_cuota_cuota_id_fkey"
            columns: ["cuota_id"]
            isOneToOne: false
            referencedRelation: "cuota_administracion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abono_cuota_pago_id_fkey"
            columns: ["pago_id"]
            isOneToOne: false
            referencedRelation: "pago_vivienda"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "abono_cuota_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      adjunto_reclamo: {
        Row: {
          created_at: string
          id: string
          nombre_original: string
          reclamo_id: string
          ruta: string
          subido_por: string
          tamano_bytes: number | null
          tipo_mime: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nombre_original: string
          reclamo_id: string
          ruta: string
          subido_por: string
          tamano_bytes?: number | null
          tipo_mime: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          nombre_original?: string
          reclamo_id?: string
          ruta?: string
          subido_por?: string
          tamano_bytes?: number | null
          tipo_mime?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "adjunto_reclamo_reclamo_id_fkey"
            columns: ["reclamo_id"]
            isOneToOne: false
            referencedRelation: "reclamo"
            referencedColumns: ["id"]
          },
        ]
      }
      alarma_sos: {
        Row: {
          activada_en: string
          avisados: number
          cerrada_en: string | null
          cerrada_por: string | null
          cierre: Database["public"]["Enums"]["cierre_sos"] | null
          condominio_id: string
          created_at: string
          id: string
          unidad_id: string | null
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          activada_en?: string
          avisados?: number
          cerrada_en?: string | null
          cerrada_por?: string | null
          cierre?: Database["public"]["Enums"]["cierre_sos"] | null
          condominio_id: string
          created_at?: string
          id?: string
          unidad_id?: string | null
          updated_at?: string
          usuario_id: string
        }
        Update: {
          activada_en?: string
          avisados?: number
          cerrada_en?: string | null
          cerrada_por?: string | null
          cierre?: Database["public"]["Enums"]["cierre_sos"] | null
          condominio_id?: string
          created_at?: string
          id?: string
          unidad_id?: string | null
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alarma_sos_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alarma_sos_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      anotacion_visita: {
        Row: {
          archivos: string[]
          creada_por: string
          created_at: string
          id: string
          invitado_id: string | null
          texto: string | null
          updated_at: string
          visita_id: string
        }
        ComputedFields: never
        Insert: {
          archivos?: string[]
          creada_por?: string
          created_at?: string
          id?: string
          invitado_id?: string | null
          texto?: string | null
          updated_at?: string
          visita_id: string
        }
        Update: {
          archivos?: string[]
          creada_por?: string
          created_at?: string
          id?: string
          invitado_id?: string | null
          texto?: string | null
          updated_at?: string
          visita_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "anotacion_visita_invitado_id_fkey"
            columns: ["invitado_id"]
            isOneToOne: false
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "anotacion_visita_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "visita"
            referencedColumns: ["id"]
          },
        ]
      }
      asignacion_estacionamiento: {
        Row: {
          asignado_en: string
          asignado_por: string | null
          created_at: string
          estacionamiento_id: string
          id: string
          liberado_en: string | null
          updated_at: string
          visita_id: string
        }
        ComputedFields: never
        Insert: {
          asignado_en?: string
          asignado_por?: string | null
          created_at?: string
          estacionamiento_id: string
          id?: string
          liberado_en?: string | null
          updated_at?: string
          visita_id: string
        }
        Update: {
          asignado_en?: string
          asignado_por?: string | null
          created_at?: string
          estacionamiento_id?: string
          id?: string
          liberado_en?: string | null
          updated_at?: string
          visita_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "asignacion_estacionamiento_estacionamiento_id_fkey"
            columns: ["estacionamiento_id"]
            isOneToOne: false
            referencedRelation: "estacionamiento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asignacion_estacionamiento_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "visita"
            referencedColumns: ["id"]
          },
        ]
      }
      autorizacion_menor: {
        Row: {
          archivo_path: string
          created_at: string
          id: string
          invitado_id: string
          parentesco: Database["public"]["Enums"]["parentesco"] | null
          responsable_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archivo_path: string
          created_at?: string
          id?: string
          invitado_id: string
          parentesco?: Database["public"]["Enums"]["parentesco"] | null
          responsable_id?: string | null
          updated_at?: string
        }
        Update: {
          archivo_path?: string
          created_at?: string
          id?: string
          invitado_id?: string
          parentesco?: Database["public"]["Enums"]["parentesco"] | null
          responsable_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "autorizacion_menor_invitado_id_fkey"
            columns: ["invitado_id"]
            isOneToOne: true
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "autorizacion_menor_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
        ]
      }
      bitacora_plataforma: {
        Row: {
          accion: string
          actor_id: string | null
          condominio_id: string | null
          created_at: string
          detalle: NonNullable<Json>
          id: string
        }
        ComputedFields: never
        Insert: {
          accion: string
          actor_id?: string | null
          condominio_id?: string | null
          created_at?: string
          detalle?: NonNullable<Json>
          id?: string
        }
        Update: {
          accion?: string
          actor_id?: string | null
          condominio_id?: string | null
          created_at?: string
          detalle?: NonNullable<Json>
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bitacora_plataforma_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      calendario_vivienda: {
        Row: {
          created_at: string
          error: string | null
          id: string
          plataforma: Database["public"]["Enums"]["plataforma_reserva"]
          sincronizado_en: string | null
          unidad_id: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          plataforma: Database["public"]["Enums"]["plataforma_reserva"]
          sincronizado_en?: string | null
          unidad_id: string
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          plataforma?: Database["public"]["Enums"]["plataforma_reserva"]
          sincronizado_en?: string | null
          unidad_id?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "calendario_vivienda_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      canal_rol: {
        Row: {
          conversacion_id: string
          created_at: string
          id: string
          rol_condominio: Database["public"]["Enums"]["rol_condominio"] | null
          rol_unidad: Database["public"]["Enums"]["rol_unidad"] | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conversacion_id: string
          created_at?: string
          id?: string
          rol_condominio?: Database["public"]["Enums"]["rol_condominio"] | null
          rol_unidad?: Database["public"]["Enums"]["rol_unidad"] | null
          updated_at?: string
        }
        Update: {
          conversacion_id?: string
          created_at?: string
          id?: string
          rol_condominio?: Database["public"]["Enums"]["rol_condominio"] | null
          rol_unidad?: Database["public"]["Enums"]["rol_unidad"] | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "canal_rol_conversacion_id_fkey"
            columns: ["conversacion_id"]
            isOneToOne: false
            referencedRelation: "conversacion"
            referencedColumns: ["id"]
          },
        ]
      }
      catalogo_info: {
        Row: {
          admite_nuevas: boolean
          campos_extra: NonNullable<Json>
          catalogo: Database["public"]["Enums"]["nombre_catalogo"]
          conectada: boolean
          created_at: string
          descripcion: string
          orden: number
          por_pais: boolean
          riesgo: Database["public"]["Enums"]["riesgo_parametro"]
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admite_nuevas?: boolean
          campos_extra?: NonNullable<Json>
          catalogo: Database["public"]["Enums"]["nombre_catalogo"]
          conectada?: boolean
          created_at?: string
          descripcion: string
          orden?: number
          por_pais?: boolean
          riesgo?: Database["public"]["Enums"]["riesgo_parametro"]
          titulo: string
          updated_at?: string
        }
        Update: {
          admite_nuevas?: boolean
          campos_extra?: NonNullable<Json>
          catalogo?: Database["public"]["Enums"]["nombre_catalogo"]
          conectada?: boolean
          created_at?: string
          descripcion?: string
          orden?: number
          por_pais?: boolean
          riesgo?: Database["public"]["Enums"]["riesgo_parametro"]
          titulo?: string
          updated_at?: string
        }
        Relationships: []
      }
      catalogo_opcion: {
        Row: {
          activo: boolean
          catalogo: Database["public"]["Enums"]["nombre_catalogo"]
          codigo: string
          created_at: string
          etiqueta: string
          extra: NonNullable<Json>
          id: string
          orden: number
          pais: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          catalogo: Database["public"]["Enums"]["nombre_catalogo"]
          codigo: string
          created_at?: string
          etiqueta: string
          extra?: NonNullable<Json>
          id?: string
          orden?: number
          pais?: string | null
          updated_at?: string
        }
        Update: {
          activo?: boolean
          catalogo?: Database["public"]["Enums"]["nombre_catalogo"]
          codigo?: string
          created_at?: string
          etiqueta?: string
          extra?: NonNullable<Json>
          id?: string
          orden?: number
          pais?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_opcion_pais_fkey"
            columns: ["pais"]
            isOneToOne: false
            referencedRelation: "pais"
            referencedColumns: ["codigo"]
          },
        ]
      }
      codigo_descuento: {
        Row: {
          activo: boolean
          codigo: string
          creado_por: string | null
          created_at: string
          id: string
          porcentaje: number
          updated_at: string
          usos_maximos: number | null
          vence_en: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          codigo: string
          creado_por?: string | null
          created_at?: string
          id?: string
          porcentaje: number
          updated_at?: string
          usos_maximos?: number | null
          vence_en?: string | null
        }
        Update: {
          activo?: boolean
          codigo?: string
          creado_por?: string | null
          created_at?: string
          id?: string
          porcentaje?: number
          updated_at?: string
          usos_maximos?: number | null
          vence_en?: string | null
        }
        Relationships: []
      }
      comite_propietarios: {
        Row: {
          cargo: string | null
          condominio_id: string
          created_at: string
          desde: string
          hasta: string | null
          id: string
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          cargo?: string | null
          condominio_id: string
          created_at?: string
          desde?: string
          hasta?: string | null
          id?: string
          updated_at?: string
          usuario_id: string
        }
        Update: {
          cargo?: string | null
          condominio_id?: string
          created_at?: string
          desde?: string
          hasta?: string | null
          id?: string
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comite_propietarios_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      condominio: {
        Row: {
          chat_entre_vecinos: boolean
          ciudad: string | null
          codigo_pais: string | null
          comprobantes_en_zonas: boolean | null
          constructora_anio_entrega: number | null
          constructora_codigo_pais: string | null
          constructora_garantia_hasta: string | null
          constructora_nombre: string | null
          constructora_postventa_correo: string | null
          constructora_postventa_responsable: string | null
          constructora_telefono: string | null
          created_at: string
          cuadro_honor_mes_en_curso: boolean | null
          cuota_automatica: boolean
          cuota_dia_vencimiento: number | null
          cuota_moneda: string | null
          cuota_monto: number | null
          cuotas_visibilidad: Database["public"]["Enums"]["visibilidad_cuotas"]
          deleted_at: string | null
          direccion: string
          documento_amigos_obligatorio: boolean
          email: string | null
          foto_path: string | null
          horario_atencion: string | null
          id: string
          identificacion_fiscal: string | null
          moneda: string
          nombre: string
          pais: string
          palabra_vivienda: Database["public"]["Enums"]["palabra_de_vivienda"] | null
          reportes_mensuales_activo: boolean
          reportes_mensuales_dia: number
          telefono: string | null
          telefono_policia: string | null
          tipo_conjunto: Database["public"]["Enums"]["tipo_de_conjunto"] | null
          updated_at: string
          verificar_documento_visitas: boolean
          zona_horaria: string
        }
        ComputedFields: never
        Insert: {
          chat_entre_vecinos?: boolean
          ciudad?: string | null
          codigo_pais?: string | null
          comprobantes_en_zonas?: boolean | null
          constructora_anio_entrega?: number | null
          constructora_codigo_pais?: string | null
          constructora_garantia_hasta?: string | null
          constructora_nombre?: string | null
          constructora_postventa_correo?: string | null
          constructora_postventa_responsable?: string | null
          constructora_telefono?: string | null
          created_at?: string
          cuadro_honor_mes_en_curso?: boolean | null
          cuota_automatica?: boolean
          cuota_dia_vencimiento?: number | null
          cuota_moneda?: string | null
          cuota_monto?: number | null
          cuotas_visibilidad?: Database["public"]["Enums"]["visibilidad_cuotas"]
          deleted_at?: string | null
          direccion: string
          documento_amigos_obligatorio?: boolean
          email?: string | null
          foto_path?: string | null
          horario_atencion?: string | null
          id?: string
          identificacion_fiscal?: string | null
          moneda: string
          nombre: string
          pais: string
          reportes_mensuales_activo?: boolean
          reportes_mensuales_dia?: number
          telefono?: string | null
          telefono_policia?: string | null
          tipo_conjunto?: Database["public"]["Enums"]["tipo_de_conjunto"] | null
          updated_at?: string
          verificar_documento_visitas?: boolean
          zona_horaria: string
        }
        Update: {
          chat_entre_vecinos?: boolean
          ciudad?: string | null
          codigo_pais?: string | null
          comprobantes_en_zonas?: boolean | null
          constructora_anio_entrega?: number | null
          constructora_codigo_pais?: string | null
          constructora_garantia_hasta?: string | null
          constructora_nombre?: string | null
          constructora_postventa_correo?: string | null
          constructora_postventa_responsable?: string | null
          constructora_telefono?: string | null
          created_at?: string
          cuadro_honor_mes_en_curso?: boolean | null
          cuota_automatica?: boolean
          cuota_dia_vencimiento?: number | null
          cuota_moneda?: string | null
          cuota_monto?: number | null
          cuotas_visibilidad?: Database["public"]["Enums"]["visibilidad_cuotas"]
          deleted_at?: string | null
          direccion?: string
          documento_amigos_obligatorio?: boolean
          email?: string | null
          foto_path?: string | null
          horario_atencion?: string | null
          id?: string
          identificacion_fiscal?: string | null
          moneda?: string
          nombre?: string
          pais?: string
          palabra_vivienda?: Database["public"]["Enums"]["palabra_de_vivienda"] | null
          reportes_mensuales_activo?: boolean
          reportes_mensuales_dia?: number
          telefono?: string | null
          telefono_policia?: string | null
          tipo_conjunto?: Database["public"]["Enums"]["tipo_de_conjunto"] | null
          updated_at?: string
          verificar_documento_visitas?: boolean
          zona_horaria?: string
        }
        Relationships: []
      }
      configuracion_historial: {
        Row: {
          cambiado_en: string
          cambiado_por: string
          clave: string
          condominio_id: string | null
          created_at: string
          id: string
          updated_at: string
          valor_anterior: string | null
          valor_nuevo: string | null
        }
        ComputedFields: never
        Insert: {
          cambiado_en?: string
          cambiado_por?: string
          clave: string
          condominio_id?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          valor_anterior?: string | null
          valor_nuevo?: string | null
        }
        Update: {
          cambiado_en?: string
          cambiado_por?: string
          clave?: string
          condominio_id?: string | null
          created_at?: string
          id?: string
          updated_at?: string
          valor_anterior?: string | null
          valor_nuevo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "configuracion_historial_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracion_plataforma: {
        Row: {
          ambito: Database["public"]["Enums"]["ambito_parametro"]
          categoria: Database["public"]["Enums"]["categoria_parametro"] | null
          clave: string
          created_at: string
          descripcion: string
          es_publico: boolean
          id: string
          maximo: number | null
          minimo: number | null
          riesgo: Database["public"]["Enums"]["riesgo_parametro"]
          tipo: Database["public"]["Enums"]["tipo_parametro"]
          unidad: string | null
          updated_at: string
          valor: string
          valor_por_defecto: string | null
          valores_permitidos: string[] | null
        }
        ComputedFields: never
        Insert: {
          ambito?: Database["public"]["Enums"]["ambito_parametro"]
          categoria?: Database["public"]["Enums"]["categoria_parametro"] | null
          clave: string
          created_at?: string
          descripcion: string
          es_publico?: boolean
          id?: string
          maximo?: number | null
          minimo?: number | null
          riesgo?: Database["public"]["Enums"]["riesgo_parametro"]
          tipo?: Database["public"]["Enums"]["tipo_parametro"]
          unidad?: string | null
          updated_at?: string
          valor: string
          valor_por_defecto?: string | null
          valores_permitidos?: string[] | null
        }
        Update: {
          ambito?: Database["public"]["Enums"]["ambito_parametro"]
          categoria?: Database["public"]["Enums"]["categoria_parametro"] | null
          clave?: string
          created_at?: string
          descripcion?: string
          es_publico?: boolean
          id?: string
          maximo?: number | null
          minimo?: number | null
          riesgo?: Database["public"]["Enums"]["riesgo_parametro"]
          tipo?: Database["public"]["Enums"]["tipo_parametro"]
          unidad?: string | null
          updated_at?: string
          valor?: string
          valor_por_defecto?: string | null
          valores_permitidos?: string[] | null
        }
        Relationships: []
      }
      contacto_condominio: {
        Row: {
          cargo: string | null
          codigo_pais: string | null
          condominio_id: string
          correo: string | null
          creado_por: string | null
          created_at: string
          deleted_at: string | null
          id: string
          nombre: string
          orden: number
          telefono: string | null
          tipo: Database["public"]["Enums"]["tipo_contacto_condominio"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cargo?: string | null
          codigo_pais?: string | null
          condominio_id: string
          correo?: string | null
          creado_por?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          nombre: string
          orden?: number
          telefono?: string | null
          tipo: Database["public"]["Enums"]["tipo_contacto_condominio"]
          updated_at?: string
        }
        Update: {
          cargo?: string | null
          codigo_pais?: string | null
          condominio_id?: string
          correo?: string | null
          creado_por?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          nombre?: string
          orden?: number
          telefono?: string | null
          tipo?: Database["public"]["Enums"]["tipo_contacto_condominio"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contacto_condominio_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      contrato_arrendamiento: {
        Row: {
          archivo_path: string | null
          created_at: string
          deleted_at: string | null
          duracion_meses: number | null
          estado: Database["public"]["Enums"]["estado_contrato"]
          fecha_fin: string | null
          fecha_inicio: string
          id: string
          membresia_id: string | null
          moneda: string | null
          monitorea_pago: boolean
          monto: number | null
          numero: string | null
          registrado_por: string | null
          servicios: NonNullable<Json>
          texto: string | null
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archivo_path?: string | null
          created_at?: string
          deleted_at?: string | null
          duracion_meses?: number | null
          estado?: Database["public"]["Enums"]["estado_contrato"]
          fecha_fin?: string | null
          fecha_inicio: string
          id?: string
          membresia_id?: string | null
          moneda?: string | null
          monitorea_pago?: boolean
          monto?: number | null
          numero?: string | null
          registrado_por?: string | null
          servicios?: NonNullable<Json>
          texto?: string | null
          unidad_id: string
          updated_at?: string
        }
        Update: {
          archivo_path?: string | null
          created_at?: string
          deleted_at?: string | null
          duracion_meses?: number | null
          estado?: Database["public"]["Enums"]["estado_contrato"]
          fecha_fin?: string | null
          fecha_inicio?: string
          id?: string
          membresia_id?: string | null
          moneda?: string | null
          monitorea_pago?: boolean
          monto?: number | null
          numero?: string | null
          registrado_por?: string | null
          servicios?: NonNullable<Json>
          texto?: string | null
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contrato_arrendamiento_membresia_id_fkey"
            columns: ["membresia_id"]
            isOneToOne: false
            referencedRelation: "membresia_unidad"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contrato_arrendamiento_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      conversacion: {
        Row: {
          ambito: Database["public"]["Enums"]["ambito_grupo"] | null
          archivado_en: string | null
          area: Database["public"]["Enums"]["area_conversacion"] | null
          condominio_id: string
          creada_por: string | null
          created_at: string
          id: string
          nombre: string | null
          porteria_membresia_id: string | null
          solo_quienes_viven: boolean
          tipo: Database["public"]["Enums"]["tipo_conversacion"]
          unidad_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ambito?: Database["public"]["Enums"]["ambito_grupo"] | null
          archivado_en?: string | null
          area?: Database["public"]["Enums"]["area_conversacion"] | null
          condominio_id: string
          creada_por?: string | null
          created_at?: string
          id?: string
          nombre?: string | null
          porteria_membresia_id?: string | null
          solo_quienes_viven?: boolean
          tipo: Database["public"]["Enums"]["tipo_conversacion"]
          unidad_id?: string | null
          updated_at?: string
        }
        Update: {
          ambito?: Database["public"]["Enums"]["ambito_grupo"] | null
          archivado_en?: string | null
          area?: Database["public"]["Enums"]["area_conversacion"] | null
          condominio_id?: string
          creada_por?: string | null
          created_at?: string
          id?: string
          nombre?: string | null
          porteria_membresia_id?: string | null
          solo_quienes_viven?: boolean
          tipo?: Database["public"]["Enums"]["tipo_conversacion"]
          unidad_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversacion_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversacion_porteria_membresia_id_fkey"
            columns: ["porteria_membresia_id"]
            isOneToOne: false
            referencedRelation: "membresia_condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversacion_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      correspondencia: {
        Row: {
          categoria:
            | Database["public"]["Enums"]["categoria_correspondencia"]
            | null
          condicion: Database["public"]["Enums"]["estado_encomienda"] | null
          condominio_id: string
          created_at: string
          deleted_at: string | null
          descripcion: string | null
          destinatario_documento: string | null
          destinatario_nombre: string | null
          empresa: string | null
          entrega_en_puerta: boolean
          entregada_a: string | null
          entregada_en: string | null
          estado: Database["public"]["Enums"]["estado_correspondencia"]
          fotos: string[]
          huesped_id: string | null
          id: string
          ingreso_documento_foto: string | null
          ingreso_nombre: string | null
          instrucciones: string | null
          logistica: string | null
          notificada_otro_medio_en: string | null
          notificada_otro_medio_por: string | null
          recibida_en: string | null
          recibida_por: string | null
          registrada_en: string
          registrada_por: string | null
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categoria?:
            | Database["public"]["Enums"]["categoria_correspondencia"]
            | null
          condicion?: Database["public"]["Enums"]["estado_encomienda"] | null
          condominio_id: string
          created_at?: string
          deleted_at?: string | null
          descripcion?: string | null
          destinatario_documento?: string | null
          destinatario_nombre?: string | null
          empresa?: string | null
          entrega_en_puerta?: boolean
          entregada_a?: string | null
          entregada_en?: string | null
          estado?: Database["public"]["Enums"]["estado_correspondencia"]
          fotos?: string[]
          huesped_id?: string | null
          id?: string
          ingreso_documento_foto?: string | null
          ingreso_nombre?: string | null
          instrucciones?: string | null
          logistica?: string | null
          notificada_otro_medio_en?: string | null
          notificada_otro_medio_por?: string | null
          recibida_en?: string | null
          recibida_por?: string | null
          registrada_en?: string
          registrada_por?: string | null
          unidad_id: string
          updated_at?: string
        }
        Update: {
          categoria?:
            | Database["public"]["Enums"]["categoria_correspondencia"]
            | null
          condicion?: Database["public"]["Enums"]["estado_encomienda"] | null
          condominio_id?: string
          created_at?: string
          deleted_at?: string | null
          descripcion?: string | null
          destinatario_documento?: string | null
          destinatario_nombre?: string | null
          empresa?: string | null
          entrega_en_puerta?: boolean
          entregada_a?: string | null
          entregada_en?: string | null
          estado?: Database["public"]["Enums"]["estado_correspondencia"]
          fotos?: string[]
          huesped_id?: string | null
          id?: string
          ingreso_documento_foto?: string | null
          ingreso_nombre?: string | null
          instrucciones?: string | null
          logistica?: string | null
          notificada_otro_medio_en?: string | null
          notificada_otro_medio_por?: string | null
          recibida_en?: string | null
          recibida_por?: string | null
          registrada_en?: string
          registrada_por?: string | null
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "correspondencia_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correspondencia_recibida_por_perfil_fkey"
            columns: ["recibida_por"]
            isOneToOne: false
            referencedRelation: "perfil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correspondencia_registrada_por_perfil_fkey"
            columns: ["registrada_por"]
            isOneToOne: false
            referencedRelation: "perfil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correspondencia_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      cuenta_eliminada: {
        Row: {
          created_at: string
          eliminada_en: string
          id: string
          motivo: string | null
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          eliminada_en?: string
          id?: string
          motivo?: string | null
          updated_at?: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          eliminada_en?: string
          id?: string
          motivo?: string | null
          updated_at?: string
          usuario_id?: string
        }
        Relationships: []
      }
      cuota_administracion: {
        Row: {
          condominio_id: string
          created_at: string
          id: string
          moneda: string
          monto: number
          periodo: string
          updated_at: string
          vence_en: string | null
        }
        ComputedFields: never
        Insert: {
          condominio_id: string
          created_at?: string
          id?: string
          moneda: string
          monto: number
          periodo: string
          updated_at?: string
          vence_en?: string | null
        }
        Update: {
          condominio_id?: string
          created_at?: string
          id?: string
          moneda?: string
          monto?: number
          periodo?: string
          updated_at?: string
          vence_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cuota_administracion_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      deposito: {
        Row: {
          codigo: string
          condominio_id: string
          created_at: string
          id: string
          torre_id: string | null
          ubicacion: string | null
          unidad_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          condominio_id: string
          created_at?: string
          id?: string
          torre_id?: string | null
          ubicacion?: string | null
          unidad_id?: string | null
          updated_at?: string
        }
        Update: {
          codigo?: string
          condominio_id?: string
          created_at?: string
          id?: string
          torre_id?: string | null
          ubicacion?: string | null
          unidad_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deposito_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposito_torre_id_fkey"
            columns: ["torre_id"]
            isOneToOne: false
            referencedRelation: "torre"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "deposito_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      dispositivo_voip: {
        Row: {
          created_at: string
          entorno: string
          id: string
          token: string
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entorno?: string
          id?: string
          token: string
          updated_at?: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          entorno?: string
          id?: string
          token?: string
          updated_at?: string
          usuario_id?: string
        }
        Relationships: []
      }
      documento_del_pais: {
        Row: {
          activo: boolean
          created_at: string
          dos_caras: boolean
          etiqueta: string
          largo_maximo: number
          largo_minimo: number
          orden: number
          pais: string
          para_adultos: boolean
          para_menores: boolean
          pide_fecha_expedicion: boolean
          solo_cifras: boolean
          tipo: Database["public"]["Enums"]["tipo_documento"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          created_at?: string
          dos_caras?: boolean
          etiqueta: string
          largo_maximo?: number
          largo_minimo?: number
          orden?: number
          pais: string
          para_adultos?: boolean
          para_menores?: boolean
          pide_fecha_expedicion?: boolean
          solo_cifras?: boolean
          tipo: Database["public"]["Enums"]["tipo_documento"]
          updated_at?: string
        }
        Update: {
          activo?: boolean
          created_at?: string
          dos_caras?: boolean
          etiqueta?: string
          largo_maximo?: number
          largo_minimo?: number
          orden?: number
          pais?: string
          para_adultos?: boolean
          para_menores?: boolean
          pide_fecha_expedicion?: boolean
          solo_cifras?: boolean
          tipo?: Database["public"]["Enums"]["tipo_documento"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documento_del_pais_pais_fkey"
            columns: ["pais"]
            isOneToOne: false
            referencedRelation: "pais"
            referencedColumns: ["codigo"]
          },
        ]
      }
      documento_legal: {
        Row: {
          condominio_id: string | null
          contenido: string
          created_at: string
          id: string
          tipo: Database["public"]["Enums"]["tipo_documento_legal"]
          titulo: string
          updated_at: string
          version: number
          vigente: boolean
        }
        ComputedFields: never
        Insert: {
          condominio_id?: string | null
          contenido: string
          created_at?: string
          id?: string
          tipo: Database["public"]["Enums"]["tipo_documento_legal"]
          titulo: string
          updated_at?: string
          version?: number
          vigente?: boolean
        }
        Update: {
          condominio_id?: string | null
          contenido?: string
          created_at?: string
          id?: string
          tipo?: Database["public"]["Enums"]["tipo_documento_legal"]
          titulo?: string
          updated_at?: string
          version?: number
          vigente?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "documento_legal_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      documento_tutela_adicional: {
        Row: {
          archivo_path: string
          created_at: string
          id: string
          invitado_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archivo_path: string
          created_at?: string
          id?: string
          invitado_id: string
          updated_at?: string
        }
        Update: {
          archivo_path?: string
          created_at?: string
          id?: string
          invitado_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "documento_tutela_adicional_invitado_id_fkey"
            columns: ["invitado_id"]
            isOneToOne: false
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
        ]
      }
      envio_correo: {
        Row: {
          created_at: string
          destino: string | null
          detalle: string | null
          enviado_en: string | null
          estado: Database["public"]["Enums"]["estado_envio_correo"]
          id: string
          notificacion_id: string
          proveedor_id: string | null
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destino?: string | null
          detalle?: string | null
          enviado_en?: string | null
          estado?: Database["public"]["Enums"]["estado_envio_correo"]
          id?: string
          notificacion_id: string
          proveedor_id?: string | null
          updated_at?: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          destino?: string | null
          detalle?: string | null
          enviado_en?: string | null
          estado?: Database["public"]["Enums"]["estado_envio_correo"]
          id?: string
          notificacion_id?: string
          proveedor_id?: string | null
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "envio_correo_notificacion_id_fkey"
            columns: ["notificacion_id"]
            isOneToOne: true
            referencedRelation: "notificacion"
            referencedColumns: ["id"]
          },
        ]
      }
      envio_push: {
        Row: {
          created_at: string
          detalle: string | null
          enviado_en: string | null
          estado: Database["public"]["Enums"]["estado_envio_push"]
          id: string
          notificacion_id: string
          onesignal_id: string | null
          recibido_en: string | null
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detalle?: string | null
          enviado_en?: string | null
          estado?: Database["public"]["Enums"]["estado_envio_push"]
          id?: string
          notificacion_id: string
          onesignal_id?: string | null
          recibido_en?: string | null
          updated_at?: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          detalle?: string | null
          enviado_en?: string | null
          estado?: Database["public"]["Enums"]["estado_envio_push"]
          id?: string
          notificacion_id?: string
          onesignal_id?: string | null
          recibido_en?: string | null
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "envio_push_notificacion_id_fkey"
            columns: ["notificacion_id"]
            isOneToOne: true
            referencedRelation: "notificacion"
            referencedColumns: ["id"]
          },
        ]
      }
      envio_reporte_mensual: {
        Row: {
          condominio_id: string
          created_at: string
          destinatarios: number
          error: string | null
          id: string
          periodo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          condominio_id: string
          created_at?: string
          destinatarios?: number
          error?: string | null
          id?: string
          periodo: string
          updated_at?: string
        }
        Update: {
          condominio_id?: string
          created_at?: string
          destinatarios?: number
          error?: string | null
          id?: string
          periodo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "envio_reporte_mensual_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      error_de_la_app: {
        Row: {
          created_at: string
          detalle: string | null
          donde: string | null
          id: string
          mensaje: string
          plataforma: string | null
          tipo: Database["public"]["Enums"]["tipo_error_de_la_app"]
          updated_at: string
          usuario_id: string | null
          version: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detalle?: string | null
          donde?: string | null
          id?: string
          mensaje: string
          plataforma?: string | null
          tipo?: Database["public"]["Enums"]["tipo_error_de_la_app"]
          updated_at?: string
          usuario_id?: string | null
          version?: string | null
        }
        Update: {
          created_at?: string
          detalle?: string | null
          donde?: string | null
          id?: string
          mensaje?: string
          plataforma?: string | null
          tipo?: Database["public"]["Enums"]["tipo_error_de_la_app"]
          updated_at?: string
          usuario_id?: string | null
          version?: string | null
        }
        Relationships: []
      }
      estacionamiento: {
        Row: {
          codigo: string
          condominio_id: string
          created_at: string
          id: string
          nivel_id: string | null
          tipo: Database["public"]["Enums"]["tipo_estacionamiento"]
          torre_id: string | null
          ubicacion: string | null
          unidad_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          condominio_id: string
          created_at?: string
          id?: string
          nivel_id?: string | null
          tipo: Database["public"]["Enums"]["tipo_estacionamiento"]
          torre_id?: string | null
          ubicacion?: string | null
          unidad_id?: string | null
          updated_at?: string
        }
        Update: {
          codigo?: string
          condominio_id?: string
          created_at?: string
          id?: string
          nivel_id?: string | null
          tipo?: Database["public"]["Enums"]["tipo_estacionamiento"]
          torre_id?: string | null
          ubicacion?: string | null
          unidad_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "estacionamiento_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estacionamiento_nivel_del_mismo_edificio"
            columns: ["nivel_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "nivel_estacionamiento"
            referencedColumns: ["id", "condominio_id"]
          },
          {
            foreignKeyName: "estacionamiento_torre_id_fkey"
            columns: ["torre_id"]
            isOneToOne: false
            referencedRelation: "torre"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estacionamiento_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      importe_variable_cuota: {
        Row: {
          created_at: string
          cuota_id: string
          id: string
          monto: number
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cuota_id: string
          id?: string
          monto: number
          unidad_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cuota_id?: string
          id?: string
          monto?: number
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "importe_variable_cuota_cuota_id_fkey"
            columns: ["cuota_id"]
            isOneToOne: false
            referencedRelation: "cuota_administracion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "importe_variable_cuota_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      incidencia_correspondencia: {
        Row: {
          correspondencia_id: string
          created_at: string
          descripcion: string
          fotos: string[]
          id: string
          reportada_en: string
          reportada_por: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          correspondencia_id: string
          created_at?: string
          descripcion: string
          fotos?: string[]
          id?: string
          reportada_en?: string
          reportada_por?: string | null
          updated_at?: string
        }
        Update: {
          correspondencia_id?: string
          created_at?: string
          descripcion?: string
          fotos?: string[]
          id?: string
          reportada_en?: string
          reportada_por?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "incidencia_correspondencia_correspondencia_id_fkey"
            columns: ["correspondencia_id"]
            isOneToOne: false
            referencedRelation: "correspondencia"
            referencedColumns: ["id"]
          },
        ]
      }
      insignia: {
        Row: {
          clave: string
          created_at: string
          etiqueta: string
          icono: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clave: string
          created_at?: string
          etiqueta: string
          icono?: string | null
          id?: string
          updated_at?: string
        }
        Update: {
          clave?: string
          created_at?: string
          etiqueta?: string
          icono?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      invitacion: {
        Row: {
          aceptada_en: string | null
          aceptada_por: string | null
          ambito: Database["public"]["Enums"]["ambito_invitacion"]
          codigo_pais: string | null
          condominio_id: string
          contacto_emergencia_codigo: string | null
          contacto_emergencia_nombre: string | null
          contacto_emergencia_telefono: string | null
          correo: string
          created_at: string
          documento: string | null
          enviada_en: string | null
          estado: Database["public"]["Enums"]["estado_invitacion"]
          expira_en: string
          id: string
          invitada_por: string | null
          invitado_id: string | null
          membresia_unidad_id: string | null
          nombre: string
          permisos: Json | null
          porteria_id: string | null
          rol_condominio: Database["public"]["Enums"]["rol_condominio"] | null
          rol_unidad: Database["public"]["Enums"]["rol_unidad"] | null
          telefono: string | null
          token_hash: string
          trabajador_id: string | null
          unidad_id: string | null
          updated_at: string
          vigente_desde: string | null
          vigente_hasta: string | null
        }
        ComputedFields: never
        Insert: {
          aceptada_en?: string | null
          aceptada_por?: string | null
          ambito: Database["public"]["Enums"]["ambito_invitacion"]
          codigo_pais?: string | null
          condominio_id: string
          contacto_emergencia_codigo?: string | null
          contacto_emergencia_nombre?: string | null
          contacto_emergencia_telefono?: string | null
          correo: string
          created_at?: string
          documento?: string | null
          enviada_en?: string | null
          estado?: Database["public"]["Enums"]["estado_invitacion"]
          expira_en?: string
          id?: string
          invitada_por?: string | null
          invitado_id?: string | null
          membresia_unidad_id?: string | null
          nombre: string
          permisos?: Json | null
          porteria_id?: string | null
          rol_condominio?: Database["public"]["Enums"]["rol_condominio"] | null
          rol_unidad?: Database["public"]["Enums"]["rol_unidad"] | null
          telefono?: string | null
          token_hash: string
          trabajador_id?: string | null
          unidad_id?: string | null
          updated_at?: string
          vigente_desde?: string | null
          vigente_hasta?: string | null
        }
        Update: {
          aceptada_en?: string | null
          aceptada_por?: string | null
          ambito?: Database["public"]["Enums"]["ambito_invitacion"]
          codigo_pais?: string | null
          condominio_id?: string
          contacto_emergencia_codigo?: string | null
          contacto_emergencia_nombre?: string | null
          contacto_emergencia_telefono?: string | null
          correo?: string
          created_at?: string
          documento?: string | null
          enviada_en?: string | null
          estado?: Database["public"]["Enums"]["estado_invitacion"]
          expira_en?: string
          id?: string
          invitada_por?: string | null
          invitado_id?: string | null
          membresia_unidad_id?: string | null
          nombre?: string
          permisos?: Json | null
          porteria_id?: string | null
          rol_condominio?: Database["public"]["Enums"]["rol_condominio"] | null
          rol_unidad?: Database["public"]["Enums"]["rol_unidad"] | null
          telefono?: string | null
          token_hash?: string
          trabajador_id?: string | null
          unidad_id?: string | null
          updated_at?: string
          vigente_desde?: string | null
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "invitacion_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitacion_invitado_id_fkey"
            columns: ["invitado_id"]
            isOneToOne: false
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitacion_membresia_unidad_id_fkey"
            columns: ["membresia_unidad_id"]
            isOneToOne: false
            referencedRelation: "membresia_unidad"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitacion_porteria_id_fkey"
            columns: ["porteria_id"]
            isOneToOne: false
            referencedRelation: "porteria"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitacion_trabajador_id_fkey"
            columns: ["trabajador_id"]
            isOneToOne: false
            referencedRelation: "trabajador_de_la_vivienda"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitacion_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      invitacion_espacio: {
        Row: {
          created_at: string
          deposito_id: string | null
          estacionamiento_id: string | null
          estado: Database["public"]["Enums"]["estado_invitacion"]
          id: string
          invitacion_id: string
          resuelto_en: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deposito_id?: string | null
          estacionamiento_id?: string | null
          estado?: Database["public"]["Enums"]["estado_invitacion"]
          id?: string
          invitacion_id: string
          resuelto_en?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          deposito_id?: string | null
          estacionamiento_id?: string | null
          estado?: Database["public"]["Enums"]["estado_invitacion"]
          id?: string
          invitacion_id?: string
          resuelto_en?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitacion_espacio_deposito_id_fkey"
            columns: ["deposito_id"]
            isOneToOne: false
            referencedRelation: "deposito"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitacion_espacio_estacionamiento_id_fkey"
            columns: ["estacionamiento_id"]
            isOneToOne: false
            referencedRelation: "estacionamiento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitacion_espacio_invitacion_id_fkey"
            columns: ["invitacion_id"]
            isOneToOne: false
            referencedRelation: "invitacion"
            referencedColumns: ["id"]
          },
        ]
      }
      invitado: {
        Row: {
          apellidos: string | null
          auto_registro: boolean
          ciudad_procedencia: string | null
          ciudad_residencia: string | null
          codigo_pais: string | null
          correo: string | null
          created_at: string
          direccion: string | null
          documento_fecha_expedicion: string | null
          documento_numero: string | null
          es_menor: boolean
          es_titular: boolean
          fecha_nacimiento: string | null
          id: string
          incapacidad_declaracion: string | null
          incapacidad_declarado_en: string | null
          incapacidad_declarado_por_invitado_id: string | null
          incapacidad_motivo: string | null
          ingreso_en: string | null
          llego: boolean
          motivo: Database["public"]["Enums"]["motivo_estancia"] | null
          nacionalidad: string | null
          nombre: string
          orden: number
          parentesco: Database["public"]["Enums"]["parentesco"] | null
          precheckin_completado_en: string | null
          precheckin_token_hash: string | null
          reglamento_aceptado_en: string | null
          reglamento_id: string | null
          responsable_id: string | null
          revision_anfitrion:
            | Database["public"]["Enums"]["decision_revision"]
            | null
          revision_anfitrion_en: string | null
          revision_anfitrion_nota: string | null
          revision_anfitrion_por: string | null
          revision_menor: Database["public"]["Enums"]["revision_menor"] | null
          revision_menor_comentario: string | null
          revision_menor_en: string | null
          revision_menor_por: string | null
          salida_en: string | null
          sin_verificacion:
            | Database["public"]["Enums"]["motivo_sin_verificacion"]
            | null
          sin_verificacion_en: string | null
          telefono: string | null
          terminos_aceptados: boolean
          terminos_aceptados_en: string | null
          terminos_aprobado_por: string | null
          terminos_documento_id: string | null
          terminos_excepcion: boolean
          tiene_tutela: boolean
          tipo_documento: Database["public"]["Enums"]["tipo_documento"] | null
          updated_at: string
          usuario_id: string | null
          visita_id: string
          edad_al_llegar: number | null
        }
        ComputedFields: "edad_al_llegar"
        Insert: {
          apellidos?: string | null
          auto_registro?: boolean
          ciudad_procedencia?: string | null
          ciudad_residencia?: string | null
          codigo_pais?: string | null
          correo?: string | null
          created_at?: string
          direccion?: string | null
          documento_fecha_expedicion?: string | null
          documento_numero?: string | null
          es_menor?: boolean
          es_titular?: boolean
          fecha_nacimiento?: string | null
          id?: string
          incapacidad_declaracion?: string | null
          incapacidad_declarado_en?: string | null
          incapacidad_declarado_por_invitado_id?: string | null
          incapacidad_motivo?: string | null
          ingreso_en?: string | null
          llego?: boolean
          motivo?: Database["public"]["Enums"]["motivo_estancia"] | null
          nacionalidad?: string | null
          nombre: string
          orden?: number
          parentesco?: Database["public"]["Enums"]["parentesco"] | null
          precheckin_completado_en?: string | null
          precheckin_token_hash?: string | null
          reglamento_aceptado_en?: string | null
          reglamento_id?: string | null
          responsable_id?: string | null
          revision_anfitrion?:
            | Database["public"]["Enums"]["decision_revision"]
            | null
          revision_anfitrion_en?: string | null
          revision_anfitrion_nota?: string | null
          revision_anfitrion_por?: string | null
          revision_menor?: Database["public"]["Enums"]["revision_menor"] | null
          revision_menor_comentario?: string | null
          revision_menor_en?: string | null
          revision_menor_por?: string | null
          salida_en?: string | null
          sin_verificacion?:
            | Database["public"]["Enums"]["motivo_sin_verificacion"]
            | null
          sin_verificacion_en?: string | null
          telefono?: string | null
          terminos_aceptados?: boolean
          terminos_aceptados_en?: string | null
          terminos_aprobado_por?: string | null
          terminos_documento_id?: string | null
          terminos_excepcion?: boolean
          tiene_tutela?: boolean
          tipo_documento?: Database["public"]["Enums"]["tipo_documento"] | null
          updated_at?: string
          usuario_id?: string | null
          visita_id: string
        }
        Update: {
          apellidos?: string | null
          auto_registro?: boolean
          ciudad_procedencia?: string | null
          ciudad_residencia?: string | null
          codigo_pais?: string | null
          correo?: string | null
          created_at?: string
          direccion?: string | null
          documento_fecha_expedicion?: string | null
          documento_numero?: string | null
          es_menor?: boolean
          es_titular?: boolean
          fecha_nacimiento?: string | null
          id?: string
          incapacidad_declaracion?: string | null
          incapacidad_declarado_en?: string | null
          incapacidad_declarado_por_invitado_id?: string | null
          incapacidad_motivo?: string | null
          ingreso_en?: string | null
          llego?: boolean
          motivo?: Database["public"]["Enums"]["motivo_estancia"] | null
          nacionalidad?: string | null
          nombre?: string
          orden?: number
          parentesco?: Database["public"]["Enums"]["parentesco"] | null
          precheckin_completado_en?: string | null
          precheckin_token_hash?: string | null
          reglamento_aceptado_en?: string | null
          reglamento_id?: string | null
          responsable_id?: string | null
          revision_anfitrion?:
            | Database["public"]["Enums"]["decision_revision"]
            | null
          revision_anfitrion_en?: string | null
          revision_anfitrion_nota?: string | null
          revision_anfitrion_por?: string | null
          revision_menor?: Database["public"]["Enums"]["revision_menor"] | null
          revision_menor_comentario?: string | null
          revision_menor_en?: string | null
          revision_menor_por?: string | null
          salida_en?: string | null
          sin_verificacion?:
            | Database["public"]["Enums"]["motivo_sin_verificacion"]
            | null
          sin_verificacion_en?: string | null
          telefono?: string | null
          terminos_aceptados?: boolean
          terminos_aceptados_en?: string | null
          terminos_aprobado_por?: string | null
          terminos_documento_id?: string | null
          terminos_excepcion?: boolean
          tiene_tutela?: boolean
          tipo_documento?: Database["public"]["Enums"]["tipo_documento"] | null
          updated_at?: string
          usuario_id?: string | null
          visita_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invitado_incapacidad_declarado_por_invitado_id_fkey"
            columns: ["incapacidad_declarado_por_invitado_id"]
            isOneToOne: false
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitado_reglamento_id_fkey"
            columns: ["reglamento_id"]
            isOneToOne: false
            referencedRelation: "reglamento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitado_responsable_id_fkey"
            columns: ["responsable_id"]
            isOneToOne: false
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitado_terminos_documento_id_fkey"
            columns: ["terminos_documento_id"]
            isOneToOne: false
            referencedRelation: "documento_legal"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invitado_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "visita"
            referencedColumns: ["id"]
          },
        ]
      }
      jornada_visita: {
        Row: {
          created_at: string
          fecha: string
          fuera_de_dia: boolean
          id: string
          ingreso_en: string
          ingreso_por: string | null
          invitado_id: string
          salida_en: string | null
          salida_por: string | null
          updated_at: string
          visita_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fecha: string
          fuera_de_dia?: boolean
          id?: string
          ingreso_en: string
          ingreso_por?: string | null
          invitado_id: string
          salida_en?: string | null
          salida_por?: string | null
          updated_at?: string
          visita_id: string
        }
        Update: {
          created_at?: string
          fecha?: string
          fuera_de_dia?: boolean
          id?: string
          ingreso_en?: string
          ingreso_por?: string | null
          invitado_id?: string
          salida_en?: string | null
          salida_por?: string | null
          updated_at?: string
          visita_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "jornada_visita_invitado_id_fkey"
            columns: ["invitado_id"]
            isOneToOne: false
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jornada_visita_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "visita"
            referencedColumns: ["id"]
          },
        ]
      }
      libro_huesped: {
        Row: {
          created_at: string
          id: string
          instrucciones: string | null
          notas: string | null
          puerta_password_secret: string | null
          unidad_id: string
          updated_at: string
          wifi_nombre: string | null
          wifi_password_secret: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          instrucciones?: string | null
          notas?: string | null
          puerta_password_secret?: string | null
          unidad_id: string
          updated_at?: string
          wifi_nombre?: string | null
          wifi_password_secret?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          instrucciones?: string | null
          notas?: string | null
          puerta_password_secret?: string | null
          unidad_id?: string
          updated_at?: string
          wifi_nombre?: string | null
          wifi_password_secret?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "libro_huesped_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: true
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      limite_renta_corta_condominio: {
        Row: {
          capacidad_maxima: number | null
          condominio_id: string
          created_at: string
          estancia_minima_noches: number | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacidad_maxima?: number | null
          condominio_id: string
          created_at?: string
          estancia_minima_noches?: number | null
          id?: string
          updated_at?: string
        }
        Update: {
          capacidad_maxima?: number | null
          condominio_id?: string
          created_at?: string
          estancia_minima_noches?: number | null
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "limite_renta_corta_condominio_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: true
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      llamada: {
        Row: {
          a_nombre: string
          a_usuario: string | null
          condominio_id: string
          created_at: string
          de_usuario: string
          duracion_segundos: number
          id: string
          iniciada_en: string
          tipo: Database["public"]["Enums"]["tipo_llamada"]
          unidad_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          a_nombre: string
          a_usuario?: string | null
          condominio_id: string
          created_at?: string
          de_usuario: string
          duracion_segundos?: number
          id?: string
          iniciada_en?: string
          tipo: Database["public"]["Enums"]["tipo_llamada"]
          unidad_id?: string | null
          updated_at?: string
        }
        Update: {
          a_nombre?: string
          a_usuario?: string | null
          condominio_id?: string
          created_at?: string
          de_usuario?: string
          duracion_segundos?: number
          id?: string
          iniciada_en?: string
          tipo?: Database["public"]["Enums"]["tipo_llamada"]
          unidad_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "llamada_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "llamada_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      llamada_internet: {
        Row: {
          a_unidad_id: string | null
          a_usuario_id: string | null
          condominio_id: string
          contestada_en: string | null
          contestada_por: string | null
          created_at: string
          de_unidad_id: string | null
          de_usuario_id: string
          destino: Database["public"]["Enums"]["destino_intercom"]
          estado: Database["public"]["Enums"]["estado_intercom"]
          id: string
          origen: Database["public"]["Enums"]["origen_intercom"] | null
          sala: string
          terminada_en: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          a_unidad_id?: string | null
          a_usuario_id?: string | null
          condominio_id: string
          contestada_en?: string | null
          contestada_por?: string | null
          created_at?: string
          de_unidad_id?: string | null
          de_usuario_id: string
          destino: Database["public"]["Enums"]["destino_intercom"]
          estado?: Database["public"]["Enums"]["estado_intercom"]
          id?: string
          origen?: Database["public"]["Enums"]["origen_intercom"] | null
          sala?: string
          terminada_en?: string | null
          updated_at?: string
        }
        Update: {
          a_unidad_id?: string | null
          a_usuario_id?: string | null
          condominio_id?: string
          contestada_en?: string | null
          contestada_por?: string | null
          created_at?: string
          de_unidad_id?: string | null
          de_usuario_id?: string
          destino?: Database["public"]["Enums"]["destino_intercom"]
          estado?: Database["public"]["Enums"]["estado_intercom"]
          id?: string
          origen?: Database["public"]["Enums"]["origen_intercom"] | null
          sala?: string
          terminada_en?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "llamada_internet_a_unidad_id_fkey"
            columns: ["a_unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "llamada_internet_a_usuario_id_fkey"
            columns: ["a_usuario_id"]
            isOneToOne: false
            referencedRelation: "perfil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "llamada_internet_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "llamada_internet_de_unidad_id_fkey"
            columns: ["de_unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      mascota_visita: {
        Row: {
          created_at: string
          id: string
          nombre: string
          tipo: Database["public"]["Enums"]["tipo_mascota"]
          updated_at: string
          visita_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nombre: string
          tipo: Database["public"]["Enums"]["tipo_mascota"]
          updated_at?: string
          visita_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nombre?: string
          tipo?: Database["public"]["Enums"]["tipo_mascota"]
          updated_at?: string
          visita_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mascota_visita_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "visita"
            referencedColumns: ["id"]
          },
        ]
      }
      membresia_condominio: {
        Row: {
          activo: boolean
          cargo: string | null
          codigo_pais: string | null
          condominio_id: string
          created_at: string
          documento: string | null
          id: string
          nombre: string | null
          permisos: NonNullable<Json>
          porteria_id: string | null
          rol: Database["public"]["Enums"]["rol_condominio"]
          rotacion_activa: boolean
          telefono: string | null
          tipo_rotacion: string | null
          updated_at: string
          usuario_id: string
          oficina_recibe_chat: boolean | null
        }
        ComputedFields: "oficina_recibe_chat"
        Insert: {
          activo?: boolean
          cargo?: string | null
          codigo_pais?: string | null
          condominio_id: string
          created_at?: string
          documento?: string | null
          id?: string
          nombre?: string | null
          permisos?: NonNullable<Json>
          porteria_id?: string | null
          rol: Database["public"]["Enums"]["rol_condominio"]
          rotacion_activa?: boolean
          telefono?: string | null
          tipo_rotacion?: string | null
          updated_at?: string
          usuario_id: string
        }
        Update: {
          activo?: boolean
          cargo?: string | null
          codigo_pais?: string | null
          condominio_id?: string
          created_at?: string
          documento?: string | null
          id?: string
          nombre?: string | null
          permisos?: NonNullable<Json>
          porteria_id?: string | null
          rol?: Database["public"]["Enums"]["rol_condominio"]
          rotacion_activa?: boolean
          telefono?: string | null
          tipo_rotacion?: string | null
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membresia_condominio_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membresia_condominio_porteria_id_fkey"
            columns: ["porteria_id"]
            isOneToOne: false
            referencedRelation: "porteria"
            referencedColumns: ["id"]
          },
        ]
      }
      membresia_unidad: {
        Row: {
          activo: boolean
          apodo: string | null
          codigo_pais: string | null
          contactable_chat: boolean
          contactable_whatsapp: boolean
          contacto_emergencia_codigo: string | null
          contacto_emergencia_nombre: string | null
          contacto_emergencia_telefono: string | null
          created_at: string
          datos_visibles: boolean
          documento: string | null
          elegida_en: string | null
          es_admin_primario: boolean
          es_anfitrion_primario: boolean
          es_menor: boolean
          es_residente: boolean
          id: string
          nombre: string
          permisos: NonNullable<Json>
          persona_registra_visitas: boolean
          persona_reserva_zonas: boolean
          puede_acceder: boolean
          puede_registrar_visitas: boolean
          puede_renta_corta: boolean
          rol: Database["public"]["Enums"]["rol_unidad"]
          telefono: string | null
          tipo_documento: Database["public"]["Enums"]["tipo_documento"] | null
          unidad_id: string
          updated_at: string
          usuario_id: string | null
          vigente_desde: string | null
          vigente_hasta: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          apodo?: string | null
          codigo_pais?: string | null
          contactable_chat?: boolean
          contactable_whatsapp?: boolean
          contacto_emergencia_codigo?: string | null
          contacto_emergencia_nombre?: string | null
          contacto_emergencia_telefono?: string | null
          created_at?: string
          datos_visibles?: boolean
          documento?: string | null
          elegida_en?: string | null
          es_admin_primario?: boolean
          es_anfitrion_primario?: boolean
          es_menor?: boolean
          es_residente?: boolean
          id?: string
          nombre: string
          permisos?: NonNullable<Json>
          persona_registra_visitas?: boolean
          persona_reserva_zonas?: boolean
          puede_acceder?: boolean
          puede_registrar_visitas?: boolean
          puede_renta_corta?: boolean
          rol: Database["public"]["Enums"]["rol_unidad"]
          telefono?: string | null
          tipo_documento?: Database["public"]["Enums"]["tipo_documento"] | null
          unidad_id: string
          updated_at?: string
          usuario_id?: string | null
          vigente_desde?: string | null
          vigente_hasta?: string | null
        }
        Update: {
          activo?: boolean
          apodo?: string | null
          codigo_pais?: string | null
          contactable_chat?: boolean
          contactable_whatsapp?: boolean
          contacto_emergencia_codigo?: string | null
          contacto_emergencia_nombre?: string | null
          contacto_emergencia_telefono?: string | null
          created_at?: string
          datos_visibles?: boolean
          documento?: string | null
          elegida_en?: string | null
          es_admin_primario?: boolean
          es_anfitrion_primario?: boolean
          es_menor?: boolean
          es_residente?: boolean
          id?: string
          nombre?: string
          permisos?: NonNullable<Json>
          persona_registra_visitas?: boolean
          persona_reserva_zonas?: boolean
          puede_acceder?: boolean
          puede_registrar_visitas?: boolean
          puede_renta_corta?: boolean
          rol?: Database["public"]["Enums"]["rol_unidad"]
          telefono?: string | null
          tipo_documento?: Database["public"]["Enums"]["tipo_documento"] | null
          unidad_id?: string
          updated_at?: string
          usuario_id?: string | null
          vigente_desde?: string | null
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "membresia_unidad_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      mensaje: {
        Row: {
          adjunto_nombre: string | null
          adjunto_path: string | null
          adjunto_tipo: string | null
          autor_id: string
          autor_nombre: string
          autor_unidad: string | null
          conversacion_id: string
          created_at: string
          deleted_at: string | null
          eliminado_por: string | null
          enviado_en: string
          id: string
          texto: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjunto_nombre?: string | null
          adjunto_path?: string | null
          adjunto_tipo?: string | null
          autor_id: string
          autor_nombre: string
          autor_unidad?: string | null
          conversacion_id: string
          created_at?: string
          deleted_at?: string | null
          eliminado_por?: string | null
          enviado_en?: string
          id?: string
          texto: string
          updated_at?: string
        }
        Update: {
          adjunto_nombre?: string | null
          adjunto_path?: string | null
          adjunto_tipo?: string | null
          autor_id?: string
          autor_nombre?: string
          autor_unidad?: string | null
          conversacion_id?: string
          created_at?: string
          deleted_at?: string | null
          eliminado_por?: string | null
          enviado_en?: string
          id?: string
          texto?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensaje_conversacion_id_fkey"
            columns: ["conversacion_id"]
            isOneToOne: false
            referencedRelation: "conversacion"
            referencedColumns: ["id"]
          },
        ]
      }
      moneda: {
        Row: {
          activa: boolean
          codigo: string
          created_at: string
          decimales: number
          nombre: string
          orden: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          codigo: string
          created_at?: string
          decimales: number
          nombre: string
          orden?: number
          updated_at?: string
        }
        Update: {
          activa?: boolean
          codigo?: string
          created_at?: string
          decimales?: number
          nombre?: string
          orden?: number
          updated_at?: string
        }
        Relationships: []
      }
      nivel_estacionamiento: {
        Row: {
          condominio_id: string
          created_at: string
          id: string
          nombre: string
          nomenclatura: string
          orden: number
          torre_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          condominio_id: string
          created_at?: string
          id?: string
          nombre: string
          nomenclatura: string
          orden?: number
          torre_id?: string | null
          updated_at?: string
        }
        Update: {
          condominio_id?: string
          created_at?: string
          id?: string
          nombre?: string
          nomenclatura?: string
          orden?: number
          torre_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nivel_estacionamiento_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nivel_estacionamiento_torre_del_mismo_edificio"
            columns: ["torre_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "torre"
            referencedColumns: ["id", "condominio_id"]
          },
        ]
      }
      nivel_torre: {
        Row: {
          condominio_id: string
          creado_por: string | null
          created_at: string
          id: string
          nivel_id: string
          torre_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          condominio_id: string
          creado_por?: string | null
          created_at?: string
          id?: string
          nivel_id: string
          torre_id: string
          updated_at?: string
        }
        Update: {
          condominio_id?: string
          creado_por?: string | null
          created_at?: string
          id?: string
          nivel_id?: string
          torre_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nivel_torre_nivel_del_mismo_edificio"
            columns: ["nivel_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "nivel_estacionamiento"
            referencedColumns: ["id", "condominio_id"]
          },
          {
            foreignKeyName: "nivel_torre_torre_del_mismo_edificio"
            columns: ["torre_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "torre"
            referencedColumns: ["id", "condominio_id"]
          },
        ]
      }
      notificacion: {
        Row: {
          audiencia: Json | null
          condominio_id: string
          created_at: string
          entidad_id: string | null
          entidad_tipo: string | null
          id: string
          leida_en: string | null
          mensaje: string
          tipo: Database["public"]["Enums"]["motivo_notificacion"]
          titulo: string
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          audiencia?: Json | null
          condominio_id: string
          created_at?: string
          entidad_id?: string | null
          entidad_tipo?: string | null
          id?: string
          leida_en?: string | null
          mensaje: string
          tipo: Database["public"]["Enums"]["motivo_notificacion"]
          titulo: string
          updated_at?: string
          usuario_id: string
        }
        Update: {
          audiencia?: Json | null
          condominio_id?: string
          created_at?: string
          entidad_id?: string | null
          entidad_tipo?: string | null
          id?: string
          leida_en?: string | null
          mensaje?: string
          tipo?: Database["public"]["Enums"]["motivo_notificacion"]
          titulo?: string
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificacion_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      opcion_voto: {
        Row: {
          created_at: string
          etiqueta: string
          id: string
          orden: number
          publicacion_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          etiqueta: string
          id?: string
          orden?: number
          publicacion_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          etiqueta?: string
          id?: string
          orden?: number
          publicacion_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "opcion_voto_publicacion_id_fkey"
            columns: ["publicacion_id"]
            isOneToOne: false
            referencedRelation: "publicacion"
            referencedColumns: ["id"]
          },
        ]
      }
      pago_cuota: {
        Row: {
          created_at: string
          cuota_id: string
          id: string
          monto: number | null
          origen: Database["public"]["Enums"]["origen_pago"]
          pagado: boolean
          pagado_en: string | null
          registrado_por: string | null
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cuota_id: string
          id?: string
          monto?: number | null
          origen?: Database["public"]["Enums"]["origen_pago"]
          pagado?: boolean
          pagado_en?: string | null
          registrado_por?: string | null
          unidad_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          cuota_id?: string
          id?: string
          monto?: number | null
          origen?: Database["public"]["Enums"]["origen_pago"]
          pagado?: boolean
          pagado_en?: string | null
          registrado_por?: string | null
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pago_cuota_cuota_id_fkey"
            columns: ["cuota_id"]
            isOneToOne: false
            referencedRelation: "cuota_administracion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pago_cuota_registrado_por_perfil_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "perfil"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pago_cuota_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      pago_vivienda: {
        Row: {
          created_at: string
          id: string
          monto: number
          origen: Database["public"]["Enums"]["origen_pago"]
          pagado_en: string
          referencia: string | null
          registrado_por: string | null
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          monto: number
          origen?: Database["public"]["Enums"]["origen_pago"]
          pagado_en: string
          referencia?: string | null
          registrado_por?: string | null
          unidad_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          monto?: number
          origen?: Database["public"]["Enums"]["origen_pago"]
          pagado_en?: string
          referencia?: string | null
          registrado_por?: string | null
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pago_vivienda_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      pais: {
        Row: {
          activo: boolean
          alta_de_edificio: boolean
          codigo: string
          created_at: string
          etiqueta_fiscal: string
          mayoria_de_edad: number
          moneda: string | null
          nombre: string
          orden: number
          palabra_vivienda: Database["public"]["Enums"]["palabra_de_vivienda"]
          policia: string | null
          prefijo: string | null
          reporta_sire: boolean
          updated_at: string
          zona_horaria: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          alta_de_edificio?: boolean
          codigo: string
          created_at?: string
          etiqueta_fiscal?: string
          mayoria_de_edad?: number
          moneda?: string | null
          nombre: string
          orden?: number
          palabra_vivienda?: Database["public"]["Enums"]["palabra_de_vivienda"]
          policia?: string | null
          prefijo?: string | null
          reporta_sire?: boolean
          updated_at?: string
          zona_horaria?: string | null
        }
        Update: {
          activo?: boolean
          alta_de_edificio?: boolean
          codigo?: string
          created_at?: string
          etiqueta_fiscal?: string
          mayoria_de_edad?: number
          moneda?: string | null
          nombre?: string
          orden?: number
          palabra_vivienda?: Database["public"]["Enums"]["palabra_de_vivienda"]
          policia?: string | null
          prefijo?: string | null
          reporta_sire?: boolean
          updated_at?: string
          zona_horaria?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pais_moneda_fkey"
            columns: ["moneda"]
            isOneToOne: false
            referencedRelation: "moneda"
            referencedColumns: ["codigo"]
          },
        ]
      }
      paquete_reportes: {
        Row: {
          cantidad: number
          comprado_en: string
          comprado_por: string | null
          created_at: string
          id: string
          moneda: string | null
          monto: number | null
          referencia: string | null
          simulado: boolean
          tipo: Database["public"]["Enums"]["tipo_reporte_legal"]
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          comprado_en?: string
          comprado_por?: string | null
          created_at?: string
          id?: string
          moneda?: string | null
          monto?: number | null
          referencia?: string | null
          simulado?: boolean
          tipo: Database["public"]["Enums"]["tipo_reporte_legal"]
          unidad_id: string
          updated_at?: string
        }
        Update: {
          cantidad?: number
          comprado_en?: string
          comprado_por?: string | null
          created_at?: string
          id?: string
          moneda?: string | null
          monto?: number | null
          referencia?: string | null
          simulado?: boolean
          tipo?: Database["public"]["Enums"]["tipo_reporte_legal"]
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "paquete_reportes_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      paquete_verificaciones: {
        Row: {
          cantidad: number
          comprado_en: string
          comprado_por: string | null
          created_at: string
          id: string
          moneda: string | null
          monto: number | null
          referencia: string | null
          simulado: boolean
          unidad_id: string
          updated_at: string
          vence_en: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          comprado_en?: string
          comprado_por?: string | null
          created_at?: string
          id?: string
          moneda?: string | null
          monto?: number | null
          referencia?: string | null
          simulado?: boolean
          unidad_id: string
          updated_at?: string
          vence_en?: string | null
        }
        Update: {
          cantidad?: number
          comprado_en?: string
          comprado_por?: string | null
          created_at?: string
          id?: string
          moneda?: string | null
          monto?: number | null
          referencia?: string | null
          simulado?: boolean
          unidad_id?: string
          updated_at?: string
          vence_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "paquete_verificaciones_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      parametro_condominio: {
        Row: {
          clave: string
          condominio_id: string
          created_at: string
          id: string
          nota: string | null
          updated_at: string
          valor: string
        }
        ComputedFields: never
        Insert: {
          clave: string
          condominio_id: string
          created_at?: string
          id?: string
          nota?: string | null
          updated_at?: string
          valor: string
        }
        Update: {
          clave?: string
          condominio_id?: string
          created_at?: string
          id?: string
          nota?: string | null
          updated_at?: string
          valor?: string
        }
        Relationships: [
          {
            foreignKeyName: "parametro_condominio_clave_fkey"
            columns: ["clave"]
            isOneToOne: false
            referencedRelation: "configuracion_plataforma"
            referencedColumns: ["clave"]
          },
          {
            foreignKeyName: "parametro_condominio_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      participante_conversacion: {
        Row: {
          conversacion_id: string
          created_at: string
          id: string
          silenciado: boolean
          ultimo_leido_en: string | null
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          conversacion_id: string
          created_at?: string
          id?: string
          silenciado?: boolean
          ultimo_leido_en?: string | null
          updated_at?: string
          usuario_id: string
        }
        Update: {
          conversacion_id?: string
          created_at?: string
          id?: string
          silenciado?: boolean
          ultimo_leido_en?: string | null
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "participante_conversacion_conversacion_id_fkey"
            columns: ["conversacion_id"]
            isOneToOne: false
            referencedRelation: "conversacion"
            referencedColumns: ["id"]
          },
        ]
      }
      participante_reserva: {
        Row: {
          asistencia: Database["public"]["Enums"]["asistencia_participante"]
          created_at: string
          id: string
          nombre: string
          reserva_id: string
          tipo: Database["public"]["Enums"]["tipo_participante"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          asistencia?: Database["public"]["Enums"]["asistencia_participante"]
          created_at?: string
          id?: string
          nombre: string
          reserva_id: string
          tipo?: Database["public"]["Enums"]["tipo_participante"]
          updated_at?: string
        }
        Update: {
          asistencia?: Database["public"]["Enums"]["asistencia_participante"]
          created_at?: string
          id?: string
          nombre?: string
          reserva_id?: string
          tipo?: Database["public"]["Enums"]["tipo_participante"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "participante_reserva_reserva_id_fkey"
            columns: ["reserva_id"]
            isOneToOne: false
            referencedRelation: "reserva_zona"
            referencedColumns: ["id"]
          },
        ]
      }
      paso_descartado: {
        Row: {
          condominio_id: string | null
          created_at: string
          id: string
          paso: string
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          condominio_id?: string | null
          created_at?: string
          id?: string
          paso: string
          updated_at?: string
          usuario_id?: string
        }
        Update: {
          condominio_id?: string | null
          created_at?: string
          id?: string
          paso?: string
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "paso_descartado_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      perfil: {
        Row: {
          alias: string | null
          apellido: string
          avisos_correo: boolean
          avisos_push: boolean
          codigo_pais: string | null
          codigo_pais_alt: string | null
          correo_alt: string | null
          created_at: string
          fuente_aumentada: boolean
          id: string
          identificacion: string | null
          idioma: string
          modo_daltonico: boolean
          modo_oscuro: boolean
          nombre: string
          recibe_llamadas_app: boolean
          telefono: string | null
          telefono_alt: string | null
          tipo_documento: Database["public"]["Enums"]["tipo_documento"] | null
          updated_at: string
          usa_alias_cuadro_honor: boolean
          usa_alias_zonas: boolean
          usar_contacto_alt: boolean
          verificado: boolean
        }
        ComputedFields: never
        Insert: {
          alias?: string | null
          apellido?: string
          avisos_correo?: boolean
          avisos_push?: boolean
          codigo_pais?: string | null
          codigo_pais_alt?: string | null
          correo_alt?: string | null
          created_at?: string
          fuente_aumentada?: boolean
          id: string
          identificacion?: string | null
          idioma?: string
          modo_daltonico?: boolean
          modo_oscuro?: boolean
          nombre: string
          recibe_llamadas_app?: boolean
          telefono?: string | null
          telefono_alt?: string | null
          tipo_documento?: Database["public"]["Enums"]["tipo_documento"] | null
          updated_at?: string
          usa_alias_cuadro_honor?: boolean
          usa_alias_zonas?: boolean
          usar_contacto_alt?: boolean
          verificado?: boolean
        }
        Update: {
          alias?: string | null
          apellido?: string
          avisos_correo?: boolean
          avisos_push?: boolean
          codigo_pais?: string | null
          codigo_pais_alt?: string | null
          correo_alt?: string | null
          created_at?: string
          fuente_aumentada?: boolean
          id?: string
          identificacion?: string | null
          idioma?: string
          modo_daltonico?: boolean
          modo_oscuro?: boolean
          nombre?: string
          recibe_llamadas_app?: boolean
          telefono?: string | null
          telefono_alt?: string | null
          tipo_documento?: Database["public"]["Enums"]["tipo_documento"] | null
          updated_at?: string
          usa_alias_cuadro_honor?: boolean
          usa_alias_zonas?: boolean
          usar_contacto_alt?: boolean
          verificado?: boolean
        }
        Relationships: []
      }
      periodo_suscripcion: {
        Row: {
          codigo_descuento: string | null
          codigo_descuento_id: string | null
          created_at: string
          descuento_porcentaje: number | null
          desde: string
          hasta: string
          id: string
          moneda: string | null
          monto_cobrado: number | null
          pagado_en: string | null
          referencia_pago: string | null
          suscripcion_id: string
          updated_at: string
          verificaciones_base: number
        }
        ComputedFields: never
        Insert: {
          codigo_descuento?: string | null
          codigo_descuento_id?: string | null
          created_at?: string
          descuento_porcentaje?: number | null
          desde: string
          hasta: string
          id?: string
          moneda?: string | null
          monto_cobrado?: number | null
          pagado_en?: string | null
          referencia_pago?: string | null
          suscripcion_id: string
          updated_at?: string
          verificaciones_base: number
        }
        Update: {
          codigo_descuento?: string | null
          codigo_descuento_id?: string | null
          created_at?: string
          descuento_porcentaje?: number | null
          desde?: string
          hasta?: string
          id?: string
          moneda?: string | null
          monto_cobrado?: number | null
          pagado_en?: string | null
          referencia_pago?: string | null
          suscripcion_id?: string
          updated_at?: string
          verificaciones_base?: number
        }
        Relationships: [
          {
            foreignKeyName: "periodo_suscripcion_codigo_descuento_id_fkey"
            columns: ["codigo_descuento_id"]
            isOneToOne: false
            referencedRelation: "codigo_descuento"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "periodo_suscripcion_suscripcion_id_fkey"
            columns: ["suscripcion_id"]
            isOneToOne: false
            referencedRelation: "suscripcion_renta_corta"
            referencedColumns: ["id"]
          },
        ]
      }
      permiso_de_rol: {
        Row: {
          accion: Database["public"]["Enums"]["accion_de_rol"]
          cambiado_por: string | null
          condominio_id: string | null
          created_at: string
          id: string
          permitido: boolean
          rol: Database["public"]["Enums"]["rol_con_permisos"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accion: Database["public"]["Enums"]["accion_de_rol"]
          cambiado_por?: string | null
          condominio_id?: string | null
          created_at?: string
          id?: string
          permitido: boolean
          rol: Database["public"]["Enums"]["rol_con_permisos"]
          updated_at?: string
        }
        Update: {
          accion?: Database["public"]["Enums"]["accion_de_rol"]
          cambiado_por?: string | null
          condominio_id?: string | null
          created_at?: string
          id?: string
          permitido?: boolean
          rol?: Database["public"]["Enums"]["rol_con_permisos"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "permiso_de_rol_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      permiso_vivienda: {
        Row: {
          condominio_id: string
          corta_checkin_desde: string | null
          corta_checkin_hasta: string | null
          corta_estancia_maxima: number | null
          corta_estancia_minima: number | null
          corta_hasta_noches: number | null
          corta_permite_cocheras: boolean | null
          corta_permite_mascotas: boolean | null
          corta_permite_ninos: boolean | null
          corta_permite_visitas: boolean | null
          created_at: string
          diferencia_estancia: boolean | null
          entrega_directa: boolean | null
          huespedes_temporales: boolean | null
          id: string
          larga_checkin_desde: string | null
          larga_checkin_hasta: string | null
          larga_estancia_maxima: number | null
          larga_estancia_minima: number | null
          larga_permite_cocheras: boolean | null
          larga_permite_mascotas: boolean | null
          larga_permite_ninos: boolean | null
          larga_permite_visitas: boolean | null
          unidad_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          condominio_id: string
          corta_checkin_desde?: string | null
          corta_checkin_hasta?: string | null
          corta_estancia_maxima?: number | null
          corta_estancia_minima?: number | null
          corta_hasta_noches?: number | null
          corta_permite_cocheras?: boolean | null
          corta_permite_mascotas?: boolean | null
          corta_permite_ninos?: boolean | null
          corta_permite_visitas?: boolean | null
          created_at?: string
          diferencia_estancia?: boolean | null
          entrega_directa?: boolean | null
          huespedes_temporales?: boolean | null
          id?: string
          larga_checkin_desde?: string | null
          larga_checkin_hasta?: string | null
          larga_estancia_maxima?: number | null
          larga_estancia_minima?: number | null
          larga_permite_cocheras?: boolean | null
          larga_permite_mascotas?: boolean | null
          larga_permite_ninos?: boolean | null
          larga_permite_visitas?: boolean | null
          unidad_id?: string | null
          updated_at?: string
        }
        Update: {
          condominio_id?: string
          corta_checkin_desde?: string | null
          corta_checkin_hasta?: string | null
          corta_estancia_maxima?: number | null
          corta_estancia_minima?: number | null
          corta_hasta_noches?: number | null
          corta_permite_cocheras?: boolean | null
          corta_permite_mascotas?: boolean | null
          corta_permite_ninos?: boolean | null
          corta_permite_visitas?: boolean | null
          created_at?: string
          diferencia_estancia?: boolean | null
          entrega_directa?: boolean | null
          huespedes_temporales?: boolean | null
          id?: string
          larga_checkin_desde?: string | null
          larga_checkin_hasta?: string | null
          larga_estancia_maxima?: number | null
          larga_estancia_minima?: number | null
          larga_permite_cocheras?: boolean | null
          larga_permite_mascotas?: boolean | null
          larga_permite_ninos?: boolean | null
          larga_permite_visitas?: boolean | null
          unidad_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "permiso_vivienda_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "permiso_vivienda_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_suscripcion: {
        Row: {
          activo: boolean
          clave: Database["public"]["Enums"]["clave_plan"]
          created_at: string
          descripcion: string | null
          id: string
          nombre: string
          periodicidad: Database["public"]["Enums"]["periodicidad_plan"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          clave: Database["public"]["Enums"]["clave_plan"]
          created_at?: string
          descripcion?: string | null
          id?: string
          nombre: string
          periodicidad?: Database["public"]["Enums"]["periodicidad_plan"]
          updated_at?: string
        }
        Update: {
          activo?: boolean
          clave?: Database["public"]["Enums"]["clave_plan"]
          created_at?: string
          descripcion?: string | null
          id?: string
          nombre?: string
          periodicidad?: Database["public"]["Enums"]["periodicidad_plan"]
          updated_at?: string
        }
        Relationships: []
      }
      porteria: {
        Row: {
          codigo_pais: string | null
          condominio_id: string
          created_at: string
          deleted_at: string | null
          id: string
          nombre: string
          telefono: string | null
          tipo: Database["public"]["Enums"]["tipo_porteria"]
          tipo_personalizado: string | null
          torre_id: string | null
          ubicacion: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo_pais?: string | null
          condominio_id: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          nombre: string
          telefono?: string | null
          tipo: Database["public"]["Enums"]["tipo_porteria"]
          tipo_personalizado?: string | null
          torre_id?: string | null
          ubicacion?: string | null
          updated_at?: string
        }
        Update: {
          codigo_pais?: string | null
          condominio_id?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          nombre?: string
          telefono?: string | null
          tipo?: Database["public"]["Enums"]["tipo_porteria"]
          tipo_personalizado?: string | null
          torre_id?: string | null
          ubicacion?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "porteria_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "porteria_torre_del_mismo_edificio"
            columns: ["torre_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "torre"
            referencedColumns: ["id", "condominio_id"]
          },
        ]
      }
      precio_plan: {
        Row: {
          created_at: string
          id: string
          moneda: string
          monto: number
          pais: string | null
          plan_id: string
          updated_at: string
          vigente_desde: string
          vigente_hasta: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          moneda: string
          monto: number
          pais?: string | null
          plan_id: string
          updated_at?: string
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          moneda?: string
          monto?: number
          pais?: string | null
          plan_id?: string
          updated_at?: string
          vigente_desde?: string
          vigente_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "precio_plan_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "plan_suscripcion"
            referencedColumns: ["id"]
          },
        ]
      }
      preferencia_aviso: {
        Row: {
          created_at: string
          id: string
          motivo: Database["public"]["Enums"]["motivo_notificacion"]
          por_app: boolean
          por_correo: boolean
          por_push: boolean
          por_whatsapp: boolean
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          motivo: Database["public"]["Enums"]["motivo_notificacion"]
          por_app?: boolean
          por_correo?: boolean
          por_push?: boolean
          por_whatsapp?: boolean
          updated_at?: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          id?: string
          motivo?: Database["public"]["Enums"]["motivo_notificacion"]
          por_app?: boolean
          por_correo?: boolean
          por_push?: boolean
          por_whatsapp?: boolean
          updated_at?: string
          usuario_id?: string
        }
        Relationships: []
      }
      pregunta_frecuente: {
        Row: {
          categoria: string
          condominio_id: string
          created_at: string
          id: string
          orden: number
          pregunta: string
          respuesta: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          categoria: string
          condominio_id: string
          created_at?: string
          id?: string
          orden?: number
          pregunta: string
          respuesta: string
          updated_at?: string
        }
        Update: {
          categoria?: string
          condominio_id?: string
          created_at?: string
          id?: string
          orden?: number
          pregunta?: string
          respuesta?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pregunta_frecuente_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      prorroga_turno: {
        Row: {
          condominio_id: string
          created_at: string
          estado: Database["public"]["Enums"]["estado_prorroga"]
          hasta: string
          id: string
          membresia_id: string
          motivo: string
          resuelta_en: string | null
          resuelta_por: string | null
          solicitada_por: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          condominio_id: string
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_prorroga"]
          hasta: string
          id?: string
          membresia_id: string
          motivo: string
          resuelta_en?: string | null
          resuelta_por?: string | null
          solicitada_por?: string
          updated_at?: string
        }
        Update: {
          condominio_id?: string
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_prorroga"]
          hasta?: string
          id?: string
          membresia_id?: string
          motivo?: string
          resuelta_en?: string | null
          resuelta_por?: string | null
          solicitada_por?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prorroga_turno_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prorroga_turno_membresia_id_fkey"
            columns: ["membresia_id"]
            isOneToOne: false
            referencedRelation: "membresia_condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      publicacion: {
        Row: {
          avisado_en: string | null
          avisar: boolean
          categoria: Database["public"]["Enums"]["categoria_anuncio"]
          como_se_cuenta: Database["public"]["Enums"]["como_se_cuenta_voto"]
          condominio_id: string
          creada_por: string | null
          created_at: string
          deleted_at: string | null
          descripcion: string | null
          id: string
          ocultar_resultados: boolean
          para_huespedes: boolean
          para_porteria: boolean
          para_propietarios: boolean
          para_residentes: boolean
          para_trabajadores: boolean
          publicada_desde: string
          publicada_hasta: string | null
          quien_vota: Database["public"]["Enums"]["quien_vota_encuesta"]
          regla_aprobacion: Database["public"]["Enums"]["regla_aprobacion_encuesta"]
          resultados_publicados_en: string | null
          resultados_publicados_por: string | null
          resultados_revisados_en: string | null
          resultados_revisados_por: string | null
          tipo: Database["public"]["Enums"]["tipo_publicacion"]
          titulo: string
          umbral: number | null
          umbral_aprobacion: number | null
          updated_at: string
          url_video: string | null
          voto_multiple: boolean
        }
        ComputedFields: never
        Insert: {
          avisado_en?: string | null
          avisar?: boolean
          categoria: Database["public"]["Enums"]["categoria_anuncio"]
          como_se_cuenta?: Database["public"]["Enums"]["como_se_cuenta_voto"]
          condominio_id: string
          creada_por?: string | null
          created_at?: string
          deleted_at?: string | null
          descripcion?: string | null
          id?: string
          ocultar_resultados?: boolean
          para_huespedes?: boolean
          para_porteria?: boolean
          para_propietarios?: boolean
          para_residentes?: boolean
          para_trabajadores?: boolean
          publicada_desde?: string
          publicada_hasta?: string | null
          quien_vota?: Database["public"]["Enums"]["quien_vota_encuesta"]
          regla_aprobacion?: Database["public"]["Enums"]["regla_aprobacion_encuesta"]
          resultados_publicados_en?: string | null
          resultados_publicados_por?: string | null
          resultados_revisados_en?: string | null
          resultados_revisados_por?: string | null
          tipo?: Database["public"]["Enums"]["tipo_publicacion"]
          titulo: string
          umbral?: number | null
          umbral_aprobacion?: number | null
          updated_at?: string
          url_video?: string | null
          voto_multiple?: boolean
        }
        Update: {
          avisado_en?: string | null
          avisar?: boolean
          categoria?: Database["public"]["Enums"]["categoria_anuncio"]
          como_se_cuenta?: Database["public"]["Enums"]["como_se_cuenta_voto"]
          condominio_id?: string
          creada_por?: string | null
          created_at?: string
          deleted_at?: string | null
          descripcion?: string | null
          id?: string
          ocultar_resultados?: boolean
          para_huespedes?: boolean
          para_porteria?: boolean
          para_propietarios?: boolean
          para_residentes?: boolean
          para_trabajadores?: boolean
          publicada_desde?: string
          publicada_hasta?: string | null
          quien_vota?: Database["public"]["Enums"]["quien_vota_encuesta"]
          regla_aprobacion?: Database["public"]["Enums"]["regla_aprobacion_encuesta"]
          resultados_publicados_en?: string | null
          resultados_publicados_por?: string | null
          resultados_revisados_en?: string | null
          resultados_revisados_por?: string | null
          tipo?: Database["public"]["Enums"]["tipo_publicacion"]
          titulo?: string
          umbral?: number | null
          umbral_aprobacion?: number | null
          updated_at?: string
          url_video?: string | null
          voto_multiple?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "publicacion_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      reclamo: {
        Row: {
          alarma_sos_id: string | null
          area: Database["public"]["Enums"]["area_reclamo"]
          categoria: Database["public"]["Enums"]["categoria_reclamo"] | null
          codigo_pais_contacto: string | null
          condominio_id: string
          correo_contacto: string | null
          creado_por: string | null
          creado_por_nombre: string | null
          created_at: string
          descripcion: string
          destinatario:
            | Database["public"]["Enums"]["destinatario_reclamo"]
            | null
          estado: Database["public"]["Enums"]["estado_reclamo"]
          id: string
          medio_contacto_preferido:
            | Database["public"]["Enums"]["medio_contacto"]
            | null
          modelo_dispositivo: string | null
          numero: string | null
          resolucion: string | null
          resuelto_en: string | null
          resuelto_por: string | null
          telefono_contacto: string | null
          tipo: Database["public"]["Enums"]["tipo_reclamo"]
          titulo: string
          unidad_denunciada: string | null
          unidad_id: string | null
          updated_at: string
          visita_id: string | null
        }
        ComputedFields: never
        Insert: {
          alarma_sos_id?: string | null
          area?: Database["public"]["Enums"]["area_reclamo"]
          categoria?: Database["public"]["Enums"]["categoria_reclamo"] | null
          codigo_pais_contacto?: string | null
          condominio_id: string
          correo_contacto?: string | null
          creado_por?: string | null
          creado_por_nombre?: string | null
          created_at?: string
          descripcion: string
          destinatario?:
            | Database["public"]["Enums"]["destinatario_reclamo"]
            | null
          estado?: Database["public"]["Enums"]["estado_reclamo"]
          id?: string
          medio_contacto_preferido?:
            | Database["public"]["Enums"]["medio_contacto"]
            | null
          modelo_dispositivo?: string | null
          numero?: string | null
          resolucion?: string | null
          resuelto_en?: string | null
          resuelto_por?: string | null
          telefono_contacto?: string | null
          tipo: Database["public"]["Enums"]["tipo_reclamo"]
          titulo: string
          unidad_denunciada?: string | null
          unidad_id?: string | null
          updated_at?: string
          visita_id?: string | null
        }
        Update: {
          alarma_sos_id?: string | null
          area?: Database["public"]["Enums"]["area_reclamo"]
          categoria?: Database["public"]["Enums"]["categoria_reclamo"] | null
          codigo_pais_contacto?: string | null
          condominio_id?: string
          correo_contacto?: string | null
          creado_por?: string | null
          creado_por_nombre?: string | null
          created_at?: string
          descripcion?: string
          destinatario?:
            | Database["public"]["Enums"]["destinatario_reclamo"]
            | null
          estado?: Database["public"]["Enums"]["estado_reclamo"]
          id?: string
          medio_contacto_preferido?:
            | Database["public"]["Enums"]["medio_contacto"]
            | null
          modelo_dispositivo?: string | null
          numero?: string | null
          resolucion?: string | null
          resuelto_en?: string | null
          resuelto_por?: string | null
          telefono_contacto?: string | null
          tipo?: Database["public"]["Enums"]["tipo_reclamo"]
          titulo?: string
          unidad_denunciada?: string | null
          unidad_id?: string | null
          updated_at?: string
          visita_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reclamo_alarma_sos_id_fkey"
            columns: ["alarma_sos_id"]
            isOneToOne: false
            referencedRelation: "alarma_sos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reclamo_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reclamo_unidad_denunciada_fkey"
            columns: ["unidad_denunciada"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reclamo_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reclamo_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "visita"
            referencedColumns: ["id"]
          },
        ]
      }
      reconocimiento: {
        Row: {
          condominio_id: string
          created_at: string
          id: string
          insignia_id: string
          motivo: string | null
          otorgado_en: string
          otorgado_por: string
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          condominio_id: string
          created_at?: string
          id?: string
          insignia_id: string
          motivo?: string | null
          otorgado_en?: string
          otorgado_por?: string
          updated_at?: string
          usuario_id: string
        }
        Update: {
          condominio_id?: string
          created_at?: string
          id?: string
          insignia_id?: string
          motivo?: string | null
          otorgado_en?: string
          otorgado_por?: string
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reconocimiento_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reconocimiento_insignia_id_fkey"
            columns: ["insignia_id"]
            isOneToOne: false
            referencedRelation: "insignia"
            referencedColumns: ["id"]
          },
        ]
      }
      recordatorio_precheckin: {
        Row: {
          correo: string | null
          created_at: string
          destinatario: string
          dias_antes: number
          enviado_en: string
          error: string | null
          id: string
          visita_id: string
        }
        ComputedFields: never
        Insert: {
          correo?: string | null
          created_at?: string
          destinatario: string
          dias_antes: number
          enviado_en?: string
          error?: string | null
          id?: string
          visita_id: string
        }
        Update: {
          correo?: string | null
          created_at?: string
          destinatario?: string
          dias_antes?: number
          enviado_en?: string
          error?: string | null
          id?: string
          visita_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recordatorio_precheckin_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "visita"
            referencedColumns: ["id"]
          },
        ]
      }
      registro_turismo: {
        Row: {
          cargado_por: string | null
          created_at: string
          emitido_en: string | null
          id: string
          numero: string
          unidad_id: string
          updated_at: string
          vence_en: string | null
        }
        ComputedFields: never
        Insert: {
          cargado_por?: string | null
          created_at?: string
          emitido_en?: string | null
          id?: string
          numero: string
          unidad_id: string
          updated_at?: string
          vence_en?: string | null
        }
        Update: {
          cargado_por?: string | null
          created_at?: string
          emitido_en?: string | null
          id?: string
          numero?: string
          unidad_id?: string
          updated_at?: string
          vence_en?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "registro_turismo_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: true
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      reglamento: {
        Row: {
          archivo_nombre: string | null
          archivo_path: string | null
          archivo_subido_en: string | null
          condominio_id: string
          contenido: NonNullable<Json>
          created_at: string
          id: string
          tipo: Database["public"]["Enums"]["tipo_regla"]
          titulo: string
          updated_at: string
          version: number
          vigente: boolean
        }
        ComputedFields: never
        Insert: {
          archivo_nombre?: string | null
          archivo_path?: string | null
          archivo_subido_en?: string | null
          condominio_id: string
          contenido?: NonNullable<Json>
          created_at?: string
          id?: string
          tipo: Database["public"]["Enums"]["tipo_regla"]
          titulo: string
          updated_at?: string
          version?: number
          vigente?: boolean
        }
        Update: {
          archivo_nombre?: string | null
          archivo_path?: string | null
          archivo_subido_en?: string | null
          condominio_id?: string
          contenido?: NonNullable<Json>
          created_at?: string
          id?: string
          tipo?: Database["public"]["Enums"]["tipo_regla"]
          titulo?: string
          updated_at?: string
          version?: number
          vigente?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "reglamento_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      reporte_legal: {
        Row: {
          created_at: string
          de_extra: boolean
          enviado: Json | null
          enviado_en: string | null
          enviado_por: string | null
          error_detalle: string | null
          estado: Database["public"]["Enums"]["estado_reporte_legal"]
          id: string
          invitado_id: string
          momento: Database["public"]["Enums"]["momento_reporte"]
          respuesta: Json | null
          rnt_referencia: string | null
          tipo: Database["public"]["Enums"]["tipo_reporte_legal"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          de_extra?: boolean
          enviado?: Json | null
          enviado_en?: string | null
          enviado_por?: string | null
          error_detalle?: string | null
          estado?: Database["public"]["Enums"]["estado_reporte_legal"]
          id?: string
          invitado_id: string
          momento: Database["public"]["Enums"]["momento_reporte"]
          respuesta?: Json | null
          rnt_referencia?: string | null
          tipo: Database["public"]["Enums"]["tipo_reporte_legal"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          de_extra?: boolean
          enviado?: Json | null
          enviado_en?: string | null
          enviado_por?: string | null
          error_detalle?: string | null
          estado?: Database["public"]["Enums"]["estado_reporte_legal"]
          id?: string
          invitado_id?: string
          momento?: Database["public"]["Enums"]["momento_reporte"]
          respuesta?: Json | null
          rnt_referencia?: string | null
          tipo?: Database["public"]["Enums"]["tipo_reporte_legal"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reporte_legal_invitado_id_fkey"
            columns: ["invitado_id"]
            isOneToOne: false
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
        ]
      }
      reporte_tra: {
        Row: {
          created_at: string
          id: string
          invitado_id: string
          movimiento: Database["public"]["Enums"]["movimiento_tra"]
          observaciones: string | null
          radicado: string | null
          reportado_en: string
          reportado_por: string | null
          rnt: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invitado_id: string
          movimiento: Database["public"]["Enums"]["movimiento_tra"]
          observaciones?: string | null
          radicado?: string | null
          reportado_en?: string
          reportado_por?: string | null
          rnt: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          invitado_id?: string
          movimiento?: Database["public"]["Enums"]["movimiento_tra"]
          observaciones?: string | null
          radicado?: string | null
          reportado_en?: string
          reportado_por?: string | null
          rnt?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reporte_tra_invitado_id_fkey"
            columns: ["invitado_id"]
            isOneToOne: false
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
        ]
      }
      reserva_zona: {
        Row: {
          acompanantes: number
          comentarios: string | null
          comprobante_path: string | null
          created_at: string
          estado: Database["public"]["Enums"]["estado_reserva"]
          fecha: string
          hora_fin: string
          hora_inicio: string
          id: string
          motivo_rechazo: string | null
          numero: string | null
          numero_recurso: number | null
          reglamento_aceptado: string | null
          reglamento_aceptado_en: string | null
          resuelta_en: string | null
          resuelta_por: string | null
          solicitada_por: string | null
          unidad_id: string
          updated_at: string
          zona_id: string
        }
        ComputedFields: never
        Insert: {
          acompanantes?: number
          comentarios?: string | null
          comprobante_path?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_reserva"]
          fecha: string
          hora_fin: string
          hora_inicio: string
          id?: string
          motivo_rechazo?: string | null
          numero?: string | null
          numero_recurso?: number | null
          reglamento_aceptado?: string | null
          reglamento_aceptado_en?: string | null
          resuelta_en?: string | null
          resuelta_por?: string | null
          solicitada_por?: string | null
          unidad_id: string
          updated_at?: string
          zona_id: string
        }
        Update: {
          acompanantes?: number
          comentarios?: string | null
          comprobante_path?: string | null
          created_at?: string
          estado?: Database["public"]["Enums"]["estado_reserva"]
          fecha?: string
          hora_fin?: string
          hora_inicio?: string
          id?: string
          motivo_rechazo?: string | null
          numero?: string | null
          numero_recurso?: number | null
          reglamento_aceptado?: string | null
          reglamento_aceptado_en?: string | null
          resuelta_en?: string | null
          resuelta_por?: string | null
          solicitada_por?: string | null
          unidad_id?: string
          updated_at?: string
          zona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reserva_zona_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reserva_zona_zona_id_fkey"
            columns: ["zona_id"]
            isOneToOne: false
            referencedRelation: "zona_comun"
            referencedColumns: ["id"]
          },
        ]
      }
      reserva_zona_accion: {
        Row: {
          accion: Database["public"]["Enums"]["accion_sobre_reserva"]
          antes: Json | null
          created_at: string
          despues: Json | null
          hecha_por: string | null
          id: string
          reserva_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accion: Database["public"]["Enums"]["accion_sobre_reserva"]
          antes?: Json | null
          created_at?: string
          despues?: Json | null
          hecha_por?: string | null
          id?: string
          reserva_id: string
          updated_at?: string
        }
        Update: {
          accion?: Database["public"]["Enums"]["accion_sobre_reserva"]
          antes?: Json | null
          created_at?: string
          despues?: Json | null
          hecha_por?: string | null
          id?: string
          reserva_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reserva_zona_accion_reserva_id_fkey"
            columns: ["reserva_id"]
            isOneToOne: false
            referencedRelation: "reserva_zona"
            referencedColumns: ["id"]
          },
        ]
      }
      servicio_de_vivienda: {
        Row: {
          codigo_pais: string | null
          correo_factura: string | null
          created_at: string
          dia_primer_aviso: number | null
          dia_segundo_aviso: number | null
          empresa: string | null
          id: string
          nombre: string
          numero_cliente: string | null
          numero_medidor: string | null
          telefono: string | null
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo_pais?: string | null
          correo_factura?: string | null
          created_at?: string
          dia_primer_aviso?: number | null
          dia_segundo_aviso?: number | null
          empresa?: string | null
          id?: string
          nombre: string
          numero_cliente?: string | null
          numero_medidor?: string | null
          telefono?: string | null
          unidad_id: string
          updated_at?: string
        }
        Update: {
          codigo_pais?: string | null
          correo_factura?: string | null
          created_at?: string
          dia_primer_aviso?: number | null
          dia_segundo_aviso?: number | null
          empresa?: string | null
          id?: string
          nombre?: string
          numero_cliente?: string | null
          numero_medidor?: string | null
          telefono?: string | null
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "servicio_de_vivienda_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitud_reporte: {
        Row: {
          condominio_id: string
          created_at: string
          desde: string | null
          filas: number | null
          hasta: string | null
          id: string
          solicitada_por: string | null
          tipo: Database["public"]["Enums"]["tipo_reporte"]
          todo_historial: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          condominio_id: string
          created_at?: string
          desde?: string | null
          filas?: number | null
          hasta?: string | null
          id?: string
          solicitada_por?: string | null
          tipo: Database["public"]["Enums"]["tipo_reporte"]
          todo_historial?: boolean
          updated_at?: string
        }
        Update: {
          condominio_id?: string
          created_at?: string
          desde?: string | null
          filas?: number | null
          hasta?: string | null
          id?: string
          solicitada_por?: string | null
          tipo?: Database["public"]["Enums"]["tipo_reporte"]
          todo_historial?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitud_reporte_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitud_reporte_solicitada_por_perfil_fkey"
            columns: ["solicitada_por"]
            isOneToOne: false
            referencedRelation: "perfil"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_plataforma: {
        Row: {
          activo: boolean
          creado_por: string | null
          created_at: string
          id: string
          nota: string | null
          rol: Database["public"]["Enums"]["rol_plataforma"]
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          creado_por?: string | null
          created_at?: string
          id?: string
          nota?: string | null
          rol: Database["public"]["Enums"]["rol_plataforma"]
          updated_at?: string
          usuario_id: string
        }
        Update: {
          activo?: boolean
          creado_por?: string | null
          created_at?: string
          id?: string
          nota?: string | null
          rol?: Database["public"]["Enums"]["rol_plataforma"]
          updated_at?: string
          usuario_id?: string
        }
        Relationships: []
      }
      suscripcion_renta_corta: {
        Row: {
          apto_ninos: boolean | null
          cancelada_en: string | null
          checkin_24h: boolean
          checkin_desde: string | null
          checkin_hasta: string | null
          checkout_24h: boolean
          checkout_hasta: string | null
          created_at: string
          descripcion: string | null
          estacionamientos_huesped: number | null
          estado: Database["public"]["Enums"]["estado_suscripcion"]
          estancia_maxima_noches: number | null
          estancia_minima_noches: number | null
          ical_error: string | null
          ical_pedido_en: string | null
          ical_sincronizado_en: string | null
          ical_url: string | null
          id: string
          iniciada_en: string
          max_huespedes: number | null
          num_habitaciones: number | null
          ocultar_contacto: boolean
          ocultar_numero: boolean
          otras_plataformas: string | null
          permite_mascotas: boolean | null
          pms: string | null
          publicado_airbnb: boolean
          publicado_booking: boolean
          recordatorio_al_anfitrion: boolean
          recordatorio_al_huesped: boolean
          recordatorio_dias: number[]
          rnt: string | null
          rnt_vence_en: string | null
          sire_base: number
          tiene_antirruido: boolean
          tiene_camara_exterior: boolean
          tiene_detector_co: boolean
          tiene_fuga_agua: boolean
          tiene_fuga_gas: boolean
          tiene_no_fumar: boolean
          tiene_sensor: boolean
          tra_armado: boolean
          tra_base: number
          tra_error: string | null
          tra_reportado_en: string | null
          tra_token_secret: string | null
          unidad_id: string
          updated_at: string
          verificaciones_base: number
          verificada_en: string | null
          verificada_por: string | null
          visitas_de_huespedes:
            | Database["public"]["Enums"]["visitas_de_huesped"]
            | null
        }
        ComputedFields: never
        Insert: {
          apto_ninos?: boolean | null
          cancelada_en?: string | null
          checkin_24h?: boolean
          checkin_desde?: string | null
          checkin_hasta?: string | null
          checkout_24h?: boolean
          checkout_hasta?: string | null
          created_at?: string
          descripcion?: string | null
          estacionamientos_huesped?: number | null
          estado?: Database["public"]["Enums"]["estado_suscripcion"]
          estancia_maxima_noches?: number | null
          estancia_minima_noches?: number | null
          ical_error?: string | null
          ical_pedido_en?: string | null
          ical_sincronizado_en?: string | null
          ical_url?: string | null
          id?: string
          iniciada_en?: string
          max_huespedes?: number | null
          num_habitaciones?: number | null
          ocultar_contacto?: boolean
          ocultar_numero?: boolean
          otras_plataformas?: string | null
          permite_mascotas?: boolean | null
          pms?: string | null
          publicado_airbnb?: boolean
          publicado_booking?: boolean
          recordatorio_al_anfitrion?: boolean
          recordatorio_al_huesped?: boolean
          recordatorio_dias?: number[]
          rnt?: string | null
          rnt_vence_en?: string | null
          sire_base?: number
          tiene_antirruido?: boolean
          tiene_camara_exterior?: boolean
          tiene_detector_co?: boolean
          tiene_fuga_agua?: boolean
          tiene_fuga_gas?: boolean
          tiene_no_fumar?: boolean
          tiene_sensor?: boolean
          tra_armado?: boolean
          tra_base?: number
          tra_error?: string | null
          tra_reportado_en?: string | null
          tra_token_secret?: string | null
          unidad_id: string
          updated_at?: string
          verificaciones_base?: number
          verificada_en?: string | null
          verificada_por?: string | null
          visitas_de_huespedes?:
            | Database["public"]["Enums"]["visitas_de_huesped"]
            | null
        }
        Update: {
          apto_ninos?: boolean | null
          cancelada_en?: string | null
          checkin_24h?: boolean
          checkin_desde?: string | null
          checkin_hasta?: string | null
          checkout_24h?: boolean
          checkout_hasta?: string | null
          created_at?: string
          descripcion?: string | null
          estacionamientos_huesped?: number | null
          estado?: Database["public"]["Enums"]["estado_suscripcion"]
          estancia_maxima_noches?: number | null
          estancia_minima_noches?: number | null
          ical_error?: string | null
          ical_pedido_en?: string | null
          ical_sincronizado_en?: string | null
          ical_url?: string | null
          id?: string
          iniciada_en?: string
          max_huespedes?: number | null
          num_habitaciones?: number | null
          ocultar_contacto?: boolean
          ocultar_numero?: boolean
          otras_plataformas?: string | null
          permite_mascotas?: boolean | null
          pms?: string | null
          publicado_airbnb?: boolean
          publicado_booking?: boolean
          recordatorio_al_anfitrion?: boolean
          recordatorio_al_huesped?: boolean
          recordatorio_dias?: number[]
          rnt?: string | null
          rnt_vence_en?: string | null
          sire_base?: number
          tiene_antirruido?: boolean
          tiene_camara_exterior?: boolean
          tiene_detector_co?: boolean
          tiene_fuga_agua?: boolean
          tiene_fuga_gas?: boolean
          tiene_no_fumar?: boolean
          tiene_sensor?: boolean
          tra_armado?: boolean
          tra_base?: number
          tra_error?: string | null
          tra_reportado_en?: string | null
          tra_token_secret?: string | null
          unidad_id?: string
          updated_at?: string
          verificaciones_base?: number
          verificada_en?: string | null
          verificada_por?: string | null
          visitas_de_huespedes?:
            | Database["public"]["Enums"]["visitas_de_huesped"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "suscripcion_renta_corta_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: true
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      suspension_cuenta: {
        Row: {
          created_at: string
          desde: string
          id: string
          levantada_en: string | null
          levantada_por: string | null
          motivo: string
          suspendida_por: string | null
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          desde?: string
          id?: string
          levantada_en?: string | null
          levantada_por?: string | null
          motivo: string
          suspendida_por?: string | null
          updated_at?: string
          usuario_id: string
        }
        Update: {
          created_at?: string
          desde?: string
          id?: string
          levantada_en?: string | null
          levantada_por?: string | null
          motivo?: string
          suspendida_por?: string | null
          updated_at?: string
          usuario_id?: string
        }
        Relationships: []
      }
      tipologia: {
        Row: {
          banos: number | null
          condominio_id: string
          created_at: string
          habitaciones: number | null
          id: string
          metros_cuadrados: number | null
          nombre: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          banos?: number | null
          condominio_id: string
          created_at?: string
          habitaciones?: number | null
          id?: string
          metros_cuadrados?: number | null
          nombre: string
          updated_at?: string
        }
        Update: {
          banos?: number | null
          condominio_id?: string
          created_at?: string
          habitaciones?: number | null
          id?: string
          metros_cuadrados?: number | null
          nombre?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tipologia_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      torre: {
        Row: {
          almacenes_privados: number
          cocheras_privadas: number
          cocheras_visitas: number
          condominio_id: string
          created_at: string
          deleted_at: string | null
          departamentos_declarados: number | null
          descripcion: string | null
          entradas_peatonales: number
          entradas_vehiculares: number
          id: string
          nombre: string
          nomenclatura_desde: string | null
          nomenclatura_hasta: string | null
          numero: number
          penthouses: number | null
          pisos: number | null
          sotanos: number | null
          ubicacion_cocheras_visitas: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          almacenes_privados?: number
          cocheras_privadas?: number
          cocheras_visitas?: number
          condominio_id: string
          created_at?: string
          deleted_at?: string | null
          departamentos_declarados?: number | null
          descripcion?: string | null
          entradas_peatonales?: number
          entradas_vehiculares?: number
          id?: string
          nombre: string
          nomenclatura_desde?: string | null
          nomenclatura_hasta?: string | null
          numero: number
          penthouses?: number | null
          pisos?: number | null
          sotanos?: number | null
          ubicacion_cocheras_visitas?: string | null
          updated_at?: string
        }
        Update: {
          almacenes_privados?: number
          cocheras_privadas?: number
          cocheras_visitas?: number
          condominio_id?: string
          created_at?: string
          deleted_at?: string | null
          departamentos_declarados?: number | null
          descripcion?: string | null
          entradas_peatonales?: number
          entradas_vehiculares?: number
          id?: string
          nombre?: string
          nomenclatura_desde?: string | null
          nomenclatura_hasta?: string | null
          numero?: number
          penthouses?: number | null
          pisos?: number | null
          sotanos?: number | null
          ubicacion_cocheras_visitas?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "torre_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      torre_porteria: {
        Row: {
          condominio_id: string
          creado_por: string | null
          created_at: string
          id: string
          porteria_id: string
          torre_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          condominio_id: string
          creado_por?: string | null
          created_at?: string
          id?: string
          porteria_id: string
          torre_id: string
          updated_at?: string
        }
        Update: {
          condominio_id?: string
          creado_por?: string | null
          created_at?: string
          id?: string
          porteria_id?: string
          torre_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "torre_porteria_porteria_del_mismo_edificio"
            columns: ["porteria_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "porteria"
            referencedColumns: ["id", "condominio_id"]
          },
          {
            foreignKeyName: "torre_porteria_torre_del_mismo_edificio"
            columns: ["torre_id", "condominio_id"]
            isOneToOne: false
            referencedRelation: "torre"
            referencedColumns: ["id", "condominio_id"]
          },
        ]
      }
      trabajador_de_la_vivienda: {
        Row: {
          aceptado_en: string | null
          codigo_pais: string | null
          con_app: boolean
          correo_invitado: string | null
          creado_por: string | null
          created_at: string
          dado_de_baja_por: string | null
          deleted_at: string | null
          id: string
          nombre: string
          oficio: string | null
          puede_contestar_citofono: boolean
          puede_crear_visitas: boolean
          telefono: string | null
          unidad_id: string
          updated_at: string
          usuario_id: string | null
          visita_id: string | null
        }
        ComputedFields: never
        Insert: {
          aceptado_en?: string | null
          codigo_pais?: string | null
          con_app?: boolean
          correo_invitado?: string | null
          creado_por?: string | null
          created_at?: string
          dado_de_baja_por?: string | null
          deleted_at?: string | null
          id?: string
          nombre: string
          oficio?: string | null
          puede_contestar_citofono?: boolean
          puede_crear_visitas?: boolean
          telefono?: string | null
          unidad_id: string
          updated_at?: string
          usuario_id?: string | null
          visita_id?: string | null
        }
        Update: {
          aceptado_en?: string | null
          codigo_pais?: string | null
          con_app?: boolean
          correo_invitado?: string | null
          creado_por?: string | null
          created_at?: string
          dado_de_baja_por?: string | null
          deleted_at?: string | null
          id?: string
          nombre?: string
          oficio?: string | null
          puede_contestar_citofono?: boolean
          puede_crear_visitas?: boolean
          telefono?: string | null
          unidad_id?: string
          updated_at?: string
          usuario_id?: string | null
          visita_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trabajador_de_la_vivienda_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trabajador_de_la_vivienda_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "visita"
            referencedColumns: ["id"]
          },
        ]
      }
      turno_guardia: {
        Row: {
          created_at: string
          dia_semana: number
          hora_fin: string
          hora_inicio: string
          id: string
          membresia_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dia_semana: number
          hora_fin: string
          hora_inicio: string
          id?: string
          membresia_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          dia_semana?: number
          hora_fin?: string
          hora_inicio?: string
          id?: string
          membresia_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "turno_guardia_membresia_id_fkey"
            columns: ["membresia_id"]
            isOneToOne: false
            referencedRelation: "membresia_condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      turno_override: {
        Row: {
          created_at: string
          fecha: string
          hora_fin: string | null
          hora_inicio: string | null
          id: string
          membresia_id: string
          motivo: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fecha: string
          hora_fin?: string | null
          hora_inicio?: string | null
          id?: string
          membresia_id: string
          motivo?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          fecha?: string
          hora_fin?: string | null
          hora_inicio?: string | null
          id?: string
          membresia_id?: string
          motivo?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "turno_override_membresia_id_fkey"
            columns: ["membresia_id"]
            isOneToOne: false
            referencedRelation: "membresia_condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      unidad: {
        Row: {
          codigo: string
          condominio_id: string
          created_at: string
          cuota_monto: number | null
          deleted_at: string | null
          estado: Database["public"]["Enums"]["estado_unidad"]
          id: string
          indice_votacion: number | null
          piso: number
          tipologia_id: string | null
          torre_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          condominio_id: string
          created_at?: string
          cuota_monto?: number | null
          deleted_at?: string | null
          estado?: Database["public"]["Enums"]["estado_unidad"]
          id?: string
          indice_votacion?: number | null
          piso: number
          tipologia_id?: string | null
          torre_id: string
          updated_at?: string
        }
        Update: {
          codigo?: string
          condominio_id?: string
          created_at?: string
          cuota_monto?: number | null
          deleted_at?: string | null
          estado?: Database["public"]["Enums"]["estado_unidad"]
          id?: string
          indice_votacion?: number | null
          piso?: number
          tipologia_id?: string | null
          torre_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "unidad_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unidad_tipologia_id_fkey"
            columns: ["tipologia_id"]
            isOneToOne: false
            referencedRelation: "tipologia"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "unidad_torre_id_fkey"
            columns: ["torre_id"]
            isOneToOne: false
            referencedRelation: "torre"
            referencedColumns: ["id"]
          },
        ]
      }
      vehiculo_residente: {
        Row: {
          color: string | null
          created_at: string
          deleted_at: string | null
          id: string
          marca: string | null
          placa: string
          registrado_por: string | null
          tipo: Database["public"]["Enums"]["tipo_vehiculo"]
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          marca?: string | null
          placa: string
          registrado_por?: string | null
          tipo: Database["public"]["Enums"]["tipo_vehiculo"]
          unidad_id: string
          updated_at?: string
        }
        Update: {
          color?: string | null
          created_at?: string
          deleted_at?: string | null
          id?: string
          marca?: string | null
          placa?: string
          registrado_por?: string | null
          tipo?: Database["public"]["Enums"]["tipo_vehiculo"]
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehiculo_residente_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      vehiculo_visita: {
        Row: {
          color: string | null
          created_at: string
          id: string
          marca: string | null
          placa: string
          responsable_invitado_id: string | null
          tipo: Database["public"]["Enums"]["tipo_vehiculo"] | null
          updated_at: string
          visita_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          id?: string
          marca?: string | null
          placa: string
          responsable_invitado_id?: string | null
          tipo?: Database["public"]["Enums"]["tipo_vehiculo"] | null
          updated_at?: string
          visita_id: string
        }
        Update: {
          color?: string | null
          created_at?: string
          id?: string
          marca?: string | null
          placa?: string
          responsable_invitado_id?: string | null
          tipo?: Database["public"]["Enums"]["tipo_vehiculo"] | null
          updated_at?: string
          visita_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehiculo_visita_responsable_invitado_id_fkey"
            columns: ["responsable_invitado_id"]
            isOneToOne: false
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehiculo_visita_visita_id_fkey"
            columns: ["visita_id"]
            isOneToOne: false
            referencedRelation: "visita"
            referencedColumns: ["id"]
          },
        ]
      }
      verificacion_antecedentes: {
        Row: {
          created_at: string
          ejecutada_en: string
          id: string
          invitado_id: string
          origen: Database["public"]["Enums"]["origen_verificacion"]
          paquete_id: string | null
          periodo_id: string | null
          proveedor: string | null
          referencia_externa: string | null
          reporte_path: string | null
          respuesta: Json | null
          resultado: Database["public"]["Enums"]["resultado_verificacion"]
          revision_avisada:
            | Database["public"]["Enums"]["resultado_verificacion"]
            | null
          unidad_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ejecutada_en?: string
          id?: string
          invitado_id: string
          origen: Database["public"]["Enums"]["origen_verificacion"]
          paquete_id?: string | null
          periodo_id?: string | null
          proveedor?: string | null
          referencia_externa?: string | null
          reporte_path?: string | null
          respuesta?: Json | null
          resultado?: Database["public"]["Enums"]["resultado_verificacion"]
          revision_avisada?:
            | Database["public"]["Enums"]["resultado_verificacion"]
            | null
          unidad_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          ejecutada_en?: string
          id?: string
          invitado_id?: string
          origen?: Database["public"]["Enums"]["origen_verificacion"]
          paquete_id?: string | null
          periodo_id?: string | null
          proveedor?: string | null
          referencia_externa?: string | null
          reporte_path?: string | null
          respuesta?: Json | null
          resultado?: Database["public"]["Enums"]["resultado_verificacion"]
          revision_avisada?:
            | Database["public"]["Enums"]["resultado_verificacion"]
            | null
          unidad_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "verificacion_antecedentes_invitado_id_fkey"
            columns: ["invitado_id"]
            isOneToOne: true
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verificacion_antecedentes_paquete_id_fkey"
            columns: ["paquete_id"]
            isOneToOne: false
            referencedRelation: "paquete_verificaciones"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verificacion_antecedentes_periodo_id_fkey"
            columns: ["periodo_id"]
            isOneToOne: false
            referencedRelation: "periodo_suscripcion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verificacion_antecedentes_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      verificacion_documento: {
        Row: {
          aprobado_a_mano: boolean
          coincidio_por:
            | Database["public"]["Enums"]["forma_de_verificacion"]
            | null
          created_at: string
          documento_original_path: string | null
          documento_reverso_path: string | null
          documento_tomado_path: string | null
          estado: Database["public"]["Enums"]["estado_verificacion"]
          id: string
          invitado_id: string
          observaciones: string | null
          updated_at: string
          verificado_en: string | null
          verificado_por: string | null
        }
        ComputedFields: never
        Insert: {
          aprobado_a_mano?: boolean
          coincidio_por?:
            | Database["public"]["Enums"]["forma_de_verificacion"]
            | null
          created_at?: string
          documento_original_path?: string | null
          documento_reverso_path?: string | null
          documento_tomado_path?: string | null
          estado?: Database["public"]["Enums"]["estado_verificacion"]
          id?: string
          invitado_id: string
          observaciones?: string | null
          updated_at?: string
          verificado_en?: string | null
          verificado_por?: string | null
        }
        Update: {
          aprobado_a_mano?: boolean
          coincidio_por?:
            | Database["public"]["Enums"]["forma_de_verificacion"]
            | null
          created_at?: string
          documento_original_path?: string | null
          documento_reverso_path?: string | null
          documento_tomado_path?: string | null
          estado?: Database["public"]["Enums"]["estado_verificacion"]
          id?: string
          invitado_id?: string
          observaciones?: string | null
          updated_at?: string
          verificado_en?: string | null
          verificado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "verificacion_documento_invitado_id_fkey"
            columns: ["invitado_id"]
            isOneToOne: true
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
        ]
      }
      visita: {
        Row: {
          anotaciones_ingreso: string | null
          anotaciones_salida: string | null
          anunciada_en: string | null
          anunciada_por: string | null
          apertura_bloqueada_hasta: string | null
          autorizada_por: string | null
          autorizada_por_nombre: string | null
          aviso: Database["public"]["Enums"]["aviso_de_visita"]
          calendario_uid: string | null
          calendario_url: string | null
          codigo_acceso: string | null
          codigo_reserva: string | null
          condominio_id: string
          costo_estancia: number | null
          created_at: string
          deleted_at: string | null
          dias_laborales: string | null
          dias_trabajo: number[] | null
          es_evento: boolean
          estado: Database["public"]["Enums"]["estado_visita"]
          fecha_desde: string | null
          fecha_hasta: string | null
          fotos_ingreso: string[]
          fotos_salida: string[]
          hora_estimada_llegada: string | null
          hora_estimada_salida: string | null
          huespedes_previstos: number | null
          id: string
          ingreso_aprobado_avisado_en: string | null
          ingreso_en: string | null
          instruccion_documento: Database["public"]["Enums"]["instruccion_documento"]
          intentos_apertura: number
          menores_previstos: number | null
          moneda_costo: string | null
          nombre_evento: string | null
          origen: Database["public"]["Enums"]["origen_reserva"]
          para_administracion: boolean
          plataforma: Database["public"]["Enums"]["plataforma_reserva"] | null
          precheckin_aviso: string | null
          precheckin_completado_en: string | null
          precheckin_expira_en: string | null
          precheckin_token_hash: string | null
          profesion: string | null
          registrada_en_porteria: boolean
          registrada_por: string | null
          salida_en: string | null
          telefono_ultimos4: string | null
          terminada_en: string | null
          terminada_por: string | null
          tipo: Database["public"]["Enums"]["tipo_visita"]
          trae_mascota: boolean
          unidad_id: string | null
          updated_at: string
          vehiculos_previstos: number | null
        }
        ComputedFields: never
        Insert: {
          anotaciones_ingreso?: string | null
          anotaciones_salida?: string | null
          anunciada_en?: string | null
          anunciada_por?: string | null
          apertura_bloqueada_hasta?: string | null
          autorizada_por?: string | null
          autorizada_por_nombre?: string | null
          aviso?: Database["public"]["Enums"]["aviso_de_visita"]
          calendario_uid?: string | null
          calendario_url?: string | null
          codigo_acceso?: string | null
          codigo_reserva?: string | null
          condominio_id: string
          costo_estancia?: number | null
          created_at?: string
          deleted_at?: string | null
          dias_laborales?: string | null
          dias_trabajo?: number[] | null
          es_evento?: boolean
          estado?: Database["public"]["Enums"]["estado_visita"]
          fecha_desde?: string | null
          fecha_hasta?: string | null
          fotos_ingreso?: string[]
          fotos_salida?: string[]
          hora_estimada_llegada?: string | null
          hora_estimada_salida?: string | null
          huespedes_previstos?: number | null
          id?: string
          ingreso_aprobado_avisado_en?: string | null
          ingreso_en?: string | null
          instruccion_documento?: Database["public"]["Enums"]["instruccion_documento"]
          intentos_apertura?: number
          menores_previstos?: number | null
          moneda_costo?: string | null
          nombre_evento?: string | null
          origen?: Database["public"]["Enums"]["origen_reserva"]
          para_administracion?: boolean
          plataforma?: Database["public"]["Enums"]["plataforma_reserva"] | null
          precheckin_aviso?: string | null
          precheckin_completado_en?: string | null
          precheckin_expira_en?: string | null
          precheckin_token_hash?: string | null
          profesion?: string | null
          registrada_en_porteria?: boolean
          registrada_por?: string | null
          salida_en?: string | null
          telefono_ultimos4?: string | null
          terminada_en?: string | null
          terminada_por?: string | null
          tipo: Database["public"]["Enums"]["tipo_visita"]
          trae_mascota?: boolean
          unidad_id?: string | null
          updated_at?: string
          vehiculos_previstos?: number | null
        }
        Update: {
          anotaciones_ingreso?: string | null
          anotaciones_salida?: string | null
          anunciada_en?: string | null
          anunciada_por?: string | null
          apertura_bloqueada_hasta?: string | null
          autorizada_por?: string | null
          autorizada_por_nombre?: string | null
          aviso?: Database["public"]["Enums"]["aviso_de_visita"]
          calendario_uid?: string | null
          calendario_url?: string | null
          codigo_acceso?: string | null
          codigo_reserva?: string | null
          condominio_id?: string
          costo_estancia?: number | null
          created_at?: string
          deleted_at?: string | null
          dias_laborales?: string | null
          dias_trabajo?: number[] | null
          es_evento?: boolean
          estado?: Database["public"]["Enums"]["estado_visita"]
          fecha_desde?: string | null
          fecha_hasta?: string | null
          fotos_ingreso?: string[]
          fotos_salida?: string[]
          hora_estimada_llegada?: string | null
          hora_estimada_salida?: string | null
          huespedes_previstos?: number | null
          id?: string
          ingreso_aprobado_avisado_en?: string | null
          ingreso_en?: string | null
          instruccion_documento?: Database["public"]["Enums"]["instruccion_documento"]
          intentos_apertura?: number
          menores_previstos?: number | null
          moneda_costo?: string | null
          nombre_evento?: string | null
          origen?: Database["public"]["Enums"]["origen_reserva"]
          para_administracion?: boolean
          plataforma?: Database["public"]["Enums"]["plataforma_reserva"] | null
          precheckin_aviso?: string | null
          precheckin_completado_en?: string | null
          precheckin_expira_en?: string | null
          precheckin_token_hash?: string | null
          profesion?: string | null
          registrada_en_porteria?: boolean
          registrada_por?: string | null
          salida_en?: string | null
          telefono_ultimos4?: string | null
          terminada_en?: string | null
          terminada_por?: string | null
          tipo?: Database["public"]["Enums"]["tipo_visita"]
          trae_mascota?: boolean
          unidad_id?: string | null
          updated_at?: string
          vehiculos_previstos?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "visita_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visita_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      visita_evento: {
        Row: {
          actor_id: string | null
          completado_en: string
          created_at: string
          id: string
          invitado_id: string
          paso: Database["public"]["Enums"]["paso_visita"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          completado_en?: string
          created_at?: string
          id?: string
          invitado_id: string
          paso: Database["public"]["Enums"]["paso_visita"]
          updated_at?: string
        }
        Update: {
          actor_id?: string | null
          completado_en?: string
          created_at?: string
          id?: string
          invitado_id?: string
          paso?: Database["public"]["Enums"]["paso_visita"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "visita_evento_invitado_id_fkey"
            columns: ["invitado_id"]
            isOneToOne: false
            referencedRelation: "invitado"
            referencedColumns: ["id"]
          },
        ]
      }
      voto: {
        Row: {
          created_at: string
          emitido_en: string
          id: string
          opcion_id: string
          publicacion_id: string
          unidad_id: string | null
          updated_at: string
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emitido_en?: string
          id?: string
          opcion_id: string
          publicacion_id: string
          unidad_id?: string | null
          updated_at?: string
          usuario_id?: string
        }
        Update: {
          created_at?: string
          emitido_en?: string
          id?: string
          opcion_id?: string
          publicacion_id?: string
          unidad_id?: string | null
          updated_at?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "voto_opcion_id_fkey"
            columns: ["opcion_id"]
            isOneToOne: false
            referencedRelation: "opcion_voto"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voto_publicacion_id_fkey"
            columns: ["publicacion_id"]
            isOneToOne: false
            referencedRelation: "publicacion"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "voto_unidad_id_fkey"
            columns: ["unidad_id"]
            isOneToOne: false
            referencedRelation: "unidad"
            referencedColumns: ["id"]
          },
        ]
      }
      zona_comun: {
        Row: {
          activa: boolean
          anticipacion_minima_horas: number
          capacidad_maxima: number | null
          condiciones_aprobacion: string | null
          condominio_id: string
          costo_limpieza: number
          costo_reserva: number
          created_at: string
          cupos_simultaneos: number
          deleted_at: string | null
          descripcion: string | null
          dias_habilitados: number[]
          duracion_maxima_min: number | null
          duracion_minima_min: number | null
          elige_numero: boolean
          emoji: string | null
          horario_apertura: string | null
          horario_cierre: string | null
          id: string
          imagen_path: string | null
          limite_reservas_por: Database["public"]["Enums"]["limite_reservas_por"]
          moneda: string | null
          monto_garantia: number
          nombre: string
          permite_estancia_corta: boolean
          permite_estancia_larga: boolean
          personas_por_reserva: number | null
          plazo_adjunto_horas: number | null
          plazo_adjunto_minutos: number | null
          reglamento: string | null
          reglamento_archivo_nombre: string | null
          reglamento_archivo_path: string | null
          requiere_aprobacion: boolean
          reservas_activas_maximas: number | null
          tiempo_min_entre_reservas: number
          tipo: Database["public"]["Enums"]["tipo_zona"] | null
          updated_at: string
          usa_slots: boolean
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          anticipacion_minima_horas?: number
          capacidad_maxima?: number | null
          condiciones_aprobacion?: string | null
          condominio_id: string
          costo_limpieza?: number
          costo_reserva?: number
          created_at?: string
          cupos_simultaneos?: number
          deleted_at?: string | null
          descripcion?: string | null
          dias_habilitados?: number[]
          duracion_maxima_min?: number | null
          duracion_minima_min?: number | null
          elige_numero?: boolean
          emoji?: string | null
          horario_apertura?: string | null
          horario_cierre?: string | null
          id?: string
          imagen_path?: string | null
          limite_reservas_por?: Database["public"]["Enums"]["limite_reservas_por"]
          moneda?: string | null
          monto_garantia?: number
          nombre: string
          permite_estancia_corta?: boolean
          permite_estancia_larga?: boolean
          personas_por_reserva?: number | null
          plazo_adjunto_horas?: number | null
          plazo_adjunto_minutos?: number | null
          reglamento?: string | null
          reglamento_archivo_nombre?: string | null
          reglamento_archivo_path?: string | null
          requiere_aprobacion?: boolean
          reservas_activas_maximas?: number | null
          tiempo_min_entre_reservas?: number
          tipo?: Database["public"]["Enums"]["tipo_zona"] | null
          updated_at?: string
          usa_slots?: boolean
        }
        Update: {
          activa?: boolean
          anticipacion_minima_horas?: number
          capacidad_maxima?: number | null
          condiciones_aprobacion?: string | null
          condominio_id?: string
          costo_limpieza?: number
          costo_reserva?: number
          created_at?: string
          cupos_simultaneos?: number
          deleted_at?: string | null
          descripcion?: string | null
          dias_habilitados?: number[]
          duracion_maxima_min?: number | null
          duracion_minima_min?: number | null
          elige_numero?: boolean
          emoji?: string | null
          horario_apertura?: string | null
          horario_cierre?: string | null
          id?: string
          imagen_path?: string | null
          limite_reservas_por?: Database["public"]["Enums"]["limite_reservas_por"]
          moneda?: string | null
          monto_garantia?: number
          nombre?: string
          permite_estancia_corta?: boolean
          permite_estancia_larga?: boolean
          personas_por_reserva?: number | null
          plazo_adjunto_horas?: number | null
          plazo_adjunto_minutos?: number | null
          reglamento?: string | null
          reglamento_archivo_nombre?: string | null
          reglamento_archivo_path?: string | null
          requiere_aprobacion?: boolean
          reservas_activas_maximas?: number | null
          tiempo_min_entre_reservas?: number
          tipo?: Database["public"]["Enums"]["tipo_zona"] | null
          updated_at?: string
          usa_slots?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "zona_comun_condominio_id_fkey"
            columns: ["condominio_id"]
            isOneToOne: false
            referencedRelation: "condominio"
            referencedColumns: ["id"]
          },
        ]
      }
      zona_fecha_especial: {
        Row: {
          created_at: string
          fecha: string
          hora_apertura: string | null
          hora_cierre: string | null
          id: string
          motivo: string | null
          tipo: Database["public"]["Enums"]["tipo_fecha_especial"]
          updated_at: string
          zona_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fecha: string
          hora_apertura?: string | null
          hora_cierre?: string | null
          id?: string
          motivo?: string | null
          tipo: Database["public"]["Enums"]["tipo_fecha_especial"]
          updated_at?: string
          zona_id: string
        }
        Update: {
          created_at?: string
          fecha?: string
          hora_apertura?: string | null
          hora_cierre?: string | null
          id?: string
          motivo?: string | null
          tipo?: Database["public"]["Enums"]["tipo_fecha_especial"]
          updated_at?: string
          zona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "zona_fecha_especial_zona_id_fkey"
            columns: ["zona_id"]
            isOneToOne: false
            referencedRelation: "zona_comun"
            referencedColumns: ["id"]
          },
        ]
      }
      zona_recurso: {
        Row: {
          created_at: string
          id: string
          nombre: string
          numero: number
          updated_at: string
          zona_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nombre: string
          numero: number
          updated_at?: string
          zona_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nombre?: string
          numero?: number
          updated_at?: string
          zona_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "zona_recurso_zona_id_fkey"
            columns: ["zona_id"]
            isOneToOne: false
            referencedRelation: "zona_comun"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      abonado_de_la_cuota: {
        Args: { p_cuota_id: string; p_unidad_id: string }
        Returns: number
      }
      abrir_chat_con_la_oficina: {
        Args: { p_condominio_id: string; p_usuario_id: string }
        Returns: string
      }
      abrir_chat_con_la_porteria: {
        Args: { p_membresia_id: string; p_unidad_id: string }
        Returns: string
      }
      abrir_mes_de_cuota: {
        Args: { p_condominio_id: string; p_periodo: string }
        Returns: string
      }
      abrir_precheckin: { Args: { p_visita_id: string }; Returns: string }
      abrir_precheckin_acompanante: {
        Args: { p_acompanante_id: string; p_token: string }
        Returns: string
      }
      abrir_precheckin_por_reserva:
        | {
            Args: { p_codigo: string }
            Returns: {
              estado: string
              token: string
            }[]
          }
        | {
            Args: { p_codigo: string; p_ultimos4: string }
            Returns: {
              estado: string
              token: string
            }[]
          }
      aceptar_invitacion: { Args: { p_token: string }; Returns: string }
      aceptar_mi_invitacion_de_huesped: {
        Args: { p_invitacion_id: string }
        Returns: string
      }
      aceptar_reglamento_precheckin: {
        Args: { p_token: string }
        Returns: undefined
      }
      aceptar_terminos_acompanante: {
        Args: { p_token: string }
        Returns: undefined
      }
      aceptar_terminos_huesped: {
        Args: { p_excepcion?: boolean; p_invitado_id: string }
        Returns: undefined
      }
      aceptar_terminos_precheckin: {
        Args: { p_token: string }
        Returns: undefined
      }
      acompanantes_del_precheckin: {
        Args: { p_token: string }
        Returns: {
          apellidos: string
          correo: string
          documento_numero: string
          es_menor: boolean
          fecha_nacimiento: string
          id: string
          nombre: string
          parentesco: string
          responsable_id: string
          telefono: string
          terminos_aceptados: boolean
          tiene_autorizacion: boolean
          tiene_documento: boolean
          tiene_enlace: boolean
          tipo_documento: string
        }[]
      }
      activar_suscripcion_renta_corta: {
        Args: { p_unidad_id: string }
        Returns: undefined
      }
      adultos_de_la_estancia: {
        Args: { p_token: string }
        Returns: {
          apellidos: string
          es_titular: boolean
          id: string
          nombre: string
        }[]
      }
      adultos_para_acompanante: {
        Args: { p_token: string }
        Returns: {
          apellidos: string
          es_titular: boolean
          id: string
          nombre: string
          soy_yo: boolean
        }[]
      }
      agregar_persona_sin_app: {
        Args: {
          p_documento?: string
          p_es_menor?: boolean
          p_nombre: string
          p_tipo_documento?: Database["public"]["Enums"]["tipo_documento"]
          p_unidad_id: string
        }
        Returns: string
      }
      agregar_trabajador_de_la_vivienda: {
        Args: {
          p_codigo_pais?: string
          p_con_app?: boolean
          p_correo?: string
          p_nombre: string
          p_oficio?: string
          p_puede_contestar_citofono?: boolean
          p_puede_crear_visitas?: boolean
          p_telefono?: string
          p_unidad_id: string
          p_visita_id?: string
        }
        Returns: string
      }
      agregar_vehiculo_de_estancia: {
        Args: {
          p_placa: string
          p_responsable_id?: string
          p_tipo?: string
          p_visita_id: string
        }
        Returns: string
      }
      agregar_vehiculo_en_porteria: {
        Args: { p_placa: string; p_tipo?: string; p_visita_id: string }
        Returns: string
      }
      ajustar_datos_de_la_tra: {
        Args: {
          p_costo: number
          p_motivo: Database["public"]["Enums"]["motivo_estancia"]
          p_personas?: Json
          p_visita_id: string
        }
        Returns: undefined
      }
      ambito_de_mi_garita: {
        Args: { p_condominio_id: string }
        Returns: {
          porteria_id: string
          porteria_nombre: string
          torre_id: string
        }[]
      }
      anotaciones_de_la_visita: {
        Args: { p_visita_id: string }
        Returns: {
          archivos: string[]
          autor: string
          creada_en: string
          id: string
          invitado_id: string
          texto: string
        }[]
      }
      anotar_en_bitacora: {
        Args: { p_accion: string; p_condominio_id?: string; p_detalle?: Json }
        Returns: undefined
      }
      anotar_revision_menor: {
        Args: {
          p_comentario?: string
          p_invitado_id: string
          p_resultado: Database["public"]["Enums"]["revision_menor"]
        }
        Returns: undefined
      }
      anotar_sin_verificacion: {
        Args: { p_invitado_id: string }
        Returns: boolean
      }
      anotar_verificacion: {
        Args: {
          p_invitado_id: string
          p_proveedor?: string
          p_referencia?: string
          p_respuesta?: Json
          p_resultado?: Database["public"]["Enums"]["resultado_verificacion"]
        }
        Returns: string
      }
      anotar_verificacion_en_porteria: {
        Args: {
          p_invitado_id: string
          p_numero_visto: string
          p_observaciones?: string
        }
        Returns: boolean
      }
      anular_pago_de_cuota: {
        Args: { p_cuota_id: string; p_unidad_id: string }
        Returns: undefined
      }
      aprobar_documento_a_mano: {
        Args: { p_invitado_id: string; p_observaciones?: string }
        Returns: boolean
      }
      apuntar_dispositivo_voip: {
        Args: { p_entorno?: string; p_token: string }
        Returns: undefined
      }
      archivar_canal: {
        Args: { p_archivar: boolean; p_conversacion_id: string }
        Returns: boolean
      }
      archivo_vedado_a_porteria: {
        Args: { p_nombre: string }
        Returns: boolean
      }
      asignar_propietario: {
        Args: { p_correo: string; p_nombre: string; p_unidad_id: string }
        Returns: {
          asignado: boolean
          edificio: string
          unidad: string
        }[]
      }
      atender_sos: {
        Args: { p_alarma_id: string; p_que_paso: string; p_que_vio: string }
        Returns: string
      }
      audiencia_alcanza: {
        Args: {
          p_condominio_id: string
          p_para_huespedes: boolean
          p_para_propietarios: boolean
          p_para_residentes: boolean
        }
        Returns: boolean
      }
      autorizacion_renta_corta: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      avisar_al_huesped_del_paquete: {
        Args: {
          p_excepto: string
          p_huesped_id: string
          p_mensaje: string
          p_paquete_id: string
          p_tipo: Database["public"]["Enums"]["motivo_notificacion"]
          p_titulo: string
          p_unidad_id: string
        }
        Returns: undefined
      }
      avisar_app_actualizada: {
        Args: { p_novedad?: string; p_numero: number }
        Returns: number
      }
      avisar_de_la_publicacion: {
        Args: { p_publicacion_id: string }
        Returns: number
      }
      avisar_ingreso_aprobado: {
        Args: { p_visita_id: string }
        Returns: number
      }
      avisar_preregistros_incompletos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      avisar_publicaciones_programadas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      avisar_servicios_de_vivienda: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      avisos_de_cada_uno: {
        Args: Record<PropertyKey, never>
        Returns: {
          configurable: boolean
          motivo: Database["public"]["Enums"]["motivo_notificacion"]
          por_app: boolean
          por_correo: boolean
          por_push: boolean
          por_whatsapp: boolean
        }[]
      }
      buscar_estancia_por_codigo: {
        Args: { p_codigo: string }
        Returns: {
          estado: Database["public"]["Enums"]["estado_visita"]
          fecha_desde: string
          fecha_hasta: string
          la_ve: boolean
          unidad: string
          visita_id: string
        }[]
      }
      buscar_placa: {
        Args: { p_condominio_id: string; p_placa: string }
        Returns: {
          detalle: string
          placa: string
          procedencia: string
          tipo: string
          torre_numero: number
          unidad_codigo: string
          vigente: boolean
        }[]
      }
      calendario_de_unidad: {
        Args: { p_unidad_id: string }
        Returns: {
          condominio_id: string
          error: string
          sincronizado_en: string
          url: string
        }[]
      }
      calendarios_de_unidad: {
        Args: { p_unidad_id: string }
        Returns: {
          condominio_id: string
          error: string
          plataforma: Database["public"]["Enums"]["plataforma_reserva"]
          sincronizado_en: string
          url: string
        }[]
      }
      calendarios_por_sincronizar: {
        Args: Record<PropertyKey, never>
        Returns: {
          ultima_vez: string
          unidad_id: string
        }[]
      }
      cambiar_fechas_de_estancia: {
        Args: { p_desde: string; p_hasta: string; p_visita_id: string }
        Returns: undefined
      }
      cambiar_importe_de_cuota: {
        Args: {
          p_cuota_id: string
          p_mensual: number
          p_unidad_id: string
          p_variables?: number[]
        }
        Returns: undefined
      }
      cambiar_permisos_de_trabajador: {
        Args: {
          p_id: string
          p_puede_contestar_citofono: boolean
          p_puede_crear_visitas: boolean
        }
        Returns: undefined
      }
      cambiar_placa: {
        Args: { p_placa: string; p_vehiculo_id: string }
        Returns: undefined
      }
      cambiar_privilegios_de_persona: {
        Args: {
          p_membresia_id: string
          p_registra_visitas: boolean
          p_reserva_zonas: boolean
        }
        Returns: undefined
      }
      canales_del_condominio: {
        Args: { p_condominio_id: string }
        Returns: {
          archivado: boolean
          id: string
          nombre: string
          personas: number
          roles_condominio: Database["public"]["Enums"]["rol_condominio"][]
          roles_unidad: Database["public"]["Enums"]["rol_unidad"][]
        }[]
      }
      cancelar_reservas_vencidas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      cancelar_suscripcion_renta_corta: {
        Args: { p_unidad_id: string }
        Returns: {
          inmediata: boolean
          termina_en: string
        }[]
      }
      cerrar_precheckin: { Args: { p_token: string }; Returns: string }
      cerrar_sesiones_de: { Args: { p_usuario_id: string }; Returns: number }
      clave_puerta_de_mi_estancia: {
        Args: { p_unidad_id: string }
        Returns: string
      }
      clave_puerta_estancia: { Args: { p_visita_id: string }; Returns: string }
      codigo_de_etiqueta: { Args: { p_etiqueta: string }; Returns: string }
      colgar_llamada: { Args: { p_llamada_id: string }; Returns: undefined }
      columnas_sin_descripcion: {
        Args: Record<PropertyKey, never>
        Returns: {
          columna: string
          tabla: string
        }[]
      }
      comite_por_unidad: {
        Args: { p_condominio_id: string }
        Returns: {
          en_comite: boolean
          tiene_cuenta: boolean
          unidad_id: string
        }[]
      }
      comprar_paquete_de_reportes: {
        Args: {
          p_referencia?: string
          p_tipo: Database["public"]["Enums"]["tipo_reporte_legal"]
          p_unidad_id: string
        }
        Returns: string
      }
      comprar_paquete_verificaciones: {
        Args: { p_cantidad: number; p_referencia?: string; p_unidad_id: string }
        Returns: string
      }
      comprobantes_en_zonas: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      con_quien_hablo: {
        Args: Record<PropertyKey, never>
        Returns: {
          conversacion_id: string
          nombre: string
        }[]
      }
      condominio_de_unidad: { Args: { p_unidad_id: string }; Returns: string }
      confirmar_aviso_recibido: {
        Args: { p_notificacion_id: string }
        Returns: boolean
      }
      confirmar_cuantos_vienen: {
        Args: { p_cuantos: number; p_token: string }
        Returns: number
      }
      consultar_invitacion: {
        Args: { p_token: string }
        Returns: {
          condominio: string
          correo: string
          expira_en: string
          nombre: string
          rol: string
          unidad: string
          vigente: boolean
          vigente_desde: string
          vigente_hasta: string
        }[]
      }
      consultar_precheckin: {
        Args: { p_token: string }
        Returns: {
          anfitrion: string
          completado: boolean
          condominio: string
          fecha_desde: string
          fecha_hasta: string
          huespedes_previstos: number
          max_huespedes: number
          max_huespedes_edificio: number
          menores_previstos: number
          personas_ya: number
          unidad: string
          vigente: boolean
          visita_id: string
        }[]
      }
      consultar_precheckin_acompanante: {
        Args: { p_token: string }
        Returns: {
          apellidos: string
          cerrado: boolean
          ciudad_procedencia: string
          ciudad_residencia: string
          codigo_pais: string
          condominio: string
          correo: string
          documento: string
          es_menor: boolean
          fecha_desde: string
          fecha_hasta: string
          fecha_nacimiento: string
          invitado_id: string
          nacionalidad: string
          nombre: string
          telefono: string
          terminos_aceptados: boolean
          tipo_documento: string
          titular: string
          unidad: string
        }[]
      }
      consumo_verificaciones: {
        Args: { p_unidad_id: string }
        Returns: {
          incluidas: number
          suplementarias: number
          suplementarias_usadas: number
          suscritas_usadas: number
          vencimiento_suplementarias: string
        }[]
      }
      consumo_verificaciones_de: {
        Args: { p_unidad_id: string }
        Returns: {
          incluidas: number
          suplementarias: number
          suplementarias_usadas: number
          suscritas_usadas: number
          vencimiento_suplementarias: string
        }[]
      }
      contacto_de_la_administracion: {
        Args: { p_condominio_id: string }
        Returns: {
          codigo_pais: string
          email: string
          nombre: string
          telefono: string
        }[]
      }
      contacto_de_soporte: {
        Args: Record<PropertyKey, never>
        Returns: {
          correo: string
          whatsapp: string
        }[]
      }
      contactos_de_la_vivienda: {
        Args: { p_unidad_id: string }
        Returns: {
          alterno_codigo: string
          alterno_correo: string
          alterno_telefono: string
          chat: boolean
          codigo_pais: string
          emergencia_codigo: string
          emergencia_nombre: string
          emergencia_telefono: string
          es_admin_primario: boolean
          es_anfitrion_primario: boolean
          es_residente: boolean
          membresia_id: string
          nombre: string
          recibe_llamadas_app: boolean
          rol: string
          telefono: string
          usuario_id: string
          whatsapp: boolean
        }[]
      }
      contactos_de_unidad: {
        Args: { p_unidad_id: string }
        Returns: {
          administrador_nombre: string
          administrador_telefono: string
          anfitrion_nombre: string
          anfitrion_telefono: string
          propietario_nombre: string
          propietario_telefono: string
        }[]
      }
      contestar_llamada: { Args: { p_llamada_id: string }; Returns: undefined }
      correo_de_acceso_de_trabajador: {
        Args: { p_trabajador_id: string }
        Returns: undefined
      }
      crear_cuota_del_mes: {
        Args: { p_condominio_id: string; p_periodo?: string }
        Returns: string
      }
      crear_cuotas_del_mes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      crear_invitacion: {
        Args: {
          p_ambito: Database["public"]["Enums"]["ambito_invitacion"]
          p_codigo_pais?: string
          p_condominio_id: string
          p_contacto_codigo?: string
          p_contacto_nombre?: string
          p_contacto_telefono?: string
          p_correo: string
          p_documento?: string
          p_nombre: string
          p_permisos?: Json
          p_porteria_id?: string
          p_rol_condominio?: Database["public"]["Enums"]["rol_condominio"]
          p_rol_unidad?: Database["public"]["Enums"]["rol_unidad"]
          p_telefono?: string
          p_unidad_id?: string
          p_vigente_desde?: string
          p_vigente_hasta?: string
        }
        Returns: {
          invitacion_id: string
          token: string
        }[]
      }
      credenciales_alojamiento: {
        Args: { p_unidad_id: string }
        Returns: {
          puerta_password: string
          wifi_password: string
        }[]
      }
      cuadro_honor: {
        Args: { p_condominio_id: string }
        Returns: {
          codigo: string
          insignias: number
          insignias_detalle: Json
          periodos_al_dia: number
          periodos_totales: number
          responsable: string
          responsable_usuario_id: string
          torre_numero: number
          unidad_id: string
        }[]
      }
      cuadro_honor_cuenta_mes_en_curso: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      cuenta_de_reportes: {
        Args: {
          p_simulado: boolean
          p_tipo: Database["public"]["Enums"]["tipo_reporte_legal"]
          p_unidad_id: string
        }
        Returns: {
          extras: number
          extras_usados: number
          incluidos: number
          usados: number
        }[]
      }
      cuenta_por_correo: { Args: { p_correo: string }; Returns: string }
      cupo_de_reporte: {
        Args: {
          p_invitados: string[]
          p_simulado: boolean
          p_tipo: Database["public"]["Enums"]["tipo_reporte_legal"]
          p_visita_id: string
        }
        Returns: {
          extras: number
          extras_usados: number
          incluidos: number
          por_usar: number
          usados: number
        }[]
      }
      dar_acceso_a_la_app: {
        Args: { p_correo: string; p_membresia_id: string }
        Returns: {
          invitacion_id: string
          token: string
        }[]
      }
      dar_de_baja_trabajador_de_la_vivienda: {
        Args: { p_id: string }
        Returns: undefined
      }
      dar_renta_corta_al_inquilino: {
        Args: { p_dar: boolean; p_membresia_id: string }
        Returns: undefined
      }
      datos_para_el_sire: {
        Args: { p_visita_id: string }
        Returns: {
          apellidos: string
          check_in: string
          check_out: string
          direccion_en_colombia: string
          documento: string
          fecha_nacimiento: string
          invitado_id: string
          nacionalidad: string
          nombres: string
          pais_del_alojamiento: string
          tipo_documento: string
        }[]
      }
      datos_para_foto_de_porteria: {
        Args: { p_invitado_id: string }
        Returns: {
          condominio: string
          guardia: string
          visita_id: string
          zona_horaria: string
        }[]
      }
      datos_para_la_tra: {
        Args: { p_visita_id: string }
        Returns: {
          apellidos: string
          check_in: string
          check_out: string
          ciudad_procedencia: string
          ciudad_residencia: string
          costo: number
          documento: string
          es_titular: boolean
          invitado_id: string
          motivo: string
          nombre_establecimiento: string
          nombres: string
          numero_habitacion: string
          rnt: string
          tiene_token: boolean
          tipo_acomodacion: string
          tipo_documento: string
        }[]
      }
      datos_para_registrarse: {
        Args: { p_token: string }
        Returns: {
          apellido: string
          codigo_pais: string
          correo: string
          documento: string
          nombre: string
          telefono: string
          tipo_documento: string
        }[]
      }
      datos_reporte_areas_comunes: {
        Args: { p_condominio_id: string; p_desde?: string; p_hasta?: string }
        Returns: {
          estado: string
          fecha: string
          horario: string
          participantes: number
          resuelta_por: string
          unidad: string
          zona: string
        }[]
      }
      datos_reporte_correspondencia: {
        Args: { p_condominio_id: string; p_desde?: string; p_hasta?: string }
        Returns: {
          categoria: string
          destinatario: string
          empresa: string
          entregada: string
          entregada_a: string
          estado: string
          registrada: string
          unidad: string
        }[]
      }
      datos_reporte_visitantes: {
        Args: { p_condominio_id: string; p_desde?: string; p_hasta?: string }
        Returns: {
          documento: string
          fecha: string
          ingreso: string
          placas: string
          registro: string
          salida: string
          tipo: string
          unidad: string
          visitante: string
        }[]
      }
      de_donde_son_mis_avisos: {
        Args: { p_ids: string[] }
        Returns: {
          de_la_administracion: boolean
          de_la_porteria: boolean
          notificacion_id: string
          unidad_id: string
        }[]
      }
      declarar_incapacidad_acompanante: {
        Args: {
          p_invitado_id: string
          p_motivo: string
          p_nombre_declarante: string
          p_token: string
        }
        Returns: undefined
      }
      declararse_residente: {
        Args: { p_unidad_id: string; p_valor: boolean }
        Returns: undefined
      }
      dejar_resultados_en_borrador: {
        Args: { p_publicacion_id: string }
        Returns: undefined
      }
      designar_primario: {
        Args: { p_cual: string; p_membresia_id: string }
        Returns: undefined
      }
      detalle_cuotas: {
        Args: { p_condominio_id: string; p_periodo?: string }
        Returns: {
          codigo: string
          pagado: boolean
          responsable: string
          torre: number
          unidad_id: string
        }[]
      }
      detalle_de_prorroga: {
        Args: { p_id: string }
        Returns: {
          estado: Database["public"]["Enums"]["estado_prorroga"]
          guardia: string
          hasta: string
          hasta_fecha: string
          hasta_hora: string
          id: string
          motivo: string
          pedida_en: string
          pedida_fecha: string
          pedida_hora: string
        }[]
      }
      detalle_votacion: {
        Args: { p_publicacion_id: string }
        Returns: {
          emitido_en: string
          opcion: string
          unidad: string
          votante: string
        }[]
      }
      dias_de_recordatorio_sensatos: {
        Args: { p_dias: number[] }
        Returns: boolean
      }
      dias_para_dar_reconocimiento: {
        Args: { p_condominio_id: string }
        Returns: number
      }
      documentos_del_edificio: {
        Args: { p_condominio_id: string }
        Returns: {
          activo: boolean
          created_at: string
          dos_caras: boolean
          etiqueta: string
          largo_maximo: number
          largo_minimo: number
          orden: number
          pais: string
          para_adultos: boolean
          para_menores: boolean
          pide_fecha_expedicion: boolean
          solo_cifras: boolean
          tipo: Database["public"]["Enums"]["tipo_documento"]
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "documento_del_pais"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      documentos_del_enlace: {
        Args: { p_token: string }
        Returns: {
          activo: boolean
          created_at: string
          dos_caras: boolean
          etiqueta: string
          largo_maximo: number
          largo_minimo: number
          orden: number
          pais: string
          para_adultos: boolean
          para_menores: boolean
          pide_fecha_expedicion: boolean
          solo_cifras: boolean
          tipo: Database["public"]["Enums"]["tipo_documento"]
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "documento_del_pais"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      documentos_del_pais: {
        Args: { p_pais: string }
        Returns: {
          activo: boolean
          created_at: string
          dos_caras: boolean
          etiqueta: string
          largo_maximo: number
          largo_minimo: number
          orden: number
          pais: string
          para_adultos: boolean
          para_menores: boolean
          pide_fecha_expedicion: boolean
          solo_cifras: boolean
          tipo: Database["public"]["Enums"]["tipo_documento"]
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "documento_del_pais"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      documentos_para_registrarse: {
        Args: Record<PropertyKey, never>
        Returns: {
          dos_caras: boolean
          etiqueta: string
          largo_maximo: number
          largo_minimo: number
          solo_cifras: boolean
          tipo: Database["public"]["Enums"]["tipo_documento"]
        }[]
      }
      edad_al_llegar: {
        Args: {
          p_invitado: Omit<
            Database["public"]["Tables"]["invitado"]["Row"],
            Database["public"]["Tables"]["invitado"]["ComputedFields"]
          >
        }
        Returns: number
      }
      el_edificio_tiene_porteria: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      electores_de_encuesta: {
        Args: { p_publicacion_id: string }
        Returns: {
          torre_id: string
          unidad_id: string
          usuario_id: string
        }[]
      }
      elegir_unidad_activa: {
        Args: { p_unidad_id: string }
        Returns: undefined
      }
      eliminar_mi_cuenta: { Args: { p_motivo?: string }; Returns: undefined }
      eliminar_viviendas: { Args: { p_unidades: string[] }; Returns: Json }
      encolar_verificacion: { Args: { p_invitado_id: string }; Returns: number }
      encolar_verificaciones_de_visita: {
        Args: { p_visita_id: string }
        Returns: number
      }
      encuestas_por_decidir: {
        Args: { p_condominio_id: string }
        Returns: {
          cerro_en: string
          id: string
          titulo: string
          votos: number
        }[]
      }
      enlace_nuevo_de_invitacion: {
        Args: { p_invitacion_id: string }
        Returns: string
      }
      enviar_aviso_de_prueba: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      enviar_recordatorios_precheckin: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      enviar_reportes_mensuales: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      equipo_del_edificio: {
        Args: { p_condominio_id: string }
        Returns: {
          codigo_pais: string
          correo: string
          de_turno: boolean
          horario: string
          membresia_id: string
          nombre: string
          permisos: Json
          recibe_chat: boolean
          recibe_llamadas: boolean
          rol: Database["public"]["Enums"]["rol_condominio"]
          telefono: string
          usuario_id: string
        }[]
      }
      error_de_documento: {
        Args: {
          p_maximo: number
          p_minimo: number
          p_numero: string
          p_solo_cifras: boolean
        }
        Returns: string
      }
      es_admin_condominio: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_administrador_de: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_administrador_principal: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_anfitrion_de_la_pqrs: {
        Args: {
          p_area: Database["public"]["Enums"]["area_reclamo"]
          p_creado_por: string
          p_destinatario: Database["public"]["Enums"]["destinatario_reclamo"]
          p_unidad_id: string
        }
        Returns: boolean
      }
      es_anfitrion_del_invitado: {
        Args: { p_invitado_id: string }
        Returns: boolean
      }
      es_coadministrador_de_edificio: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_del_canal: { Args: { p_conversacion_id: string }; Returns: boolean }
      es_dueno_plataforma: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      es_estancia_corta: {
        Args: { p_noches: number; p_unidad_id: string }
        Returns: boolean
      }
      es_guardia_activo: { Args: { p_condominio_id: string }; Returns: boolean }
      es_guardia_de_condominio: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_huesped_alojado: { Args: { p_unidad_id: string }; Returns: boolean }
      es_huesped_alojado_en_condominio: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_huesped_con_reserva: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      es_huesped_del_condominio: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_huesped_ingresado_del_condominio: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_miembro_condominio: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_miembro_unidad: { Args: { p_unidad_id: string }; Returns: boolean }
      es_parte_del_contrato: {
        Args: { p_membresia_id: string; p_unidad_id: string }
        Returns: boolean
      }
      es_personal_condominio: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_propietario_de: { Args: { p_unidad_id: string }; Returns: boolean }
      es_propietario_en_condominio: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_residente_del_condominio: {
        Args: { p_condominio_id: string; p_usuario_id: string }
        Returns: boolean
      }
      es_residente_en_condominio: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_residente_o_huesped: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      es_staff_plataforma: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      es_trabajador_con_app_en: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      es_vecino_del_condominio: {
        Args: { p_condominio_id: string; p_usuario_id: string }
        Returns: boolean
      }
      esta_en_la_llamada: { Args: { p_llamada_id: string }; Returns: boolean }
      estacionamientos_del_precheckin: {
        Args: { p_token: string }
        Returns: number
      }
      estado_de_cuotas: {
        Args: { p_cuota_id: string }
        Returns: {
          abonado: number
          codigo: string
          mensual: number
          responsable: string
          saldo: number
          total: number
          unidad_id: string
          variables: number[]
        }[]
      }
      estado_de_la_reserva: {
        Args: { p_token: string }
        Returns: {
          completado: boolean
          condominio: string
          dias_para_llegar: number
          estado: string
          unidad: string
        }[]
      }
      estado_de_trabajadores: {
        Args: { p_unidad_id: string }
        Returns: {
          estado: string
          id: string
          puede_contestar_citofono: boolean
          puede_crear_visitas: boolean
          visita_id: string
        }[]
      }
      estado_del_codigo_descuento: {
        Args: { p_codigo: string }
        Returns: {
          id: string
          motivo: string
          porcentaje: number
        }[]
      }
      estado_del_indice_de_votacion: {
        Args: { p_condominio_id: string }
        Returns: Json
      }
      estado_del_precheckin: {
        Args: { p_token: string }
        Returns: {
          hay_reglamento: boolean
          hora_llegada: string
          hora_salida: string
          reglamento_aceptado: boolean
        }[]
      }
      estancia_admite_visitas: {
        Args: { p_noches: number; p_unidad_id: string }
        Returns: boolean
      }
      estancia_aprobada: { Args: { p_visita_id: string }; Returns: boolean }
      estancia_cubre_fecha: {
        Args: { p_fecha: string; p_unidad_id: string }
        Returns: boolean
      }
      estancia_por_codigo: { Args: { p_codigo: string }; Returns: string }
      estancias_que_esperan_al_anfitrion: {
        Args: { p_visitas: string[] }
        Returns: string[]
      }
      exigir_tra_y_sire_en: {
        Args: { p_condominio_id: string }
        Returns: undefined
      }
      fechas_expedicion_del_precheckin: {
        Args: { p_token: string }
        Returns: {
          fecha: string
          invitado_id: string
        }[]
      }
      ficha_alojamiento: {
        Args: { p_unidad_id: string }
        Returns: {
          apto_ninos: boolean
          checkin_desde: string
          checkin_hasta: string
          descripcion: string
          estacionamientos: number
          max_huespedes: number
          num_habitaciones: number
          permite_mascotas: boolean
        }[]
      }
      formato_de_archivo: { Args: { p_sitio: string }; Returns: Json }
      fotos_de_mi_documento: {
        Args: { p_token: string }
        Returns: {
          direccion: string
          frente: boolean
          motivo: string
          reverso: boolean
        }[]
      }
      garita_que_acota_al_guardia: {
        Args: { p_condominio_id: string }
        Returns: string
      }
      gestiona_la_vivienda: { Args: { p_unidad_id: string }; Returns: boolean }
      gestiona_trabajadores_de: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      guardar_acompanante: {
        Args: {
          p_acompanante_id?: string
          p_apellidos?: string
          p_codigo_pais?: string
          p_correo?: string
          p_documento?: string
          p_es_menor?: boolean
          p_fecha_nacimiento?: string
          p_nombre: string
          p_parentesco?: Database["public"]["Enums"]["parentesco"]
          p_responsable_id?: string
          p_telefono?: string
          p_tipo_documento?: Database["public"]["Enums"]["tipo_documento"]
          p_token: string
        }
        Returns: string
      }
      guardar_alojamiento: {
        Args: {
          p_apto_ninos?: boolean
          p_checkin_24h?: boolean
          p_checkin_desde?: string
          p_checkin_hasta?: string
          p_descripcion?: string
          p_estacionamientos?: number
          p_estancia_maxima?: number
          p_estancia_minima?: number
          p_ical_url?: string
          p_instrucciones?: string
          p_max_huespedes?: number
          p_notas?: string
          p_num_habitaciones?: number
          p_ocultar_contacto?: boolean
          p_ocultar_numero?: boolean
          p_otras_plataformas?: string
          p_permite_mascotas?: boolean
          p_pms?: string
          p_publicado_airbnb?: boolean
          p_publicado_booking?: boolean
          p_puerta_password?: string
          p_rnt?: string
          p_tiene_antirruido?: boolean
          p_tiene_camara_exterior?: boolean
          p_tiene_detector_co?: boolean
          p_tiene_fuga_agua?: boolean
          p_tiene_fuga_gas?: boolean
          p_tiene_no_fumar?: boolean
          p_tiene_sensor?: boolean
          p_unidad_id: string
          p_visitas_de_huespedes?: string
          p_wifi_nombre?: string
          p_wifi_password?: string
        }
        Returns: undefined
      }
      guardar_aviso: {
        Args: {
          p_motivo: Database["public"]["Enums"]["motivo_notificacion"]
          p_por_app: boolean
          p_por_correo: boolean
          p_por_push?: boolean
          p_por_whatsapp: boolean
        }
        Returns: boolean
      }
      guardar_canal: {
        Args: {
          p_condominio_id: string
          p_conversacion_id?: string
          p_nombre: string
          p_roles_condominio?: Database["public"]["Enums"]["rol_condominio"][]
          p_roles_unidad?: Database["public"]["Enums"]["rol_unidad"][]
        }
        Returns: string
      }
      guardar_clave_puerta_estancia: {
        Args: { p_clave: string; p_visita_id: string }
        Returns: undefined
      }
      guardar_comprobantes_en_zonas: {
        Args: { p_condominio_id: string; p_permitir: boolean }
        Returns: undefined
      }
      guardar_configuracion_cuotas: {
        Args: {
          p_automatica?: boolean
          p_condominio_id: string
          p_dia_vencimiento?: number
          p_moneda?: string
          p_monto?: number
        }
        Returns: undefined
      }
      guardar_cuadro_honor_mes_en_curso: {
        Args: { p_condominio_id: string; p_cuenta: boolean }
        Returns: undefined
      }
      guardar_cuota_de_unidad: {
        Args: { p_monto?: number; p_unidad_id: string }
        Returns: undefined
      }
      guardar_direccion_y_motivo_acompanante: {
        Args: {
          p_direccion?: string
          p_motivo?: Database["public"]["Enums"]["motivo_estancia"]
          p_token: string
        }
        Returns: undefined
      }
      guardar_estacionamientos_huesped: {
        Args: { p_cantidad: number; p_unidad_id: string }
        Returns: undefined
      }
      guardar_estancia_maxima: {
        Args: { p_noches: number; p_unidad_id: string }
        Returns: undefined
      }
      guardar_fecha_expedicion: {
        Args: { p_fecha: string; p_invitado_id?: string; p_token: string }
        Returns: string
      }
      guardar_fechas_de_zona: {
        Args: { p_fechas: Json; p_zona_id: string }
        Returns: number
      }
      guardar_horario_de_salida: {
        Args: {
          p_cualquier_hora: boolean
          p_hasta?: string
          p_unidad_id: string
        }
        Returns: undefined
      }
      guardar_horas_precheckin: {
        Args: { p_hora_llegada: string; p_hora_salida: string; p_token: string }
        Returns: undefined
      }
      guardar_mascota_precheckin: {
        Args: {
          p_nombre: string
          p_tipo: Database["public"]["Enums"]["tipo_mascota"]
          p_token: string
        }
        Returns: string
      }
      guardar_menor_acompanante: {
        Args: {
          p_apellidos?: string
          p_documento?: string
          p_fecha_nacimiento: string
          p_menor_id?: string
          p_nombre: string
          p_parentesco: Database["public"]["Enums"]["parentesco"]
          p_responsable_id: string
          p_tipo_documento?: Database["public"]["Enums"]["tipo_documento"]
          p_token: string
        }
        Returns: string
      }
      guardar_mi_ficha_acompanante: {
        Args: {
          p_apellidos?: string
          p_ciudad_procedencia?: string
          p_ciudad_residencia?: string
          p_codigo_pais?: string
          p_correo?: string
          p_documento?: string
          p_fecha_nacimiento?: string
          p_nacionalidad?: string
          p_nombre: string
          p_telefono?: string
          p_tipo_documento?: Database["public"]["Enums"]["tipo_documento"]
          p_token: string
        }
        Returns: string
      }
      guardar_precheckin: {
        Args: {
          p_apellidos?: string
          p_ciudad_procedencia?: string
          p_ciudad_residencia?: string
          p_codigo_pais?: string
          p_correo?: string
          p_costo?: number
          p_direccion?: string
          p_documento?: string
          p_fecha_nacimiento?: string
          p_moneda?: string
          p_motivo?: Database["public"]["Enums"]["motivo_estancia"]
          p_nacionalidad?: string
          p_nombre: string
          p_telefono?: string
          p_tipo_documento?: Database["public"]["Enums"]["tipo_documento"]
          p_token: string
        }
        Returns: string
      }
      guardar_recordatorios_precheckin: {
        Args: {
          p_al_anfitrion: boolean
          p_al_huesped: boolean
          p_dias: number[]
          p_unidad_id: string
        }
        Returns: undefined
      }
      guardar_reportes_mensuales: {
        Args: { p_activo: boolean; p_condominio_id: string; p_dia: number }
        Returns: undefined
      }
      guardar_token_tra: {
        Args: { p_token: string; p_unidad_id: string }
        Returns: undefined
      }
      guardar_turnos_guardia: {
        Args: { p_membresia_id: string; p_turnos: Json }
        Returns: number
      }
      guardar_vehiculo_precheckin: {
        Args: {
          p_color?: string
          p_marca?: string
          p_placa: string
          p_responsable_invitado_id: string
          p_tipo?: Database["public"]["Enums"]["tipo_vehiculo"]
          p_token: string
          p_vehiculo_id?: string
        }
        Returns: string
      }
      guardar_visibilidad_cuotas: {
        Args: {
          p_condominio_id: string
          p_visibilidad: Database["public"]["Enums"]["visibilidad_cuotas"]
        }
        Returns: undefined
      }
      guardia_aprueba_reservas: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      guardia_atiende_ahora: {
        Args: { p_condominio_id: string; p_usuario_id: string }
        Returns: boolean
      }
      guardia_con_chat: { Args: { p_condominio_id: string }; Returns: boolean }
      guardia_ve_unidad: { Args: { p_unidad_id: string }; Returns: boolean }
      guardias_de_turno: {
        Args: { p_condominio_id: string }
        Returns: {
          membresia_id: string
          usuario_id: string
        }[]
      }
      hay_inquilino_lider_activo: {
        Args: { p_salvo?: string; p_unidad_id: string }
        Returns: boolean
      }
      hay_votacion_abierta_por_indice: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      historial_de_la_estancia: {
        Args: { p_visita_id: string }
        Returns: {
          detalle: string
          momento: string
          tipo: string
          titulo: string
        }[]
      }
      historial_sos: {
        Args: { p_condominio_id?: string; p_limite?: number }
        Returns: {
          activada_en: string
          cerrada_en: string
          cerrada_por: string
          cierre: Database["public"]["Enums"]["cierre_sos"]
          es_mia: boolean
          id: string
          incidencia_id: string
          quien: string
          unidad: string
        }[]
      }
      hora_dentro_de: {
        Args: { p_fin: string; p_hora: string; p_inicio: string }
        Returns: boolean
      }
      hora_en_el_edificio: {
        Args: { p_condominio_id: string }
        Returns: string
      }
      horario_de_entrada: {
        Args: { p_unidad_id: string }
        Returns: {
          checkin_desde: string
          checkin_hasta: string
        }[]
      }
      horario_de_salida: {
        Args: { p_unidad_id: string }
        Returns: {
          checkout_hasta: string
        }[]
      }
      hoy_en_el_condominio: {
        Args: { p_condominio_id: string }
        Returns: string
      }
      hoy_en_el_edificio: { Args: { p_condominio_id: string }; Returns: string }
      hoy_en_el_pais: { Args: { p_pais: string }; Returns: string }
      hoy_en_la_plataforma: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      hoy_en_la_unidad: { Args: { p_unidad_id: string }; Returns: string }
      huesped_alojado_hasta: {
        Args: { p_fecha: string; p_unidad_id: string }
        Returns: string
      }
      huesped_destinatario: {
        Args: { p_documento: string; p_nombre: string; p_unidad_id: string }
        Returns: string
      }
      huesped_espera_el_checkin: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      huesped_puede_registrar_visitas: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      imputar_pagos_de_vivienda: {
        Args: { p_unidad_id: string }
        Returns: undefined
      }
      incapacidades_del_precheckin: {
        Args: { p_token: string }
        Returns: {
          declarado_en: string
          invitado_id: string
          motivo: string
        }[]
      }
      indice_de_votacion_del_edificio: {
        Args: { p_condominio_id: string }
        Returns: Json
      }
      invitar_primer_administrador: {
        Args: { p_condominio_id: string; p_correo: string; p_nombre: string }
        Returns: {
          invitacion_id: string
          token: string
        }[]
      }
      invitar_trabajador: {
        Args: { p_trabajador_id: string }
        Returns: {
          invitacion_id: string
          token: string
        }[]
      }
      la_estancia_termina: {
        Args: { p_dentro: number; p_visita_id: string }
        Returns: boolean
      }
      la_invitacion_tiene_cuenta: {
        Args: { p_token: string }
        Returns: boolean
      }
      le_suena_la_llamada:
        | {
            Args: {
              p_a_unidad_id: string
              p_condominio_id: string
              p_destino: Database["public"]["Enums"]["destino_intercom"]
              p_origen: Database["public"]["Enums"]["origen_intercom"]
              p_usuario_id: string
            }
            Returns: boolean
          }
        | {
            Args: {
              p_a_unidad_id: string
              p_condominio_id: string
              p_destino: Database["public"]["Enums"]["destino_intercom"]
              p_origen: Database["public"]["Enums"]["origen_intercom"]
              p_quien_llama: string
              p_usuario_id: string
            }
            Returns: boolean
          }
      legales_de_la_estancia: {
        Args: { p_token: string }
        Returns: {
          contenido: string
          id: string
          titulo: string
        }[]
      }
      limites_del_condominio: {
        Args: { p_unidad_id: string }
        Returns: {
          capacidad_maxima: number
          estancia_minima_noches: number
          permite_renta_corta: boolean
        }[]
      }
      lista_esta_conectada: {
        Args: { p_catalogo: Database["public"]["Enums"]["nombre_catalogo"] }
        Returns: boolean
      }
      llama_una_persona: { Args: Record<PropertyKey, never>; Returns: boolean }
      llamadas_sin_contestar: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      llamar_a_quien: {
        Args: {
          p_a_unidad_id?: string
          p_a_usuario_id?: string
          p_condominio_id?: string
          p_desde_unidad_id?: string
          p_destino: Database["public"]["Enums"]["destino_intercom"]
        }
        Returns: string
      }
      llamar_por_internet: {
        Args: {
          p_a_unidad_id?: string
          p_condominio_id?: string
          p_desde_unidad_id?: string
          p_destino: Database["public"]["Enums"]["destino_intercom"]
        }
        Returns: string
      }
      lo_que_trae_la_renta_corta: {
        Args: { p_unidad_id: string }
        Returns: {
          antecedentes_al_mes: number
          antecedentes_moneda: string
          antecedentes_paquete: number
          antecedentes_precio: number
          tra_y_sire_ilimitados: boolean
        }[]
      }
      marcar_pago_cuota: {
        Args: {
          p_cuota_id: string
          p_origen?: string
          p_pagado: boolean
          p_unidad_id: string
        }
        Returns: undefined
      }
      marcar_pagos_cuota: {
        Args: { p_codigos: string[]; p_cuota_id: string }
        Returns: {
          marcadas: number
          no_encontradas: string[]
        }[]
      }
      mascotas_del_precheckin: { Args: { p_token: string }; Returns: Json }
      mayoria_de_edad: { Args: { p_condominio_id: string }; Returns: number }
      medianoche_en_el_edificio: {
        Args: { p_condominio_id: string; p_dia: string }
        Returns: string
      }
      membresia_vive_ahi: {
        Args: {
          p_es_residente: boolean
          p_rol: Database["public"]["Enums"]["rol_unidad"]
        }
        Returns: boolean
      }
      menores_a_mi_cargo: {
        Args: { p_token: string }
        Returns: {
          apellidos: string
          documento_numero: string
          fecha_nacimiento: string
          id: string
          nombre: string
          parentesco: string
          tiene_autorizacion: boolean
          tiene_documento: boolean
          tipo_documento: string
        }[]
      }
      mensaje_a_viviendas: {
        Args: { p_texto: string; p_unidades: string[] }
        Returns: {
          codigo: string
          conversacion_id: string
          enviado: boolean
          motivo: string
          unidad_id: string
        }[]
      }
      mensajes_de_conversacion: {
        Args: { p_conversacion_id: string }
        Returns: {
          adjunto_nombre: string
          adjunto_path: string
          adjunto_tipo: string
          autor_id: string
          autor_nombre: string
          autor_unidad: string
          enviado_en: string
          id: string
          retirado_por: string
          texto: string
        }[]
      }
      mi_codigo_de_acceso: {
        Args: { p_unidad_id: string }
        Returns: {
          codigo: string
          condominio: string
          fecha_desde: string
          fecha_hasta: string
          unidad: string
        }[]
      }
      mi_estado_de_turno: {
        Args: { p_condominio_id: string }
        Returns: {
          en_turno: boolean
          por_prorroga: boolean
          segundos_restantes: number
          tiene_horario: boolean
        }[]
      }
      mi_estancia_es_corta: { Args: { p_unidad_id: string }; Returns: boolean }
      mi_ficha_precheckin: {
        Args: { p_token: string }
        Returns: {
          apellidos: string
          ciudad_procedencia: string
          ciudad_residencia: string
          codigo_pais: string
          correo: string
          costo: number
          direccion: string
          documento: string
          fecha_nacimiento: string
          invitado_id: string
          moneda: string
          motivo: string
          nacionalidad: string
          nombre: string
          telefono: string
          terminos_aceptados: boolean
          tiene_documento: boolean
          tipo_documento: string
        }[]
      }
      mi_prorroga: {
        Args: { p_condominio_id: string }
        Returns: {
          estado: Database["public"]["Enums"]["estado_prorroga"]
          hasta: string
          hasta_hora: string
          id: string
          motivo: string
          segundos_restantes: number
        }[]
      }
      mi_suspension: {
        Args: Record<PropertyKey, never>
        Returns: {
          desde: string
          motivo: string
        }[]
      }
      mis_acompanantes: {
        Args: Record<PropertyKey, never>
        Returns: {
          apellidos: string
          es_menor: boolean
          id: string
          nombre: string
        }[]
      }
      mis_cupos_de_reporte: {
        Args: { p_unidad_id: string }
        Returns: {
          extras: number
          extras_usados: number
          incluidos: number
          moneda: string
          paquete: number
          precio: number
          tipo: Database["public"]["Enums"]["tipo_reporte_legal"]
          usados: number
        }[]
      }
      mis_datos_para_precheckin: {
        Args: Record<PropertyKey, never>
        Returns: {
          apellidos: string
          ciudad_procedencia: string
          ciudad_residencia: string
          codigo_pais: string
          correo: string
          direccion: string
          documento: string
          fecha_nacimiento: string
          nombre: string
          telefono: string
          tipo_documento: string
        }[]
      }
      mis_invitaciones_de_huesped: {
        Args: Record<PropertyKey, never>
        Returns: {
          anfitrion: string
          codigo_reserva: string
          edificio: string
          entrada: string
          hora_llegada: string
          hora_salida: string
          huespedes: number
          invitacion_id: string
          salida: string
          torre: number
          unidad: string
          vehiculos: number
        }[]
      }
      mis_invitaciones_de_la_vivienda: {
        Args: Record<PropertyKey, never>
        Returns: {
          condominio: string
          id: string
          invitada_por: string
          rol: string
          torre: number
          unidad: string
        }[]
      }
      mis_invitaciones_de_trabajador: {
        Args: Record<PropertyKey, never>
        Returns: {
          condominio: string
          id: string
          invitada_por: string
          torre: number
          unidad: string
        }[]
      }
      mis_invitaciones_del_edificio: {
        Args: Record<PropertyKey, never>
        Returns: {
          condominio: string
          expira_en: string
          id: string
          invitada_por: string
          rol: string
        }[]
      }
      mis_invitaciones_pendientes: {
        Args: Record<PropertyKey, never>
        Returns: {
          aceptada: boolean
          edificio: string
          espacios: Json
          invitacion_id: string
          invitada_por: string
          terminos: string
          torre: number
          unidad: string
        }[]
      }
      mis_permisos_de_coadministrador: {
        Args: { p_condominio_id: string }
        Returns: {
          accion: Database["public"]["Enums"]["accion_de_rol"]
          permitido: boolean
        }[]
      }
      mis_permisos_en_la_vivienda: {
        Args: { p_unidad_id: string }
        Returns: {
          accion: Database["public"]["Enums"]["accion_de_rol"]
          permitido: boolean
        }[]
      }
      mis_viviendas_de_trabajador: {
        Args: Record<PropertyKey, never>
        Returns: {
          codigo: string
          condominio: string
          condominio_id: string
          puede_contestar_citofono: boolean
          puede_crear_visitas: boolean
          torre_numero: number
          trabajador_id: string
          unidad_id: string
        }[]
      }
      mis_votos: {
        Args: { p_publicacion_id: string }
        Returns: {
          codigo: string
          opcion_id: string
          unidad_id: string
        }[]
      }
      moneda_del_condominio: {
        Args: { p_condominio_id: string }
        Returns: string
      }
      moneda_en_uso: { Args: { p_codigo: string }; Returns: string }
      motivo_parametro_invalido: {
        Args: {
          p_maximo: number
          p_minimo: number
          p_tipo: Database["public"]["Enums"]["tipo_parametro"]
          p_valor: string
        }
        Returns: string
      }
      nombres_de_correspondencia: {
        Args: { p_ids: string[] }
        Returns: {
          correspondencia_id: string
          notificada_por: string
          recibida_por: string
          registrada_por: string
        }[]
      }
      nombres_de_guardias_de_turno: {
        Args: { p_condominio_id: string }
        Returns: {
          nombre: string
        }[]
      }
      nombres_de_mi_estancia: {
        Args: { p_unidad_id: string }
        Returns: string[]
      }
      notificar_a_quien_vive: {
        Args: {
          p_entidad_id?: string
          p_entidad_tipo?: string
          p_mensaje: string
          p_tipo: Database["public"]["Enums"]["motivo_notificacion"]
          p_titulo: string
          p_unidad_id: string
        }
        Returns: undefined
      }
      notificar_anfitrion: {
        Args: {
          p_entidad_id?: string
          p_entidad_tipo?: string
          p_mensaje: string
          p_tipo: Database["public"]["Enums"]["motivo_notificacion"]
          p_titulo: string
          p_unidad_id: string
        }
        Returns: undefined
      }
      notificar_correspondencia_por_otro_medio: {
        Args: { p_id: string }
        Returns: undefined
      }
      notificar_unidad: {
        Args: {
          p_entidad_id?: string
          p_entidad_tipo?: string
          p_excepto?: string
          p_mensaje: string
          p_solo_residentes?: boolean
          p_tipo: Database["public"]["Enums"]["motivo_notificacion"]
          p_titulo: string
          p_unidad_id: string
        }
        Returns: undefined
      }
      ocupacion_zona: {
        Args: { p_desde: string; p_hasta: string; p_zona_id: string }
        Returns: {
          fecha: string
          hora_fin: string
          hora_inicio: string
          numero_recurso: number
          propia: boolean
        }[]
      }
      oficina_recibe_chat: {
        Args: {
          p_membresia: Omit<
            Database["public"]["Tables"]["membresia_condominio"]["Row"],
            Database["public"]["Tables"]["membresia_condominio"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      pago_simulado: { Args: Record<PropertyKey, never>; Returns: boolean }
      palabras_sin_tildes: { Args: { p_texto: string }; Returns: string[] }
      panel_administraciones_pendientes: {
        Args: Record<PropertyKey, never>
        Returns: {
          condominio_id: string
          correo: string
          enviada_en: string
          expira_en: string
          nombre: string
        }[]
      }
      panel_agregar_moneda: {
        Args: { p_codigo: string; p_decimales: number; p_nombre: string }
        Returns: undefined
      }
      panel_agregar_opcion: {
        Args: {
          p_catalogo: Database["public"]["Enums"]["nombre_catalogo"]
          p_codigo?: string
          p_etiqueta: string
          p_pais?: string
        }
        Returns: string
      }
      panel_bitacora: {
        Args: { p_limite?: number }
        Returns: {
          accion: string
          actor: string
          condominio: string
          creado_en: string
          detalle: Json
          id: string
        }[]
      }
      panel_buscar_cuenta: {
        Args: { p_correo: string }
        Returns: {
          nombre: string
          usuario_id: string
          ya_es_staff: boolean
        }[]
      }
      panel_buscar_usuarios: {
        Args: { p_texto: string }
        Returns: {
          bloqueada: boolean
          correo: string
          correo_confirmado: boolean
          creada_en: string
          edificios: Json
          nombre: string
          rol_plataforma: string
          ultimo_ingreso: string
          usuario_id: string
        }[]
      }
      panel_cambiar_pais: {
        Args: { p_cambios: Json; p_codigo: string }
        Returns: undefined
      }
      panel_cambiar_parametro: {
        Args: { p_clave: string; p_valor: string }
        Returns: string
      }
      panel_cambiar_permiso_de_rol: {
        Args: {
          p_accion: Database["public"]["Enums"]["accion_de_rol"]
          p_condominio_id: string
          p_permitido: boolean
          p_rol: Database["public"]["Enums"]["rol_con_permisos"]
        }
        Returns: undefined
      }
      panel_cambiar_precio: {
        Args: {
          p_moneda: string
          p_monto: number
          p_pais: string
          p_plan: string
        }
        Returns: undefined
      }
      panel_condominios: {
        Args: Record<PropertyKey, never>
        Returns: {
          administradores: number
          ciudad: string
          creado_en: string
          direccion: string
          guardias: number
          id: string
          moneda: string
          nombre: string
          pais: string
          personas: number
          reclamos_abiertos: number
          torres: number
          viviendas: number
        }[]
      }
      panel_crear_condominio: {
        Args: {
          p_ciudad?: string
          p_correo_admin?: string
          p_direccion: string
          p_moneda?: string
          p_nombre: string
          p_nombre_admin?: string
          p_pais: string
        }
        Returns: {
          condominio_id: string
          invitacion_id: string
          token: string
        }[]
      }
      panel_dar_rol_plataforma: {
        Args: {
          p_nota?: string
          p_rol: Database["public"]["Enums"]["rol_plataforma"]
          p_usuario_id: string
        }
        Returns: undefined
      }
      panel_documentos_legales: {
        Args: Record<PropertyKey, never>
        Returns: {
          actualizado_en: string
          contenido: string
          tipo: string
          titulo: string
          version: number
        }[]
      }
      panel_errores_de_la_app: {
        Args: {
          p_dias?: number
          p_tipo?: Database["public"]["Enums"]["tipo_error_de_la_app"]
        }
        Returns: {
          cuentas: number
          donde: string
          plataformas: string[]
          ultima_vez: string
          ultimo_mensaje: string
          veces: number
          versiones: string[]
        }[]
      }
      panel_errores_de_un_sitio: {
        Args: {
          p_dias?: number
          p_donde: string
          p_tipo?: Database["public"]["Enums"]["tipo_error_de_la_app"]
        }
        Returns: {
          creado_en: string
          detalle: string
          mensaje: string
          plataforma: string
          version: string
        }[]
      }
      panel_guardar_documento_del_pais: {
        Args: {
          p_cambios: Json
          p_pais: string
          p_tipo: Database["public"]["Enums"]["tipo_documento"]
        }
        Returns: undefined
      }
      panel_guardar_moneda: {
        Args: { p_cambios: Json; p_codigo: string }
        Returns: undefined
      }
      panel_guardar_opcion: {
        Args: { p_cambios: Json; p_id: string }
        Returns: undefined
      }
      panel_historial_parametro: {
        Args: { p_clave: string }
        Returns: {
          cambiado_en: string
          quien: string
          valor_anterior: string
          valor_nuevo: string
        }[]
      }
      panel_listar_usuarios: {
        Args: { p_pagina?: number; p_por_pagina?: number; p_texto?: string }
        Returns: {
          bloqueada: boolean
          correo: string
          correo_confirmado: boolean
          creada_en: string
          edificios: Json
          motivo_suspension: string
          nombre: string
          rol_plataforma: string
          total: number
          ultimo_ingreso: string
          usuario_id: string
        }[]
      }
      panel_listas: { Args: Record<PropertyKey, never>; Returns: Json }
      panel_monedas: {
        Args: Record<PropertyKey, never>
        Returns: {
          activa: boolean
          codigo: string
          decimales: number
          en_uso: string
          nombre: string
          orden: number
        }[]
      }
      panel_paises: {
        Args: Record<PropertyKey, never>
        Returns: {
          activo: boolean
          alta_de_edificio: boolean
          codigo: string
          documentos: Json
          edificios: number
          etiqueta_fiscal: string
          mayoria_de_edad: number
          moneda: string
          nombre: string
          policia: string
          prefijo: string
          reporta_sire: boolean
          zona_horaria: string
        }[]
      }
      panel_parametros: {
        Args: Record<PropertyKey, never>
        Returns: {
          actualizado_en: string
          categoria: string
          clave: string
          descripcion: string
          maximo: number
          minimo: number
          riesgo: string
          tipo: string
          unidad: string
          valor: string
          valor_por_defecto: string
          valores_permitidos: string[]
        }[]
      }
      panel_permisos_de_rol: {
        Args: { p_condominio_id?: string }
        Returns: {
          accion: Database["public"]["Enums"]["accion_de_rol"]
          es_excepcion: boolean
          general: boolean
          permitido: boolean
          rol: Database["public"]["Enums"]["rol_con_permisos"]
        }[]
      }
      panel_precios: {
        Args: Record<PropertyKey, never>
        Returns: {
          moneda: string
          monto: number
          pais: string
          periodicidad: string
          plan: string
          plan_nombre: string
          vigente_desde: string
        }[]
      }
      panel_publicar_documento_legal: {
        Args: { p_contenido: string; p_tipo: string; p_titulo: string }
        Returns: number
      }
      panel_quitar_rol_plataforma: {
        Args: { p_usuario_id: string }
        Returns: undefined
      }
      panel_reclamos_app: {
        Args: Record<PropertyKey, never>
        Returns: {
          autor: string
          categoria: Database["public"]["Enums"]["categoria_reclamo"]
          condominio: string
          correo_contacto: string
          creado_en: string
          descripcion: string
          estado: Database["public"]["Enums"]["estado_reclamo"]
          id: string
          medio_preferido: Database["public"]["Enums"]["medio_contacto"]
          modelo_dispositivo: string
          numero: string
          resolucion: string
          resuelto_en: string
          telefono_contacto: string
          tipo: Database["public"]["Enums"]["tipo_reclamo"]
          titulo: string
        }[]
      }
      panel_responder_reclamo: {
        Args: {
          p_estado: Database["public"]["Enums"]["estado_reclamo"]
          p_reclamo_id: string
          p_resolucion: string
        }
        Returns: undefined
      }
      panel_resumen: {
        Args: Record<PropertyKey, never>
        Returns: {
          condominios: number
          cuentas: number
          reclamos_app_abiertos: number
          viviendas: number
        }[]
      }
      panel_staff: {
        Args: Record<PropertyKey, never>
        Returns: {
          activo: boolean
          creado_en: string
          nombre: string
          nota: string
          rol: Database["public"]["Enums"]["rol_plataforma"]
          usuario_id: string
        }[]
      }
      paquetes_vigentes_de: {
        Args: { p_unidad_id: string }
        Returns: {
          cantidad: number
          comprado_en: string
          id: string
          usadas: number
          vence_en: string
        }[]
      }
      parametro: {
        Args: { p_clave: string; p_condominio_id?: string }
        Returns: string
      }
      parametro_booleano: {
        Args: { p_clave: string; p_condominio_id?: string }
        Returns: boolean
      }
      parametro_decimal: {
        Args: { p_clave: string; p_condominio_id?: string }
        Returns: number
      }
      parametro_entero: {
        Args: { p_clave: string; p_condominio_id?: string }
        Returns: number
      }
      parametro_lista: {
        Args: { p_clave: string; p_condominio_id?: string }
        Returns: Json
      }
      parametros_publicos: {
        Args: { p_condominio_id?: string }
        Returns: {
          clave: string
          tipo: Database["public"]["Enums"]["tipo_parametro"]
          unidad: string
          valor: string
        }[]
      }
      participacion_de_encuesta_por_torre: {
        Args: { p_publicacion_id: string }
        Returns: {
          electores: number
          torre: string
          torre_id: string
          votaron: number
        }[]
      }
      participacion_encuesta: {
        Args: { p_publicacion_id: string }
        Returns: {
          viviendas: number
          votaron: number
        }[]
      }
      pendientes_votacion: {
        Args: { p_publicacion_id: string }
        Returns: {
          propietario: string
          unidad: string
        }[]
      }
      permisos_de_los_roles_de_la_vivienda: {
        Args: { p_condominio_id: string }
        Returns: {
          accion: Database["public"]["Enums"]["accion_de_rol"]
          permitido: boolean
          rol: Database["public"]["Enums"]["rol_con_permisos"]
        }[]
      }
      permisos_de_trabajadores: {
        Args: { p_unidad_id: string }
        Returns: {
          id: string
          puede_contestar_citofono: boolean
          puede_crear_visitas: boolean
        }[]
      }
      permisos_de_unidad: {
        Args: { p_unidad_id: string }
        Returns: {
          condominio_id: string
          corta_checkin_desde: string | null
          corta_checkin_hasta: string | null
          corta_estancia_maxima: number | null
          corta_estancia_minima: number | null
          corta_hasta_noches: number | null
          corta_permite_cocheras: boolean | null
          corta_permite_mascotas: boolean | null
          corta_permite_ninos: boolean | null
          corta_permite_visitas: boolean | null
          created_at: string
          diferencia_estancia: boolean | null
          entrega_directa: boolean | null
          huespedes_temporales: boolean | null
          id: string
          larga_checkin_desde: string | null
          larga_checkin_hasta: string | null
          larga_estancia_maxima: number | null
          larga_estancia_minima: number | null
          larga_permite_cocheras: boolean | null
          larga_permite_mascotas: boolean | null
          larga_permite_ninos: boolean | null
          larga_permite_visitas: boolean | null
          unidad_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "permiso_vivienda"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      persona_del_enlace: {
        Args: { p_token: string }
        Returns: {
          es_titular: boolean
          invitado_id: string
          visita_id: string
        }[]
      }
      personal_de_porteria: {
        Args: { p_condominio_id: string }
        Returns: {
          ahora_local: string
          ajustes: Json
          cargo: string
          cargo_etiqueta: string
          de_turno: boolean
          membresia_id: string
          nombre: string
          tiene_horario: boolean
          turnos: Json
          usuario_id: string
        }[]
      }
      personal_permanente_de_la_vivienda: {
        Args: { p_unidad_id: string }
        Returns: {
          codigo_pais: string
          dias_trabajo: number[]
          documento_numero: string
          nombre: string
          profesion: string
          telefono: string
          tipo_documento: string
          visita_id: string
        }[]
      }
      placa_normalizada: { Args: { p_placa: string }; Returns: string }
      plataforma_por_direccion: {
        Args: { p_url: string }
        Returns: Database["public"]["Enums"]["plataforma_reserva"]
      }
      poner_en_comite: {
        Args: { p_en_comite: boolean; p_unidad_id: string }
        Returns: undefined
      }
      porcentaje_para_leer: { Args: { p: number }; Returns: string }
      porteria_puede_llamar: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      porteria_sin_otro_que_conteste: {
        Args: { p_condominio_id: string; p_quien_llama: string }
        Returns: boolean
      }
      porteria_sin_quien_conteste: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      precheckins_por_recordar: {
        Args: Record<PropertyKey, never>
        Returns: {
          condominio: string
          correo: string
          destinatario: string
          dias_antes: number
          fecha_desde: string
          nombre: string
          nombre_huesped: string
          visita_id: string
        }[]
      }
      precio_del_plan: {
        Args: {
          p_clave: Database["public"]["Enums"]["clave_plan"]
          p_condominio_id?: string
        }
        Returns: {
          moneda: string
          monto: number
          periodicidad: Database["public"]["Enums"]["periodicidad_plan"]
        }[]
      }
      preparar_para_alquilar: {
        Args: { p_unidad_id: string }
        Returns: undefined
      }
      primer_puesto_libre: {
        Args: {
          p_excluir?: string
          p_fecha: string
          p_hora_fin: string
          p_hora_inicio: string
          p_zona_id: string
        }
        Returns: number
      }
      profesional_fuera_de_turno: {
        Args: { p_unidad_id: string; p_usuario_id: string }
        Returns: boolean
      }
      publicar_resultados: {
        Args: { p_publicacion_id: string }
        Returns: undefined
      }
      publicar_terminos_condominio: {
        Args: { p_condominio_id: string; p_contenido: string; p_titulo: string }
        Returns: number
      }
      puede_coadmin: {
        Args: { p_clave: string; p_condominio_id: string }
        Returns: boolean
      }
      puede_configurar_alojamiento: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      puede_configurar_zona: { Args: { p_zona_id: string }; Returns: boolean }
      puede_escribir_en_conversacion: {
        Args: { p_conversacion_id: string }
        Returns: boolean
      }
      puede_invitar_a_unidad: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      puede_operar_unidad: { Args: { p_unidad_id: string }; Returns: boolean }
      puede_operar_unidad_de_su_garita: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      puede_ver_conversacion: {
        Args: { p_conversacion_id: string }
        Returns: boolean
      }
      puede_ver_conversacion_fila: {
        Args: {
          p_ambito: Database["public"]["Enums"]["ambito_grupo"]
          p_area: Database["public"]["Enums"]["area_conversacion"]
          p_condominio_id: string
          p_conversacion_id: string
          p_tipo: Database["public"]["Enums"]["tipo_conversacion"]
          p_unidad_id: string
        }
        Returns: boolean
      }
      puede_ver_perfil: { Args: { p_perfil_id: string }; Returns: boolean }
      puede_ver_publicacion: {
        Args: { p_publicacion_id: string }
        Returns: boolean
      }
      puede_ver_publicacion_fila:
        | {
            Args: {
              p_condominio_id: string
              p_para_huespedes: boolean
              p_para_porteria: boolean
              p_para_propietarios: boolean
              p_para_residentes: boolean
              p_publicada_desde: string
            }
            Returns: boolean
          }
        | {
            Args: {
              p_condominio_id: string
              p_para_huespedes: boolean
              p_para_propietarios: boolean
              p_para_residentes: boolean
              p_publicada_desde: string
            }
            Returns: boolean
          }
      puede_ver_recaudacion: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      puede_ver_reclamo: { Args: { p_reclamo_id: string }; Returns: boolean }
      puede_ver_reglamento: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      puede_ver_reserva: { Args: { p_reserva_id: string }; Returns: boolean }
      puede_ver_visita: { Args: { p_visita_id: string }; Returns: boolean }
      puede_ver_zona: { Args: { p_zona_id: string }; Returns: boolean }
      puedo_en_la_vivienda: {
        Args: {
          p_accion: Database["public"]["Enums"]["accion_de_rol"]
          p_unidad_id: string
        }
        Returns: boolean
      }
      puntualidad_de_cuotas: {
        Args: { p_condominio_id: string }
        Returns: {
          con_atraso: number
          en_fecha: number
          esperado: number
          moneda: string
          pagado_con_atraso: number
          pagado_en_fecha: number
          pendiente: number
          periodo: string
          sin_pagar: number
          vence_en: string
          viviendas: number
          ya_vencio: boolean
        }[]
      }
      qr_del_precheckin: { Args: { p_token: string }; Returns: string }
      quien_alcanza_la_publicacion: {
        Args: { p_publicacion_id: string }
        Returns: {
          usuario_id: string
        }[]
      }
      quien_esta_en_la_conversacion: {
        Args: { p_conversacion_id: string }
        Returns: {
          usuario_id: string
        }[]
      }
      quien_trae_este_enlace: {
        Args: { p_token: string }
        Returns: {
          invitado_id: string
          visita_id: string
        }[]
      }
      quienes_contestan_en_la_vivienda: {
        Args: { p_unidad_id: string }
        Returns: {
          nombre: string
          recibe_llamadas_app: boolean
          rol: string
          usuario_id: string
        }[]
      }
      quienes_reciben_la_llamada: {
        Args: { p_llamada_id: string }
        Returns: {
          usuario_id: string
        }[]
      }
      quiere_aviso: {
        Args: {
          p_canal: string
          p_motivo: Database["public"]["Enums"]["motivo_notificacion"]
          p_usuario_id: string
        }
        Returns: boolean
      }
      quiere_llamadas_app: { Args: { p_usuario_id: string }; Returns: boolean }
      quitar_acompanante: {
        Args: { p_acompanante_id: string; p_token: string }
        Returns: undefined
      }
      quitar_anfitrion_primario: {
        Args: { p_membresia_id: string }
        Returns: undefined
      }
      quitar_mascota_precheckin: {
        Args: { p_mascota_id: string; p_token: string }
        Returns: undefined
      }
      quitar_menor_acompanante: {
        Args: { p_menor_id: string; p_token: string }
        Returns: undefined
      }
      quitar_persona_de_estancia: {
        Args: { p_invitado_id: string }
        Returns: undefined
      }
      quitar_vehiculo_precheckin: {
        Args: { p_token: string; p_vehiculo_id: string }
        Returns: undefined
      }
      rechazar_invitacion: { Args: { p_token: string }; Returns: undefined }
      rechazar_llamada: { Args: { p_llamada_id: string }; Returns: undefined }
      rechazar_llamada_de: {
        Args: { p_llamada_id: string; p_usuario_id: string }
        Returns: boolean
      }
      reclamar_asignaciones: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      recoger_verificaciones_pendientes: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      recordatorio_dias_por_defecto: {
        Args: Record<PropertyKey, never>
        Returns: number[]
      }
      reemitir_acceso_huesped: {
        Args: { p_visita_id: string }
        Returns: string
      }
      registrar_abono_cuota: {
        Args: {
          p_cuota_id: string
          p_monto: number
          p_origen?: string
          p_unidad_id: string
        }
        Returns: undefined
      }
      registrar_abonos_masivos: {
        Args: { p_cuota_id: string; p_filas: Json }
        Returns: {
          codigo: string
          mensaje: string
          registrado: boolean
        }[]
      }
      registrar_menor: {
        Args: {
          p_codigo_pais?: string
          p_contacto_codigo?: string
          p_contacto_nombre?: string
          p_contacto_telefono?: string
          p_nombre: string
          p_telefono?: string
          p_unidad_id: string
        }
        Returns: string
      }
      registrar_pago_de_vivienda: {
        Args: {
          p_monto: number
          p_origen?: string
          p_pagado_en?: string
          p_referencia?: string
          p_unidad_id: string
        }
        Returns: {
          aplicado: number
          periodo: string
          saldo_a_favor: number
        }[]
      }
      reglamento_de_la_estancia: {
        Args: { p_token: string }
        Returns: {
          contenido: Json
          id: string
          titulo: string
          version: number
        }[]
      }
      reglas_de_estancia: {
        Args: { p_unidad_id: string }
        Returns: {
          checkin_desde: string
          checkin_hasta: string
          estancia_maxima: number
          estancia_minima: number
          permite_cocheras: boolean
          permite_mascotas: boolean
          permite_ninos: boolean
          permite_visitas: boolean
        }[]
      }
      reloj_del_edificio: {
        Args: { p_condominio_id?: string }
        Returns: {
          ahora_local: string
          ahora_ms: number
        }[]
      }
      renta_corta_dada_de_baja: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      renta_corta_en_marcha: { Args: { p_unidad_id: string }; Returns: boolean }
      reporta_tra_y_sire_de_la_unidad: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      reporta_tra_y_sire_en: {
        Args: { p_condominio_id: string }
        Returns: boolean
      }
      reporte_areas_comunes: {
        Args: { p_condominio_id: string; p_desde?: string; p_hasta?: string }
        Returns: {
          estado: string
          fecha: string
          horario: string
          participantes: number
          resuelta_por: string
          unidad: string
          zona: string
        }[]
      }
      reporte_correspondencia: {
        Args: { p_condominio_id: string; p_desde?: string; p_hasta?: string }
        Returns: {
          categoria: string
          destinatario: string
          empresa: string
          entregada: string
          entregada_a: string
          estado: string
          registrada: string
          unidad: string
        }[]
      }
      reporte_visitantes: {
        Args: { p_condominio_id: string; p_desde?: string; p_hasta?: string }
        Returns: {
          documento: string
          fecha: string
          ingreso: string
          placas: string
          registro: string
          salida: string
          tipo: string
          unidad: string
          visitante: string
        }[]
      }
      reportes_mensuales_por_enviar: {
        Args: Record<PropertyKey, never>
        Returns: {
          condominio: string
          condominio_id: string
          desde: string
          destinatarios: Json
          hasta: string
        }[]
      }
      reprogramar_tareas: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      requiere_revision_manual: {
        Args: { p_invitado_id: string }
        Returns: boolean
      }
      reserva_por_delante: {
        Args: {
          p_condominio: string
          p_estado: Database["public"]["Enums"]["estado_reserva"]
          p_fecha: string
        }
        Returns: boolean
      }
      reservas_por_cancelar: {
        Args: Record<PropertyKey, never>
        Returns: {
          motivo: string
          reserva_id: string
        }[]
      }
      resolver_prorroga: {
        Args: { p_acepta: boolean; p_id: string }
        Returns: undefined
      }
      resolver_revision_manual: {
        Args: { p_aprobar: boolean; p_invitado_id: string; p_nota?: string }
        Returns: undefined
      }
      resolver_verificacion: {
        Args: {
          p_invitado_id: string
          p_proveedor: string
          p_referencia: string
          p_respuesta: Json
          p_resultado: Database["public"]["Enums"]["resultado_verificacion"]
        }
        Returns: string
      }
      responder_espacio_de_mi_invitacion: {
        Args: { p_acepta: boolean; p_espacio_id: string }
        Returns: undefined
      }
      responder_mi_invitacion: {
        Args: { p_acepta: boolean; p_invitacion_id: string }
        Returns: undefined
      }
      responder_mi_invitacion_de_la_vivienda: {
        Args: { p_acepta: boolean; p_invitacion_id: string }
        Returns: undefined
      }
      responder_mi_invitacion_de_trabajador: {
        Args: { p_acepta: boolean; p_id: string }
        Returns: undefined
      }
      responder_mi_invitacion_del_edificio: {
        Args: { p_acepta: boolean; p_invitacion_id: string }
        Returns: undefined
      }
      resto_del_pago: { Args: { p_pago_id: string }; Returns: number }
      resultado_de_encuesta: {
        Args: { p_publicacion_id: string }
        Returns: Json
      }
      resultados_a_la_vista: {
        Args: { p_publicacion_id: string }
        Returns: boolean
      }
      resultados_publicacion: {
        Args: { p_publicacion_id: string }
        Returns: {
          etiqueta: string
          opcion_id: string
          votos: number
        }[]
      }
      resumen_cuotas: {
        Args: { p_condominio_id: string }
        Returns: {
          al_dia: number
          atrasados: number
          esperado: number
          moneda: string
          periodo: string
          recibido: number
          tiene_cuota: boolean
        }[]
      }
      resumen_de_mis_viviendas: {
        Args: Record<PropertyKey, never>
        Returns: {
          correspondencia_pendiente: number
          estancias_proximas: number
          huespedes_dentro: number
          unidad_id: string
          visitas_hoy: number
        }[]
      }
      retirar_incapacidad_acompanante: {
        Args: { p_invitado_id: string; p_token: string }
        Returns: undefined
      }
      retirar_mensaje: { Args: { p_mensaje_id: string }; Returns: boolean }
      rnt_vigente: { Args: { p_unidad_id: string }; Returns: boolean }
      rol_configurable_de_vivienda: {
        Args: { p_rol: Database["public"]["Enums"]["rol_unidad"] }
        Returns: Database["public"]["Enums"]["rol_con_permisos"]
      }
      rol_puede: {
        Args: {
          p_accion: Database["public"]["Enums"]["accion_de_rol"]
          p_condominio_id: string
          p_rol: Database["public"]["Enums"]["rol_con_permisos"]
        }
        Returns: boolean
      }
      saldo_a_favor_de_vivienda: {
        Args: { p_unidad_id: string }
        Returns: number
      }
      se_puede_llamar_por_la_app: {
        Args: {
          p_a_unidad_id?: string
          p_a_usuario_id?: string
          p_condominio_id: string
          p_desde_unidad_id?: string
          p_destino: Database["public"]["Enums"]["destino_intercom"]
        }
        Returns: boolean
      }
      sembrar_canales_del_condominio: {
        Args: { p_condominio_id: string; p_creada_por?: string }
        Returns: number
      }
      silenciar_conversacion: {
        Args: { p_conversacion_id: string; p_silenciar: boolean }
        Returns: boolean
      }
      sincronizar_calendarios_vencidos: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      sincronizar_pago_cuota: {
        Args: {
          p_cuota_id: string
          p_origen: Database["public"]["Enums"]["origen_pago"]
          p_unidad_id: string
        }
        Returns: undefined
      }
      solicitantes_de_reservas: {
        Args: { p_reservas: string[] }
        Returns: {
          reserva_id: string
          solicitante: string
        }[]
      }
      solicitar_prorroga: {
        Args: { p_condominio_id: string; p_hasta: string; p_motivo: string }
        Returns: string
      }
      solo_es_guardia: { Args: { p_condominio_id: string }; Returns: boolean }
      sos_activas: {
        Args: { p_condominio_id?: string }
        Returns: {
          activada_en: string
          id: string
          quien: string
          telefono: string
          torre: number
          unidad: string
        }[]
      }
      suscripcion_vigente: { Args: { p_unidad_id: string }; Returns: boolean }
      terminar_estancia: { Args: { p_visita_id: string }; Returns: undefined }
      terminar_estancias_vencidas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      terminar_mi_turno: { Args: { p_condominio_id: string }; Returns: string }
      tiene_token_tra: { Args: { p_unidad_id: string }; Returns: boolean }
      token_tra_de_visita: { Args: { p_visita_id: string }; Returns: string }
      tope_de_personas: {
        Args: { p_visita_id: string }
        Returns: {
          es_de_la_reserva: boolean
          tope: number
        }[]
      }
      total_de_la_cuota: {
        Args: { p_cuota_id: string; p_unidad_id: string }
        Returns: number
      }
      trabajador_registra_visitas: {
        Args: { p_unidad_id: string }
        Returns: boolean
      }
      trabajadores_de_la_vivienda: {
        Args: { p_unidad_id: string }
        Returns: {
          codigo_pais: string
          con_app: boolean
          correo_invitado: string
          id: string
          nombre: string
          oficio: string
          telefono: string
          tiene_cuenta: boolean
        }[]
      }
      trafico_de_porteria: {
        Args: { p_condominio_id: string; p_dia: string }
        Returns: {
          con_vehiculo: number
          es_huesped: boolean
          hora: number
          movimiento: string
          personas: number
        }[]
      }
      turno_cubre_ahora: {
        Args: { p_local: string; p_membresia_id: string }
        Returns: boolean
      }
      unidades_renta_corta: {
        Args: { p_como_personal?: boolean; p_condominio_id: string }
        Returns: {
          administrador: string
          administrador_tel: string
          anfitrion: string
          anfitrion_tel: string
          codigo: string
          estado: string
          permite_mascotas: boolean
          piso: number
          propietario: string
          propietario_tel: string
          tiene_antirruido: boolean
          tiene_camara_exterior: boolean
          tiene_detector_co: boolean
          tiene_fuga_agua: boolean
          tiene_fuga_gas: boolean
          tiene_no_fumar: boolean
          tiene_sensor: boolean
          torre_numero: number
          unidad_id: string
          verificada_en: string
          verificada_por_nombre: string
        }[]
      }
      usuario_actual: { Args: Record<PropertyKey, never>; Returns: string }
      validar_codigo_descuento: { Args: { p_codigo: string }; Returns: number }
      valor_configuracion: { Args: { p_clave: string }; Returns: string }
      ve_el_dia_a_dia: { Args: { p_unidad_id: string }; Returns: boolean }
      vehiculos_del_precheckin: {
        Args: { p_token: string }
        Returns: {
          color: string
          id: string
          marca: string
          placa: string
          responsable_invitado_id: string
          responsable_nombre: string
          tipo: string
        }[]
      }
      vencimiento_del_preregistro: {
        Args: { p_visita_id: string }
        Returns: string
      }
      verificar_antecedentes: {
        Args: {
          p_invitado_id: string
          p_proveedor?: string
          p_referencia?: string
          p_respuesta?: Json
          p_resultado?: Database["public"]["Enums"]["resultado_verificacion"]
        }
        Returns: string
      }
      verificar_documento_escaneado: {
        Args: {
          p_coincidio_por: Database["public"]["Enums"]["forma_de_verificacion"]
          p_invitado_id: string
        }
        Returns: boolean
      }
      verificar_equipamiento: {
        Args: { p_unidad_id: string; p_verificada?: boolean }
        Returns: string
      }
      verificar_perfil: {
        Args: { p_usuario_id: string; p_verificado?: boolean }
        Returns: boolean
      }
      visita_en_ventana_de_porteria: {
        Args: {
          p_condominio_id: string
          p_creada_en: string
          p_desde: string
          p_estado: Database["public"]["Enums"]["estado_visita"]
          p_hasta: string
          p_registrada_por: string
          p_tipo: Database["public"]["Enums"]["tipo_visita"]
        }
        Returns: boolean
      }
      visitas_de_amigos_en: {
        Args: { p_desde: string; p_hasta: string; p_unidad_id: string }
        Returns: {
          fecha: string
          nombre: string
          visita_id: string
        }[]
      }
      vive_alguien_en: { Args: { p_unidad_id: string }; Returns: string }
      vivienda_en_alquiler: { Args: { p_unidad_id: string }; Returns: boolean }
      viviendas_de_en: {
        Args: { p_condominio_id: string; p_usuario_id: string }
        Returns: string
      }
      vocabulario_del_condominio: {
        Args: { p_condominio_id: string }
        Returns: {
          conjunto: Database["public"]["Enums"]["tipo_de_conjunto"] | null
          vivienda: Database["public"]["Enums"]["palabra_de_vivienda"]
        }[]
      }
      votos_que_cuentan: {
        Args: { p_publicacion_id: string }
        Returns: {
          opcion_id: string
          peso: number
          torre_id: string
          unidad_id: string
          votante: string
        }[]
      }
      ya_es_su_dia: {
        Args: { p_condominio_id: string; p_publicada_desde: string }
        Returns: boolean
      }
      zona_es_de_pago: { Args: { p_zona_id: string }; Returns: boolean }
      zona_horaria_del_condominio: {
        Args: { p_condominio_id: string }
        Returns: string
      }
    }
    Enums: {
      accion_de_rol:
        | "registrar_visitas"
        | "reservar_zonas"
        | "invitar_a_la_vivienda"
        | "crear_zonas"
        | "crear_anuncios"
      accion_sobre_reserva:
        | "creada"
        | "editada"
        | "aprobada"
        | "rechazada"
        | "cancelada"
        | "adjunto"
        | "terminada"
      ambito_grupo: "residentes" | "propietarios"
      ambito_invitacion: "condominio" | "unidad" | "trabajador"
      ambito_parametro: "plataforma" | "edificio" | "pais"
      area_conversacion: "seguridad" | "administracion"
      area_reclamo:
        | "condominio"
        | "aplicacion"
        | "constructora"
        | "documentos_antiguos"
      asistencia_participante: "pendiente" | "presente" | "salio"
      aviso_de_visita: "solo_notificar" | "notificar_y_anunciar"
      categoria_anuncio:
        | "servicios"
        | "eventos"
        | "mantenimiento"
        | "seguridad"
        | "administracion"
      categoria_correspondencia: "delivery" | "sobres" | "paqueteria"
      categoria_parametro:
        | "cuentas"
        | "preregistro"
        | "antecedentes"
        | "cuotas"
        | "zonas"
        | "renta_corta"
        | "porteria"
        | "archivos"
        | "tareas"
        | "avisos"
        | "edificio"
        | "integraciones"
        | "calendario"
        | "soporte"
        | "legal"
      categoria_reclamo:
        | "convivencia"
        | "mantenimiento"
        | "seguridad"
        | "pagos"
        | "servicios"
      cierre_sos: "cancelada" | "atendida" | "sin_respuesta"
      clave_plan:
        | "renta_corta"
        | "paquete_verificaciones"
        | "paquete_tra"
        | "paquete_sire"
      como_se_cuenta_voto: "igual" | "indice"
      decision_revision: "aprobada" | "rechazada"
      destinatario_reclamo: "administrador" | "propietario" | "aplicacion"
      destino_intercom: "porteria" | "vivienda" | "administracion"
      estado_contrato: "vigente" | "finalizado" | "cancelado"
      estado_correspondencia: "no_recibido" | "en_porteria" | "entregado"
      estado_encomienda: "buen_estado" | "estado_intermedio" | "mal_estado"
      estado_envio_correo:
        | "pendiente"
        | "enviado"
        | "sin_correo"
        | "apagado"
        | "error"
      estado_envio_push:
        | "pendiente"
        | "enviado"
        | "sin_dispositivo"
        | "apagado"
        | "error"
      estado_intercom:
        | "sonando"
        | "en_curso"
        | "terminada"
        | "rechazada"
        | "perdida"
      estado_invitacion:
        | "pendiente"
        | "aceptada"
        | "rechazada"
        | "revocada"
        | "expirada"
      estado_prorroga: "pendiente" | "aceptada" | "rechazada"
      estado_reclamo: "pendiente" | "en_curso" | "resuelto"
      estado_reporte_legal: "pendiente" | "enviado" | "fallido" | "simulado"
      estado_reserva:
        | "pendiente"
        | "aprobada"
        | "rechazada"
        | "en_curso"
        | "finalizada"
        | "cancelada"
      estado_suscripcion: "activa" | "vencida" | "cancelada"
      estado_unidad:
        | "disponible"
        | "invitado"
        | "aceptado"
        | "config_pendiente"
        | "config_completado"
      estado_verificacion: "pendiente" | "verificado" | "no_coincide"
      estado_visita: "programada" | "ingresada" | "finalizada" | "cancelada"
      forma_de_verificacion:
        | "codigo"
        | "mrz"
        | "numero"
        | "nombre"
        | "tecleado"
        | "a_mano"
      instruccion_documento: "verificar" | "no_verificar"
      limite_reservas_por: "vivienda" | "persona"
      medio_contacto: "correo" | "telefono" | "cualquiera"
      momento_reporte: "entrada" | "salida"
      motivo_estancia:
        | "turismo"
        | "negocios"
        | "trabajo"
        | "estudios"
        | "transito"
      motivo_notificacion:
        | "correspondencia_recibida"
        | "correspondencia_entregada"
        | "visita_ingreso"
        | "reserva_aprobada"
        | "reserva_rechazada"
        | "anuncio_publicado"
        | "reconocimiento_recibido"
        | "sos_activado"
        | "mensaje_de_chat"
        | "huesped_salida_parcial"
        | "huesped_salida"
        | "verificacion_requiere_revision"
        | "menor_por_revisar"
        | "preregistro_incompleto"
        | "reserva_creada"
        | "reserva_cambiada"
        | "reserva_cancelada"
        | "correspondencia_incidencia"
        | "menor_revisado"
        | "reclamo_nuevo"
        | "reclamo_respondido"
        | "sos_atendido"
        | "llamada_perdida"
        | "reserva_por_aprobar"
        | "aviso_de_prueba"
        | "app_actualizada"
        | "servicio_por_pagar"
        | "prorroga_solicitada"
        | "prorroga_respondida"
        | "visitas_en_la_estancia"
        | "residencia_cambiada"
      motivo_sin_verificacion: "sin_cupo"
      movimiento_tra: "entrada" | "salida"
      nombre_catalogo:
        | "motivos_de_viaje"
        | "responsables_de_menor"
        | "tipos_de_vehiculo"
        | "plataformas_de_reserva"
        | "oficios_de_profesionales"
        | "empresas_de_mensajeria"
        | "cargos_equipo_admin"
        | "areas_de_pqrs"
        | "tipos_de_pqrs"
        | "categorias_de_anuncio"
        | "rotacion_tipos"
        | "turnos_franjas"
        | "motivos_eliminar_cuenta"
        | "horarios_de_entrada"
        | "equipamiento_obligatorio"
        | "torre_opciones"
        | "archivo_formatos"
        | "canales_iniciales"
        | "antecedentes_fuentes_obligatorias"
        | "campos_obligatorios_preregistro"
        | "palabras_de_bloqueo_ical"
        | "tipos_de_documento"
        | "nacionalidades"
        | "cargos_de_porteria"
      origen_intercom: "vivienda" | "porteria" | "administracion"
      origen_pago: "manual" | "carga_masiva"
      origen_reserva: "veciyo" | "calendario"
      origen_verificacion: "paquete_base" | "paquete_complementario"
      parentesco: "padre" | "madre" | "tutor_legal" | "otro"
      paso_visita:
        | "preregistro_enviado"
        | "documentacion_completa"
        | "terminos_aceptados"
        | "verificacion_aprobada"
        | "reporte_entrada"
        | "reporte_salida"
      periodicidad_plan: "mensual" | "anual"
      plataforma_reserva: "airbnb" | "booking" | "directo" | "otra"
      quien_vota_encuesta: "vivienda" | "residente"
      regla_aprobacion_encuesta: "mayoria" | "umbral"
      resultado_verificacion:
        | "pendiente"
        | "aprobada"
        | "rechazada"
        | "error_proveedor"
      revision_menor:
        | "se_parece"
        | "no_se_parece_seguro"
        | "no_se_parece_revisar"
      riesgo_parametro: "bajo" | "medio" | "alto"
      rol_con_permisos:
        | "inquilino_lider"
        | "residente"
        | "corresidente"
        | "coadministrador_vivienda"
        | "coadministrador_edificio"
      rol_condominio: "administrador" | "coadministrador" | "guardia"
      rol_plataforma: "dueno" | "soporte"
      rol_unidad:
        | "propietario"
        | "inquilino_lider"
        | "residente"
        | "corresidente"
        | "coadministrador"
        | "huesped_temporal"
      tipo_contacto_condominio:
        | "equipo"
        | "empresa_seguridad"
        | "empresa_limpieza"
      palabra_de_vivienda: "departamento" | "apartamento"
      tipo_de_conjunto: "edificio" | "condominio"
      tipo_conversacion: "directa" | "area" | "grupo"
      tipo_documento:
        | "cedula_ciudadania"
        | "cedula_extranjeria"
        | "dni"
        | "carne_extranjeria"
        | "pep"
        | "pasaporte"
        | "ppt"
        | "registro_civil"
        | "tarjeta_identidad"
      tipo_documento_legal:
        | "terminos_app"
        | "tratamiento_datos"
        | "privacidad"
        | "terminos_condominio"
        | "consulta_antecedentes"
      tipo_error_de_la_app: "error" | "rastro"
      tipo_estacionamiento: "visitante" | "privado"
      tipo_fecha_especial: "cerrada" | "horario_especial"
      tipo_llamada: "entrante" | "saliente" | "perdida"
      tipo_mascota: "perro" | "gato" | "otra"
      tipo_parametro:
        | "entero"
        | "decimal"
        | "dias"
        | "horas"
        | "minutos"
        | "segundos"
        | "megabytes"
        | "hora_del_dia"
        | "texto"
        | "booleano"
        | "lista"
      tipo_participante: "residente" | "visitante" | "huesped_temporal"
      tipo_porteria:
        | "entrada_principal"
        | "acceso_vehicular"
        | "garita_torre"
        | "personalizado"
      tipo_publicacion: "anuncio" | "encuesta"
      tipo_reclamo:
        | "consulta"
        | "reclamo"
        | "sugerencia"
        | "pregunta"
        | "queja"
        | "idea"
        | "soporte"
      tipo_regla:
        | "residente_permanente"
        | "huesped_temporal"
        | "guardia_seguridad"
      tipo_reporte: "visitantes" | "correspondencia" | "areas_comunes"
      tipo_reporte_legal: "tra" | "sire"
      tipo_vehiculo: "auto" | "camioneta" | "moto" | "bus" | "van" | "nautico"
      tipo_visita: "amigos" | "temporal" | "permanente" | "huesped_temporal"
      tipo_zona: "recreacion" | "servicios" | "eventos"
      visibilidad_cuotas: "porcentaje" | "quien_pago" | "quien_debe"
      visitas_de_huesped:
        | "permitir_todos"
        | "prohibir_todos"
        | "aprobar_cada_uno"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      accion_de_rol: [
        "registrar_visitas",
        "reservar_zonas",
        "invitar_a_la_vivienda",
        "crear_zonas",
        "crear_anuncios",
      ],
      accion_sobre_reserva: [
        "creada",
        "editada",
        "aprobada",
        "rechazada",
        "cancelada",
        "adjunto",
        "terminada",
      ],
      ambito_grupo: ["residentes", "propietarios"],
      ambito_invitacion: ["condominio", "unidad", "trabajador"],
      ambito_parametro: ["plataforma", "edificio", "pais"],
      area_conversacion: ["seguridad", "administracion"],
      area_reclamo: [
        "condominio",
        "aplicacion",
        "constructora",
        "documentos_antiguos",
      ],
      asistencia_participante: ["pendiente", "presente", "salio"],
      aviso_de_visita: ["solo_notificar", "notificar_y_anunciar"],
      categoria_anuncio: [
        "servicios",
        "eventos",
        "mantenimiento",
        "seguridad",
        "administracion",
      ],
      categoria_correspondencia: ["delivery", "sobres", "paqueteria"],
      categoria_parametro: [
        "cuentas",
        "preregistro",
        "antecedentes",
        "cuotas",
        "zonas",
        "renta_corta",
        "porteria",
        "archivos",
        "tareas",
        "avisos",
        "edificio",
        "integraciones",
        "calendario",
        "soporte",
        "legal",
      ],
      categoria_reclamo: [
        "convivencia",
        "mantenimiento",
        "seguridad",
        "pagos",
        "servicios",
      ],
      cierre_sos: ["cancelada", "atendida", "sin_respuesta"],
      clave_plan: [
        "renta_corta",
        "paquete_verificaciones",
        "paquete_tra",
        "paquete_sire",
      ],
      como_se_cuenta_voto: ["igual", "indice"],
      decision_revision: ["aprobada", "rechazada"],
      destinatario_reclamo: ["administrador", "propietario", "aplicacion"],
      destino_intercom: ["porteria", "vivienda", "administracion"],
      estado_contrato: ["vigente", "finalizado", "cancelado"],
      estado_correspondencia: ["no_recibido", "en_porteria", "entregado"],
      estado_encomienda: ["buen_estado", "estado_intermedio", "mal_estado"],
      estado_envio_correo: [
        "pendiente",
        "enviado",
        "sin_correo",
        "apagado",
        "error",
      ],
      estado_envio_push: [
        "pendiente",
        "enviado",
        "sin_dispositivo",
        "apagado",
        "error",
      ],
      estado_intercom: [
        "sonando",
        "en_curso",
        "terminada",
        "rechazada",
        "perdida",
      ],
      estado_invitacion: [
        "pendiente",
        "aceptada",
        "rechazada",
        "revocada",
        "expirada",
      ],
      estado_prorroga: ["pendiente", "aceptada", "rechazada"],
      estado_reclamo: ["pendiente", "en_curso", "resuelto"],
      estado_reporte_legal: ["pendiente", "enviado", "fallido", "simulado"],
      estado_reserva: [
        "pendiente",
        "aprobada",
        "rechazada",
        "en_curso",
        "finalizada",
        "cancelada",
      ],
      estado_suscripcion: ["activa", "vencida", "cancelada"],
      estado_unidad: [
        "disponible",
        "invitado",
        "aceptado",
        "config_pendiente",
        "config_completado",
      ],
      estado_verificacion: ["pendiente", "verificado", "no_coincide"],
      estado_visita: ["programada", "ingresada", "finalizada", "cancelada"],
      forma_de_verificacion: [
        "codigo",
        "mrz",
        "numero",
        "nombre",
        "tecleado",
        "a_mano",
      ],
      instruccion_documento: ["verificar", "no_verificar"],
      limite_reservas_por: ["vivienda", "persona"],
      medio_contacto: ["correo", "telefono", "cualquiera"],
      momento_reporte: ["entrada", "salida"],
      motivo_estancia: [
        "turismo",
        "negocios",
        "trabajo",
        "estudios",
        "transito",
      ],
      motivo_notificacion: [
        "correspondencia_recibida",
        "correspondencia_entregada",
        "visita_ingreso",
        "reserva_aprobada",
        "reserva_rechazada",
        "anuncio_publicado",
        "reconocimiento_recibido",
        "sos_activado",
        "mensaje_de_chat",
        "huesped_salida_parcial",
        "huesped_salida",
        "verificacion_requiere_revision",
        "menor_por_revisar",
        "preregistro_incompleto",
        "reserva_creada",
        "reserva_cambiada",
        "reserva_cancelada",
        "correspondencia_incidencia",
        "menor_revisado",
        "reclamo_nuevo",
        "reclamo_respondido",
        "sos_atendido",
        "llamada_perdida",
        "reserva_por_aprobar",
        "aviso_de_prueba",
        "app_actualizada",
        "servicio_por_pagar",
        "prorroga_solicitada",
        "prorroga_respondida",
        "visitas_en_la_estancia",
        "residencia_cambiada",
      ],
      motivo_sin_verificacion: ["sin_cupo"],
      movimiento_tra: ["entrada", "salida"],
      nombre_catalogo: [
        "motivos_de_viaje",
        "responsables_de_menor",
        "tipos_de_vehiculo",
        "plataformas_de_reserva",
        "oficios_de_profesionales",
        "empresas_de_mensajeria",
        "cargos_equipo_admin",
        "areas_de_pqrs",
        "tipos_de_pqrs",
        "categorias_de_anuncio",
        "rotacion_tipos",
        "turnos_franjas",
        "motivos_eliminar_cuenta",
        "horarios_de_entrada",
        "equipamiento_obligatorio",
        "torre_opciones",
        "archivo_formatos",
        "canales_iniciales",
        "antecedentes_fuentes_obligatorias",
        "campos_obligatorios_preregistro",
        "palabras_de_bloqueo_ical",
        "tipos_de_documento",
        "nacionalidades",
        "cargos_de_porteria",
      ],
      origen_intercom: ["vivienda", "porteria", "administracion"],
      origen_pago: ["manual", "carga_masiva"],
      origen_reserva: ["veciyo", "calendario"],
      origen_verificacion: ["paquete_base", "paquete_complementario"],
      parentesco: ["padre", "madre", "tutor_legal", "otro"],
      paso_visita: [
        "preregistro_enviado",
        "documentacion_completa",
        "terminos_aceptados",
        "verificacion_aprobada",
        "reporte_entrada",
        "reporte_salida",
      ],
      periodicidad_plan: ["mensual", "anual"],
      plataforma_reserva: ["airbnb", "booking", "directo", "otra"],
      quien_vota_encuesta: ["vivienda", "residente"],
      regla_aprobacion_encuesta: ["mayoria", "umbral"],
      resultado_verificacion: [
        "pendiente",
        "aprobada",
        "rechazada",
        "error_proveedor",
      ],
      revision_menor: [
        "se_parece",
        "no_se_parece_seguro",
        "no_se_parece_revisar",
      ],
      riesgo_parametro: ["bajo", "medio", "alto"],
      rol_con_permisos: [
        "inquilino_lider",
        "residente",
        "corresidente",
        "coadministrador_vivienda",
        "coadministrador_edificio",
      ],
      rol_condominio: ["administrador", "coadministrador", "guardia"],
      rol_plataforma: ["dueno", "soporte"],
      rol_unidad: [
        "propietario",
        "inquilino_lider",
        "residente",
        "corresidente",
        "coadministrador",
        "huesped_temporal",
      ],
      tipo_contacto_condominio: [
        "equipo",
        "empresa_seguridad",
        "empresa_limpieza",
      ],
      palabra_de_vivienda: ["departamento", "apartamento"],
      tipo_de_conjunto: ["edificio", "condominio"],
      tipo_conversacion: ["directa", "area", "grupo"],
      tipo_documento: [
        "cedula_ciudadania",
        "cedula_extranjeria",
        "dni",
        "carne_extranjeria",
        "pep",
        "pasaporte",
        "ppt",
        "registro_civil",
        "tarjeta_identidad",
      ],
      tipo_documento_legal: [
        "terminos_app",
        "tratamiento_datos",
        "privacidad",
        "terminos_condominio",
        "consulta_antecedentes",
      ],
      tipo_error_de_la_app: ["error", "rastro"],
      tipo_estacionamiento: ["visitante", "privado"],
      tipo_fecha_especial: ["cerrada", "horario_especial"],
      tipo_llamada: ["entrante", "saliente", "perdida"],
      tipo_mascota: ["perro", "gato", "otra"],
      tipo_parametro: [
        "entero",
        "decimal",
        "dias",
        "horas",
        "minutos",
        "segundos",
        "megabytes",
        "hora_del_dia",
        "texto",
        "booleano",
        "lista",
      ],
      tipo_participante: ["residente", "visitante", "huesped_temporal"],
      tipo_porteria: [
        "entrada_principal",
        "acceso_vehicular",
        "garita_torre",
        "personalizado",
      ],
      tipo_publicacion: ["anuncio", "encuesta"],
      tipo_reclamo: [
        "consulta",
        "reclamo",
        "sugerencia",
        "pregunta",
        "queja",
        "idea",
        "soporte",
      ],
      tipo_regla: [
        "residente_permanente",
        "huesped_temporal",
        "guardia_seguridad",
      ],
      tipo_reporte: ["visitantes", "correspondencia", "areas_comunes"],
      tipo_reporte_legal: ["tra", "sire"],
      tipo_vehiculo: ["auto", "camioneta", "moto", "bus", "van", "nautico"],
      tipo_visita: ["amigos", "temporal", "permanente", "huesped_temporal"],
      tipo_zona: ["recreacion", "servicios", "eventos"],
      visibilidad_cuotas: ["porcentaje", "quien_pago", "quien_debe"],
      visitas_de_huesped: [
        "permitir_todos",
        "prohibir_todos",
        "aprobar_cada_uno",
      ],
    },
  },
} as const
