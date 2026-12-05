// PRUEBAS DEL CICLO DEL AGENTE
//
// Qué comprueban: que el programa ejecute lo que pide el modelo, le devuelva el
// resultado y no dé vueltas sin fin. Gemini y la base de datos son simulados: no
// miden si las respuestas son correctas (eso lo hace npm run evaluar).
// Sin internet ni claves.  Cómo se usan:  npm test
import type { GoogleGenAI } from "@google/genai";
import { describe, expect, it, vi } from "vitest";
import { preguntar } from "../../servidor/agente/agente.ts";
import type { Sql } from "../../servidor/agente/buscar-en-la-ley.ts";

const pide = (nombre: string, argumentos: Record<string, unknown>) => ({
  functionCalls: [{ id: "1", name: nombre, args: argumentos }],
  candidates: [{ content: { role: "model", parts: [{ text: "" }] } }],
  usageMetadata: { totalTokenCount: 10 },
});
const contesta = (texto: string) => ({ text: texto, usageMetadata: { totalTokenCount: 5 } });

function geminiSimulado(...respuestas: object[]) {
  const generateContent = vi.fn();
  for (const respuesta of respuestas) generateContent.mockResolvedValueOnce(respuesta);
  return { gemini: { models: { generateContent } } as unknown as GoogleGenAI, generateContent };
}

/** Lo que el programa le devolvió al modelo en la llamada número "n". */
function respuestaDeHerramienta(generateContent: ReturnType<typeof vi.fn>, n: number) {
  return generateContent.mock.calls[n][0].contents.at(-1).parts[0].functionResponse.response;
}

const sinBaseDeDatos = (async () => []) as unknown as Sql;

describe("preguntar", () => {
  it("usa la calculadora y devuelve su resultado al modelo", async () => {
    const { gemini, generateContent } = geminiSimulado(
      pide("calcular_multa", { salarios: 30 }),
      contesta("Son $1.266.222"),
    );
    const respuesta = await preguntar(sinBaseDeDatos, gemini, "¿cuánto vale?");

    expect(respuestaDeHerramienta(generateContent, 1)).toMatchObject({ multa: { valor: "$1.266.222" } });
    expect(respuesta).toMatchObject({ texto: "Son $1.266.222", tokens: 15 });
    expect(respuesta.herramientas).toEqual([
      { nombre: "calcular_multa", argumentos: { salarios: 30 }, resultados: 1 },
    ]);
  });

  it("anota los textos consultados", async () => {
    const sql = (async () => [{ numero: "30", estado: "vigente", texto: "ARTÍCULO 30." }]) as unknown as Sql;
    const { gemini } = geminiSimulado(pide("ver_articulo", { numero: "30" }), contesta("Listo"));
    await expect(preguntar(sql, gemini, "¿equipo?")).resolves.toMatchObject({ fuentes: ["art. 30"] });
  });

  it.each([
    ["una herramienta que no existe", "borrar_todo", {}],
    ["un dato de tipo equivocado", "calcular_multa", { salarios: "treinta" }],
  ])("responde con un error ante %s", async (_caso, nombre, argumentos) => {
    const { gemini, generateContent } = geminiSimulado(pide(nombre, argumentos), contesta("No pude"));
    await preguntar(sinBaseDeDatos, gemini, "hola");
    expect(respuestaDeHerramienta(generateContent, 1)).toHaveProperty("error");
  });

  it("en la última vuelta obliga a contestar sin herramientas", async () => {
    const pedido = pide("calcular_multa", { salarios: 30 });
    const { gemini, generateContent } = geminiSimulado(pedido, pedido, pedido, pedido, contesta("Final"));

    await expect(preguntar(sinBaseDeDatos, gemini, "repite")).resolves.toMatchObject({ texto: "Final" });
    expect(generateContent).toHaveBeenCalledTimes(5);
    expect(generateContent.mock.calls[4][0].config.toolConfig.functionCallingConfig.mode).toBe("NONE");
  });

  it("falla con claridad si el modelo no devuelve texto", async () => {
    const { gemini } = geminiSimulado(contesta(""));
    await expect(preguntar(sinBaseDeDatos, gemini, "hola")).rejects.toThrow("no devolvió una respuesta");
  });
});
