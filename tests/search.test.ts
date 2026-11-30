import { describe, expect, it } from "vitest";
import {
  eventMatches,
  fold,
  makeSnippet,
  matchText,
  providerMatches,
  queryTokens,
  searchIndex,
  type SearchIndex,
} from "@/lib/search";

const index: SearchIndex = {
  zonas: ["Bucerías", "Puerto Vallarta", "Amapas"],
  providers: [
    {
      id: "p1",
      nombre: "Pesca y Buceo Bahía",
      descripcion: "Tours de pesca",
      zona: "Bucerías",
      categorias: ["Tours"],
      tags: ["Buceo"],
    },
    {
      id: "p2",
      nombre: "Escuela de Natación",
      descripcion: "Clases de natación para niños y también clases de buceo los sábados en la marina.",
      zona: "Puerto Vallarta",
      categorias: ["Clases especiales"],
      tags: ["natación"],
    },
    {
      id: "p3",
      nombre: "Panadería La Cruz",
      descripcion: "Pan embucetado artesanal",
      zona: "Bucerías",
      categorias: ["Repostería"],
      tags: [],
    },
  ],
  events: [
    {
      id: "e1",
      titulo: "Taller de Lactancia",
      descripcion: "Para mamás",
      zona: "Bucerías",
      ubicacion: "Centro Comunitario",
      tags: [],
      fecha_inicio: "2026-12-12T00:00:00Z",
      modalidad: "presencial",
    },
    {
      id: "e2",
      titulo: "Subasta navideña",
      descripcion: "Subasta a beneficio",
      zona: null,
      ubicacion: "En línea",
      tags: [],
      fecha_inicio: "2026-12-01T00:00:00Z",
      modalidad: "en_linea",
    },
  ],
};

describe("fold", () => {
  it("quita acentos y mayúsculas sin cambiar la longitud", () => {
    expect(fold("Bucerías Ñ")).toBe("bucerias n");
    expect(fold("Bucerías").length).toBe("Bucerías".length);
  });
});

describe("queryTokens", () => {
  it("separa en palabras normalizadas", () => {
    expect(queryTokens("  Clases  BUCEO ")).toEqual(["clases", "buceo"]);
  });
});

describe("matchText", () => {
  it("coincide al inicio de palabra, sin acentos", () => {
    expect(matchText("Bucerías", ["buce"])).toEqual([0, 4]);
    expect(matchText("clases de buceo", ["buce"])).toEqual([10, 14]);
  });
  it("no coincide a la mitad de una palabra", () => {
    expect(matchText("Pan embucetado", ["buce"])).toBeNull();
  });
  it("exige todas las palabras", () => {
    expect(matchText("clases de buceo", ["clases", "buce"])).toEqual([0, 6]);
    expect(matchText("clases de natación", ["clases", "buce"])).toBeNull();
  });
});

describe("makeSnippet", () => {
  it("recorta alrededor de la coincidencia y marca el tramo", () => {
    const text = "Clases de natación para niños y también clases de buceo los sábados en la marina de Nuevo Vallarta.";
    const m = matchText(text, ["buceo"])!;
    const snip = makeSnippet(text, m, 15, 15);
    expect(snip.text.startsWith("…")).toBe(true);
    expect(snip.text.endsWith("…")).toBe(true);
    expect(snip.text.slice(snip.match[0], snip.match[1])).toBe("buceo");
  });
  it("no agrega puntos suspensivos si el texto es corto", () => {
    const snip = makeSnippet("buceo", [0, 5]);
    expect(snip).toEqual({ text: "buceo", match: [0, 5] });
  });
});

