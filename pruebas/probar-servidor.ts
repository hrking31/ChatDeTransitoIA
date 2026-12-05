// PROBAR EL SERVIDOR EN EL PC
//
// Para qué sirve: comprobar servidor/index.ts antes de publicarlo, sin instalar
// herramientas de Cloudflare ni dejar nada encendido.
//
// Qué hace:
//   1. Le envía peticiones mal hechas y comprueba que las rechace.
//   2. Comprueba que se oculten los datos personales y no lo demás.
//   3. Comprueba el reintento con fallos simulados.
//   4. Comprueba el límite por minuto y borra las visitas que creó para eso.
//   5. Le envía una pregunta real y muestra lo que respondería a la pantalla.
//   Solo el paso 5 gasta cuota de Gemini.
//
// Cómo se usa:  npm run probar-servidor
//               npm run probar-servidor -- cuánto vale ir sin casco
//
// Necesita:  internet y el archivo .env (DATABASE_URL y GEMINI_API_KEY).
// Modifica:  la pregunta real agrega una fila en "consultas" (origen "web") y
//            cuenta para el límite total del día.
// Usa:       servidor/index.ts, limite.ts, privacidad.ts y agente/reintentar.ts
//
// No prueba cómo se comporta dentro de Cloudflare: eso se ve al publicar.
import { neon } from "@neondatabase/serverless";
import servidor, { type Entorno } from "../servidor/index.ts";
import { reintentar } from "../servidor/agente/reintentar.ts";
import { LIMITES, pedirTurno, PREFIJO_DE_VOZ, prepararLimite } from "../servidor/limite.ts";
import { ocultarDatos } from "../servidor/privacidad.ts";

const ORIGEN = "http://localhost:5173";
const entorno: Entorno = {
  DATABASE_URL: process.env.DATABASE_URL ?? "",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
};

function enviar({ ruta = "/preguntar", metodo = "POST", origen = ORIGEN, cuerpo = "" }) {
  const request = new Request(`http://servidor.local${ruta}`, {
    method: metodo,
    // Cada ejecución simula una persona distinta, para no toparse con su límite.
    headers: { Origin: origen, "Content-Type": "application/json", "CF-Connecting-IP": `prueba-${Date.now()}` },
    body: metodo === "POST" ? cuerpo : undefined,
  });
  return servidor.fetch(request, entorno);
}

const conPregunta = (pregunta: string) => JSON.stringify({ pregunta });

const rechazos: [string, number, Parameters<typeof enviar>[0]][] = [
  ["Página no permitida", 403, { origen: "https://otra-pagina.example", cuerpo: conPregunta("hola") }],
  ["Dirección equivocada", 404, { ruta: "/otra" }],
  ["Método equivocado", 405, { metodo: "GET" }],
  ["Permiso del navegador", 204, { metodo: "OPTIONS" }],
  ["Pregunta vacía", 400, { cuerpo: conPregunta("   ") }],
  ["Texto que no es una pregunta", 400, { cuerpo: "esto no es válido" }],
  ["Pregunta demasiado larga", 400, { cuerpo: conPregunta("a".repeat(501)) }],
];

function comprobar(nombre: string, bien: boolean, detalle: string | number = "") {
  console.log(`${bien ? "✅" : "❌"} ${nombre}${detalle === "" ? "" : `: ${detalle}`}`);
  if (!bien) process.exitCode = 1;
}

console.log("Peticiones mal hechas");
for (const [nombre, esperado, peticion] of rechazos) {
  const { status } = await enviar(peticion);
  comprobar(nombre, status === esperado, status);
}

console.log("\nDatos personales");
const seOcultan = [
  "mi cédula es 1032456789",
  "documento 12.345.678",
  "llámenme al 300 123 4567",
  "escriban a alguien@correo.com",
  "mi carro de placa ABC123",
  "la moto abc12d",
  "placa XYZ 987",
];
for (const texto of seOcultan) {
  const resultado = ocultarDatos(texto);
  comprobar(`Oculta "${texto}"`, resultado.includes("[dato oculto]"), resultado);
}
const seRespetan = [
  "art 131 de la ley 769 de 2002",
  "ART 131, código D.4",
  "multa de 1.440 salarios",
  "me cobraron $1266222",
  "me cobraron 1.266.222 pesos",
  "salí con 30 mg en 2026",
];
for (const texto of seRespetan) {
  const resultado = ocultarDatos(texto);
  comprobar(`Respeta "${texto}"`, resultado === texto, resultado === texto ? "" : resultado);
}

console.log("\nReintento");
const saturado = Object.assign(new Error("saturado"), { status: 503 });
const sinCupo = Object.assign(new Error("sin cupo"), { status: 429 });
async function intentos(fallo: Error, fallos: number): Promise<string> {
  let veces = 0;
  try {
    await reintentar(async () => {
      if (++veces <= fallos) throw fallo;
    }, [10, 10]);
    return `respondió al intento ${veces}`;
  } catch {
    return `falló tras ${veces}`;
  }
}
for (const [nombre, fallo, fallos, esperado] of [
  ["Saturado dos veces", saturado, 2, "respondió al intento 3"],
  ["Saturado siempre", saturado, 9, "falló tras 3"],
  ["Sin cupo no se repite", sinCupo, 9, "falló tras 1"],
] as const) {
  const resultado = await intentos(fallo, fallos);
  comprobar(nombre, resultado === esperado, resultado);
}

console.log("\nLímite");
const sql = neon(entorno.DATABASE_URL);
const visitante = `prueba-limite-${Date.now()}`;
await prepararLimite(sql);
// Se piden al mismo tiempo, que es la forma de intentar saltarse un límite.
const turnos = await Promise.all(
  Array.from({ length: LIMITES.porPersonaMinuto + 3 }, () => pedirTurno(sql, visitante)),
);
await sql`DELETE FROM visitas WHERE visitante = ${visitante}`;
const permitidos = turnos.filter((aviso) => aviso === null).length;
comprobar(
  `De ${turnos.length} preguntas a la vez pasan ${LIMITES.porPersonaMinuto}`,
  permitidos === LIMITES.porPersonaMinuto,
  `pasaron ${permitidos}`,
);
console.log(`Aviso que vería: ${turnos.find((aviso) => aviso !== null)}`);

// Los audios usan los mismos límites, contados aparte.
const hablante = `${PREFIJO_DE_VOZ}${visitante}`;
const audios = await Promise.all(
  Array.from({ length: LIMITES.porPersonaMinuto + 3 }, () => pedirTurno(sql, hablante)),
);
await sql`DELETE FROM visitas WHERE visitante = ${hablante}`;
const aceptados = audios.filter((aviso) => aviso === null).length;
comprobar(
  `De ${audios.length} audios a la vez pasan ${LIMITES.porPersonaMinuto}`,
  aceptados === LIMITES.porPersonaMinuto,
  `pasaron ${aceptados}`,
);

const pregunta = process.argv.slice(2).join(" ").trim() || "¿Cuánto vale pasarse un semáforo en rojo?";
console.log(`\nPregunta: ${pregunta}`);
const inicio = Date.now();
const respuesta = await enviar({ cuerpo: conPregunta(pregunta) });
console.log(`Estado: ${respuesta.status} | Tiempo: ${((Date.now() - inicio) / 1000).toFixed(1)} s`);
console.log(JSON.stringify(await respuesta.json(), null, 2));
if (respuesta.status !== 200) process.exitCode = 1;
