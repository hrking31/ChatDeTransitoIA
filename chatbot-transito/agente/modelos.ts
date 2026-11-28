// Modelos de Gemini que usa el proyecto, en un solo lugar.

/** Redacta las respuestas y decide qué herramienta usar. */
export const MODELO_CONVERSACION = "gemini-3.5-flash-lite";

/** Convierte textos en números para la búsqueda por significado. */
export const MODELO_VECTORES = "gemini-embedding-2";
/** Debe coincidir con la columna vector(768) de la base de datos. */
export const DIMENSIONES = 768;
