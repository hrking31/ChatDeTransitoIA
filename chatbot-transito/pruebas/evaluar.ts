// Prueba de calidad: hace las preguntas de preguntas.json al agente y comprueba
// que consulte los textos correctos y que la respuesta incluya los datos clave.
// La calificación es automática y puede equivocarse: revisar las que fallen.
//
// Uso: npm run evaluar            (todas)
//      npm run evaluar -- 4 5     (solo las preguntas 4 y 5)
import { readFileSync } from "node:fs";
import { GoogleGenAI } from "@google/genai";
import { neon } from "@neondatabase/serverless";
import { preguntar, type Respuesta } from "../agente/agente.ts";
import { mensajeSeguro, prepararRegistro, registrar } from "../agente/registro.ts";

interface Caso {
  pregunta: string;
  /** Textos de la ley que el agente debe haber consultado. */
  fuentes?: string[];
  /** Expresiones que la respuesta debe tener (sin tildes y en minúscula). */
  incluye?: string[];
  excluye?: string[];
  /** Para preguntas ajenas al tema: no debe buscar. */
  sinHerramientas?: boolean;
}

/** Pausa entre preguntas para respetar el límite por minuto del nivel gratuito. */
const SEGUNDOS_ENTRE_PREGUNTAS = 9;
const SEGUNDOS_DE_ESPERA = 65;
const MAXIMO_ESPERAS = 3;

const url = process.env.DATABASE_URL;
const clave = process.env.GEMINI_API_KEY;
if (!url || !clave) throw new Error("Falta DATABASE_URL o GEMINI_API_KEY en el archivo .env");
const sql = neon(url);
const gemini = new GoogleGenAI({ apiKey: clave });

const casos = JSON.parse(readFileSync(new URL("preguntas.json", import.meta.url), "utf8")) as Caso[];
const elegidas = process.argv.slice(2).map(Number);
const esperar = (segundos: number) => new Promise((seguir) => setTimeout(seguir, segundos * 1000));
const normalizar = (texto: string) =>
  texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/\*/g, "").toLowerCase();

function calificar(caso: Caso, respuesta: Respuesta): string[] {
  const fallas: string[] = [];
  const texto = normalizar(respuesta.texto);
  for (const fuente of caso.fuentes ?? []) {
    if (!respuesta.fuentes.some((f) => f === fuente || f.startsWith(`${fuente},`))) {
      fallas.push(`BÚSQUEDA: no consultó ${fuente}`);
    }
  }
  for (const patron of caso.incluye ?? []) {
    if (!new RegExp(patron).test(texto)) fallas.push(`RESPUESTA: falta /${patron}/`);
  }
  for (const patron of caso.excluye ?? []) {
    if (new RegExp(patron).test(texto)) fallas.push(`RESPUESTA: no debía tener /${patron}/`);
  }
  if (caso.sinHerramientas && respuesta.herramientas.length) fallas.push("Buscó en una pregunta ajena al tema");
  return fallas;
}

await prepararRegistro(sql);

let aprobadas = 0;
let evaluadas = 0;
let tokens = 0;
let milisegundos = 0;

for (const [indice, caso] of casos.entries()) {
  const numero = indice + 1;
  if (elegidas.length && !elegidas.includes(numero)) continue;
  if (evaluadas) await esperar(SEGUNDOS_ENTRE_PREGUNTAS);

  let respuesta: Respuesta | null = null;
  let error: string | null = null;
  let duracionMs = 0;
  for (let intento = 0; ; intento++) {
    const inicio = Date.now();
    try {
      respuesta = await preguntar(sql, gemini, caso.pregunta);
      error = null;
    } catch (fallo) {
      error = mensajeSeguro(fallo, [url, clave]);
    }
    duracionMs = Date.now() - inicio;
    if (!error || !/429|RESOURCE_EXHAUSTED/.test(error) || intento >= MAXIMO_ESPERAS) break;
    console.log(`   Límite de Gemini: espero ${SEGUNDOS_DE_ESPERA} s.`);
    await esperar(SEGUNDOS_DE_ESPERA);
  }
  await registrar(sql, { origen: "prueba", pregunta: caso.pregunta, respuesta, error, duracionMs });

  evaluadas++;
  const fallas = respuesta ? calificar(caso, respuesta) : [`ERROR: ${error?.slice(0, 200)}`];
  console.log(`${fallas.length ? "❌" : "✅"} ${numero}. ${caso.pregunta}`);
  if (fallas.length) {
    for (const falla of fallas) console.log(`   - ${falla}`);
    if (respuesta) {
      console.log(`   Consultó: ${respuesta.fuentes.join(" · ") || "nada"}`);
      console.log(`   Respondió: ${respuesta.texto.replace(/\n+/g, " ")}`);
    }
  } else {
    aprobadas++;
  }
  tokens += respuesta?.tokens ?? 0;
  milisegundos += duracionMs;
}

console.log(`\nNota: ${aprobadas} de ${evaluadas}`);
if (evaluadas) {
  console.log(
    `Promedio por pregunta: ${(milisegundos / evaluadas / 1000).toFixed(1)} s y ${Math.round(tokens / evaluadas)} tokens`,
  );
}
