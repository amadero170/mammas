import { externalUrl } from "@/lib/links";

/**
 * Reglas de eventos compartidas por el formulario y las acciones del servidor.
 * Son funciones puras para poder probarlas sin base de datos.
 */

export const MODALIDADES = ["presencial", "en_linea"] as const;
export type Modalidad = (typeof MODALIDADES)[number];

/** Texto que se guarda en `ubicacion` para eventos en línea (la columna es obligatoria). */
export const UBICACION_EN_LINEA = "En línea";

/** Valor especial del filtro de zona en /eventos para ver solo los eventos en línea. */
export const FILTRO_EN_LINEA = "__en_linea__";

export type EventPlaceInput = {
  titulo?: string | null;
  descripcion?: string | null;
  fecha_inicio?: string | null;
  fecha_fin?: string | null;
  modalidad?: Modalidad | null;
  ubicacion?: string | null;
  zona?: string | null;
  direccion?: string | null;
  google_maps_link?: string | null;
  link_externo?: string | null;
};

export function isEnLinea(evt: { modalidad?: string | null }) {
  return evt.modalidad === "en_linea";
}

/** Devuelve el mensaje de error del primer campo inválido, o null si todo está bien. */
export function validateEvent(input: EventPlaceInput): string | null {
  if (!input.titulo?.trim()) return "El título es requerido";
  if (!input.descripcion?.trim()) return "La descripción es requerida";
  if (!input.fecha_inicio) return "La fecha de inicio es requerida";
  if (input.fecha_fin && input.fecha_fin.slice(0, 10) < input.fecha_inicio.slice(0, 10)) {
    return "La fecha de fin no puede ser anterior a la de inicio";
  }

  const link = input.link_externo?.trim();
  if (link && !externalUrl(link)) return "El link no es válido";

  if (isEnLinea(input)) {
    if (!link) return "Para un evento en línea, agrega el link para conectarse o registrarse";
    return null;
  }

  if (!input.zona?.trim()) return "La zona es requerida";
  if (!input.ubicacion?.trim()) return "La ubicación es requerida";
  return null;
}

/** Campos de lugar y link listos para guardar, según la modalidad. */
export function eventPlaceFields(input: EventPlaceInput) {
  const link_externo = externalUrl(input.link_externo);
  if (isEnLinea(input)) {
    return {
      modalidad: "en_linea" as const,
      ubicacion: UBICACION_EN_LINEA,
      zona: null,
      direccion: null,
      google_maps_link: null,
      link_externo,
    };
  }
  return {
    modalidad: "presencial" as const,
    ubicacion: input.ubicacion?.trim() ?? "",
    zona: input.zona?.trim() || null,
    direccion: input.direccion?.trim() || null,
    google_maps_link: input.google_maps_link?.trim() || null,
    link_externo,
  };
}
