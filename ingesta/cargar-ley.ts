// PASO 2 DE LA INGESTA: PASAR LA LEY A LA BASE DE DATOS
//
// Para qué sirve: dejar la ley en Neon (PostgreSQL), lista para que el agente
// pueda buscar en ella.
//
// Qué hace:
//   1. Lee datos/ley769.json.
//   2. Parte cada artículo en fragmentos: el 131 por código de infracción (cada
//      uno con la multa de su categoría), el 2 por definición, el 152 separando
//      grados y parágrafos, y los demás por grupos de párrafos.
//   3. Crea las tablas "articulos" y "fragmentos" y la búsqueda en español sin
//      tildes, si todavía no existen.
//   4. Reemplaza su contenido de una sola vez: si algo falla, queda lo anterior.
//      Conserva los vectores de los fragmentos que no cambiaron.
//
// Cómo se usa:  npm run cargar-ley
//
// Necesita:  internet, datos/ley769.json y DATABASE_URL en el archivo .env.
// Modifica:  las tablas "articulos" y "fragmentos". No toca "consultas".
// Después:   npm run crear-vectores
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

interface Articulo {
  numero: string;
  capitulo: string | null;
  texto: string;
  estado: "vigente" | "no_vigente" | "revisar";
  normas: string[];
  motivos: string[];
}

interface Fragmento {
  articulo: string;
  codigo: string | null;
  orden: number;
  contenido: string;
}

/** Tamaño a partir del cual un artículo se parte en varios fragmentos. */
const LARGO_MAXIMO = 1500;

function encabezado({ numero, texto }: Articulo): string {
  const titulo = texto.match(/^ART[IÍ]CULO\s+[^.]+\.\s*([A-ZÁÉÍÓÚÑÜ0-9 ,\-()/]+\.)/)?.[1];
  return `Artículo ${numero}.${titulo ? ` ${titulo}` : ""}`;
}

/** Artículo 131: un fragmento por código de infracción, con la multa de su categoría. */
function partirMultas(lineas: string[]) {
  const partes: { codigo: string | null; lineas: string[] }[] = [];
  let categoria = "";

  for (const linea of lineas) {
    const codigo = linea.match(/^([A-G])\.\s?(\d+)\.?\s/);
    const inicioCategoria = linea.match(/^([A-G])\.\s+\D/);
    if (codigo) {
      partes.push({ codigo: `${codigo[1]}.${codigo[2]}`, lineas: [categoria, linea] });
    } else if (inicioCategoria) {
      categoria = linea;
      // La categoría F no tiene numerales: ella misma es la infracción.
      if (inicioCategoria[1] === "F") partes.push({ codigo: "F", lineas: [linea] });
    } else if (partes.length) {
      partes[partes.length - 1].lineas.push(linea);
    } else {
      partes.push({ codigo: null, lineas: [linea] });
    }
  }
  return partes.filter((parte) => !parte.lineas.at(-1)?.endsWith("(Eliminado)"));
}

/** Artículo 2: un fragmento por definición ("Casco: pieza que cubre..."). */
function partirDefiniciones(lineas: string[]) {
  const partes: { codigo: string | null; lineas: string[] }[] = [];
  for (const linea of lineas) {
    const termino = linea.match(/^(?!ART[IÍ]CULO)([A-ZÁÉÍÓÚÑ][^:.]{1,70}):\s/)?.[1];
    if (termino || !partes.length) partes.push({ codigo: termino ?? null, lineas: [linea] });
    else partes[partes.length - 1].lineas.push(linea);
  }
  return partes;
}

/** Los demás: se agrupan párrafos sin pasar del largo máximo. */
function partirPorParrafos(lineas: string[], separaSiempre?: RegExp) {
  const partes: { codigo: string | null; lineas: string[] }[] = [];
  let largo = 0;
  for (const linea of lineas) {
    const nueva = !partes.length || separaSiempre?.test(linea) || largo + linea.length > LARGO_MAXIMO;
    if (nueva) {
      partes.push({ codigo: null, lineas: [linea] });
      largo = linea.length;
    } else {
      partes[partes.length - 1].lineas.push(linea);
      largo += linea.length;
    }
  }
  return partes;
}

function fragmentar(articulo: Articulo): Fragmento[] {
  const lineas = articulo.texto.split("\n");
  const partes =
    articulo.numero === "131"
      ? partirMultas(lineas)
      : articulo.numero === "2"
        ? partirDefiniciones(lineas)
        : // En el 152 cada grado de alcoholemia y cada parágrafo va aparte.
          partirPorParrafos(lineas, articulo.numero === "152" ? /^(\d\.\s|PARÁGRAFO)/ : undefined);

  return partes.map((parte, indice) => {
    const cuerpo = parte.lineas.filter(Boolean).join("\n");
    return {
      articulo: articulo.numero,
      codigo: parte.codigo,
      orden: indice + 1,
      // El encabezado da contexto a los fragmentos que no lo incluyen.
      contenido: /^ART[IÍ]CULO/.test(cuerpo) ? cuerpo : `${encabezado(articulo)}\n${cuerpo}`,
    };
  });
}

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Falta DATABASE_URL en el archivo .env");
const sql = neon(url);

