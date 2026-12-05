// MODELOS DE GEMINI
//
// Para qué sirve: tener en un solo lugar los nombres de los modelos de IA, para
// cambiarlos sin buscar en todo el proyecto.
//
// Modifica:  nada, solo contiene datos.
// Lo usan:   agente.ts, buscar-en-la-ley.ts, registro.ts e ingesta/crear-vectores.ts
//
// Ojo: si cambia el modelo de vectores o DIMENSIONES, los vectores guardados ya
// no sirven: hay que borrarlos y crearlos de nuevo.

/** Redacta las respuestas y decide qué herramienta usar. */
export const MODELO_CONVERSACION = "gemini-3.5-flash-lite";

/** Convierte textos en números para la búsqueda por significado. */
export const MODELO_VECTORES = "gemini-embedding-2";
/** Debe coincidir con la columna vector(768) de la base de datos. */
export const DIMENSIONES = 768;
