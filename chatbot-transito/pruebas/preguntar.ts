// PREGUNTAR AL AGENTE DESDE LA CONSOLA
//
// Para qué sirve: probar el agente sin pantalla ni servidor y encontrar fallos.
//
// Qué hace:
//   1. Toma la pregunta escrita después de "--".
//   2. Se la entrega al agente.
//   3. Guarda pregunta y respuesta en la tabla "consultas" (origen "consola").
//   4. Muestra la respuesta y cómo se obtuvo: herramientas usadas, textos de la
//      ley consultados, tiempo y tokens.
//
// Cómo se usa:  npm run preguntar -- me pasé el semáforo en rojo
//
// Necesita:  internet y el archivo .env (DATABASE_URL y GEMINI_API_KEY).
// Modifica:  agrega una fila en "consultas". Gasta cuota de Gemini.
// Usa:       servidor/agente/agente.ts y servidor/agente/registro.ts
//
// Es solo para quien desarrolla: no se publica en el servidor.
// No escribir datos personales (cédulas, placas, nombres) en las preguntas.
import { GoogleGenAI } from "@google/genai";
import { neon } from "@neondatabase/serverless";
import { preguntar, type Respuesta } from "../servidor/agente/agente.ts";
import { mensajeSeguro, prepararRegistro, registrar } from "../servidor/agente/registro.ts";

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
