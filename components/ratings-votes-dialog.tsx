"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getProviderVotes, type ProviderVote } from "@/app/actions/ratings";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  providerId: string;
  providerName: string;
  avg: number;
  total: number;
  /** Abre el inicio de sesión cuando quien mira no tiene sesión. */
  onLogin: () => void;
};

function Stars({ score, size = "h-4 w-4" }: { score: number; size?: string }) {
  return (
    <span className="flex shrink-0 items-center gap-0.5" aria-label={`${score} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`${size} ${i <= Math.round(score) ? "fill-[#e5f34a] text-[#e5f34a]" : "fill-gray-300 text-gray-300"}`}
        />
      ))}
    </span>
  );
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

/** Lista de mamás que calificaron a un proveedor, con sus estrellas. */
export function RatingsVotesDialog({ open, onOpenChange, providerId, providerName, avg, total, onLogin }: Props) {
  const [state, setState] = useState<
    { status: "loading" } | { status: "ok"; votes: ProviderVote[] } | { status: "login" } | { status: "error"; error: string }
  >({ status: "loading" });

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setState({ status: "loading" });
    getProviderVotes(providerId)
      .then((res) => {
        if (cancelled) return;
        if (res.success) setState({ status: "ok", votes: res.votes });
        else if (res.requiresLogin) setState({ status: "login" });
        else setState({ status: "error", error: res.error });
      })
      .catch(() => !cancelled && setState({ status: "error", error: "No se pudieron cargar las calificaciones" }));
    return () => {
      cancelled = true;
    };
  }, [open, providerId]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="pr-6 text-left">{providerName}</DialogTitle>
          <DialogDescription asChild>
            <div className="flex items-center gap-2 text-left">
              <Stars score={avg} />
              <span className="text-sm font-bold text-gray-600">
                {avg} · {total} {total === 1 ? "calificación" : "calificaciones"}
              </span>
            </div>
          </DialogDescription>
        </DialogHeader>

        {state.status === "loading" && <p className="py-4 text-sm text-muted-foreground">Cargando…</p>}

        {state.status === "error" && <p className="py-4 text-sm text-red-600">{state.error}</p>}

        {state.status === "login" && (
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              Inicia sesión para ver qué mamás calificaron a este proveedor.
            </p>
            <Button
              className="w-full rounded-full bg-[#4c2f92] font-bold text-white hover:bg-[#3d2575]"
              onClick={() => {
                onOpenChange(false);
                onLogin();
              }}
            >
              Iniciar sesión
            </Button>
          </div>
        )}

        {state.status === "ok" &&
          (state.votes.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Todavía no tiene calificaciones.</p>
          ) : (
            <ul className="divide-y">
              {state.votes.map((v, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[#2e1b40]">
                      {v.nombre}
                      {v.mine && <span className="font-normal text-muted-foreground"> (tú)</span>}
                    </span>
                    <span className="block text-xs text-muted-foreground">{formatDate(v.created_at)}</span>
                  </span>
                  <Stars score={v.score} />
                </li>
              ))}
            </ul>
          ))}
      </DialogContent>
    </Dialog>
  );
}
