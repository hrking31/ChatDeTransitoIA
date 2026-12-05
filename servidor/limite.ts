// LÍMITE DE CONSULTAS
//
// Para qué sirve: que ninguna persona (ni todas juntas) gaste la cuota gratuita
// de Gemini en la demo publicada.
//
// Qué hace:
//   codigoDeVisitante  convierte la dirección de internet en un código que no
//                      permite leerla. La dirección nunca se guarda.
//   prepararLimite     crea la tabla "visitas" si no existe.
//   pedirTurno         si no se pasó ningún límite, anota la visita y deja pasar.
//                      Revisa y anota de una sola vez, para que no se pueda saltar
//                      enviando muchas preguntas al mismo tiempo.
//
// Los límites están en LIMITES. Son provisionales: ajustarlos a la cuota que
// muestre Google AI Studio (cada pregunta gasta varias llamadas a Gemini).
// Los audios tienen los mismos límites, contados aparte: su visitante empieza por
// PREFIJO_DE_VOZ.
//
// Modifica:  la tabla "visitas"; borra las visitas de hace más de un día.
// Lo usan:   servidor/index.ts y pruebas/probar-servidor.ts
import type { Sql } from "./agente/buscar-en-la-ley.ts";

export const LIMITES = {
  porPersonaMinuto: 5,
  /** Se cuentan las últimas 24 horas. */
  porPersonaDia: 20,
  totalDia: 100,
};

export const PREFIJO_DE_VOZ = "voz:";

export async function codigoDeVisitante(direccion: string, secreto: string): Promise<string> {
  const texto = new TextEncoder();
  const llave = await crypto.subtle.importKey("raw", texto.encode(secreto), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const firma = await crypto.subtle.sign("HMAC", llave, texto.encode(direccion));
  return Array.from(new Uint8Array(firma).slice(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function prepararLimite(sql: Sql): Promise<void> {
  await sql`CREATE TABLE IF NOT EXISTS visitas (
    visitante text NOT NULL,
    creada_en timestamptz NOT NULL DEFAULT now()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS visitas_creada_idx ON visitas (creada_en)`;
}

/** Devuelve null si puede preguntar, o el aviso para mostrarle si llegó a un límite. */
export async function pedirTurno(sql: Sql, visitante: string): Promise<string | null> {
  const esVoz = visitante.startsWith(PREFIJO_DE_VOZ);
  const resultados = await sql.transaction([
    // Atiende los turnos de uno en uno hasta que termine esta operación.
    sql`SELECT pg_advisory_xact_lock(hashtext('limite-de-consultas'))`,
    sql`DELETE FROM visitas WHERE creada_en < now() - interval '1 day'`,
    sql`WITH cuenta AS (
          SELECT
            count(*) FILTER (WHERE visitante = ${visitante} AND creada_en > now() - interval '1 minute') AS minuto,
            count(*) FILTER (WHERE visitante = ${visitante}) AS dia,
            count(*) FILTER (WHERE starts_with(visitante, ${PREFIJO_DE_VOZ}) = ${esVoz}) AS total
          FROM visitas
        ),
        anotada AS (
          INSERT INTO visitas (visitante)
          SELECT ${visitante} FROM cuenta
          WHERE minuto < ${LIMITES.porPersonaMinuto}
            AND dia < ${LIMITES.porPersonaDia}
            AND total < ${LIMITES.totalDia}
          RETURNING 1
        )
        SELECT minuto::int, dia::int, total::int, EXISTS (SELECT 1 FROM anotada) AS permitida FROM cuenta`,
  ]);

  const [cuenta] = resultados[2];
  if (cuenta.permitida) return null;
  if (esVoz) {
    if (cuenta.total >= LIMITES.totalDia) return "La voz llegó a su límite de hoy. Escribe tu pregunta.";
    if (cuenta.dia >= LIMITES.porPersonaDia) return "Llegaste al límite de audios por hoy. Escribe tu pregunta.";
    return "Vas muy rápido. Espera un minuto antes de grabar otra vez.";
  }
  if (cuenta.total >= LIMITES.totalDia) return "La demo llegó a su límite de hoy. Vuelve mañana.";
  if (cuenta.dia >= LIMITES.porPersonaDia) return "Llegaste al límite de preguntas por hoy. Vuelve mañana.";
  return "Vas muy rápido. Espera un minuto y vuelve a preguntar.";
}
