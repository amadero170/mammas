import { describe, expect, it } from "vitest";
import { eventPlaceFields, UBICACION_EN_LINEA, validateEvent } from "@/lib/events";

const base = {
  titulo: "Taller",
  descripcion: "Descripción",
  fecha_inicio: "2026-12-12",
};

describe("validateEvent: presencial", () => {
  it("acepta un evento completo", () => {
    expect(validateEvent({ ...base, zona: "Bucerías", ubicacion: "Plaza" })).toBeNull();
  });
  it("exige zona y ubicación", () => {
    expect(validateEvent({ ...base, ubicacion: "Plaza" })).toMatch(/zona/);
    expect(validateEvent({ ...base, zona: "Bucerías", ubicacion: "  " })).toMatch(/ubicación/);
  });
  it("exige título, descripción y fecha", () => {
    expect(validateEvent({ ...base, titulo: " " })).toMatch(/título/);
    expect(validateEvent({ ...base, descripcion: "" })).toMatch(/descripción/);
    expect(validateEvent({ ...base, fecha_inicio: "" })).toMatch(/fecha de inicio/);
  });
  it("rechaza fecha de fin anterior a la de inicio", () => {
    expect(
      validateEvent({ ...base, zona: "Bucerías", ubicacion: "Plaza", fecha_fin: "2026-08-08" })
    ).toMatch(/fecha de fin/);
  });
  it("rechaza un link inválido", () => {
    expect(
      validateEvent({ ...base, zona: "Bucerías", ubicacion: "Plaza", link_externo: "no es link" })
    ).toMatch(/link/);
  });
});

describe("validateEvent: en línea", () => {
  const online = { ...base, modalidad: "en_linea" as const };
  it("no pide zona ni ubicación", () => {
    expect(validateEvent({ ...online, link_externo: "https://zoom.us/j/123" })).toBeNull();
  });
  it("exige el link", () => {
    expect(validateEvent(online)).toMatch(/link/);
  });
});

describe("eventPlaceFields", () => {
  it("en línea: limpia zona, dirección y mapa, y guarda 'En línea'", () => {
    expect(
      eventPlaceFields({
        modalidad: "en_linea",
        ubicacion: "Bucerias",
        zona: "Bahía de Banderas",
        google_maps_link: "https://maps.app.goo.gl/x",
        link_externo: "www.32auctions.com/waldorf",
      })
    ).toEqual({
      modalidad: "en_linea",
      ubicacion: UBICACION_EN_LINEA,
      zona: null,
      direccion: null,
      google_maps_link: null,
      link_externo: "https://www.32auctions.com/waldorf",
    });
  });
  it("presencial: recorta espacios y usa null para lo vacío", () => {
    expect(
      eventPlaceFields({ ubicacion: "  Plaza  ", zona: "", google_maps_link: " ", link_externo: "" })
    ).toEqual({
      modalidad: "presencial",
      ubicacion: "Plaza",
      zona: null,
      direccion: null,
      google_maps_link: null,
      link_externo: null,
    });
  });
});
