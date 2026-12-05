// CONFIGURACIÓN DE LAS PRUEBAS DE LA PANTALLA
//
// Para qué sirve: ejecutar las pruebas de frontend/pruebas en un navegador
// simulado (jsdom).
//
// maxWorkers: como mucho 3 procesos a la vez. NO SUBIRLO: sin límite, las pruebas
// llenaron la memoria de este PC y se reinició.
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["pruebas/**/*.test.{ts,tsx}"],
    setupFiles: ["pruebas/preparar.ts"],
    maxWorkers: 3,
  },
});
