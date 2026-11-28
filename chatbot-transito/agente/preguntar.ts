// TEMPORAL: para probar el agente desde la consola mientras no hay frontend.
//
// Uso: npm run preguntar -- me pasé el semáforo en rojo
import { GoogleGenAI } from "@google/genai";
import { neon } from "@neondatabase/serverless";
import { preguntar, type Respuesta } from "./agente.ts";
import { mensajeSeguro, prepararRegistro, registrar } from "./registro.ts";

const pregunta = process.argv.slice(2).join(" ").trim();
if (!pregunta) {
  console.log("Escribe tu pregunta. Ejemplo: npm run preguntar -- me pasé el semáforo en rojo");
  process.exit(1);
}

const url = process.env.DATABASE_URL;
const clave = process.env.GEMINI_API_KEY;
if (!url || !clave) throw new Error("Falta DATABASE_URL o GEMINI_API_KEY en el archivo .env");
const sql = neon(url);
const gemini = new GoogleGenAI({ apiKey: clave });

await prepararRegistro(sql);

const inicio = Date.now();
let respuesta: Respuesta | null = null;
let error: string | null = null;
try {
  respuesta = await preguntar(sql, gemini, pregunta);
} catch (fallo) {
  error = mensajeSeguro(fallo, [url, clave]);
  process.exitCode = 1;
}
const duracionMs = Date.now() - inicio;

await registrar(sql, { origen: "consola", pregunta, respuesta, error, duracionMs });

if (respuesta) {
  console.log(`\n${respuesta.texto}\n`);
  console.log("--- Cómo lo hizo ---");
  for (const uso of respuesta.herramientas) {
    console.log(`Herramienta: ${uso.nombre} ${JSON.stringify(uso.argumentos)} → ${uso.resultados} resultado(s)`);
  }
  console.log(`Textos consultados: ${respuesta.fuentes.join(" · ") || "ninguno"}`);
  console.log(`Tiempo: ${(duracionMs / 1000).toFixed(1)} s | Tokens: ${respuesta.tokens}`);
} else {
  const sinCupo = /429|quota|RESOURCE_EXHAUSTED/i.test(error ?? "");
  console.log(sinCupo ? "Se alcanzó el límite gratuito de Gemini. Intenta más tarde." : `No se pudo responder: ${error}`);
}
