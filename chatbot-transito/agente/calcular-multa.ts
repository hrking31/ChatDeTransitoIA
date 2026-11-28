// Pasa a pesos una multa dada en salarios mínimos diarios, con la tabla oficial.
// La cuenta la hace el programa y no el modelo, para evitar errores.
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
