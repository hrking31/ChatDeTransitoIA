// ARRANQUE DE LA PANTALLA
//
// Para qué sirve: dibujar la aplicación (App.tsx) dentro de index.html.
// En la versión publicada registra además public/sw.js, que permite abrirla sin
// conexión y usarla como aplicación instalada.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import "./estilos.css";

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Mientras se desarrolla no se usa, para ver siempre los cambios recientes.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => void navigator.serviceWorker.register("/sw.js"));
}
