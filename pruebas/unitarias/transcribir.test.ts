// PRUEBAS DE VOZ A TEXTO
//
// Qué comprueban: lo que se le envía a Gemini y qué pasa cuando no hay voz.
// Gemini es simulado. Sin internet ni cuota.  Cómo se usan:  npm test
import type { GoogleGenAI } from "@google/genai";
import { describe, expect, it, vi } from "vitest";
import { transcribir } from "../../servidor/agente/transcribir.ts";

function geminiResponde(text: string | undefined) {
  const generateContent = vi.fn().mockResolvedValue({ text });
  return { generateContent, gemini: { models: { generateContent } } as unknown as GoogleGenAI };
}

describe("transcribir", () => {
  it("envía el audio con su formato y devuelve el texto limpio", async () => {
    const { gemini, generateContent } = geminiResponde("  ¿cuánto vale?  ");
    expect(await transcribir(gemini, "AQID", "audio/webm")).toBe("¿cuánto vale?");
    expect(generateContent.mock.calls[0][0].contents[0].parts).toEqual([
      { inlineData: { mimeType: "audio/webm", data: "AQID" } },
    ]);
  });

  it.each(["[sin voz]", "[Sin voz].", undefined])("devuelve vacío si responde %s", async (texto) => {
    expect(await transcribir(geminiResponde(texto).gemini, "AQID", "audio/webm")).toBe("");
  });
});
