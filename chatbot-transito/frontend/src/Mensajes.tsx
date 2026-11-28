// LA CONVERSACIÓN
//
// Para qué sirve: dibujar cada pregunta con su respuesta.
//
//   Pregunta   lo que escribió la persona.
//   Respuesta  el texto, la tarjeta de la multa (si hay una cifra clara) y los
//              textos de la ley consultados; o un aviso si algo falló.
//   Esperando  se muestra mientras el servidor responde.
//   Aviso      el recuadro amarillo.
//
// Lo usa:  App.tsx
import { useState, type ReactNode } from "react";
import { ordenarFuentes, valorDeMulta } from "./respuesta.ts";
import type { Resultado } from "./servidor.ts";
import { TextoConFormato } from "./TextoConFormato.tsx";

const FUENTES_VISIBLES = 3;

export function Aviso({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border-2 border-aviso-borde bg-aviso px-3 py-2.5 text-sm font-medium text-aviso-texto">
      <svg
        className="mt-0.5 size-4.5 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3l10 18H2zM12 10v4M12 17.5v.1" />
      </svg>
      <div>{children}</div>
    </div>
  );
}

export function Pregunta({ texto }: { texto: string }) {
  return (
    <div className="max-w-[85%] self-end rounded-xl rounded-br-sm border border-usuario-borde bg-usuario px-4 py-2.5 whitespace-pre-wrap text-usuario-texto [overflow-wrap:anywhere]">
      {texto}
    </div>
  );
}

export function Respuesta({ pregunta, resultado }: { pregunta: string; resultado: Resultado }) {
  const [verTodas, setVerTodas] = useState(false);
  if (!resultado.ok) return <Aviso>{resultado.error}</Aviso>;

  const multa = valorDeMulta(resultado.respuesta, pregunta);
  const fuentes = ordenarFuentes(resultado.fuentes, resultado.respuesta);
  const visibles = verTodas ? fuentes : fuentes.slice(0, FUENTES_VISIBLES);

  return (
    <article className="flex flex-col gap-3 leading-relaxed [overflow-wrap:anywhere]">
      <TextoConFormato texto={resultado.respuesta} />

      {multa && (
        <div
          className="flex flex-col items-center border-multa-borde bg-multa px-4 py-3"
          style={{ borderStyle: "solid", borderWidth: "var(--multa-grosor)", borderRadius: "var(--multa-radio)" }}
        >
          <span className="text-xs font-semibold uppercase">Multa {multa.anio}</span>
          <strong className="text-3xl leading-tight font-extrabold text-multa-texto">{multa.valor}</strong>
        </div>
      )}

      {fuentes.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-sm text-tenue">Textos consultados</span>
          <ul className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
            {visibles.map((fuente) => (
              <li
                key={fuente}
                className="rounded-md border border-fuente-borde bg-fuente px-2.5 py-1 font-mono text-[13px] font-semibold text-fuente-texto"
              >
                {fuente}
              </li>
            ))}
            {fuentes.length > FUENTES_VISIBLES && (
              <li>
                <button
                  type="button"
                  className="min-h-11 border-0 bg-transparent px-1 text-sm text-tenue underline"
                  aria-expanded={verTodas}
                  onClick={() => setVerTodas(!verTodas)}
                >
                  {verTodas ? "ver menos" : `y ${fuentes.length - FUENTES_VISIBLES} más`}
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
    </article>
  );
}

export function Esperando() {
  return (
    <div className="flex items-center gap-3 text-tenue">
      <span className="flex gap-1.5" aria-hidden="true">
        {["#ff4d5a", "#ffc400", "#00b368"].map((color, i) => (
          <span
            key={color}
            className="size-3 animate-pulse rounded-full motion-reduce:animate-none"
            style={{ background: color, animationDelay: `${i * 300}ms` }}
          />
        ))}
      </span>
      Buscando en la ley…
    </div>
  );
}
