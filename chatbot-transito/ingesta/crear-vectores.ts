// Pide a Gemini los números (embeddings) de cada fragmento que aún no los tiene
// y los guarda en Neon. Si se interrumpe, al repetirlo continúa donde quedó.
//
// Uso: npm run crear-vectores
import { GoogleGenAI } from "@google/genai";
import { neon } from "@neondatabase/serverless";

const MODELO = "gemini-embedding-2";
/** Cantidad de números por fragmento; debe coincidir con la columna vector(768). */
const DIMENSIONES = 768;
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
