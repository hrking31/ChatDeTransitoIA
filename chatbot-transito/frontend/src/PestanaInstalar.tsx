// PESTAÑA PARA INSTALAR LA APLICACIÓN
//
// Para qué sirve: ofrecer la instalación desde un costado, sin ocupar la barra.
//
// Qué hace:
//   - Muestra una pestaña en el borde derecho mientras la app no esté instalada.
//   - Al tocarla abre un cartel: con el botón Instalar, o con los pasos a mano si
//     el navegador no lo permite (iPhone, o después de cancelar).
//   - El cartel se cierra con la ✕, tocando fuera o con Escape. La pestaña queda.
//
// Necesita:  los datos de useInstalacion (instalar.ts).
// Lo usa:    App.tsx
import { useEffect, useRef, useState } from "react";
import type { Instalacion } from "./instalar.ts";

function Pasos({ esAppleMovil }: { esAppleMovil: boolean }) {
  return (
    <ol className="m-0 flex list-decimal flex-col gap-1 pl-5 text-sm">
      {esAppleMovil ? (
        <>
          <li>
            Toca <strong>Compartir</strong> en el navegador.
          </li>
          <li>
            Elige <strong>Agregar a inicio</strong>.
          </li>
          <li>
            Confirma con <strong>Agregar</strong>.
          </li>
        </>
      ) : (
        <>
          <li>
            Abre el menú del navegador (<strong>⋮</strong> o <strong>…</strong>).
          </li>
          <li>
            Elige <strong>Instalar aplicación</strong> o <strong>Agregar a pantalla principal</strong>.
          </li>
          <li>Si no aparece esa opción, abre esta página en Chrome o Edge.</li>
        </>
      )}
    </ol>
  );
}

export function PestanaInstalar({ instalada, esAppleMovil, instalar }: Instalacion) {
  const [abierto, setAbierto] = useState(false);
  const pestana = useRef<HTMLButtonElement>(null);
  const accion = useRef<HTMLButtonElement>(null);
  const cerrarBoton = useRef<HTMLButtonElement>(null);
  const volverALaPestana = useRef(false);

  const cerrar = (devolverFoco: boolean) => {
    volverALaPestana.current = devolverFoco;
    setAbierto(false);
  };

  // Al abrir, el foco va al cartel; al cerrar con teclado o ✕, vuelve a la pestaña.
  useEffect(() => {
    if (abierto) (accion.current ?? cerrarBoton.current)?.focus();
    else if (volverALaPestana.current) pestana.current?.focus();
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const alPulsar = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") cerrar(true);
    };
    window.addEventListener("keydown", alPulsar);
    return () => window.removeEventListener("keydown", alPulsar);
  }, [abierto]);

  // Recién instalada, el cartel abierto lo confirma antes de desaparecer.
  if (instalada && !abierto) return null;

  const titulo = instalada
    ? "App instalada"
    : instalar
      ? "Instala la app"
      : esAppleMovil
        ? "Instala la app en tu iPhone o iPad"
        : "Instálala cuando quieras";

  return (
    <>
      {!instalada && (
        // Se oculta con "invisible" para que la animación no se repita al cerrar.
        <button
          ref={pestana}
          type="button"
          aria-label="Instalar la app"
          aria-expanded={abierto}
          onClick={() => setAbierto(true)}
          className={`absolute top-4 right-[env(safe-area-inset-right,0px)] z-10 flex h-14 w-[34px] animate-asomar items-center justify-center rounded-l-2xl border-0 bg-pestana pl-1 text-pestana-texto shadow-lg motion-reduce:animate-none ${abierto ? "invisible" : ""}`}
        >
          <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="6" y="2" width="12" height="20" rx="3" />
            <path d="M12 7v7M9 11.5l3 3 3-3M10.5 18.5h3" />
          </svg>
        </button>
      )}
      {abierto && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => cerrar(false)} aria-hidden="true" />
          <div
            role="dialog"
            aria-labelledby="titulo-instalar"
            className="absolute top-4 right-[env(safe-area-inset-right,0px)] z-30 flex w-72 max-w-[calc(100%-2rem)] animate-salir flex-col gap-3 rounded-l-2xl border-2 border-r-0 border-pestana bg-superficie p-4 text-texto shadow-2xl motion-reduce:animate-none"
          >
            <div className="flex items-start gap-2">
              <h2 id="titulo-instalar" className="m-0 flex-1 text-lg leading-tight font-extrabold">
                {titulo}
              </h2>
              <button
                ref={cerrarBoton}
                type="button"
                aria-label="Cerrar"
                onClick={() => cerrar(true)}
                className="-mt-2 -mr-2 flex size-11 items-center justify-center rounded-lg border-0 bg-transparent text-xl text-texto"
              >
                ✕
              </button>
            </div>
            {instalada ? (
              <p className="m-0 text-sm">Ya la puedes abrir desde tu pantalla de inicio.</p>
            ) : instalar ? (
              <>
                <p className="m-0 text-sm">Ábrela desde tu pantalla de inicio, como cualquier aplicación.</p>
                <button
                  ref={accion}
                  type="button"
                  onClick={instalar}
                  className="min-h-11 rounded-lg border-0 bg-accion px-4 font-extrabold text-accion-texto"
                >
                  Instalar
                </button>
              </>
            ) : (
              <Pasos esAppleMovil={esAppleMovil} />
            )}
          </div>
        </>
      )}
    </>
  );
}
