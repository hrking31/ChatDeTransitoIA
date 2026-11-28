// INSTALAR COMO APLICACIÓN
//
// Para qué sirve: saber si se puede ofrecer la instalación y hacerla.
//
// Qué hace:
//   - En Android y computador (Chrome, Edge) el navegador avisa que se puede
//     instalar; entonces se muestra el botón.
//   - En iPhone y iPad no existe ese aviso: se explica cómo hacerlo a mano.
//   - Una vez instalada, deja de ofrecerlo.
// Lo usa:  App.tsx
//
// Ojo: el aviso del navegador sirve una sola vez; si la persona cancela, el botón
// vuelve cuando el navegador avise de nuevo. En iPhone no se puede saber desde
// Safari si ya está instalada.
import { useEffect, useState } from "react";

interface AvisoDeInstalacion extends Event {
  prompt(): Promise<unknown>;
}

/** Abierta desde su propio ícono, como aplicación. */
function abiertaComoAplicacion(): boolean {
  const enApple = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return enApple || matchMedia("(display-mode: standalone)").matches;
}

export function useInstalacion() {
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
    instalar:
      aviso && !instalada
        ? () => {
            void aviso.prompt();
            setAviso(null);
          }
        : null,
    explicarEnApple: esAppleMovil && !instalada,
  };
}
