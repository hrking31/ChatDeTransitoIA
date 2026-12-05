// EL SERVIDOR: la puerta de entrada del chat (Cloudflare Worker)
//
// Para qué sirve: recibir las preguntas de la pantalla del chat y contestarlas,
// sin que las claves lleguen nunca al navegador.
//
// Qué hace con cada petición:
//   1. Solo atiende a las páginas de ORIGENES_PERMITIDOS.
//   2. Solo acepta dos envíos:
//        POST /preguntar    { "pregunta": "..." }
//        POST /transcribir  el audio grabado, para pasarlo a texto
//   3. Rechaza preguntas vacías o de más de LARGO_MAXIMO caracteres, y audios
//      vacíos, de otro formato o de más de BYTES_MAXIMOS.
//   4. Revisa el límite de consultas (los audios se cuentan aparte).
//   5. Oculta los datos personales de la pregunta o de lo transcrito.
//   6. Llama al agente (o, con un audio, solo lo transcribe).
//   7. Guarda la consulta en la tabla "consultas" (origen "web") y, cada hora,
//      borra las antiguas. Los audios y sus transcripciones no se guardan.
//   8. Devuelve  { "respuesta": "...", "fuentes": [...] },  { "texto": "..." }
//      o  { "error": "..." }
//
// Necesita:  las claves DATABASE_URL y GEMINI_API_KEY. En Cloudflare se guardan
//            como secretos; en las pruebas salen del archivo .env.
// Modifica:  las tablas "consultas" y "visitas". Cada pregunta y cada audio gastan
//            cuota de Gemini.
// Usa:       agente/agente.ts, agente/transcribir.ts, agente/registro.ts,
//            limite.ts y privacidad.ts
// Lo usan:   la pantalla del chat y pruebas/probar-servidor.ts
//
// Cómo se prueba:  npm run probar-servidor
//
// Revisar el origen NO es suficiente protección (fuera de un navegador se puede
// falsificar): lo que protege la cuota es el límite de consultas.
import { Buffer } from "node:buffer";
import { GoogleGenAI } from "@google/genai";
import { neon } from "@neondatabase/serverless";
import { preguntar, type Respuesta } from "./agente/agente.ts";
import type { Sql } from "./agente/buscar-en-la-ley.ts";
import { borrarAntiguos, mensajeSeguro, prepararRegistro, registrar } from "./agente/registro.ts";
import { transcribir } from "./agente/transcribir.ts";
import { codigoDeVisitante, pedirTurno, PREFIJO_DE_VOZ, prepararLimite } from "./limite.ts";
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
/** Sobra para los 30 segundos que graba la pantalla. */
export const BYTES_MAXIMOS = 1_500_000;
/** Formato que envía el navegador → nombre que entiende Gemini. */
const FORMATOS_DE_AUDIO = new Map([
  ["audio/webm", "audio/webm"],
  ["audio/mp4", "audio/m4a"],
  ["audio/ogg", "audio/ogg"],
]);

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
function avisoDeError(error: string, porDefecto = "No pude responder. Intenta de nuevo."): [number, string] {
  if (/429|RESOURCE_EXHAUSTED/.test(error)) return [429, "Se alcanzó el límite de consultas. Intenta más tarde."];
  if (/503|UNAVAILABLE/.test(error)) return [503, "El servicio está saturado. Intenta en un momento."];
  return [500, porDefecto];
}

/**
 * Conecta con los servicios y pide turno. Devuelve la respuesta de rechazo si no
 * se puede atender. Sin poder contar las consultas no se atiende: así la cuota
 * queda protegida.
 */
