// OCULTAR DATOS PERSONALES
//
// Para qué sirve: quitar datos personales de una pregunta ANTES de enviarla a
// Gemini y de guardarla.
//
// Qué oculta:  correos, teléfonos, cédulas y otros números de 7 dígitos o más,
//              números escritos después de "cédula", "documento" y similares, y
//              placas de carro (ABC123) y de moto (ABC12D).
// Qué respeta: artículos, códigos de infracción, cifras cortas y valores en
//              pesos con "$" o escritos con puntos.
//
// Modifica:  nada, devuelve un texto nuevo.
// Lo usan:   servidor/index.ts y pruebas/probar-servidor.ts
//
// Límite: NO detecta nombres ni direcciones, y puede fallar con datos escritos de
// formas poco comunes. La pantalla también debe pedir que no se escriban.

const OCULTO = "[dato oculto]";

const REGLAS: [RegExp, string][] = [
  // Correos.
  [/[^\s@]+@[^\s@]+\.[a-z]{2,}/gi, OCULTO],
  // Un número que viene después de la palabra que lo identifica, con o sin puntos.
  [
    /\b(c[eé]dula|c\.\s?c\.|cc|documento|identificaci[oó]n|nit|pasaporte)(\s*(?:n[uú]mero|no\.?|es|:|#)?\s*)\d[\d. -]{4,}\d/gi,
    `$1$2${OCULTO}`,
  ],
  // Celulares escritos con espacios o guiones: 300 123 4567.
  [/\b3\d{2}[ -]\d{3}[ -]?\d{4}\b/g, OCULTO],
  // Cualquier otro número largo seguido, salvo que sea un valor en pesos.
  [/(?<![$\d])(?<!\$ )\d{7,}/g, OCULTO],
  // Placas juntas (abc123, abc12d). Se excluyen "art" y "ley".
  [/\b(?!art|ley)[a-z]{3}(?:\d{3}|\d{2}[a-z])\b/gi, OCULTO],
  // Placas separadas: solo en mayúsculas, para no confundirlas con "art 131".
  [/\b(?!ART|LEY)[A-Z]{3}[ -](?:\d{3}|\d{2}[A-Z])\b/g, OCULTO],
];

export function ocultarDatos(texto: string): string {
  return REGLAS.reduce((resultado, [patron, cambio]) => resultado.replace(patron, cambio), texto);
}
