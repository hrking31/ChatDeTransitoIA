// PRUEBAS DE LOS DATOS DE LA LEY
//
// Qué comprueban: que datos/ley769.json esté completo después de extraerlo de
// nuevo: artículos 1 a 170, sin repetidos ni vacíos.
// Sin internet ni claves.  Cómo se usan:  npm test
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const { articulos } = JSON.parse(readFileSync(new URL("../../datos/ley769.json", import.meta.url), "utf8")) as {
  articulos: { numero: string; texto: string; estado: string }[];
};
const numeros = articulos.map((a) => a.numero);

describe("ley769.json", () => {
  it("tiene los artículos 1 a 170", () => {
    const faltan = Array.from({ length: 170 }, (_, i) => String(i + 1)).filter((n) => !numeros.includes(n));
    expect(faltan).toEqual([]);
  });

  it("no tiene artículos repetidos", () => {
    expect(new Set(numeros).size).toBe(numeros.length);
  });

  it("no tiene artículos vacíos ni pegados", () => {
    expect(articulos.filter((a) => a.texto.length < 30)).toEqual([]);
    expect(articulos.filter((a) => /\nART[IÍ]CULO\s*\d/.test(a.texto)).map((a) => a.numero)).toEqual([]);
  });

  it("marca cada artículo con un estado conocido", () => {
    expect(articulos.every((a) => ["vigente", "no_vigente", "revisar"].includes(a.estado))).toBe(true);
  });

  it("conserva el parágrafo del artículo 52, que una vez se perdió", () => {
    expect(articulos.find((a) => a.numero === "52")?.texto).toMatch(/PARÁGRAFO/);
  });
});
