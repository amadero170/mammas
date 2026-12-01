import { describe, expect, it } from "vitest";
import {
  eventMatches, fold, matchText, providerMatches, queryTokens, type SearchIndexEvent,
  type SearchIndexProvider,
} from "@/lib/search";

const index: { providers: SearchIndexProvider[]; events: SearchIndexEvent[] } = {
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