describe("searchIndex", () => {
  it("agrupa «buce» por tipo de coincidencia", () => {
    const groups = searchIndex(index, "buce");
    const kinds = groups.map((g) => g.kind);
    expect(kinds).toEqual(["zona", "tag", "proveedor", "evento", "descripcion"]);

    const zona = groups.find((g) => g.kind === "zona")!;
    expect(zona.hits[0]).toMatchObject({ label: "Bucerías", sublabel: "2 proveedores", href: "/directorio?zona=Bucer%C3%ADas" });

    expect(groups.find((g) => g.kind === "proveedor")!.hits.map((h) => h.label)).toEqual(["Pesca y Buceo Bahía"]);
    expect(groups.find((g) => g.kind === "evento")!.hits.map((h) => h.label)).toEqual(["Taller de Lactancia"]);

    const desc = groups.find((g) => g.kind === "descripcion")!;
    expect(desc.hits.map((h) => h.label)).toEqual(["Escuela de Natación"]);
    const snip = desc.hits[0].snippet!;
    expect(snip.text.slice(snip.match[0], snip.match[1]).toLowerCase()).toBe("buce");
  });

  it("no repite como tag lo que ya es categoría", () => {
    const groups = searchIndex(
      { ...index, providers: [{ ...index.providers[0], categorias: ["Buceo"], tags: ["buceo"] }] },
      "buceo"
    );
    expect(groups.find((g) => g.kind === "categoria")!.hits).toHaveLength(1);
    expect(groups.find((g) => g.kind === "tag")).toBeUndefined();
  });

  it("muestra zonas del catálogo aunque no tengan proveedores", () => {
    const zona = searchIndex(index, "amap").find((g) => g.kind === "zona")!;
    expect(zona.hits[0]).toMatchObject({ label: "Amapas", sublabel: "Sin proveedores aún" });
  });

  it("encuentra eventos en línea", () => {
    const evento = searchIndex(index, "en linea").find((g) => g.kind === "evento")!;
    expect(evento.hits[0]).toMatchObject({ label: "Subasta navideña", sublabel: "01/12 · En línea" });
  });

  it("limita los resultados por grupo y reporta el total", () => {
    const many: SearchIndex = {
      zonas: [],
      events: [],
      providers: Array.from({ length: 7 }, (_, i) => ({
        id: `x${i}`,
        nombre: `Yoga ${i}`,
        descripcion: null,
        zona: null,
        categorias: [],
        tags: [],
      })),
    };
    const prov = searchIndex(many, "yoga", 4)[0];
    expect(prov.hits).toHaveLength(4);
    expect(prov.total).toBe(7);
  });

  it("no busca con menos de 2 letras", () => {
    expect(searchIndex(index, "b")).toEqual([]);
    expect(searchIndex(index, "  ")).toEqual([]);
  });
});

describe("providerMatches (directorio)", () => {
  const paula = {
    nombre: "Dr. Paula Gutiérrez",
    descripcion: "Rejuvenecimiento Facial, Medicina estética",
    zona: "Bahía de Banderas",
    categorias: ["Belleza"],
    tags: ["Estética y belleza"],
  };
  it("no coincide por texto que solo está en links (doctoralia.com)", () => {
    expect(providerMatches(paula, queryTokens("doctor"))).toBe(false);
  });
  it("coincide por nombre, descripción, zona, categoría o tag", () => {
    expect(providerMatches(paula, queryTokens("paula"))).toBe(true);
    expect(providerMatches(paula, queryTokens("medicina"))).toBe(true);
    expect(providerMatches(paula, queryTokens("bahia"))).toBe(true);
    expect(providerMatches(paula, queryTokens("belleza"))).toBe(true);
    expect(providerMatches(paula, queryTokens("estetica"))).toBe(true);
  });
  it("coincide igual que el buscador rápido", () => {
    for (const q of ["buce", "clases buceo", "pesca", "embucetado", "tours"]) {
      const tokens = queryTokens(q);
      const enBuscador = new Set(
        searchIndex(index, q, 99)
          .filter((g) => g.kind === "proveedor" || g.kind === "descripcion")
          .flatMap((g) => g.hits.map((h) => h.href))
      );
      for (const p of index.providers) {
        if (enBuscador.has(`/directorio?id=${p.id}`)) expect(providerMatches(p, tokens)).toBe(true);
      }
    }
  });
  it("sin búsqueda, todo coincide", () => {
    expect(providerMatches(paula, [])).toBe(true);
  });
});

describe("eventMatches (/eventos)", () => {
  it("encuentra por título, zona y modalidad en línea", () => {
    expect(eventMatches(index.events[0], queryTokens("lactancia"))).toBe(true);
    expect(eventMatches(index.events[0], queryTokens("bucerias"))).toBe(true);
    expect(eventMatches(index.events[1], queryTokens("en linea"))).toBe(true);
  });
  it("no coincide a la mitad de una palabra", () => {
    expect(eventMatches(index.events[0], queryTokens("actancia"))).toBe(false);
  });
});
