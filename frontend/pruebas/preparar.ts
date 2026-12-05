// PREPARACIÓN DE LAS PRUEBAS DE LA PANTALLA
//
// Para qué sirve: dejar cada prueba empezando de cero y completar lo que el
// navegador simulado no trae (matchMedia y scrollIntoView).
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";

beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  Element.prototype.scrollIntoView = () => {};
  localStorage.clear();
  document.documentElement.dataset.tema = "claro";
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
