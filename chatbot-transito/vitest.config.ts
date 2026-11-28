// CONFIGURACIÓN DE LAS PRUEBAS DEL SERVIDOR Y LOS DATOS
//
// Para qué sirve: decirle a Vitest dónde están las pruebas rápidas (las de la
// pantalla tienen su propia configuración en frontend/).
//
// maxWorkers: como mucho 3 procesos a la vez. NO SUBIRLO: sin límite, las pruebas
// llenaron la memoria de este PC y se reinició.
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["pruebas/unitarias/**/*.test.ts"],
    maxWorkers: 3,
  },
});
