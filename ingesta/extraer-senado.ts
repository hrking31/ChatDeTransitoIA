// PASO 1 DE LA INGESTA: TRAER LA LEY DESDE LA WEB
//
// Para qué sirve: obtener el texto actualizado de la Ley 769 de 2002.
//
// Qué hace:
//   1. Descarga las páginas de la Secretaría del Senado (sigue "Siguiente").
//   2. Quita menús, texto tachado y notas editoriales. Guarda solo el texto de la
//      ley, porque las notas de la compilación tienen derechos reservados.
//   3. Separa un registro por artículo, con capítulo, estado y las normas que lo
//      cambiaron.
//   4. Comprueba que no falten los artículos 1 a 170 ni haya repetidos, vacíos o
//      pegados. Si algo falla, se detiene y no reemplaza los datos anteriores.
//
// Cómo se usa:  npm run extraer-ley
//
// Necesita:  internet. No usa claves.
// Modifica:  reemplaza datos/ley769.json.
// Después:   npm run cargar-ley  y  npm run crear-vectores
//
// Ojo: depende de cómo esté hecha la web; si cambia, puede dejar de funcionar.
// Los artículos de REVISION_MANUAL hay que confirmarlos a mano.
import { writeFileSync } from "node:fs";

const BASE = "http://www.secretariasenado.gov.co/senado/basedoc/";
const PRIMERA_PAGINA = "ley_0769_2002.html";
const SALIDA = new URL("../datos/ley769.json", import.meta.url);

type Estado = "vigente" | "no_vigente" | "revisar";

interface Articulo {
  numero: string;
  capitulo: string | null;
  texto: string;
  estado: Estado;
  /** Leyes y decretos que modificaron o adicionaron el artículo. */
  normas: string[];
  motivos: string[];
}

// Anclas de la página que inician un artículo, un título o un capítulo.
const MARCA_CONOCIDA = /^(\d+[A-Z]?(-\d+)?$|Transitorio|CAP|T(I|Í|&Iacute;)TULO|A-)/i;

// Así empiezan los textos que van entre artículos.
const ROTULO_DE_CAPITULO = /^(CAP[IÍ]TULO|T[IÍ]TULO|NORMAS)/;

// Diferencias entre fuentes que hay que confirmar a mano.
const REVISION_MANUAL: Record<string, string> = {
  "98": "Su parágrafo 1 fue declarado inexequible con efectos diferidos: confirmar desde cuándo.",
  "167": "Función Pública lo da por derogado (Ley 1955 de 2019) y el Senado muestra su texto.",
};

const ENTIDADES: Record<string, string> = {
  nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", uuml: "ü",
  Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú", Ntilde: "Ñ", Uuml: "Ü",
  ordm: "º", ordf: "ª", deg: "°", iquest: "¿", iexcl: "¡", middot: "·", sect: "§",
  laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’",
  ndash: "–", mdash: "—", hellip: "…", frac12: "½", times: "×", shy: "",
};
const entidadesDesconocidas = new Set<string>();

async function descargar(pagina: string): Promise<string> {
  const respuesta = await fetch(BASE + pagina, { signal: AbortSignal.timeout(90_000) });
  if (!respuesta.ok) throw new Error(`${pagina}: el sitio respondió ${respuesta.status}`);
  return new TextDecoder("windows-1252").decode(await respuesta.arrayBuffer());
}

/** Quita menús, notas editoriales y el texto tachado (sin vigencia). */
function limpiarHtml(html: string): string {
  const fin = html.indexOf("<!--Fin documento-->");
  const inicio = html.search(/<a\s[^>]*name="(\d|CAP|T[IÍ&])/i);
  if (inicio < 0 || fin < 0) throw new Error("La página cambió de estructura: no encuentro el contenido.");

  return html
    .slice(inicio, fin)
    .replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/gi, " ")
    .replace(/<(s|strike|del)(\s[^>]*)?>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<div[^>]*>\s*<a[^>]*class="caja_vja_encabezado[^"]*"[^>]*>[\s\S]*?<\/a>\s*<\/div>/gi, "")
    .replace(/<table[^>]*class="caja_vja[^"]*"[^>]*>[\s\S]*?<\/table>/gi, "")
    .replace(/<p[^>]*class="borde_especial"[^>]*>[\s\S]*?<\/p>/gi, "")
    .replace(/<a[^>]*href="[^"]*#top"[^>]*>[\s\S]*?<\/a>/gi, "")
    .replace(/<p[^>]*>\s*<a class=antsig[\s\S]*?<\/p>/gi, "");
}

