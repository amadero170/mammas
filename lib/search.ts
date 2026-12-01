/**
 * Reglas de búsqueda de texto del directorio y /eventos:
 * al inicio de palabra, sin acentos ni mayúsculas.
 * Funciones puras para poder probarlas sin red ni base de datos.
 */

export type SearchIndexProvider = {
  id: string;
  nombre: string;
  descripcion: string | null;
  zona: string | null;
  categorias: string[] | null;
  tags: string[] | null;
};

export type SearchIndexEvent = {
  id: string;
  titulo: string;
  descripcion: string | null;
  zona: string | null;
  ubicacion: string | null;
  tags: string[] | null;
  fecha_inicio: string;
  modalidad: string | null;
};

/** Pasa un carácter a minúscula y sin acento, conservando la longitud (1 carácter -> 1 carácter). */
function foldChar(c: string): string {
  const f = c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return f.length === 1 ? f : c.toLowerCase().charAt(0) || c;
}

/** Texto sin acentos ni mayúsculas, con la misma longitud que el original (para resaltar). */
export function fold(text: string): string {
  let out = "";
  for (const c of text) out += foldChar(c);
  return out;
}

/** Palabras de la búsqueda, ya normalizadas. */
export function queryTokens(q: string): string[] {
  return fold(q.trim())
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/** Posición donde `token` aparece al inicio de una palabra de `folded`, o -1. */
function wordStartIndex(folded: string, token: string): number {
  let i = folded.indexOf(token);
  while (i !== -1) {
    if (!isWordChar(folded[i - 1])) return i;
    i = folded.indexOf(token, i + 1);
  }
  return -1;
}

/**
 * Coincide si cada palabra de la búsqueda empieza alguna palabra del texto.
 * "buce" coincide con "Bucerías" y con "clases de buceo", pero no con "embucetado".
 * Devuelve el tramo de la primera palabra buscada, o null si no coincide.
 */
export function matchText(text: string | null | undefined, tokens: string[]): [number, number] | null {
  if (!text || tokens.length === 0) return null;
  const folded = fold(text);
  let first: [number, number] | null = null;
  for (const token of tokens) {
    const i = wordStartIndex(folded, token);
    if (i === -1) return null;
    if (!first) first = [i, i + token.length];
  }
  return first;
}


/*
 * Reglas de coincidencia compartidas por el buscador rápido, el directorio y /eventos,
 * para que "Ver proveedores con «…»" muestre lo mismo que el buscador.
 * No se busca en links ni teléfonos: daban falsos positivos (p. ej. "doctor" en doctoralia.com).
 */

type ProviderSearchFields = Pick<SearchIndexProvider, "nombre" | "descripcion" | "zona" | "categorias" | "tags">;
type EventSearchFields = Pick<SearchIndexEvent, "titulo" | "descripcion" | "zona" | "ubicacion" | "tags" | "modalidad">;

/** true si algún campo del proveedor contiene todas las palabras al inicio de palabra. */
export function providerMatches(p: ProviderSearchFields, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  return [p.nombre, p.descripcion, p.zona, ...(p.categorias ?? []), ...(p.tags ?? [])].some(
    (f) => matchText(f, tokens) !== null
  );
}

/** true si algún campo del evento contiene todas las palabras al inicio de palabra. */
export function eventMatches(e: EventSearchFields, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  return [
    e.titulo,
    e.zona,
    e.ubicacion,
    e.descripcion,
    ...(e.tags ?? []),
    e.modalidad === "en_linea" ? "En línea" : null,
  ].some((f) => matchText(f, tokens) !== null);
}
