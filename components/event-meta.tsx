import Image from "next/image";
import type { Evento } from "@/lib/types";
import { displayHost, externalUrl, mapsUrl } from "@/lib/links";
import { isEnLinea, UBICACION_EN_LINEA } from "@/lib/events";

/** Fila de dato con ícono. Si trae href, el texto es un link que abre en otra pestaña. */
export function MetaRow({ icon, text, href }: { icon: string; text: string; href?: string | null }) {
  const textClass = "text-sm line-clamp-3 break-words [overflow-wrap:anywhere]";
  return (
    <div className="flex items-start gap-2.5 min-w-0">
      <Image src={icon} alt="" width={16} height={16} className="shrink-0 object-contain mt-0.5" />
      {href ? (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          title={text}
          className={`${textClass} text-[#4c2f92] underline underline-offset-2 hover:text-[#3d2575]`}
        >
          {text}
        </a>
      ) : (
        <span className={`${textClass} text-foreground`} title={text}>
          {text}
        </span>
      )}
    </div>
  );
}

type EventMetaFields = Pick<
  Evento,
  "link_externo" | "horario_inicio" | "horario_fin" | "telefono" | "precios" | "ubicacion" | "zona" | "google_maps_link"
> & { modalidad?: Evento["modalidad"] | null };

/** Datos del evento (web, horario, teléfono, precio y lugar) con los links cliqueables. */
export function EventMetaRows({ evt }: { evt: EventMetaFields }) {
  const website = externalUrl(evt.link_externo);
  const horario = evt.horario_inicio
    ? evt.horario_fin
      ? `${evt.horario_inicio} - ${evt.horario_fin}`
      : evt.horario_inicio
    : null;
  const enLinea = isEnLinea(evt);
  const mapQuery = [evt.ubicacion, evt.zona && !evt.ubicacion?.includes(evt.zona) ? evt.zona : null]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="mt-3 space-y-1.5">
      {evt.link_externo && (
        <MetaRow
          icon="/iconos/Directorio_eventos_website.png"
          text={displayHost(evt.link_externo) ?? evt.link_externo}
          href={website}
        />
      )}
      {horario && <MetaRow icon="/iconos/Eventos_horario.png" text={horario} />}
      {evt.telefono && <MetaRow icon="/iconos/Directorio_Eventos_telefono.png" text={evt.telefono} />}
      {evt.precios && <MetaRow icon="/iconos/Directorio_Eventos_tag.png" text={evt.precios} />}
      {enLinea ? (
        <MetaRow icon="/iconos/Directorio_evetos_location.png" text={UBICACION_EN_LINEA} href={website} />
      ) : (
        evt.ubicacion && (
          <MetaRow
            icon="/iconos/Directorio_evetos_location.png"
            text={evt.ubicacion}
            href={mapsUrl(evt.google_maps_link, mapQuery)}
          />
        )
      )}
    </div>
  );
}
