// TABLA OFICIAL DE MULTAS DE TRÁNSITO. SE ACTUALIZA CADA AÑO.
//
// Para qué sirve: guardar en un solo lugar los números con los que se calcula
// una multa en pesos.
//
// Qué tiene:
//   anio            año al que corresponden los valores.
//   valorUVB        precio de una UVB (Unidad de Valor Básico) ese año.
//   uvbPorSalarios  cuántas UVB equivalen a los salarios que dice la ley.
//
// Modifica:  nada, solo contiene datos.
// Lo usa:    calcular-multa.ts
// Cada enero: cambiar anio y valorUVB, revisar la tabla y ejecutar npm run evaluar
// (hay preguntas que esperan los valores del año).
//
// De dónde salen:
// - Valor de la UVB 2026: Resolución 3488 de 2025 del Ministerio de Hacienda.
// - Equivalencia de salarios a UVB: Circular Externa 20264000000037 de 2026 del
//   Ministerio de Transporte, copiada en su concepto 20261340231211:
//   https://mintransporte.gov.co/info/mintransporte/media/anexos/MEXQ3BQm.pdf
//
// Las cantidades que no aparecen en esa tabla (por ejemplo, 6) no se calculan.
export const VALORES = {
  anio: 2026,
  valorUVB: 12110,
  /** Salarios mínimos diarios que dice la ley → UVB. */
  uvbPorSalarios: {
    4: 13.94,
    8: 27.88,
    15: 52.28,
    30: 104.56,
    45: 156.83,
    90: 313.67,
    135: 470.5,
    180: 627.34,
    270: 941.01,
    360: 1254.67,
    540: 1882.01,
    720: 2509.35,
    1080: 3764.02,
    1440: 5018.7,
  } as Record<number, number>,
};
