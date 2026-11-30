import { describe, expect, it } from "vitest";
import { displayHost, externalUrl, facebookUrl, instagramUrl, isSocialUrl, mapsUrl } from "@/lib/links";

describe("externalUrl", () => {
  it("agrega https:// cuando falta", () => {
    expect(externalUrl("www.lacruzmarket.com")).toBe("https://www.lacruzmarket.com/");
  });
  it("respeta http y https", () => {
    expect(externalUrl("http://ejemplo.com/a")).toBe("http://ejemplo.com/a");
    expect(externalUrl("https://ejemplo.com")).toBe("https://ejemplo.com/");
  });
  it("quita espacios alrededor", () => {
    expect(externalUrl("  ejemplo.com  ")).toBe("https://ejemplo.com/");
  });
  it("devuelve null si está vacío", () => {
    expect(externalUrl("")).toBeNull();
    expect(externalUrl("   ")).toBeNull();
    expect(externalUrl(null)).toBeNull();
    expect(externalUrl(undefined)).toBeNull();
  });
  it("devuelve null si no parece un dominio", () => {
    expect(externalUrl(" lancycreaciones")).toBeNull();
    expect(externalUrl("https;//www,instagram.com")).toBeNull();
    expect(externalUrl("mi sitio.com")).toBeNull();
  });
});

describe("displayHost", () => {
  it("muestra solo el dominio sin www", () => {
    expect(displayHost("https://www.32auctions.com/waldorf")).toBe("32auctions.com");
  });
  it("devuelve el texto si no es un link válido", () => {
    expect(displayHost("sin link")).toBe("sin link");
    expect(displayHost("")).toBeNull();
  });
});

describe("instagramUrl", () => {
  it("convierte @usuario en link", () => {
    expect(instagramUrl("@la_cruz_market")).toBe("https://instagram.com/la_cruz_market");
  });
  it("convierte usuario suelto en link", () => {
    expect(instagramUrl("la_cruz_market")).toBe("https://instagram.com/la_cruz_market");
    expect(instagramUrl("diseno.natural")).toBe("https://instagram.com/diseno.natural");
  });
  it("repara links sin protocolo o con la primera letra cortada", () => {
    expect(instagramUrl("instagram.com/mamas")).toBe("https://instagram.com/mamas");
    expect(instagramUrl("nstagram.com/disenonatural.vallarta/")).toBe(
      "https://instagram.com/disenonatural.vallarta/"
    );
  });
  it("normaliza links completos", () => {
    expect(instagramUrl("https://www.instagram.com/karen/")).toBe("https://instagram.com/karen/");
  });
  it("descarta basura en vez de armar un link roto", () => {
    expect(instagramUrl("https;//www,instagram.com")).toBeNull();
    expect(instagramUrl("")).toBeNull();
    expect(instagramUrl("@")).toBeNull();
  });
  it("nunca arma https://@usuario", () => {
    expect(instagramUrl("@usuario")).not.toContain("https://@");
  });
});

describe("facebookUrl", () => {
  it("convierte usuario en link", () => {
    expect(facebookUrl("lacruzmarket")).toBe("https://facebook.com/lacruzmarket");
  });
  it("respeta links de compartir y perfiles", () => {
    expect(facebookUrl("https://www.facebook.com/share/1ECXhaWyyX/")).toBe(
      "https://facebook.com/share/1ECXhaWyyX/"
    );
    expect(facebookUrl("https://www.facebook.com/profile.php?id=615")).toBe(
      "https://facebook.com/profile.php?id=615"
    );
  });
  it("devuelve null si está vacío", () => {
    expect(facebookUrl("  ")).toBeNull();
  });
});

describe("mapsUrl", () => {
  it("usa el link de Maps si existe", () => {
    expect(mapsUrl("https://maps.app.goo.gl/abc", "Calle 1")).toBe("https://maps.app.goo.gl/abc");
  });
  it("arma una búsqueda con la dirección si no hay link", () => {
    expect(mapsUrl(null, "Av. México 1234, Bucerías")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Av.%20M%C3%A9xico%201234%2C%20Bucer%C3%ADas"
    );
  });
  it("devuelve null si no hay link ni dirección", () => {
    expect(mapsUrl("", "  ")).toBeNull();
  });
});

describe("isSocialUrl", () => {
  it("detecta Instagram y Facebook", () => {
    expect(isSocialUrl("https://www.facebook.com/x")).toBe(true);
    expect(isSocialUrl("instagram.com/x")).toBe(true);
  });
  it("no marca sitios propios", () => {
    expect(isSocialUrl("https://www.nd-concepts.com/")).toBe(false);
    expect(isSocialUrl("")).toBe(false);
  });
});
