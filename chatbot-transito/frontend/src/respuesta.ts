// ANALIZAR LA RESPUESTA
//
// Para qué sirve: sacar del texto lo que la pantalla muestra destacado.
//
//   valorDeMulta    la cifra en pesos para la tarjeta de la multa. Solo si la
//                   respuesta habla de una multa, infracción o sanción, tiene UNA
//                   sola cifra distinta y no es una cifra que escribió la
//                   persona. Si hay duda, no destaca nada (el texto completo
//                   siempre se muestra).
//   ordenarFuentes  pone primero los textos que la respuesta menciona; el
//                   servidor envía todos los que consultó.
//
// Modifica:  nada.
// Lo usa:    Mensajes.tsx
const PESOS = /\$\s?\d{1,3}(?:\.\d{3})+/g;

export function valorDeMulta(respuesta: string, pregunta: string): { valor: string; anio?: string } | null {
  const valores = [...new Set(respuesta.match(PESOS) ?? [])];
  if (valores.length !== 1 || !/multa|infracci|sanci/i.test(respuesta)) return null;
  if (pregunta.includes(valores[0].replace(/\$\s?/, ""))) return null;
  return { valor: valores[0], anio: respuesta.match(/\b20\d{2}\b/g)?.find((a) => Number(a) >= 2024) };
}

export function ordenarFuentes(fuentes: string[], respuesta: string): string[] {
  const texto = respuesta.toLowerCase();
  const mencionada = (fuente: string) => {
    const [, numero, detalle] = fuente.match(/^art\. ([^,]+)(?:, (.+))?$/) ?? [];
    // Un código de infracción (D.4) debe aparecer tal cual; si no, basta el artículo.
    if (detalle && /^[A-H](\.\d+)?$/.test(detalle)) return new RegExp(`\\b${detalle}(?!\\d)`).test(respuesta);
    return new RegExp(`(art\\.|artículo)\\s*${numero?.toLowerCase()}(?![\\w-])`).test(texto);
  };
  return [...fuentes].sort((a, b) => Number(mencionada(b)) - Number(mencionada(a)));
}
