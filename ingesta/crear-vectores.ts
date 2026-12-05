// PASO 3 DE LA INGESTA: CREAR LOS NÚMEROS PARA BUSCAR POR SIGNIFICADO
//
// Para qué sirve: que la búsqueda encuentre textos por su significado y no solo
// por palabras iguales (por ejemplo, "moto" y "motocicleta").
//
// Qué hace:
//   1. Toma de Neon los fragmentos que aún no tienen números (embeddings).
//   2. Se los pide a Gemini en grupos de 20.
//   3. Los guarda en la columna "embedding" de la tabla "fragmentos".
//   Si Gemini avisa que se llegó al límite, espera y vuelve a intentar. Si se
//   interrumpe, al repetirlo continúa donde quedó.
//
// Cómo se usa:  npm run crear-vectores   (después de npm run cargar-ley)
//
// Necesita:  internet y el archivo .env (DATABASE_URL y GEMINI_API_KEY).
// Modifica:  la columna "embedding". Gasta cuota de Gemini.
// Usa:       servidor/agente/modelos.ts
import { GoogleGenAI } from "@google/genai";
import { neon } from "@neondatabase/serverless";
import { DIMENSIONES, MODELO_VECTORES as MODELO } from "../servidor/agente/modelos.ts";

const TAMANO_GRUPO = 20;
const MAXIMO_ESPERAS = 5;
const SEGUNDOS_DE_ESPERA = 65;

interface Fragmento {
  id: string;
  articulo: string;
  codigo: string | null;
  contenido: string;
}

const url = process.env.DATABASE_URL;
const clave = process.env.GEMINI_API_KEY;
if (!url || !clave) throw new Error("Falta DATABASE_URL o GEMINI_API_KEY en el archivo .env");

const sql = neon(url);
const gemini = new GoogleGenAI({ apiKey: clave });
/** Los mensajes de error no deben revelar las claves. */
const ocultar = (mensaje: string) => mensaje.replaceAll(url, "[oculto]").replaceAll(clave, "[oculto]");
const esperar = (segundos: number) => new Promise((seguir) => setTimeout(seguir, segundos * 1000));

async function pedirVectores(grupo: Fragmento[]): Promise<number[][]> {
  const respuesta = await gemini.models.embedContent({
    model: MODELO,
    // Un "content" por fragmento: una lista de textos daría un solo vector para todos.
    contents: grupo.map((f) => ({
      parts: [
        {
          // Formato que recomienda la documentación para los textos que se van a buscar.
          text: `title: Artículo ${f.articulo}${f.codigo ? ` ${f.codigo}` : ""} | text: ${f.contenido}`,
        },
      ],
    })),
    config: { outputDimensionality: DIMENSIONES },
  });

  const vectores = (respuesta.embeddings ?? []).map((e) => e.values ?? []);
  if (vectores.length !== grupo.length || vectores.some((v) => v.length !== DIMENSIONES)) {
    throw new Error(`Respuesta inesperada: ${vectores.length} vectores para ${grupo.length} fragmentos.`);
  }
  return vectores;
}

await sql`CREATE EXTENSION IF NOT EXISTS vector`;
await sql`ALTER TABLE fragmentos ADD COLUMN IF NOT EXISTS embedding vector(768)`;

let esperas = 0;
let creados = 0;
try {
  while (true) {
    const grupo = (await sql`SELECT id, articulo, codigo, contenido FROM fragmentos
      WHERE embedding IS NULL ORDER BY id LIMIT ${TAMANO_GRUPO}`) as Fragmento[];
    if (!grupo.length) break;

    let vectores: number[][];
    try {
      vectores = await pedirVectores(grupo);
    } catch (error) {
      // 429 = se alcanzó un límite del nivel gratuito.
      if ((error as { status?: number }).status !== 429 || esperas >= MAXIMO_ESPERAS) throw error;
      esperas++;
      console.log(`Límite de Gemini: espero ${SEGUNDOS_DE_ESPERA} s (${esperas} de ${MAXIMO_ESPERAS}).`);
      await esperar(SEGUNDOS_DE_ESPERA);
      continue;
    }

    const filas = grupo.map((f, i) => ({ id: f.id, embedding: JSON.stringify(vectores[i]) }));
    await sql`UPDATE fragmentos f SET embedding = x.embedding::vector
      FROM jsonb_to_recordset(${JSON.stringify(filas)}::jsonb) AS x(id bigint, embedding text)
      WHERE f.id = x.id`;

    esperas = 0;
    creados += grupo.length;
    console.log(`Guardados ${creados}…`);
  }
} catch (error) {
  console.error("Me detuve:", ocultar(String((error as Error).message)).slice(0, 700));
  process.exitCode = 1;
}

const [total] = await sql`SELECT count(embedding) AS con, count(*) FILTER (WHERE embedding IS NULL) AS sin
  FROM fragmentos`;
console.log(`Fragmentos con números: ${total.con} | pendientes: ${total.sin}`);
