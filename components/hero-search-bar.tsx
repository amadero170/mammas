"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  FileText,
  LayoutGrid,
  MapPin,
  Search,
  Store,
  Tag,
  X,
  type LucideIcon,
} from "lucide-react";
import { getSearchIndex } from "@/app/actions/search";
import {
  MIN_QUERY_LENGTH,
  searchIndex,
  topCategories,
  type SearchHit,
  type SearchIndex,
  type SearchKind,
} from "@/lib/search";

/** El índice se descarga una sola vez por visita y se reutiliza. */
let indexPromise: Promise<SearchIndex | null> | null = null;
function loadIndex() {
  indexPromise ??= getSearchIndex()
    .then((res) => (res.success ? res.index : null))
    .catch(() => null)
    .then((index) => {
      if (!index) indexPromise = null; // reintentar la próxima vez
      return index;
    });
  return indexPromise;
}

const ICONS: Record<SearchKind, LucideIcon> = {
  zona: MapPin,
  categoria: LayoutGrid,
  tag: Tag,
  proveedor: Store,
  evento: CalendarDays,
  descripcion: FileText,
};

function Highlight({ text, match }: { text: string; match: [number, number] | null }) {
  if (!match) return <>{text}</>;
  return (
    <>
      {text.slice(0, match[0])}
      <mark className="bg-transparent font-bold text-[#4c2f92]">{text.slice(match[0], match[1])}</mark>
      {text.slice(match[1])}
    </>
  );
}

function HitRow({ hit, onPick }: { hit: SearchHit; onPick: () => void }) {
  const Icon = ICONS[hit.kind];
  return (
    <li>
      <Link
        href={hit.href}
        onClick={onPick}
        className="flex items-start gap-3 rounded-xl px-3 py-3 text-left active:bg-[#4c2f92]/10 sm:hover:bg-[#4c2f92]/5"
      >
        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f5f0ff] text-[#4c2f92]">
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] text-[#2e1b40]">
            <Highlight text={hit.label} match={hit.match} />
          </span>
          {hit.snippet ? (
            <span className="mt-0.5 block text-sm leading-snug text-[#2e1b40]/60 line-clamp-2">
              <Highlight text={hit.snippet.text} match={hit.snippet.match} />
            </span>
          ) : (
            hit.sublabel && <span className="mt-0.5 block truncate text-sm text-[#2e1b40]/60">{hit.sublabel}</span>
          )}
        </span>
      </Link>
    </li>
  );
}

