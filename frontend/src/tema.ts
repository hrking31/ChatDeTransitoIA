// TEMA CLARO U OSCURO
//
// Para qué sirve: saber qué tema está activo y cambiarlo.
//
// Qué hace:  mientras la persona no elija, sigue el ajuste del celular o del
//            computador. Cuando usa el botón, recuerda su elección en ese
//            navegador.
// El tema inicial lo pone public/tema-inicial.js antes de dibujar la pantalla.
// Lo usa:    App.tsx
import { useEffect, useState } from "react";

export type Tema = "claro" | "oscuro";

const COLOR_DE_BARRA: Record<Tema, string> = { claro: "#0057A8", oscuro: "#141414" };

function leerGuardado(): string | null {
  try {
    return localStorage.getItem("tema");
  } catch {
    return null;
  }
}

function aplicar(tema: Tema): void {
  document.documentElement.dataset.tema = tema;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COLOR_DE_BARRA[tema]);
}

export function useTema(): [Tema, () => void] {
  const [tema, setTema] = useState<Tema>(() =>
    document.documentElement.dataset.tema === "oscuro" ? "oscuro" : "claro",
  );

  useEffect(() => {
    const sistema = matchMedia("(prefers-color-scheme: dark)");
    const seguirSistema = () => {
      if (leerGuardado()) return;
      const nuevo = sistema.matches ? "oscuro" : "claro";
      aplicar(nuevo);
      setTema(nuevo);
    };
    sistema.addEventListener("change", seguirSistema);
    return () => sistema.removeEventListener("change", seguirSistema);
  }, []);

  const cambiar = () => {
    const nuevo = tema === "oscuro" ? "claro" : "oscuro";
    aplicar(nuevo);
    setTema(nuevo);
    try {
      localStorage.setItem("tema", nuevo);
    } catch {
      // Sin almacenamiento, la elección dura mientras la página esté abierta.
    }
  };

  return [tema, cambiar];
}
