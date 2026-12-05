// INSTALAR COMO APLICACIÓN
//
// Para qué sirve: saber si la app ya está instalada y si se puede instalar.
//
// Qué hace:
//   - En Android y computador (Chrome, Edge) el navegador avisa que se puede
//     instalar; entonces entrega la función instalar.
//   - En iPhone y iPad no existe ese aviso: la pantalla explica cómo hacerlo.
//   - Marca la app como instalada cuando el navegador lo confirma.
// Lo usan:  App.tsx y PestanaInstalar.tsx
//
// Ojo: el aviso del navegador sirve una sola vez; si la persona cancela, instalar
// queda vacío hasta que el navegador avise de nuevo y se explican los pasos a
// mano. Desde el navegador no siempre se puede saber si ya está instalada.
import { useEffect, useState } from "react";

interface AvisoDeInstalacion extends Event {
  prompt(): Promise<unknown>;
}

/** Abierta desde su propio ícono, como aplicación. */
function abiertaComoAplicacion(): boolean {
  const enApple = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return enApple || matchMedia("(display-mode: standalone)").matches;
}

export interface Instalacion {
  instalada: boolean;
  esAppleMovil: boolean;
  /** null si el navegador no permite instalar con un botón. */
  instalar: (() => void) | null;
}

export function useInstalacion(): Instalacion {
  const [aviso, setAviso] = useState<AvisoDeInstalacion | null>(null);
  const [instalada, setInstalada] = useState(abiertaComoAplicacion);

  useEffect(() => {
    const guardar = (evento: Event) => {
      evento.preventDefault();
      setAviso(evento as AvisoDeInstalacion);
    };
    const alInstalar = () => {
      setInstalada(true);
      setAviso(null);
    };
    window.addEventListener("beforeinstallprompt", guardar);
    window.addEventListener("appinstalled", alInstalar);
    return () => {
      window.removeEventListener("beforeinstallprompt", guardar);
      window.removeEventListener("appinstalled", alInstalar);
    };
  }, []);

  const esAppleMovil = /iphone|ipad|ipod/i.test(navigator.userAgent);

  return {
    instalada,
    esAppleMovil,
    instalar:
      aviso && !instalada
        ? () => {
            void aviso.prompt();
            setAviso(null);
          }
        : null,
  };
}
