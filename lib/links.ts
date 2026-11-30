/**
 * Helpers para armar links cliqueables a partir de lo que guardan las mamás y admins.
 * Todos devuelven null cuando no hay un link usable, para que la UI no pinte un
 * enlace roto (por ejemplo "https://" vacío o "https://@usuario").
 */

/** Quita espacios; un texto vacío cuenta como "sin valor". */
function clean(value: string | null | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}

/** Asegura protocolo y valida que parezca un dominio real (con punto y sin espacios). */
export function externalUrl(value: string | null | undefined): string | null {
  const v = clean(value);
  if (!v) return null;
  const withProtocol = /^https?:\/\//i.test(v) ? v : `https://${v.replace(/^\/+/, "")}`;
  try {
    const url = new URL(withProtocol);
    if (!url.hostname.includes(".") || /\s/.test(v)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** "www.ejemplo.com/algo" -> "ejemplo.com", para mostrar un link corto. */
export function displayHost(value: string | null | undefined): string | null {
  const url = externalUrl(value);
  if (!url) return clean(value);
  return new URL(url).hostname.replace(/^www\./, "");
}

/** Arma un link de red social desde una URL, "@usuario" o "usuario". */
function socialUrl(value: string | null | undefined, domain: string, aliases: RegExp): string | null {
  const v = clean(value);
  if (!v) return null;
  // Ya es un link de esa red (con o sin protocolo, o con la primera letra comida: "nstagram.com/...")
  const match = v.match(new RegExp(`^(?:https?://)?(?:www\\.|m\\.)?(?:${aliases.source})\\.[a-z.]+/(.+)$`, "i"));
  if (match) return externalUrl(`https://${domain}/${match[1]}`);
  // Otro link (por ejemplo un linktr.ee): se respeta tal cual
  if (/^https?:\/\//i.test(v) || v.includes("/")) return externalUrl(v);
  // Solo el usuario: "@usuario" o "usuario"
  const handle = v.replace(/^@/, "");
  if (/^[\w.]+$/.test(handle)) return `https://${domain}/${handle}`;
  return null;
}

export function instagramUrl(value: string | null | undefined): string | null {
  return socialUrl(value, "instagram.com", /i?nstagram|instagr\.am/);
}

export function facebookUrl(value: string | null | undefined): string | null {
  return socialUrl(value, "facebook.com", /facebook|fb/);
}

/**
 * Link a Google Maps: usa el link guardado; si no hay, arma una búsqueda con
 * el texto de la dirección para que igual se pueda abrir el mapa.
 */
export function mapsUrl(
  link: string | null | undefined,
  direccion: string | null | undefined
): string | null {
  const fromLink = externalUrl(link);
  if (fromLink) return fromLink;
  const text = clean(direccion);
  if (!text) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`;
}

/** true si el link apunta a Instagram o Facebook (no es un sitio web propio). */
export function isSocialUrl(value: string | null | undefined): boolean {
  const v = clean(value);
  if (!v) return false;
  return /^(?:https?:\/\/)?(?:www\.|m\.)?(?:instagram|facebook|fb)\.[a-z.]+(\/|$)/i.test(v);
}