async function conectar(
  request: Request,
  env: Entorno,
  origen: string,
  prefijo = "",
): Promise<Response | { sql: Sql; gemini: GoogleGenAI; secretos: string[] }> {
  const { DATABASE_URL: url, GEMINI_API_KEY: clave } = env;
  if (!url || !clave) {
    console.error("Faltan las claves del servidor.");
    return responder(500, { error: "El servidor no está configurado." }, origen);
  }
  const sql = neon(url);
  try {
    if (!tablasListas) {
      await prepararLimite(sql);
      await prepararRegistro(sql);
      tablasListas = true;
    }
    // Cloudflare informa en este dato la dirección de quien pregunta.
    const direccion = request.headers.get("CF-Connecting-IP") ?? "desconocida";
    const aviso = await pedirTurno(sql, prefijo + (await codigoDeVisitante(direccion, url)));
    if (aviso) return responder(429, { error: aviso }, origen);
  } catch (fallo) {
    console.error("No se pudo revisar el límite:", mensajeSeguro(fallo, [url, clave]));
    return responder(500, { error: "No pude responder. Intenta de nuevo." }, origen);
  }
  return { sql, gemini: new GoogleGenAI({ apiKey: clave }), secretos: [url, clave] };
}

async function atenderPregunta(request: Request, env: Entorno, origen: string): Promise<Response> {
  const pregunta = await leerPregunta(request);
  if (!pregunta) return responder(400, { error: "Escribe una pregunta." }, origen);
  if (pregunta.length > LARGO_MAXIMO) {
    return responder(400, { error: `La pregunta no puede pasar de ${LARGO_MAXIMO} caracteres.` }, origen);
  }

  const conexion = await conectar(request, env, origen);
  if (conexion instanceof Response) return conexion;
  const { sql, gemini, secretos } = conexion;

  // Desde aquí solo se usa la pregunta sin datos personales.
  const preguntaSegura = ocultarDatos(pregunta);
  const inicio = Date.now();
  let respuesta: Respuesta | null = null;
  let error: string | null = null;
  try {
    respuesta = await preguntar(sql, gemini, preguntaSegura);
  } catch (fallo) {
    error = mensajeSeguro(fallo, secretos);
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
    console.error("No se guardó el registro:", mensajeSeguro(fallo, secretos));
  }

  if (!respuesta) {
    const [estado, mensaje] = avisoDeError(error ?? "");
    return responder(estado, { error: mensaje }, origen);
  }
  return responder(200, { respuesta: respuesta.texto, fuentes: respuesta.fuentes }, origen);
}

async function atenderAudio(request: Request, env: Entorno, origen: string): Promise<Response> {
  const tipo = (request.headers.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase();
  const formato = FORMATOS_DE_AUDIO.get(tipo);
  if (!formato) return responder(400, { error: "Ese formato de audio no se admite." }, origen);
  const muyLargo = () => responder(413, { error: "El audio es demasiado largo." }, origen);
  // Si el navegador anuncia un tamaño excesivo, ni siquiera se lee.
  if (Number(request.headers.get("Content-Length") ?? 0) > BYTES_MAXIMOS) return muyLargo();
  const audio = await request.arrayBuffer();
  if (!audio.byteLength) return responder(400, { error: "No llegó ningún audio." }, origen);
  if (audio.byteLength > BYTES_MAXIMOS) return muyLargo();

  const conexion = await conectar(request, env, origen, PREFIJO_DE_VOZ);
  if (conexion instanceof Response) return conexion;

  try {
    const dicho = await transcribir(conexion.gemini, Buffer.from(audio).toString("base64"), formato);
    if (!dicho) return responder(422, { error: "No escuché ninguna pregunta. Intenta de nuevo." }, origen);
    return responder(200, { texto: ocultarDatos(dicho).slice(0, LARGO_MAXIMO) }, origen);
  } catch (fallo) {
    const error = mensajeSeguro(fallo, conexion.secretos);
    console.error("Falló la transcripción:", error);
    const [estado, mensaje] = avisoDeError(error, "No pude entender el audio. Intenta de nuevo o escribe tu pregunta.");
    return responder(estado, { error: mensaje }, origen);
  }
}

export default {
  async fetch(request: Request, env: Entorno): Promise<Response> {
    const origen = request.headers.get("Origin");
    if (!origen || !ORIGENES_PERMITIDOS.has(origen)) return responder(403, { error: "Origen no permitido." });

    const ruta = new URL(request.url).pathname;
    if (ruta !== "/preguntar" && ruta !== "/transcribir") {
      return responder(404, { error: "Dirección no encontrada." }, origen);
    }
    // Antes de enviar, el navegador consulta si tiene permiso.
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

    return ruta === "/transcribir" ? atenderAudio(request, env, origen) : atenderPregunta(request, env, origen);
  },
};
