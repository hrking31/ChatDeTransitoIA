// BUSCADOR DE LA LEY EN LA CONSOLA
//
// Para qué sirve: leer un artículo o buscar palabras rápidamente, gratis y sin
// internet. Útil para comparar lo que responde el agente con el texto de la ley.
//
// Qué hace:
//   - Con un número, muestra ese artículo completo y sus avisos.
//   - Con palabras, muestra hasta 5 artículos que las contienen, primero los que
//     tienen más de ellas. No distingue tildes ni mayúsculas.
//
// Cómo se usa:  npm run buscar -- 131            (un artículo completo)
//               npm run buscar -- casco moto     (por palabras)
//
// Necesita:  el archivo datos/ley769.json. No usa claves, Neon ni Gemini.
// Modifica:  nada, solo lee.
//
// Límite: busca las palabras tal como se escriben (también las que empiezan
// igual); no entiende sinónimos ni usa el agente. El chat no depende de él.
import { readFileSync } from "node:fs";

interface Articulo {
  numero: string;
  capitulo: string | null;
  texto: string;
  estado: "vigente" | "no_vigente" | "revisar";
  motivos: string[];
}

const MAXIMO_RESULTADOS = 5;
const PALABRAS_VACIAS = new Set([
  "al", "como", "con", "de", "del", "el", "en", "es", "la", "las", "lo", "los",
  "mi", "no", "para", "por", "que", "se", "si", "sin", "un", "una", "y",
]);
const AVISOS: Record<Articulo["estado"], string> = {
  vigente: "",
  revisar: " [POR REVISAR]",
  no_vigente: " [NO VIGENTE]",
};

/** Minúsculas y sin tildes. Conserva la longitud para poder recortar el texto original. */
function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function buscarPorPalabras(articulos: Articulo[], consulta: string) {
  const palabras = [...new Set(normalizar(consulta).split(/[^a-z0-9]+/))].filter(
    (palabra) => palabra && !PALABRAS_VACIAS.has(palabra),
  );

  return articulos
    .map((articulo) => {
      const original = articulo.texto.normalize("NFC");
      const texto = normalizar(original);
      // Coincide con el comienzo de una palabra: "casco" encuentra también "cascos".
      const posiciones = palabras
        .map((palabra) => [...texto.matchAll(new RegExp(`(?<![a-z0-9])${palabra}`, "g"))].map((m) => m.index))
        .filter((lista) => lista.length > 0);
      const veces = posiciones.reduce((total, lista) => total + lista.length, 0);
      // Primero pesa cuántas palabras distintas aparecen; luego, la frecuencia según el largo.
      const puntaje = posiciones.length * 100 + veces / Math.sqrt(Math.max(texto.length / 500, 1));
      const inicio = posiciones.length ? Math.max(posiciones[0][0] - 80, 0) : 0;
      const fragmento = original.slice(inicio, inicio + 260).replace(/\s+/g, " ").trim();
      return { articulo, puntaje, coincidencias: posiciones.length, fragmento };
    })
    .filter((resultado) => resultado.coincidencias > 0)
    .sort((a, b) => b.puntaje - a.puntaje);
}

const consulta = process.argv.slice(2).join(" ").trim();
if (!consulta) {
  console.log("Escribe una palabra o un número de artículo. Ejemplo: npm run buscar -- casco");
  process.exit(1);
}

const { articulos } = JSON.parse(
  readFileSync(new URL("../datos/ley769.json", import.meta.url), "utf8"),
) as { articulos: Articulo[] };

if (/^(\d+(-\d+)?a?|transitorio(-\d+)?)$/i.test(consulta)) {
  const articulo = articulos.find((a) => a.numero.toLowerCase() === consulta.toLowerCase());
  if (!articulo) {
    console.log(`No encontré el artículo ${consulta}.`);
  } else {
    console.log(`Artículo ${articulo.numero}${AVISOS[articulo.estado]}\n`);
    console.log(articulo.texto);
    if (articulo.motivos.length) console.log(`\nAtención:\n- ${articulo.motivos.join("\n- ")}`);
  }
} else {
  const resultados = buscarPorPalabras(articulos, consulta);
  console.log(`Artículos encontrados: ${resultados.length}\n`);
  for (const { articulo, fragmento } of resultados.slice(0, MAXIMO_RESULTADOS)) {
    console.log(`Artículo ${articulo.numero}${AVISOS[articulo.estado]}`);
    console.log(`  ...${fragmento}...\n`);
  }
}
