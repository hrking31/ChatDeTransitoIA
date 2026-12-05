// PRUEBAS DEL SERVIDOR
//
// Qué comprueban: qué peticiones rechaza servidor/index.ts y en qué orden trabaja
// (límite, datos personales, agente y registro). El agente, el límite y la base
// de datos son simulados; la prueba contra los servicios reales es
// npm run probar-servidor.
// Sin internet ni claves.  Cómo se usan:  npm test
import { beforeEach, describe, expect, it, vi } from "vitest";

const simulado = vi.hoisted(() => ({
  preguntar: vi.fn(),
  registrar: vi.fn(),
  pedirTurno: vi.fn(),
  transcribir: vi.fn(),
}));

vi.mock("@neondatabase/serverless", () => ({ neon: () => async () => [] }));
vi.mock("../../servidor/agente/agente.ts", () => ({ preguntar: simulado.preguntar }));
vi.mock("../../servidor/agente/registro.ts", async (original) => ({
  ...(await original<typeof import("../../servidor/agente/registro.ts")>()),
  prepararRegistro: vi.fn(),
  registrar: simulado.registrar,
  borrarAntiguos: vi.fn(),
}));
vi.mock("../../servidor/limite.ts", () => ({
  codigoDeVisitante: async () => "visitante",
  prepararLimite: vi.fn(),
  pedirTurno: simulado.pedirTurno,
  PREFIJO_DE_VOZ: "voz:",
}));
vi.mock("../../servidor/agente/transcribir.ts", () => ({ transcribir: simulado.transcribir }));

const { default: servidor, BYTES_MAXIMOS } = await import("../../servidor/index.ts");

const ORIGEN = "http://localhost:5173";
const CLAVES = { DATABASE_URL: "direccion-secreta", GEMINI_API_KEY: "clave-secreta" };

function enviar({
  ruta = "/preguntar",
  metodo = "POST",
  origen = ORIGEN as string | null,
  cuerpo = JSON.stringify({ pregunta: "¿cuánto vale?" }),
  claves = CLAVES,
} = {}) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (origen) headers.Origin = origen;
  const request = new Request(`https://servidor.prueba${ruta}`, {
    method: metodo,
    headers,
    body: metodo === "POST" ? cuerpo : undefined,
  });
  return servidor.fetch(request, claves);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  simulado.pedirTurno.mockResolvedValue(null);
  simulado.preguntar.mockResolvedValue({ texto: "Respuesta", fuentes: ["art. 30"], herramientas: [], tokens: 1 });
});

describe("peticiones rechazadas", () => {
  it.each([
    ["de otra página", 403, { origen: "https://otra.example" }],
    ["sin página de origen", 403, { origen: null }],
    ["a otra dirección", 404, { ruta: "/otra" }],
    ["con otro método", 405, { metodo: "GET" }],
    ["con la pregunta vacía", 400, { cuerpo: JSON.stringify({ pregunta: "   " }) }],
    ["con un texto mal formado", 400, { cuerpo: "esto no es válido" }],
    ["con una pregunta que no es texto", 400, { cuerpo: JSON.stringify({ pregunta: 5 }) }],
    ["con una pregunta muy larga", 400, { cuerpo: JSON.stringify({ pregunta: "a".repeat(501) }) }],
  ])("%s responde %i sin gastar cuota", async (_caso, estado, peticion) => {
    const respuesta = await enviar(peticion);
    expect(respuesta.status).toBe(estado);
    expect(simulado.pedirTurno).not.toHaveBeenCalled();
    expect(simulado.preguntar).not.toHaveBeenCalled();
  });

  it("avisa si faltan las claves", async () => {
    const respuesta = await enviar({ claves: { DATABASE_URL: "", GEMINI_API_KEY: "" } });
    expect(respuesta.status).toBe(500);
    expect(simulado.preguntar).not.toHaveBeenCalled();
  });

  it.each([ORIGEN, "https://chat-transito.web.app", "https://chat-transito.firebaseapp.com"])(
    "da permiso a la pantalla de %s",
    async (origen) => {
      const respuesta = await enviar({ metodo: "OPTIONS", origen });
      expect(respuesta.status).toBe(204);
      expect(respuesta.headers.get("Access-Control-Allow-Origin")).toBe(origen);
    },
  );

  it.each(["http://chat-transito.web.app", "https://chat-transito.web.app.otra.example"])(
    "rechaza la dirección parecida %s",
    async (origen) => {
      expect((await enviar({ origen })).status).toBe(403);
    },
  );
});

