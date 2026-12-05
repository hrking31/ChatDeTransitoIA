// CALCULADORA DE MULTAS (herramienta del agente)
//
// Para qué sirve: decir cuánto vale en pesos una multa que la ley expresa en
// salarios mínimos diarios.
//
// Qué hace:
//   1. Busca en la tabla oficial cuántas UVB equivalen a esos salarios.
//   2. Multiplica por el precio de la UVB del año.
//   3. Devuelve el valor con un aviso. Si la cantidad no está en la tabla, dice
//      que no hay cifra oficial; nunca la estima. Si el año ya cambió, advierte.
//
// Ejemplo:   calcularMulta(30)  →  $1.266.222 (2026)
// Necesita:  valores-multas.ts. No usa internet.
// Modifica:  nada.
// Lo usa:    agente.ts
//
// La cuenta la hace el programa y no el modelo, para evitar errores.
// No calcula descuentos.
import { VALORES } from "./valores-multas.ts";

export type Multa =
  | {
      disponible: true;
      salarios: number;
      uvb: number;
      valor: string;
      anio: number;
      aviso: string;
      advertencia?: string;
    }
  | { disponible: false; salarios: number; motivo: string };

export function calcularMulta(salarios: number, hoy = new Date()): Multa {
  const uvb = VALORES.uvbPorSalarios[salarios];
  if (uvb === undefined) {
    return {
      disponible: false,
      salarios,
      motivo: `La tabla oficial de ${VALORES.anio} no trae un valor para ${salarios} salarios mínimos diarios.`,
    };
  }
  // Se multiplica en centésimas de UVB para que los decimales no alteren el redondeo.
  const pesos = Math.round((Math.round(uvb * 100) * VALORES.valorUVB) / 100);
  return {
    disponible: true,
    salarios,
    uvb,
    valor: `$${pesos.toLocaleString("es-CO")}`,
    anio: VALORES.anio,
    aviso: `Valor de ${VALORES.anio}; puede variar un poco según el organismo de tránsito.`,
    ...(hoy.getFullYear() !== VALORES.anio && {
      advertencia: `El valor es de ${VALORES.anio} y puede haber cambiado.`,
    }),
  };
}
