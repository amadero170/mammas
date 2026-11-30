"use server";

import { listProvidersPublic } from "./proveedores";
import { listEventsPublic } from "./eventos";
import type { Proveedor, Evento } from "@/lib/types";
import type { SearchIndex } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";

export type SearchResult = {
  providers: Proveedor[];
  events: Evento[];
};

/**
 * Combined search across providers and events.
 * Used by the home search bar to return results from both entities.
 */
export async function searchAll(
  q: string
): Promise<{ success: true; results: SearchResult } | { success: false; error: string }> {
  const trimmed = q.trim();
  if (!trimmed) {
    return { success: true, results: { providers: [], events: [] } };
  }

  const [provRes, evtRes] = await Promise.all([
    listProvidersPublic({ q: trimmed }),
    listEventsPublic({ q: trimmed }),
  ]);

  return {
    success: true,
    results: {
      providers: provRes.success ? provRes.providers : [],
      events: evtRes.success ? evtRes.events : [],
    },
  };
}

/**
 * Índice compacto para la búsqueda instantánea del buscador principal.
 * Solo trae lo que se puede buscar de proveedores activos, eventos próximos
 * y el catálogo de zonas; el teléfono lo descarga una vez y filtra localmente.
 */
export async function getSearchIndex(): Promise<
  { success: true; index: SearchIndex } | { success: false; error: string }
> {
  const supabase = await createClient();
  const today = new Date().toISOString().split("T")[0];

  const [prov, evts, zones] = await Promise.all([
    supabase
      .from("providers")
      .select("id, nombre, descripcion, zona, categorias, tags")
      .eq("is_active", true)
      .eq("aprobacion", "aprobado"),
    supabase
      .from("events")
      .select("id, titulo, descripcion, zona, ubicacion, tags, fecha_inicio, fecha_fin, modalidad")
      .eq("estado", "publicado")
      .eq("aprobacion", "aprobado")
      .order("fecha_inicio", { ascending: true }),
    supabase.from("zones").select("nombre"),
  ]);

  if (prov.error) return { success: false, error: prov.error.message };

  const events = (evts.data ?? [])
    .filter((e) => (e.fecha_fin ?? e.fecha_inicio) >= today)
    .map(({ fecha_fin: _fin, ...e }) => e);

  return {
    success: true,
    index: {
      providers: prov.data ?? [],
      events,
      zonas: (zones.data ?? []).map((z) => z.nombre).filter(Boolean),
    },
  };
}