describe("pregunta aceptada", () => {
  it("devuelve la respuesta y los textos consultados", async () => {
    const respuesta = await enviar();
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ respuesta: "Respuesta", fuentes: ["art. 30"] });
  });

  it("oculta los datos personales antes del agente y del registro", async () => {
    await enviar({ cuerpo: JSON.stringify({ pregunta: "mi cédula es 1032456789" }) });
    const segura = "mi cédula es [dato oculto]";
    expect(simulado.preguntar.mock.calls[0][2]).toBe(segura);
    expect(simulado.registrar.mock.calls[0][1]).toMatchObject({ origen: "web", pregunta: segura });
  });

  it("entrega la respuesta aunque falle el registro", async () => {
    simulado.registrar.mockRejectedValueOnce(new Error("sin base"));
    expect((await enviar()).status).toBe(200);
  });
});

describe("audio", () => {
  function enviarAudio({ tipo = "audio/webm;codecs=opus", audio = new Uint8Array([1, 2, 3]) } = {}) {
    const request = new Request("https://servidor.prueba/transcribir", {
      method: "POST",
      headers: { "Content-Type": tipo, Origin: ORIGEN },
      body: audio,
    });
    return servidor.fetch(request, CLAVES);
  }

  beforeEach(() => void simulado.transcribir.mockResolvedValue("¿cuánto vale ir sin casco?"));

  it("devuelve el texto sin llamar al agente ni guardar nada", async () => {
    const respuesta = await enviarAudio();
    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toEqual({ texto: "¿cuánto vale ir sin casco?" });
    expect(simulado.transcribir.mock.calls[0].slice(1)).toEqual(["AQID", "audio/webm"]);
    expect(simulado.preguntar).not.toHaveBeenCalled();
    expect(simulado.registrar).not.toHaveBeenCalled();
  });

  it("cuenta los audios aparte de las preguntas", async () => {
    await enviarAudio();
    expect(simulado.pedirTurno.mock.calls[0][1]).toBe("voz:visitante");
  });

  it("entrega el audio de iPhone con el nombre que entiende Gemini", async () => {
    await enviarAudio({ tipo: "audio/mp4" });
    expect(simulado.transcribir.mock.calls[0][2]).toBe("audio/m4a");
  });

  it("oculta los datos personales de lo transcrito", async () => {
    simulado.transcribir.mockResolvedValue("mi cédula es 1032456789");
    expect(await (await enviarAudio()).json()).toEqual({ texto: "mi cédula es [dato oculto]" });
  });

  it.each([
    ["de otro formato", 400, { tipo: "video/mp4" }],
    ["vacío", 400, { audio: new Uint8Array() }],
    ["demasiado grande", 413, { audio: new Uint8Array(BYTES_MAXIMOS + 1) }],
  ])("un audio %s responde %i sin gastar cuota", async (_caso, estado, peticion) => {
    expect((await enviarAudio(peticion)).status).toBe(estado);
    expect(simulado.pedirTurno).not.toHaveBeenCalled();
    expect(simulado.transcribir).not.toHaveBeenCalled();
  });

  it("no transcribe si se llegó al límite", async () => {
    simulado.pedirTurno.mockResolvedValue("Llegaste al límite de audios.");
    expect((await enviarAudio()).status).toBe(429);
    expect(simulado.transcribir).not.toHaveBeenCalled();
  });

  it("avisa si no se oyó ninguna voz", async () => {
    simulado.transcribir.mockResolvedValue("");
    expect((await enviarAudio()).status).toBe(422);
  });

  it("no revela detalles si falla Gemini", async () => {
    simulado.transcribir.mockRejectedValue(new Error("fallo con clave-secreta"));
    const respuesta = await enviarAudio();
    expect(respuesta.status).toBe(500);
    expect(await respuesta.text()).not.toContain("secreta");
  });
});

describe("límite y fallos", () => {
  it("no llama al agente si se llegó al límite", async () => {
    simulado.pedirTurno.mockResolvedValue("Vas muy rápido.");
    const respuesta = await enviar();
    expect(respuesta.status).toBe(429);
    expect(await respuesta.json()).toEqual({ error: "Vas muy rápido." });
    expect(simulado.preguntar).not.toHaveBeenCalled();
  });

  it("no atiende si no puede revisar el límite", async () => {
    simulado.pedirTurno.mockRejectedValue(new Error("sin base"));
    expect((await enviar()).status).toBe(500);
    expect(simulado.preguntar).not.toHaveBeenCalled();
  });

  it.each([
    ["503 UNAVAILABLE", 503],
    ["429 RESOURCE_EXHAUSTED", 429],
    ["fallo con clave-secreta en direccion-secreta", 500],
  ])("ante «%s» responde %i sin revelar detalles", async (mensaje, estado) => {
    simulado.preguntar.mockRejectedValue(new Error(mensaje));
    const respuesta = await enviar();
    expect(respuesta.status).toBe(estado);
    expect(await respuesta.text()).not.toMatch(/secreta|UNAVAILABLE|EXHAUSTED/);
    expect(simulado.registrar.mock.calls[0][1].error).not.toContain("secreta");
  });
});
