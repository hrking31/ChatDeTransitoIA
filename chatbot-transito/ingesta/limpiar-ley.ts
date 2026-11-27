// Convierte el PDF de la Ley 769 en un registro por artículo (datos/ley769.json).
// Uso: node --experimental-strip-types ingesta/limpiar-ley.ts
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const leerPdf = require("pdf-parse/lib/pdf-parse.js") as (datos: Buffer) => Promise<{ text: string }>;

const ENTRADA = new URL("../datos/ley769-actual.pdf", import.meta.url);
const SALIDA = new URL("../datos/ley769.json", import.meta.url);
const URL_FUENTE = "https://www.funcionpublica.gov.co/eva/gestornormativo/norma_pdf.php?i=5557";

type Estado = "vigente" | "no_vigente" | "revisar";

interface Articulo {
  numero: string;
  capitulo: string | null;
  texto: string;
  estado: Estado;
  motivos: string[];
}

// Problemas encontrados leyendo el texto: no se pueden corregir de forma automática.
const REVISION_MANUAL: Record<string, string> = {
  "3": "Repite los parágrafos 4 y 5 con otra redacción.",
  "131": "La categoría F (embriaguez) aparece sin su contenido.",
  "136": "Mezcla la redacción anterior de los descuentos con la posterior.",
  "152": "No aparecen todos los grados de embriaguez; comparar con la Ley 1696 de 2013.",
};

const ENCABEZADO_PAGINA = [
  /^Departamento Administrativo de la Función Pública$/,
  /^Ley 769 de 2002\d+EVA - Gestor Normativo$/,
];
const INICIO_ARTICULO = /^ART[IÍ]CULO\s*(\d+(?:-\d+)?(?:\s?A\b)?)/;
const INICIO_TRANSITORIO = /^ART[IÍ]CULO TRANSITOR/;
const INICIO_CAPITULO = /^(CAP[IÍ]TULO|T\s?[IÍ]TULO)\b/;
const INICIO_TEXTO_VIEJO = /^Texto (anterior|original)\b/;
const FIN_DE_LA_LEY = /^El Presidente del honorable Senado/;

/** Une las líneas cortadas por el ancho de la página y conserva los párrafos. */
function unirLineas(lineas: string[]): string {
  return lineas
    .reduce((texto, linea) => {
      if (!texto) return linea;
      const separador = /[.:;]$/.test(texto) ? "\n" : " ";
      return texto + separador + linea;
    }, "")
    .replace(/[ \t]+/g, " ");
}

function separarArticulos(textoPdf: string): Articulo[] {
  const lineas = textoPdf
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !ENCABEZADO_PAGINA.some((patron) => patron.test(l)));

  const articulos: Articulo[] = [];
  type Borrador = { numero: string; capitulo: string | null; lineas: string[]; motivos: string[] };
  // Con "as", TypeScript no da por hecho que sigue en null cuando cerrar() lo modifica.
  let actual = null as Borrador | null;
  let capitulo: string[] = [];
  let enCapitulo = false;
  let omitiendo = false;

  const cerrar = () => {
    if (!actual) return;
    const texto = unirLineas(actual.lineas);
    const motivos = [...actual.motivos];
    let estado: Estado = "vigente";

    if (/INEXEQUIBLE/.test(texto)) {
      motivos.push("Menciona apartes inexequibles; el PDF pierde el subrayado que los identifica.");
      estado = "revisar";
    }
    const manual = REVISION_MANUAL[actual.numero];
    if (manual) {
      motivos.push(manual);
      estado = "revisar";
    }
    const primeraLinea = actual.lineas[0] ?? "";
    if (/INEXEQUIBLE/.test(primeraLinea) || /Este artículo fue derogado/i.test(texto)) {
      estado = "no_vigente";
    }

    articulos.push({ numero: actual.numero, capitulo: actual.capitulo, texto, estado, motivos });
    actual = null;
  };

  for (const linea of lineas) {
    if (FIN_DE_LA_LEY.test(linea)) break;

    const coincidencia = linea.match(INICIO_ARTICULO);
    const esTransitorio = INICIO_TRANSITORIO.test(linea);

    if (coincidencia || esTransitorio) {
      const numero = coincidencia ? coincidencia[1].replace(/\s/g, "") : "transitorio";
      enCapitulo = false;
      omitiendo = false;
      // El transitorio trae dos encabezados seguidos: se tratan como uno solo.
      if (actual?.numero === numero) {
        actual.lineas.push(linea);
        continue;
      }
      cerrar();
      actual = {
        numero,
        capitulo: capitulo.length ? capitulo.join(" ") : null,
        lineas: [linea],
        motivos: [],
      };
      continue;
    }

    if (INICIO_CAPITULO.test(linea)) {
      cerrar();
      capitulo = [linea];
      enCapitulo = true;
      continue;
    }
    if (enCapitulo) {
      capitulo.push(linea);
      continue;
    }
    if (!actual || omitiendo) continue;

    if (INICIO_TEXTO_VIEJO.test(linea)) {
      omitiendo = true;
      actual.motivos.push("Se quitó un texto anterior que venía después del vigente.");
      continue;
    }
    if (linea === "*jurisprudencia*") continue;

    actual.lineas.push(linea);
  }
  cerrar();
  return articulos;
}

const { text } = await leerPdf(readFileSync(ENTRADA));
const articulos = separarArticulos(text);

const numeros = articulos.map((a) => a.numero);
const faltantes = Array.from({ length: 170 }, (_, i) => String(i + 1)).filter((n) => !numeros.includes(n));
const repetidos = numeros.filter((n, i) => numeros.indexOf(n) !== i);

const resultado = {
  fuente: "Gestor Normativo de Función Pública (propósito informativo; no responde por la vigencia)",
  url: URL_FUENTE,
  fechaDescarga: "2026-11-27",
  pendientes: ["Agregar los cambios de la Ley 2486 de 2025 (no aparecen en esta fuente)."],
  articulos,
};
writeFileSync(SALIDA, JSON.stringify(resultado, null, 2) + "\n", "utf8");

const contar = (estado: Estado) => articulos.filter((a) => a.estado === estado).length;
console.log("Registros:", articulos.length);
console.log("Vigentes:", contar("vigente"), "| Por revisar:", contar("revisar"), "| No vigentes:", contar("no_vigente"));
console.log("Faltan (1 a 170):", faltantes.join(", ") || "ninguno");
console.log("Repetidos:", repetidos.join(", ") || "ninguno");
console.log("Por revisar:", articulos.filter((a) => a.estado === "revisar").map((a) => a.numero).join(", "));
console.log("No vigentes:", articulos.filter((a) => a.estado === "no_vigente").map((a) => a.numero).join(", "));
console.log("Más largos:", [...articulos].sort((a, b) => b.texto.length - a.texto.length).slice(0, 5).map((a) => `${a.numero} (${a.texto.length})`).join(", "));
