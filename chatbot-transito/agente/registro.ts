// Guarda cada consulta al agente en la tabla "consultas", para revisar calidad y errores.
import type { Respuesta } from "./agente.ts";
import type { Sql } from "./buscar-en-la-ley.ts";
import { MODELO_CONVERSACION } from "./modelos.ts";

export interface Consulta {
  /** Quién preguntó: una persona en la consola o la prueba de calidad. */
  origen: "consola" | "prueba";
  pregunta: string;
  respuesta: Respuesta | null;
  error: string | null;
  duracionMs: number;
}

export async function prepararRegistro(sql: Sql): Promise<void> {
  await sql`CREATE TABLE IF NOT EXISTS consultas (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pregunta text NOT NULL,
    respuesta text,
    herramientas jsonb,
    fuentes jsonb,
    modelo text NOT NULL,
    tokens integer,
    duracion_ms integer NOT NULL,
    error text,
    creada_en timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`ALTER TABLE consultas ADD COLUMN IF NOT EXISTS origen text NOT NULL DEFAULT 'consola'`;
}

export async function registrar(sql: Sql, { origen, pregunta, respuesta, error, duracionMs }: Consulta) {
  await sql`INSERT INTO consultas
    (origen, pregunta, respuesta, herramientas, fuentes, modelo, tokens, duracion_ms, error)
    VALUES (${origen}, ${pregunta}, ${respuesta?.texto ?? null},
      ${JSON.stringify(respuesta?.herramientas ?? null)}::jsonb,
      ${JSON.stringify(respuesta?.fuentes ?? null)}::jsonb, ${MODELO_CONVERSACION},
      ${respuesta?.tokens ?? null}, ${duracionMs}, ${error})`;
}

/** Prepara un mensaje de error sin revelar las claves. */
export function mensajeSeguro(fallo: unknown, secretos: string[]): string {
  return secretos
    .reduce((mensaje, secreto) => mensaje.replaceAll(secreto, "[oculto]"), String((fallo as Error).message))
    .slice(0, 700);
}
