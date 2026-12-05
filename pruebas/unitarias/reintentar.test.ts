// PRUEBAS DEL REINTENTO
//
// Qué comprueban: que solo se repita cuando Gemini está saturado (503) y que se
// rinda después de las repeticiones previstas. Los fallos son simulados.
// Sin internet ni claves.  Cómo se usan:  npm test
import { describe, expect, it, vi } from "vitest";
import { reintentar } from "../../servidor/agente/reintentar.ts";

const saturado = Object.assign(new Error("saturado"), { status: 503 });
const sinCupo = Object.assign(new Error("sin cupo"), { status: 429 });
const SIN_ESPERA = [0, 0];

describe("reintentar", () => {
  it("devuelve el resultado sin repetir si todo va bien", async () => {
    const tarea = vi.fn().mockResolvedValue("bien");
    await expect(reintentar(tarea, SIN_ESPERA)).resolves.toBe("bien");
    expect(tarea).toHaveBeenCalledTimes(1);
  });

  it("repite si está saturado y termina respondiendo", async () => {
    const tarea = vi.fn().mockRejectedValueOnce(saturado).mockRejectedValueOnce(saturado).mockResolvedValue("bien");
    await expect(reintentar(tarea, SIN_ESPERA)).resolves.toBe("bien");
    expect(tarea).toHaveBeenCalledTimes(3);
  });

  it("reconoce la saturación escrita en el mensaje", async () => {
    const tarea = vi.fn().mockRejectedValueOnce(new Error('{"status":"UNAVAILABLE"}')).mockResolvedValue("bien");
    await expect(reintentar(tarea, SIN_ESPERA)).resolves.toBe("bien");
  });

  it("se rinde después de dos repeticiones", async () => {
    const tarea = vi.fn().mockRejectedValue(saturado);
    await expect(reintentar(tarea, SIN_ESPERA)).rejects.toBe(saturado);
    expect(tarea).toHaveBeenCalledTimes(3);
  });

  it("no repite cuando se acabó el cupo", async () => {
    const tarea = vi.fn().mockRejectedValue(sinCupo);
    await expect(reintentar(tarea, SIN_ESPERA)).rejects.toBe(sinCupo);
    expect(tarea).toHaveBeenCalledTimes(1);
  });
});
