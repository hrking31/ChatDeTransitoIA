// EL SERVIDOR: la puerta de entrada del chat (Cloudflare Worker)
//
// Para qué sirve: recibir las preguntas de la pantalla del chat y contestarlas,
// sin que las claves lleguen nunca al navegador.
//
// Qué hace con cada petición:
//   1. Solo atiende a las páginas de ORIGENES_PERMITIDOS.
//   2. Solo acepta enviar una pregunta: POST /preguntar  { "pregunta": "..." }
//   3. Rechaza preguntas vacías o de más de LARGO_MAXIMO caracteres.
//   4. Revisa el límite de consultas.
//   5. Oculta los datos personales de la pregunta.
//   6. Llama al agente.
//   7. Guarda la consulta en la tabla "consultas" (origen "web") y, cada hora,
//      borra las antiguas.
//   8. Devuelve  { "respuesta": "...", "fuentes": [...] }  o  { "error": "..." }
//
// Necesita:  las claves DATABASE_URL y GEMINI_API_KEY. En Cloudflare se guardan
//            como secretos; en las pruebas salen del archivo .env.
// Modifica:  las tablas "consultas" y "visitas". Cada pregunta gasta cuota de
//            Gemini.
// Usa:       agente/agente.ts, agente/registro.ts, limite.ts y privacidad.ts
// Lo usan:   pruebas/probar-servidor.ts (y luego la pantalla del chat).
//
// Cómo se prueba:  npm run probar-servidor
//
// Revisar el origen NO es suficiente protección (fuera de un navegador se puede
// falsificar): lo que protege la cuota es el límite de consultas.
import { GoogleGenAI } from "@google/genai";
import { neon } from "@neondatabase/serverless";
import { preguntar, type Respuesta } from "./agente/agente.ts";
import { borrarAntiguos, mensajeSeguro, prepararRegistro, registrar } from "./agente/registro.ts";
import { codigoDeVisitante, pedirTurno, prepararLimite } from "./limite.ts";
import { ocultarDatos } from "./privacidad.ts";

export interface Entorno {
  DATABASE_URL: string;
  GEMINI_API_KEY: string;
}

/** Páginas que pueden usar el servidor: la publicada en Firebase y la del PC. */
const ORIGENES_PERMITIDOS = new Set([
  "https://chat-transito.web.app",
  "https://chat-transito.firebaseapp.com",
  "http://localhost:5173",
]);
const LARGO_MAXIMO = 500;

/** Las tablas se comprueban una sola vez mientras el servidor siga activo. */
let tablasListas = false;
let ultimaLimpieza = 0;
const UNA_HORA = 3_600_000;

function responder(estado: number, cuerpo: object, origen?: string): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...(origen && { "Access-Control-Allow-Origin": origen, Vary: "Origin" }),
    },
  });
}

async function leerPregunta(request: Request): Promise<string | null> {
  try {
    const cuerpo = (await request.json()) as { pregunta?: unknown } | null;
    return typeof cuerpo?.pregunta === "string" ? cuerpo.pregunta.trim() : null;
  } catch {
    return null;
  }
}

/** Traduce el error a un mensaje para la persona, sin detalles internos. */
function avisoDeError(error: string): [number, string] {
  if (/429|RESOURCE_EXHAUSTED/.test(error)) return [429, "Se alcanzó el límite de consultas. Intenta más tarde."];
  if (/503|UNAVAILABLE/.test(error)) return [503, "El servicio está saturado. Intenta en un momento."];
  return [500, "No pude responder. Intenta de nuevo."];
}

export default {
  async fetch(request: Request, env: Entorno): Promise<Response> {
    const origen = request.headers.get("Origin");
    if (!origen || !ORIGENES_PERMITIDOS.has(origen)) return responder(403, { error: "Origen no permitido." });

    if (new URL(request.url).pathname !== "/preguntar") {
      return responder(404, { error: "Dirección no encontrada." }, origen);
    }
    // Antes de enviar la pregunta, el navegador consulta si tiene permiso.
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origen,
          "Access-Control-Allow-Methods": "POST",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          Vary: "Origin",
        },
      });
    }
    if (request.method !== "POST") return responder(405, { error: "Método no permitido." }, origen);

    const pregunta = await leerPregunta(request);
    if (!pregunta) return responder(400, { error: "Escribe una pregunta." }, origen);
    if (pregunta.length > LARGO_MAXIMO) {
      return responder(400, { error: `La pregunta no puede pasar de ${LARGO_MAXIMO} caracteres.` }, origen);
    }

    const { DATABASE_URL: url, GEMINI_API_KEY: clave } = env;
    if (!url || !clave) {
      console.error("Faltan las claves del servidor.");
      return responder(500, { error: "El servidor no está configurado." }, origen);
    }
    const sql = neon(url);
    const gemini = new GoogleGenAI({ apiKey: clave });

    // Sin poder contar las consultas no se atiende: así la cuota queda protegida.
    try {
      if (!tablasListas) {
        await prepararLimite(sql);
        await prepararRegistro(sql);
        tablasListas = true;
      }
      // Cloudflare informa en este dato la dirección de quien pregunta.
      const direccion = request.headers.get("CF-Connecting-IP") ?? "desconocida";
      const aviso = await pedirTurno(sql, await codigoDeVisitante(direccion, url));
      if (aviso) return responder(429, { error: aviso }, origen);
    } catch (fallo) {
      console.error("No se pudo revisar el límite:", mensajeSeguro(fallo, [url, clave]));
      return responder(500, { error: "No pude responder. Intenta de nuevo." }, origen);
    }

    // Desde aquí solo se usa la pregunta sin datos personales.
    const preguntaSegura = ocultarDatos(pregunta);
    const inicio = Date.now();
    let respuesta: Respuesta | null = null;
    let error: string | null = null;
    try {
      respuesta = await preguntar(sql, gemini, preguntaSegura);
    } catch (fallo) {
      error = mensajeSeguro(fallo, [url, clave]);
      console.error("Falló el agente:", error);
    }

    // Si el registro falla, la persona igual recibe su respuesta.
    try {
      const duracionMs = Date.now() - inicio;
      await registrar(sql, { origen: "web", pregunta: preguntaSegura, respuesta, error, duracionMs });
      if (Date.now() - ultimaLimpieza > UNA_HORA) {
        await borrarAntiguos(sql);
        ultimaLimpieza = Date.now();
      }
    } catch (fallo) {
      console.error("No se guardó el registro:", mensajeSeguro(fallo, [url, clave]));
    }

    if (!respuesta) {
      const [estado, mensaje] = avisoDeError(error ?? "");
      return responder(estado, { error: mensaje }, origen);
    }
    return responder(200, { respuesta: respuesta.texto, fuentes: respuesta.fuentes }, origen);
  },
};
