// CONFIGURACIÓN DE VITE (la herramienta que arma la pantalla)
//
// Para qué sirve: encender la pantalla en el PC mientras se desarrolla y generar
// los archivos que se publican (carpeta dist/).
//
// El puerto 5173 es fijo porque el servidor solo atiende a esa dirección
// (ORIGENES_PERMITIDOS en servidor/index.ts). Si está ocupado, avisa en lugar de
// usar otro.
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true },
});
