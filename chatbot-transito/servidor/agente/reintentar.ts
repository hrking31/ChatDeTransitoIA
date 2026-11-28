// REINTENTAR CUANDO GEMINI ESTÁ SATURADO
//
// Para qué sirve: que una saturación pasajera de Gemini (error 503) no haga
// fallar la pregunta.
//
// Qué hace:  ejecuta la tarea; si falla por saturación, espera y la repite. Con
//            ESPERAS_MS son hasta dos repeticiones. Otros errores, como quedarse
//            sin cupo (429), no se repiten.
//
// Modifica:  nada.
// Lo usan:   agente.ts, buscar-en-la-ley.ts y pruebas/probar-servidor.ts
const ESPERAS_MS = [2000, 5000];

function estaSaturado(fallo: unknown): boolean {
  const { status, message } = fallo as { status?: number; message?: string };
  return status === 503 || /\b503\b|UNAVAILABLE/.test(message ?? "");
}

export async function reintentar<T>(tarea: () => Promise<T>, esperas: number[] = ESPERAS_MS): Promise<T> {
  for (let intento = 0; ; intento++) {
    try {
      return await tarea();
    } catch (fallo) {
      if (intento >= esperas.length || !estaSaturado(fallo)) throw fallo;
      await new Promise((seguir) => setTimeout(seguir, esperas[intento]));
    }
  }
}