export function HeroSearchBar() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [index, setIndex] = useState<SearchIndex | null>(null);
  const [mounted, setMounted] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Descargar el índice en segundo plano para que esté listo al tocar el buscador
  useEffect(() => {
    setMounted(true);
    loadIndex().then(setIndex);
  }, []);

  const openSearch = () => {
    // En iPhone el teclado solo sube si el foco se da en el mismo toque
    flushSync(() => setOpen(true));
    inputRef.current?.focus();
    if (!index) loadIndex().then(setIndex);
  };

  // Cerrar con animación (la hoja baja y el fondo se desvanece)
  const [closing, setClosing] = useState(false);
  const close = useCallback(() => {
    inputRef.current?.blur();
    setClosing(true);
    window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
      setDragY(0);
    }, 180);
  }, []);

  // Deslizar la hoja hacia abajo para cerrarla (celular)
  const [dragY, setDragY] = useState(0);
  const dragStart = useRef<number | null>(null);
  const dragHandlers = {
    onTouchStart: (e: React.TouchEvent) => {
      dragStart.current = e.touches[0].clientY;
    },
    onTouchMove: (e: React.TouchEvent) => {
      if (dragStart.current === null) return;
      setDragY(Math.max(0, e.touches[0].clientY - dragStart.current));
    },
    onTouchEnd: () => {
      dragStart.current = null;
      if (dragY > 90) close();
      else setDragY(0);
    },
  };

  // Bloquear el scroll de la página y cerrar con Escape mientras está abierto
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const q = value.trim();
  const groups = useMemo(() => (index ? searchIndex(index, value) : []), [index, value]);
  const suggestions = useMemo(() => (index ? topCategories(index) : []), [index]);
  const hasQuery = q.length >= MIN_QUERY_LENGTH;

  // Links directos a la página real con la búsqueda aplicada (sin pasar por /buscar)
  const hasEvents = groups.some((g) => g.kind === "evento");
  const hasProviders = groups.some((g) => g.kind !== "evento");
  const providersHref = `/directorio?q=${encodeURIComponent(q)}`;
  const eventsHref = `/eventos?q=${encodeURIComponent(q)}`;

  const submit = () => {
    if (!q) return;
    close();
    // Enter: al directorio, salvo que solo haya eventos
    router.push(hasEvents && !hasProviders ? eventsHref : providersHref);
  };

  const suggestionChips = suggestions.length > 0 && (
    <div className="flex flex-wrap gap-2">
      {suggestions.map((s) => (
        <Link
          key={s.label}
          href={s.href}
          onClick={close}
          className="rounded-full border border-[#4c2f92]/40 px-3 py-1.5 text-sm text-[#2e1b40] active:bg-[#4c2f92]/10"
        >
          {s.label}
        </Link>
      ))}
    </div>
  );

  const overlay = (
    <div
      className={`fixed inset-0 z-[100] flex flex-col bg-black/40 pt-[max(2.5rem,calc(env(safe-area-inset-top)+1.5rem))] duration-200 motion-reduce:animate-none sm:items-center sm:p-6 sm:pt-20 ${
        closing ? "animate-out fade-out fill-mode-forwards" : "animate-in fade-in"
      }`}
      onClick={(e) => e.target === e.currentTarget && close()}
      role="dialog"
      aria-modal="true"
      aria-label="Buscar"
    >
      <div
        style={dragY ? { transform: `translateY(${dragY}px)`, transition: "none" } : undefined}
        className={`flex min-h-0 w-full flex-1 flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl transition-transform duration-200 motion-reduce:animate-none sm:max-w-xl sm:flex-none sm:rounded-2xl ${
          closing
            ? "animate-out slide-out-to-bottom-full fill-mode-forwards sm:slide-out-to-bottom-0 sm:fade-out sm:zoom-out-95"
            : "animate-in slide-in-from-bottom-full sm:slide-in-from-bottom-0 sm:fade-in sm:zoom-in-95"
        }`}
      >
        {/* Agarradera para deslizar hacia abajo (celular) */}
        <div {...dragHandlers} className="flex touch-none justify-center pb-1 pt-2 sm:hidden" aria-hidden>
          <span className="h-1 w-10 rounded-full bg-[#2e1b40]/20" />
        </div>
        {/* Barra de búsqueda */}
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          {...dragHandlers}
          className="flex items-center gap-1 border-b border-[#4c2f92]/15 px-3 pb-3 sm:pt-3"
        >
          {/* Campo con lupa y botón para borrar el texto */}
          <div className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-[#f5f0ff] pl-4 pr-1">
            <Search className="h-4 w-4 shrink-0 text-[#4c2f92]" aria-hidden />
            <input
              ref={inputRef}
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Zona, servicio, proveedor o evento"
              className="h-full min-w-0 flex-1 bg-transparent text-base text-[#2e1b40] placeholder:text-gray-400 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {value && (
              <button
                type="button"
                onClick={() => {
                  setValue("");
                  inputRef.current?.focus();
                }}
                aria-label="Borrar texto"
                className="flex h-9 w-9 shrink-0 items-center justify-center"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#2e1b40]/30 text-white">
                  <X className="h-3 w-3" strokeWidth={3} />
                </span>
              </button>
            )}
          </div>

          {/* Cerrar, visible para quien no sepa que se cierra tocando afuera */}
          <button
            type="button"
            onClick={close}
            className="flex h-11 shrink-0 items-center gap-1 rounded-full px-3 text-[15px] font-semibold text-[#4c2f92] active:bg-[#4c2f92]/10 sm:hover:bg-[#4c2f92]/5"
          >
            <X className="h-4 w-4" aria-hidden />
            Cerrar
          </button>
        </form>

        {/* Resultados */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-[max(1rem,env(safe-area-inset-bottom))] sm:max-h-[65vh]">
          {!hasQuery ? (
            <div className="space-y-3 px-3 py-5">
              <p className="text-sm font-semibold text-[#2e1b40]/60">Categorías populares</p>
              {index ? suggestionChips : <p className="text-sm text-[#2e1b40]/50">Cargando…</p>}
            </div>
          ) : !index ? (
            <p className="px-3 py-6 text-sm text-[#2e1b40]/60">Cargando…</p>
          ) : groups.length === 0 ? (
            <div className="space-y-4 px-3 py-6">
              <p className="text-[15px] text-[#2e1b40]">
                No encontramos nada para «{q}».
              </p>
              {suggestions.length > 0 && <p className="text-sm font-semibold text-[#2e1b40]/60">Prueba con:</p>}
              {suggestionChips}
            </div>
          ) : (
            <>
              {groups.map((g) => (
                <section key={g.kind} className="pt-3">
                  <h3 className="px-3 pb-1 text-xs font-bold uppercase tracking-wider text-[#2e1b40]/50">
                    {g.title}
                    {g.total > g.hits.length && (
                      <span className="font-normal normal-case tracking-normal"> · {g.total}</span>
                    )}
                  </h3>
                  <ul>
                    {g.hits.map((hit) => (
                      <HitRow key={hit.key} hit={hit} onPick={close} />
                    ))}
                  </ul>
                </section>
              ))}
              <div className="mx-3 mt-3 mb-2 grid gap-2">
                {hasProviders && (
                  <Link
                    href={providersHref}
                    onClick={close}
                    className="flex items-center justify-center gap-2 rounded-full bg-[#4c2f92] px-4 py-3 text-sm font-bold text-white active:bg-[#3d2575]"
                  >
                    <Store className="h-4 w-4" />
                    Ver proveedores con «{q}»
                  </Link>
                )}
                {hasEvents && (
                  <Link
                    href={eventsHref}
                    onClick={close}
                    className={`flex items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-bold ${
                      hasProviders
                        ? "border border-[#4c2f92] text-[#4c2f92] active:bg-[#4c2f92]/10"
                        : "bg-[#4c2f92] text-white active:bg-[#3d2575]"
                    }`}
                  >
                    <CalendarDays className="h-4 w-4" />
                    Ver eventos con «{q}»
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={openSearch}
        className="flex w-full items-center overflow-hidden rounded-full bg-white text-left shadow-lg"
      >
        <span className="flex-1 truncate px-6 py-3.5 text-sm text-gray-400 sm:text-base">
          {value.trim() || "Buscar servicios, proveedores..."}
        </span>
        <span className="mr-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#4c2f92] text-white">
          <Search className="h-5 w-5" />
        </span>
      </button>
      {mounted && open && createPortal(overlay, document.body)}
    </>
  );
}
