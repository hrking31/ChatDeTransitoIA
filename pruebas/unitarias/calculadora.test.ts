// PRUEBAS DE LA CALCULADORA DE MULTAS
//
// Qué comprueban: que cada fila dé los pesos de la tabla del Ministerio de
// Transporte, que no invente valores y que avise si cambió el año.
//
// Cada enero: al actualizar valores-multas.ts hay que actualizar esta tabla.
// Sin internet ni claves.  Cómo se usan:  npm test
import { describe, expect, it } from "vitest";
import { calcularMulta } from "../../servidor/agente/calcular-multa.ts";

const EN_2026 = new Date("2026-06-15T12:00:00Z");

// Salarios mínimos diarios → pesos, copiado del concepto 20261340231211.
const OFICIAL: [number, string][] = [
  [4, "$168.813"],
  [8, "$337.627"],
  [15, "$633.111"],
  [30, "$1.266.222"],
  [45, "$1.899.211"],
  [90, "$3.798.544"],
  [135, "$5.697.755"],
  [180, "$7.597.087"],
  [270, "$11.395.631"],
  [360, "$15.194.054"],
  [540, "$22.791.141"],
  [720, "$30.388.229"],
  [1080, "$45.582.282"],
  [1440, "$60.776.457"],
];

describe("calcularMulta", () => {
  it.each(OFICIAL)("%i salarios son %s", (salarios, pesos) => {
    expect(calcularMulta(salarios, EN_2026)).toMatchObject({ disponible: true, valor: pesos, anio: 2026 });
  });

  it("acompaña el valor con el año y el aviso", () => {
    const multa = calcularMulta(30, EN_2026);
    expect(multa).toMatchObject({ aviso: expect.stringContaining("2026") });
    expect(multa).not.toHaveProperty("advertencia");
  });

  it.each([6, 5, 0, -30, 31])("no inventa un valor para %i salarios", (salarios) => {
    const multa = calcularMulta(salarios, EN_2026);
    expect(multa.disponible).toBe(false);
    expect(multa).not.toHaveProperty("valor");
  });

  it("advierte cuando la tabla es de un año anterior", () => {
    expect(calcularMulta(30, new Date("2027-02-01T12:00:00Z"))).toMatchObject({
      advertencia: expect.stringContaining("puede haber cambiado"),
    });
  });
});
