import type { Modalidad } from "@/lib/events";
// Tipos TypeScript para el proyecto Mammas Bahía

export interface User {
  id: string;
  email: string;
  // Agregar más campos según el esquema de Supabase
}

export type EstadoSolicitud = "pending" | "approved" | "rejected";

export interface SolicitudMamma {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  mensaje: string | null;
  estado: EstadoSolicitud;
  razon_rechazo: string | null;
  solicitado_at: string | null;
  revisado_at: string | null;
  revisado_por: string | null;
  invite_token_hash?: string | null;
  invite_expires_at?: string | null;
  invite_created_at?: string | null;
  invite_used_at?: string | null;
  created_at: string;
}

export interface Profile {
  id: string;
  role: "admin" | "mamma" | null;
  created_at: string;
  updated_at: string;
}

export interface UserDetail {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  role?: string | null;
}

/** Revisión de una aportación (proveedor o evento) por parte de las admins */
export type Aprobacion = "pendiente" | "aprobado" | "rechazado";

export interface Proveedor {
  id: string;
  nombre: string;
  descripcion: string | null;
  categorias: string[];
  zona: string | null;
  telefono: string | null;
  tags: string[];
  mama_owned: boolean;
  is_active: boolean;
  aprobacion: Aprobacion;
  motivo_rechazo?: string | null;
  revisado_at?: string | null;
  revisado_por?: string | null;
  creado_por?: string | null;
  created_at: string;
  updated_at: string;
  // Campos adicionales para links
  sitio_web: string | null;
  facebook: string | null;
  instagram: string | null;
  /** Dirección en texto (no un link) */
  direccion: string | null;
  google_maps_link: string | null;
  // Cloudinary
  logo_url: string | null;
  logo_public_id: string | null;
}

export interface CreateSolicitudData {
  nombre: string;
  email: string;
  telefono?: string;
  mensaje?: string;
}

/** 'publicado' = activo (visible), 'draft' = inactivo */
export type EstadoEvento = "draft" | "publicado";

export interface Evento {
  id: string;
  titulo: string;
  descripcion: string;
  fecha_inicio: string;
  fecha_fin: string | null;
  /** 'presencial' o 'en_linea'. Los eventos en línea guardan "En línea" en ubicacion. */
  modalidad: Modalidad;
  ubicacion: string;
  direccion: string | null;
  google_maps_link: string | null;
  categoria: string;
  imagen_url: string | null;
  imagen_public_id: string | null;
  link_externo: string | null;
  estado: EstadoEvento;
  aprobacion: Aprobacion;
  motivo_rechazo?: string | null;
  revisado_at?: string | null;
  revisado_por?: string | null;
  creado_por: string | null;
  horario_inicio: string | null;
  horario_fin: string | null;
  telefono: string | null;
  precios: string | null;
  zona: string | null;
  tags: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface Rating {
  id: string;
  provider_id: string;
  user_id: string;
  score: number; // 1-5
  created_at: string;
}

/** Proveedor enriched with computed rating data for display */
export interface ProveedorConRating extends Proveedor {
  avg_rating: number; // promedio 0-5 (0 = sin calificaciones)
  total_ratings: number; // número total de calificaciones
  my_rating: number | null; // calificación del usuario actual (null si no ha calificado)
}
