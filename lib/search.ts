/**
 * Búsqueda instantánea del buscador principal.
 * Corre en el teléfono sobre un índice chico que se descarga una sola vez,
 * y agrupa los resultados según con qué coinciden (zona, categoría, nombre…).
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

export type SearchIndex = {
  providers: SearchIndexProvider[];
  events: SearchIndexEvent[];
  /** Zonas del catálogo de admin (aparecen aunque todavía no tengan proveedores). */
  zonas: string[];
};

export type SearchKind = "zona" | "categoria" | "tag" | "proveedor" | "evento" | "descripcion";

export type SearchHit = {
  kind: SearchKind;
  key: string;
  label: string;
  /** Tramo de `label` que coincide, para resaltarlo. */
  match: [number, number] | null;
  sublabel?: string;
  /** Fragmento de la descripción con la coincidencia (solo en "descripcion"). */
  snippet?: { text: string; match: [number, number] };
  href: string;
};

export type SearchGroup = {
  kind: SearchKind;
  title: string;
  hits: SearchHit[];
  total: number;
};

export const MIN_QUERY_LENGTH = 2;

const GROUP_TITLES: Record<SearchKind, string> = {
  zona: "Zonas",
  categoria: "Categorías",
  tag: "Tags",
  proveedor: "Proveedores",
  evento: "Eventos",
  descripcion: "En descripciones",
};

const GROUP_ORDER: SearchKind[] = ["zona", "categoria", "tag", "proveedor", "evento", "descripcion"];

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

/** Recorta la descripción alrededor de la coincidencia. */
export function makeSnippet(text: string, match: [number, number], before = 30, after = 60) {
  // Cortar en espacios para no partir palabras
  let s = Math.max(0, match[0] - before);
  if (s > 0) {
    const space = text.indexOf(" ", s);
    if (space !== -1 && space < match[0]) s = space + 1;
  }
  let e = Math.min(text.length, match[1] + after);
  if (e < text.length) {
    const space = text.lastIndexOf(" ", e);
    if (space > match[1]) e = space;
  }
  const prefix = s > 0 ? "…" : "";
  const suffix = e < text.length ? "…" : "";
  const offset = prefix.length + (match[0] - s);
  return {
    text: prefix + text.slice(s, e) + suffix,
    match: [offset, offset + (match[1] - match[0])] as [number, number],
  };
}

/** Clave para juntar variantes ("Clases Particulares" y "clases particulares"). */
const groupKey = (s: string) => fold(s.replace(/\s+/g, " ").trim());

function countBy(values: Iterable<string>) {
  const counts = new Map<string, { label: string; count: number }>();
  for (const raw of values) {
    const label = raw?.replace(/\s+/g, " ").trim();
    if (!label) continue;
    const key = groupKey(label);
    const entry = counts.get(key);
    if (entry) entry.count++;
    else counts.set(key, { label, count: 1 });
  }
  return counts;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Primero lo que empieza igual que la búsqueda, luego lo más usado, luego alfabético. */
function rank<T extends { match: [number, number] | null; label: string }>(items: T[], weight?: (t: T) => number) {
  return items.sort(
    (a, b) =>
      Number((b.match?.[0] ?? 1) === 0) - Number((a.match?.[0] ?? 1) === 0) ||
      (weight ? weight(b) - weight(a) : 0) ||
      a.label.localeCompare(b.label, "es")
  );
}

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};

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

