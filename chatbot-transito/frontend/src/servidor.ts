// HABLAR CON EL SERVIDOR
//
// Para qué sirve: enviar una pregunta a servidor/index.ts (publicado en
// Cloudflare) y devolver su respuesta o un aviso que la persona entienda.
//
// La pantalla no tiene claves: solo conoce la dirección del servidor, que es
// pública. Para probar contra otro servidor: variable VITE_URL_SERVIDOR.
// Cada pregunta se envía sola: el servidor no recuerda las anteriores.
export const LARGO_MAXIMO = 500;

const URL_SERVIDOR: string =
  import.meta.env.VITE_URL_SERVIDOR ?? "https://chatbot-transito-api.hrking31.workers.dev/preguntar";

export type Resultado = { ok: true; respuesta: string; fuentes: string[] } | { ok: false; error: string };

export async function enviarPregunta(pregunta: string): Promise<Resultado> {
  try {
    const respuesta = await fetch(URL_SERVIDOR, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pregunta }),
      signal: AbortSignal.timeout(60_000),
    });
    const datos = (await respuesta.json()) as { respuesta?: string; fuentes?: string[]; error?: string };
    if (respuesta.ok && datos.respuesta) {
      return { ok: true, respuesta: datos.respuesta, fuentes: datos.fuentes ?? [] };
    }
    return { ok: false, error: datos.error ?? "No pude responder. Intenta de nuevo." };
  } catch {
    return {
      ok: false,
      error: navigator.onLine
        ? "No pude conectar con el servidor. Intenta de nuevo."
        : "No hay conexión a internet.",
    };
  }
}
