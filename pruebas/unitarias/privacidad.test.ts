// PRUEBAS DE DATOS PERSONALES
//
// Qué comprueban: que se oculten cédulas, teléfonos, correos y placas, y que no
// se dañen artículos, códigos, cifras ni valores en pesos.
// Sin internet ni claves.  Cómo se usan:  npm test
import { describe, expect, it } from "vitest";
import { ocultarDatos } from "../../servidor/privacidad.ts";

describe("ocultarDatos", () => {
  it.each([
    ["mi cédula es 1032456789", "1032456789"],
    ["documento 12.345.678", "12.345.678"],
    ["CC: 79.123.456", "79.123.456"],
    ["llámenme al 300 123 4567", "4567"],
    ["mi número es 3001234567", "3001234567"],
    ["escriban a alguien@correo.com", "alguien@correo.com"],
    ["mi carro de placa ABC123", "ABC123"],
    ["la moto abc12d", "abc12d"],
    ["placa XYZ 987", "XYZ 987"],
  ])("oculta el dato en «%s»", (texto, dato) => {
    const resultado = ocultarDatos(texto);
    expect(resultado).toContain("[dato oculto]");
    expect(resultado).not.toContain(dato);
  });

  it.each([
    "art 131 de la ley 769 de 2002",
    "ART 131, código D.4",
    "multa de 1.440 salarios",
    "me cobraron $1266222",
    "me cobraron 1.266.222 pesos",
    "salí con 30 mg en 2026",
    "¿puedo ir a 80 km/h?",
  ])("no cambia «%s»", (texto) => {
    expect(ocultarDatos(texto)).toBe(texto);
  });

  it("oculta varios datos en el mismo texto", () => {
    const resultado = ocultarDatos("cédula 1032456789 y placa ABC123");
    expect(resultado.match(/\[dato oculto\]/g)).toHaveLength(2);
  });
});
