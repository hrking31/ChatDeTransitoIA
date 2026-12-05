// PRUEBAS DE PREGUNTAR HABLANDO
//
// Qué comprueban: el micrófono, el límite de segundos y los avisos. El micrófono y
// el servidor son simulados.
// Sin internet ni cuota.  Cómo se usan:  npm test
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../src/App.tsx";

class GrabadoraSimulada {
  static isTypeSupported = (formato: string) => formato.startsWith("audio/webm");
  state = "inactive";
  mimeType: string;
  ondataavailable?: (evento: { data: Blob }) => void;
  onstop?: () => void;
  constructor(_sonido: unknown, opciones: { mimeType: string }) {
    this.mimeType = opciones.mimeType;
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["sonido"]) });
    this.onstop?.();
  }
}

function conMicrofono(permitido = true) {
  const apagar = vi.fn();
  const getUserMedia = permitido
    ? vi.fn().mockResolvedValue({ getTracks: () => [{ stop: apagar }] })
    : vi.fn().mockRejectedValue(new Error("sin permiso"));
  vi.stubGlobal("MediaRecorder", GrabadoraSimulada);
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  return apagar;
}

function servidorResponde(estado: number, cuerpo: object) {
  const fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify(cuerpo), { status: estado }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const campo = () => screen.getByRole("textbox", { name: "Escribe tu pregunta" }) as HTMLTextAreaElement;
const tocar = async (nombre: string) => {
  await act(async () => void fireEvent.click(screen.getByRole("button", { name: nombre })));
};

afterEach(() => {
  Reflect.deleteProperty(navigator, "mediaDevices");
  vi.useRealTimers();
});

describe("preguntar hablando", () => {
  it("no muestra el micrófono si el navegador no puede grabar", () => {
    render(<App />);
    expect(screen.queryByRole("button", { name: "Preguntar hablando" })).toBeNull();
  });

  it("muestra un solo botón: micrófono si está vacío y enviar si hay texto", () => {
    conMicrofono();
    render(<App />);
    const microfono = () => screen.queryByRole("button", { name: "Preguntar hablando" });
    const enviar = () => screen.queryByRole("button", { name: "Enviar" });
    expect(microfono()).toBeTruthy();
    expect(enviar()).toBeNull();
    fireEvent.change(campo(), { target: { value: "h" } });
    expect(microfono()).toBeNull();
    expect(enviar()).toBeTruthy();
    fireEvent.change(campo(), { target: { value: "   " } });
    expect(microfono()).toBeTruthy();
    expect(enviar()).toBeNull();
  });

  it("el botón enviar manda la pregunta y vuelve el micrófono", async () => {
    conMicrofono();
    const fetch = servidorResponde(200, { respuesta: "Listo", fuentes: [] });
    render(<App />);
    fireEvent.change(campo(), { target: { value: "¿cuánto vale?" } });
    await tocar("Enviar");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Preguntar hablando" })).toBeTruthy();
  });

  it("escribe lo dicho sin enviarlo y apaga el micrófono", async () => {
    const apagar = conMicrofono();
    const fetch = servidorResponde(200, { texto: "¿cuánto vale ir sin casco?" });
    render(<App />);
    await tocar("Preguntar hablando");
    expect(screen.getByRole("status").textContent).toContain("Escuchando");
    await tocar("Terminar grabación");

    await vi.waitFor(() => expect(campo().value).toBe("¿cuánto vale ir sin casco?"));
    expect(apagar).toHaveBeenCalled();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toMatch(/\/transcribir$/);
    expect(fetch.mock.calls[0][1].headers["Content-Type"]).toBe("audio/webm;codecs=opus");
    expect(screen.queryByRole("article")).toBeNull();
    expect(screen.getByRole("button", { name: "Enviar" })).toBeTruthy();
  });

  it("muestra el aviso del servidor", async () => {
    conMicrofono();
    servidorResponde(429, { error: "Llegaste al límite de audios por hoy." });
    render(<App />);
    await tocar("Preguntar hablando");
    await tocar("Terminar grabación");
    await vi.waitFor(() => expect(screen.getByRole("status").textContent).toContain("límite de audios"));
    expect(campo().value).toBe("");
  });

  it("explica si no hay permiso para el micrófono", async () => {
    conMicrofono(false);
    render(<App />);
    await tocar("Preguntar hablando");
    expect(screen.getByRole("status").textContent).toContain("No pude usar el micrófono");
  });

  it("deja de grabar a los 30 segundos", async () => {
    vi.useFakeTimers();
    conMicrofono();
    const fetch = servidorResponde(200, { texto: "hola" });
    render(<App />);
    await tocar("Preguntar hablando");
    await act(() => vi.advanceTimersByTimeAsync(29_000));
    expect(fetch).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