const ley = JSON.parse(readFileSync(new URL("../datos/ley769.json", import.meta.url), "utf8")) as {
  actualizacion: string | null;
  articulos: Articulo[];
};
const articulos = ley.articulos.map((articulo, indice) => ({ ...articulo, orden: indice + 1 }));
const fragmentos = ley.articulos.flatMap(fragmentar);

try {
  await sql`CREATE EXTENSION IF NOT EXISTS unaccent`;

  // Búsqueda en español que no distingue tildes.
  const existe = await sql`SELECT 1 FROM pg_ts_config WHERE cfgname = 'es_sin_tildes'`;
  if (!existe.length) {
    await sql.transaction([
      sql`CREATE TEXT SEARCH CONFIGURATION es_sin_tildes (COPY = spanish)`,
      sql`ALTER TEXT SEARCH CONFIGURATION es_sin_tildes
            ALTER MAPPING FOR hword, hword_part, word WITH unaccent, spanish_stem`,
    ]);
  }

  await sql`CREATE TABLE IF NOT EXISTS articulos (
    numero text PRIMARY KEY,
    orden integer NOT NULL,
    capitulo text,
    texto text NOT NULL,
    estado text NOT NULL CHECK (estado IN ('vigente', 'no_vigente', 'revisar')),
    normas text[] NOT NULL DEFAULT '{}',
    motivos text[] NOT NULL DEFAULT '{}',
    fuente_actualizacion text,
    cargado_en timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS fragmentos (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    articulo text NOT NULL REFERENCES articulos (numero) ON DELETE CASCADE,
    codigo text,
    orden integer NOT NULL,
    contenido text NOT NULL,
    busqueda tsvector GENERATED ALWAYS AS (to_tsvector('es_sin_tildes'::regconfig, contenido)) STORED
  )`;
  await sql`CREATE INDEX IF NOT EXISTS fragmentos_busqueda_idx ON fragmentos USING gin (busqueda)`;
  // Columna para la búsqueda por significado; la llena "npm run crear-vectores".
  await sql`CREATE EXTENSION IF NOT EXISTS vector`;
  await sql`ALTER TABLE fragmentos ADD COLUMN IF NOT EXISTS embedding vector(768)`;

  // Todo o nada: si algo falla, quedan los datos anteriores.
  await sql.transaction([
    // Se apartan los vectores para no volver a pedirlos si el fragmento no cambió.
    sql`CREATE TEMPORARY TABLE vectores_previos ON COMMIT DROP AS
        SELECT articulo, codigo, contenido, embedding FROM fragmentos WHERE embedding IS NOT NULL`,
    sql`DELETE FROM articulos`,
    sql`INSERT INTO articulos (numero, orden, capitulo, texto, estado, normas, motivos, fuente_actualizacion)
        SELECT numero, orden, capitulo, texto, estado,
               ARRAY(SELECT jsonb_array_elements_text(normas)),
               ARRAY(SELECT jsonb_array_elements_text(motivos)),
               ${ley.actualizacion}
        FROM jsonb_to_recordset(${JSON.stringify(articulos)}::jsonb)
          AS x(numero text, orden integer, capitulo text, texto text, estado text, normas jsonb, motivos jsonb)`,
    sql`INSERT INTO fragmentos (articulo, codigo, orden, contenido)
        SELECT articulo, codigo, orden, contenido
        FROM jsonb_to_recordset(${JSON.stringify(fragmentos)}::jsonb)
          AS x(articulo text, codigo text, orden integer, contenido text)`,
    sql`UPDATE fragmentos f SET embedding = v.embedding FROM vectores_previos v
        WHERE f.articulo = v.articulo AND f.codigo IS NOT DISTINCT FROM v.codigo
          AND f.contenido = v.contenido`,
  ]);

  const [total] = await sql`SELECT
    (SELECT count(*) FROM articulos) AS articulos,
    (SELECT count(*) FROM fragmentos) AS fragmentos`;
  console.log(`Cargados: ${total.articulos} artículos y ${total.fragmentos} fragmentos.`);
  console.log(`Fuente actualizada: ${ley.actualizacion}`);
} catch (error) {
  // El mensaje no debe revelar la dirección, que contiene la contraseña.
  console.error("No se pudo cargar la ley:", String((error as Error).message).replaceAll(url, "[oculto]"));
  process.exit(1);
}
