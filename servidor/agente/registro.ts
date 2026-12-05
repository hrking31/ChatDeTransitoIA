// REGISTRO DE CONSULTAS
//
// Para qué sirve: guardar lo que se le pregunta al agente, para revisar la calidad
// y los errores.
//
// Qué hace:
//   prepararRegistro  crea la tabla "consultas" si no existe; no borra nada.
//   registrar         agrega una fila: pregunta, respuesta, herramientas, textos
//                     consultados, modelo, tokens, duración, error y origen.
//   mensajeSeguro     oculta las claves en los mensajes de error antes de usarlos.
//   borrarAntiguos    borra para siempre las filas de más de DIAS_QUE_SE_GUARDAN.
//
// Modifica:  la tabla "consultas" en Neon.
// Lo usan:   servidor/index.ts, pruebas/preguntar.ts y pruebas/evaluar.ts
//
// Los datos personales los oculta el servidor (servidor/privacidad.ts) antes de
// llegar aquí; las pruebas de consola guardan el texto tal como se escribe.
import type { Respuesta } from "./agente.ts";
import type { Sql } from "./buscar-en-la-ley.ts";
import { MODELO_CONVERSACION } from "./modelos.ts";

export interface Consulta {
  /** De dónde llegó: la consola, la prueba de calidad o el chat. */
  origen: "consola" | "prueba" | "web";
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

const DIAS_QUE_SE_GUARDAN = 30;

export async function borrarAntiguos(sql: Sql): Promise<void> {
  await sql`DELETE FROM consultas WHERE creada_en < now() - make_interval(days => ${DIAS_QUE_SE_GUARDAN})`;
}

/** Prepara un mensaje de error sin revelar las claves. */
export function mensajeSeguro(fallo: unknown, secretos: string[]): string {
  return secretos
    .reduce((mensaje, secreto) => mensaje.replaceAll(secreto, "[oculto]"), String((fallo as Error).message))
    .slice(0, 700);
}