function aTexto(html: string): string {
  return html
    .replace(/[\r\n]+/g, " ")
    .replace(/<\/(p|div|tr|li|h\d|table)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#(\d+);/g, (_, codigo: string) => String.fromCodePoint(Number(codigo)))
    .replace(/&([a-zA-Z]+\d*);/g, (entidad: string, nombre: string) => {
      if (nombre in ENTIDADES) return ENTIDADES[nombre];
      entidadesDesconocidas.add(entidad);
      return entidad;
    });
}

/** Separa el texto de la ley de las anotaciones del editor, escritas entre < >. */
function separarAnotaciones(texto: string) {
  const anotaciones: string[] = [];
  const limpio = texto
    .replace(/<([^<>]*)>/g, (_, nota: string) => {
      anotaciones.push(nota);
      if (/^(?!Aparte).*(eliminad|derogad)/i.test(nota)) return "(Eliminado)";
      if (/^(Artículo|Parágrafo|Inciso|Numeral|Literal)[^.:]*INEXEQUIBLE/.test(nota)) return "(Sin vigencia)";
      return "";
    })
    // La página escribe a veces "Ia" (con i mayúscula) en vez de "la".
    .replace(/\bI([ao]s?)\b/g, "l$1")
    .split("\n")
    .map((linea) =>
      linea
        .replace(/[ \t ]+/g, " ")
        // Puntuación suelta que queda al quitar el texto tachado.
        .replace(/ +([.,;:])/g, "$1")
        .replace(/(?<!\.)\.\.(?!\.)/g, ".")
        .replace(/,{2,}/g, ",")
        .trim(),
    )
    .filter(Boolean)
    .join("\n");
  return { limpio, anotaciones };
}

function normasCitadas(anotaciones: string[]): string[] {
  const normas = anotaciones
    .filter((nota) => /modificad|adicionad|sustituid|eliminad|derogad/i.test(nota))
    .flatMap((nota) =>
      [...nota.matchAll(/(Ley|Decreto(?: Ley)?) (\d+) de (?:\d{1,2} de \p{L}+ de )?(\d{4})/gu)].map(
        ([, tipo, numero, anio]) => `${tipo} ${numero} de ${anio}`,
      ),
    );
  return [...new Set(normas)];
}

function separarArticulos(paginas: string[]): Articulo[] {
  const articulos: Articulo[] = [];
  let capitulo: string | null = null;

  for (const html of paginas) {
    // Resultado: [previo, marca, contenido, marca, contenido, ...]
    const partes: { marca: string; html: string }[] = [];
    for (const trozo of limpiarHtml(html).split(/(?=<a\s[^>]*name=")/i)) {
      const marca = trozo.match(/^<a\s[^>]*name="([^"]+)"/i)?.[1];
      // La página tiene marcas de título mal puestas en medio de un artículo
      // (pasa en el 52): si lo que sigue es un parágrafo, no es un título.
      const sigueElArticulo =
        partes.length > 0 && /^\s*PARÁGRAFO/.test(separarAnotaciones(aTexto(trozo)).limpio);

      if (marca && MARCA_CONOCIDA.test(marca) && !sigueElArticulo) partes.push({ marca, html: trozo });
      // Un ancla de otro tipo no inicia artículo: su texto sigue en el anterior.
      else if (partes.length) partes[partes.length - 1].html += trozo;
    }

    for (const { marca, html: parte } of partes) {
      let texto = aTexto(parte);
      texto = texto.split("El Presidente del honorable Senado")[0];
      const { limpio, anotaciones } = separarAnotaciones(texto);

      const esArticulo = /^\d+[A-Z]?(-\d+)?$/.test(marca);
      const esTransitorio = /^Transitorio/i.test(marca);
      if (!esArticulo && !esTransitorio) {
        const rotulo = limpio.replace(/\n/g, " ");
        // Cualquier otra cosa sería texto de la ley que se perdería sin aviso.
        if (rotulo && (!ROTULO_DE_CAPITULO.test(rotulo) || rotulo.length > 200)) {
          throw new Error(`Texto sin asignar a un artículo (marca "${marca}"): ${rotulo.slice(0, 120)}`);
        }
        capitulo = rotulo || capitulo;
        continue;
      }

      // Puede haber varios artículos transitorios: se distinguen por el número del ancla.
      const numero = esTransitorio ? marca.toLowerCase().trim().replace(/\s+/g, "-") : marca;
      const sinVigencia = anotaciones.some((nota) => /^Artículo (derogado|INEXEQUIBLE)/i.test(nota));
      const manual = REVISION_MANUAL[numero];
      articulos.push({
        numero,
        capitulo,
        texto: limpio,
        estado: sinVigencia ? "no_vigente" : manual ? "revisar" : "vigente",
        normas: normasCitadas(anotaciones),
        motivos: manual ? [manual] : [],
      });
    }
  }
  return articulos;
}

/** Detiene el programa antes de reemplazar los datos si la extracción salió mal. */
function comprobar(articulos: Articulo[]): void {
  const numeros = articulos.map((a) => a.numero);
  const faltantes = Array.from({ length: 170 }, (_, i) => String(i + 1)).filter((n) => !numeros.includes(n));
  const repetidos = numeros.filter((n, i) => numeros.indexOf(n) !== i);
  const vacios = articulos.filter((a) => a.texto.length < 30).map((a) => a.numero);

  // Otro encabezado dentro de un registro significa que no se separó un artículo.
  const pegados = articulos.filter((a) => /\nART[IÍ]CULO\s*\d/.test(a.texto)).map((a) => a.numero);

  if (faltantes.length || repetidos.length || vacios.length || pegados.length) {
    throw new Error(
      `Extracción incompleta. Faltan: ${faltantes} | Repetidos: ${repetidos} | ` +
        `Casi vacíos: ${vacios} | Con otro artículo pegado: ${pegados}`,
    );
  }
}

// Sigue el enlace "Siguiente", por si una reforma agrega páginas.
const paginas: string[] = [];
let pagina: string | undefined = PRIMERA_PAGINA;
while (pagina && paginas.length < 20) {
  const html: string = await descargar(pagina);
  paginas.push(html);
  pagina = html.match(/<a class=antsig href="(ley_0769_2002_pr\d+\.html)">Siguiente<\/a>/i)?.[1];
}

const articulos = separarArticulos(paginas);
comprobar(articulos);

const actualizacion =
  aTexto(paginas[0]).match(/Última actualización: ([^\n<]+?\))/)?.[1].trim() ?? null;

writeFileSync(
  SALIDA,
  JSON.stringify(
    {
      fuente: "Secretaría del Senado de Colombia (solo el texto de la ley)",
      url: BASE + PRIMERA_PAGINA,
      actualizacion,
      fechaDescarga: new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }),
      articulos,
    },
    null,
    2,
  ) + "\n",
  "utf8",
);

const numerosPor = (estado: Estado) => articulos.filter((a) => a.estado === estado).map((a) => a.numero);
console.log("Páginas:", paginas.length, "| Registros:", articulos.length);
console.log("Actualización:", actualizacion);
console.log("Vigentes:", numerosPor("vigente").length);
console.log("Por revisar:", numerosPor("revisar").join(", ") || "ninguno");
console.log("No vigentes:", numerosPor("no_vigente").join(", ") || "ninguno");
console.log("Con letra o guion:", articulos.map((a) => a.numero).filter((n) => /\D/.test(n)).join(", "));
console.log("Entidades sin traducir:", [...entidadesDesconocidas].join(" ") || "ninguna");
