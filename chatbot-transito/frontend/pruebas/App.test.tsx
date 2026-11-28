// PRUEBAS DE LA PANTALLA COMPLETA
//
// Qué comprueban: enviar una pregunta, mostrar la respuesta o el aviso, el tema y
// la pestaña de instalar. El servidor es simulado.
// Sin internet ni cuota.  Cómo se usan:  npm test
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { App } from "../src/App.tsx";

const PREGUNTA = "¿cuánto vale el semáforo?";

function servidorResponde(estado: number, cuerpo: object) {
  const fetch = vi.fn().mockImplementation(async () => new Response(JSON.stringify(cuerpo), { status: estado }));
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

const campo = () => screen.getByRole("textbox", { name: "Escribe tu pregunta" }) as HTMLTextAreaElement;
const botonEnviar = () => screen.getByRole("button", { name: "Enviar" }) as HTMLButtonElement;

function escribirYEnviar(texto = PREGUNTA) {
  fireEvent.change(campo(), { target: { value: texto } });
  fireEvent.keyDown(campo(), { key: "Enter" });
}

describe("conversación", () => {
  it("envía la pregunta y muestra la respuesta, la multa y los textos", async () => {
    const fetch = servidorResponde(200, {
      respuesta: "La multa es de $1.266.222 (año 2026).",
      fuentes: ["art. 1", "art. 2", "art. 3", "art. 4"],
    });
    render(<App />);
    escribirYEnviar(`  ${PREGUNTA}  `);

    const respuesta = await screen.findByRole("article");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ pregunta: PREGUNTA });
    expect(within(respuesta).getByText("Multa 2026")).toBeTruthy();
    expect(within(respuesta).queryByText("art. 4")).toBeNull();
    fireEvent.click(within(respuesta).getByRole("button", { name: "y 1 más" }));
    expect(within(respuesta).getByText("art. 4")).toBeTruthy();
    expect(campo().value).toBe("");
  });

  it("muestra mientras busca y no deja enviar dos a la vez", () => {
    const fetch = vi.fn().mockReturnValue(new Promise(() => {}));
    vi.stubGlobal("fetch", fetch);
    render(<App />);
    escribirYEnviar();
    expect(screen.getByText("Buscando en la ley…")).toBeTruthy();
    escribirYEnviar("otra");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(botonEnviar().disabled).toBe(true);
  });

  it("muestra el aviso del servidor cuando se llega al límite", async () => {
    servidorResponde(429, { error: "Vas muy rápido. Espera un minuto." });
    render(<App />);
    escribirYEnviar();
    expect(await screen.findByText("Vas muy rápido. Espera un minuto.")).toBeTruthy();
  });

  it("avisa si no hay conexión con el servidor", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("sin red")));
    render(<App />);
    escribirYEnviar();
    expect(await screen.findByText("No pude conectar con el servidor. Intenta de nuevo.")).toBeTruthy();
  });

  it("no envía preguntas vacías y Mayús + Enter no envía", () => {
    const fetch = servidorResponde(200, {});
    render(<App />);
    expect(botonEnviar().disabled).toBe(true);
    escribirYEnviar("   ");
    fireEvent.change(campo(), { target: { value: PREGUNTA } });
    fireEvent.keyDown(campo(), { key: "Enter", shiftKey: true });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("cuenta los caracteres y limita a 500", () => {
    render(<App />);
    fireEvent.change(campo(), { target: { value: "hola" } });
    expect(screen.getByText("4/500")).toBeTruthy();
    expect(campo().maxLength).toBe(500);
  });

  it("pregunta al tocar un ejemplo y permite empezar de nuevo", async () => {
    const fetch = servidorResponde(200, { respuesta: "Listo", fuentes: [] });
    render(<App />);
    fireEvent.click(screen.getAllByRole("button", { name: "¿Qué multa es ir en moto sin casco?" })[0]);
    await screen.findByRole("article");
    expect(fetch).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Nueva conversación" }));
    expect(screen.queryByRole("article")).toBeNull();
  });
});

describe("tema e instalación", () => {
  it("cambia el tema y lo recuerda", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Cambiar al tema oscuro" }));
    expect(document.documentElement.dataset.tema).toBe("oscuro");
    expect(localStorage.getItem("tema")).toBe("oscuro");
    expect(screen.getByRole("button", { name: "Cambiar al tema claro" })).toBeTruthy();
  });

  const avisoDeInstalacion = () => Object.assign(new Event("beforeinstallprompt"), { prompt: vi.fn() });

  const pestana = () => screen.queryByRole("button", { name: "Instalar la app" });
  const abrirPestana = () => fireEvent.click(screen.getByRole("button", { name: "Instalar la app" }));
  const botonInstalar = () => screen.queryByRole("button", { name: "Instalar" });

  it("la pestaña instala cuando el navegador lo permite", () => {
    render(<App />);
    expect(botonInstalar()).toBeNull();
    const aviso = avisoDeInstalacion();
    act(() => void window.dispatchEvent(aviso));
    abrirPestana();
    fireEvent.click(screen.getByRole("button", { name: "Instalar" }));
    expect(aviso.prompt).toHaveBeenCalledTimes(1);
  });

  it("si se cancela o no hay aviso, explica cómo instalar y la pestaña sigue", () => {
    render(<App />);
    abrirPestana();
    expect(botonInstalar()).toBeNull();
    expect(screen.getByText("Agregar a pantalla principal")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(pestana()).toBeTruthy();
  });

  it("el cartel se cierra con Escape", () => {
    render(<App />);
    abrirPestana();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(pestana()).toBeTruthy();
  });

  it("en iPhone explica sus propios pasos", () => {
    const agente = vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone)");
    render(<App />);
    abrirPestana();
    expect(screen.getByText("Agregar a inicio")).toBeTruthy();
    agente.mockRestore();
  });

  it("confirma la instalación y quita la pestaña", () => {
    render(<App />);
    act(() => void window.dispatchEvent(avisoDeInstalacion()));
    abrirPestana();
    act(() => void window.dispatchEvent(new Event("appinstalled")));
    expect(screen.getByRole("dialog", { name: "App instalada" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cerrar" }));
    expect(pestana()).toBeNull();
    act(() => void window.dispatchEvent(avisoDeInstalacion()));
    expect(pestana()).toBeNull();
  });

  it("no muestra la pestaña si ya se abrió como aplicación", () => {
    vi.stubGlobal("matchMedia", (consulta: string) => ({
      matches: consulta.includes("standalone"),
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    render(<App />);
    act(() => void window.dispatchEvent(avisoDeInstalacion()));
    expect(pestana()).toBeNull();
  });
});
