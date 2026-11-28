// BÚSQUEDA EN LA LEY (herramientas del agente)
//
// Para qué sirve: encontrar en Neon los textos que responden una pregunta.
//
// Qué hace:
//   buscarEnLaLey  Pide a Gemini el vector de la consulta y combina dos búsquedas:
//                  por significado y por palabras. Devuelve los mejores textos;
//                  si un artículo no es muy largo, lo entrega completo.
//   verArticulo    Trae un artículo por su número (recorta los muy largos).
//
// Necesita:  las tablas cargadas (npm run cargar-ley y crear-vectores).
// Modifica:  nada, solo lee. Cada búsqueda gasta una consulta de vectores.
// Lo usa:    agente.ts. De aquí salen también los tipos Sql y Fragmento.
import type { GoogleGenAI } from "@google/genai";
import type { NeonQueryFunction } from "@neondatabase/serverless";
import { DIMENSIONES, MODELO_VECTORES } from "./modelos.ts";
import { reintentar } from "./reintentar.ts";

export type Sql = NeonQueryFunction<false, false>;

export interface Fragmento {
  articulo: string;
  codigo: string | null;
  estado: "vigente" | "no_vigente" | "revisar";
  contenido: string;
}

const MAXIMO_FRAGMENTOS = 8;
/** El artículo 2 es muy largo: se recorta para no gastar de más. */
const LARGO_MAXIMO_ARTICULO = 8000;

/**
 * Búsqueda híbrida: combina la de significado (vectores) con la de palabras.
 * Cada una ordena sus resultados y se suman los puestos (fusión por posición).
 */
export async function buscarEnLaLey(sql: Sql, gemini: GoogleGenAI, consulta: string): Promise<Fragmento[]> {
  const respuesta = await reintentar(() =>
    gemini.models.embedContent({
      model: MODELO_VECTORES,
      contents: `task: question answering | query: ${consulta}`,
      config: { outputDimensionality: DIMENSIONES },
    }),
  );
  const valores = respuesta.embeddings?.[0]?.values;
  if (valores?.length !== DIMENSIONES) throw new Error("Gemini no devolvió el vector de la consulta.");
  const vector = JSON.stringify(valores);

  const filas = await sql`
    WITH por_significado AS (
      SELECT id, row_number() OVER (ORDER BY embedding <=> ${vector}::vector) AS puesto
      FROM fragmentos WHERE embedding IS NOT NULL
      ORDER BY embedding <=> ${vector}::vector LIMIT 20
    ),
    palabras AS (
      SELECT unnest(tsvector_to_array(to_tsvector('es_sin_tildes'::regconfig, ${consulta}))) AS palabra
    ),
    consulta AS (
      SELECT string_agg(quote_literal(palabra), ' | ')::tsquery AS q FROM palabras
    ),
    por_palabras AS (
      SELECT f.id, row_number() OVER (ORDER BY ts_rank(f.busqueda, c.q, 1) DESC) AS puesto
      FROM fragmentos f, consulta c WHERE f.busqueda @@ c.q
      ORDER BY puesto LIMIT 20
    ),
    unidos AS (
      -- El significado pesa más porque acertó más en las pruebas.
      SELECT id, 1.0 / (10 + puesto) AS puntos FROM por_significado
      UNION ALL
      SELECT id, 0.4 / (10 + puesto) FROM por_palabras
    )
    SELECT f.articulo, f.codigo, a.estado, f.contenido, a.texto AS completo
    FROM unidos u
    JOIN fragmentos f ON f.id = u.id
    JOIN articulos a ON a.numero = f.articulo
    GROUP BY f.id, a.estado, a.texto
    ORDER BY sum(u.puntos) DESC
    LIMIT ${MAXIMO_FRAGMENTOS}`;

  return completarArticulos(filas as (Fragmento & { completo: string })[]);
}

/**
 * Un pedazo suelto puede dejar por fuera parte de la respuesta (pasó con los
 * grados de alcoholemia). Si el artículo cabe entero, se entrega entero.
 * Los muy largos, como el 131 y el 2, siguen por pedazos.
 */
function completarArticulos(filas: (Fragmento & { completo: string })[]): Fragmento[] {
  const enteros = new Set<string>();
  return filas.flatMap(({ completo, ...fragmento }) => {
    if (completo.length > LARGO_MAXIMO_ARTICULO) return [fragmento];
    if (enteros.has(fragmento.articulo)) return [];
    enteros.add(fragmento.articulo);
    return [{ ...fragmento, codigo: null, contenido: completo }];
  });
}

export async function verArticulo(sql: Sql, numero: string): Promise<Fragmento | null> {
  const [fila] = await sql`SELECT numero, estado, texto FROM articulos
    WHERE upper(numero) = upper(${numero.trim()})`;
  if (!fila) return null;
  const texto = String(fila.texto);
  return {
    articulo: String(fila.numero),
    codigo: null,
    estado: fila.estado as Fragmento["estado"],
    contenido:
      texto.length > LARGO_MAXIMO_ARTICULO
        ? `${texto.slice(0, LARGO_MAXIMO_ARTICULO)}\n[Texto recortado: usa la búsqueda para ver el resto.]`
        : texto,
  };
}