export function searchIndex(index: SearchIndex, q: string, perGroup = 4): SearchGroup[] {
  if (fold(q.trim()).length < MIN_QUERY_LENGTH) return [];
  const tokens = queryTokens(q);
  if (tokens.length === 0) return [];

  const groups = new Map<SearchKind, (SearchHit & { weight?: number })[]>();
  const push = (hit: SearchHit & { weight?: number }) => {
    const list = groups.get(hit.kind) ?? [];
    list.push(hit);
    groups.set(hit.kind, list);
  };

  // Zonas: catálogo + las que usan los proveedores
  const zonaCounts = countBy(index.providers.map((p) => p.zona ?? ""));
  for (const z of index.zonas) if (!zonaCounts.has(groupKey(z))) zonaCounts.set(groupKey(z), { label: z, count: 0 });
  for (const [key, { label, count }] of zonaCounts) {
    const match = matchText(label, tokens);
    if (match) {
      push({
        kind: "zona",
        key: `zona:${key}`,
        label,
        match,
        sublabel: count ? plural(count, "proveedor", "proveedores") : "Sin proveedores aún",
        href: `/directorio?zona=${encodeURIComponent(label)}`,
        weight: count,
      });
    }
  }

  // Categorías
  const catCounts = countBy(index.providers.flatMap((p) => p.categorias ?? []));
  for (const [key, { label, count }] of catCounts) {
    const match = matchText(label, tokens);
    if (match) {
      push({
        kind: "categoria",
        key: `cat:${key}`,
        label,
        match,
        sublabel: plural(count, "proveedor", "proveedores"),
        href: `/directorio?categoria=${encodeURIComponent(label)}`,
        weight: count,
      });
    }
  }

  // Tags (sin repetir los que ya salen como categoría)
  const tagCounts = countBy(index.providers.flatMap((p) => p.tags ?? []));
  for (const [key, { label, count }] of tagCounts) {
    if (catCounts.has(key)) continue;
    const match = matchText(label, tokens);
    if (match) {
      push({
        kind: "tag",
        key: `tag:${key}`,
        label,
        match,
        sublabel: plural(count, "proveedor", "proveedores"),
        href: `/directorio?tag=${encodeURIComponent(label)}`,
        weight: count,
      });
    }
  }

  // Proveedores por nombre; si no, por descripción
  for (const p of index.providers) {
    const sublabel = [p.categorias?.[0], p.zona].filter(Boolean).join(" · ") || undefined;
    const href = `/directorio?id=${p.id}`;
    const nameMatch = matchText(p.nombre, tokens);
    if (nameMatch) {
      push({ kind: "proveedor", key: `prov:${p.id}`, label: p.nombre, match: nameMatch, sublabel, href });
      continue;
    }
    const descMatch = p.descripcion ? matchText(p.descripcion, tokens) : null;
    if (descMatch) {
      push({
        kind: "descripcion",
        key: `desc:${p.id}`,
        label: p.nombre,
        match: null,
        sublabel,
        snippet: makeSnippet(p.descripcion!, descMatch),
        href,
      });
    }
  }

  // Eventos: por título, lugar, zona, tags o descripción
  for (const e of index.events) {
    if (!eventMatches(e, tokens)) continue;
    const lugar = e.modalidad === "en_linea" ? "En línea" : e.zona || e.ubicacion;
    push({
      kind: "evento",
      key: `evt:${e.id}`,
      label: e.titulo,
      match: matchText(e.titulo, tokens),
      sublabel: [shortDate(e.fecha_inicio), lugar].filter(Boolean).join(" · "),
      href: `/eventos?id=${e.id}`,
    });
  }

  return GROUP_ORDER.flatMap((kind) => {
    const list = groups.get(kind);
    if (!list?.length) return [];
    const ranked = kind === "evento" || kind === "descripcion" ? list : rank(list, (h) => h.weight ?? 0);
    return [
      {
        kind,
        title: GROUP_TITLES[kind],
        total: ranked.length,
        hits: ranked.slice(0, perGroup).map(({ weight: _weight, ...hit }) => hit),
      },
    ];
  });
}

/** Categorías más usadas, para sugerir antes de escribir o cuando no hay resultados. */
export function topCategories(index: SearchIndex, n = 8): { label: string; href: string }[] {
  return [...countBy(index.providers.flatMap((p) => p.categorias ?? [])).values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "es"))
    .slice(0, n)
    .map(({ label }) => ({ label, href: `/directorio?categoria=${encodeURIComponent(label)}` }));
}
