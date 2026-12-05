// LA PANTALLA COMPLETA DEL CHAT
//
// Para qué sirve: armar la aplicación y manejar la conversación.
//
// Partes:
//   - Barra superior: título, nueva conversación y tema.
//   - Pestaña lateral para instalar la aplicación.
//   - Conversación, con bienvenida y preguntas de ejemplo.
//   - Cuadro para escribir (Enter envía; Mayús + Enter hace otra línea) con un
//     solo botón: micrófono si está vacío y enviar si hay texto.
//   - En pantallas anchas, las preguntas de ejemplo van en un costado.
//
// Usa:  servidor.ts, Mensajes.tsx, PestanaInstalar.tsx, Logo.tsx, tema.ts,
//       instalar.ts y voz.ts
//
// La conversación se pierde al cerrar la página: el historial es de la etapa 2.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useInstalacion } from "./instalar.ts";
import { Logo } from "./Logo.tsx";
import { Aviso, Esperando, Pregunta, Respuesta } from "./Mensajes.tsx";
import { PestanaInstalar } from "./PestanaInstalar.tsx";
import { enviarPregunta, LARGO_MAXIMO, type Resultado } from "./servidor.ts";
import { useTema } from "./tema.ts";
import { SEGUNDOS_MAXIMOS, useVoz } from "./voz.ts";

const EJEMPLOS = [
  "¿Cuánto vale pasarse un semáforo en rojo?",
  "¿Qué multa es ir en moto sin casco?",
  "Me pusieron un parte, ¿hay descuento?",
  "¿Qué debe tener el equipo de carretera?",
];

interface Intercambio {
  id: number;
  pregunta: string;
  /** null mientras se espera la respuesta. */
  resultado: Resultado | null;
}

const BOTON_DE_BARRA =
  "flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-barra-borde bg-transparent px-3 text-sm font-semibold text-barra-texto";

const BOTON_DE_ENVIO = "flex size-12 shrink-0 items-center justify-center rounded-full border-2 disabled:opacity-50";

function Ejemplos({ elegir, ocupado }: { elegir: (texto: string) => void; ocupado: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="m-0 text-sm font-bold">Prueba preguntando</h2>
      {EJEMPLOS.map((ejemplo) => (
        <button
          key={ejemplo}
          type="button"
          disabled={ocupado}
          onClick={() => elegir(ejemplo)}
          className="min-h-11 rounded-lg border-2 border-ejemplo-borde bg-superficie px-3 py-2 text-left text-sm font-semibold text-ejemplo-texto disabled:opacity-50"
        >
          {ejemplo}
        </button>
      ))}
    </div>
  );
}

export function App() {
  const [conversacion, setConversacion] = useState<Intercambio[]>([]);
  const [texto, setTexto] = useState("");
  const [tema, cambiarTema] = useTema();
  const instalacion = useInstalacion();
  const siguienteId = useRef(1);
  const ultimo = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const ocupado = conversacion.some((i) => i.resultado === null);
  // Lo dictado se agrega a lo que ya esté escrito.
  const voz = useVoz((dicho) =>
    setTexto((previo) => `${previo.trim()} ${dicho}`.trim().slice(0, LARGO_MAXIMO)),
  );
  const conMicrofono = voz.disponible && (voz.estado !== "libre" || !texto.trim());
  const avisoDeVoz = {
    libre: voz.error,
    preparando: "Abriendo el micrófono…",
    grabando: `Escuchando… ${voz.segundos} de ${SEGUNDOS_MAXIMOS} s. Toca el cuadrado para terminar.`,
    transcribiendo: "Convirtiendo tu voz en texto…",
  }[voz.estado];

  // Al preguntar o al llegar la respuesta, se muestra desde la última pregunta.
  useEffect(() => {
    ultimo.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [conversacion]);

  // El cuadro de texto crece con lo escrito, hasta su altura máxima.
  useEffect(() => {
    const caja = campo.current;
    if (!caja) return;
    caja.style.height = "auto";
    caja.style.height = `${caja.scrollHeight + 4}px`;
  }, [texto]);

  async function preguntar(pregunta: string) {
    const limpia = pregunta.trim();
    if (!limpia || ocupado) return;
    const id = siguienteId.current++;
    setConversacion((previa) => [...previa, { id, pregunta: limpia, resultado: null }]);
    setTexto("");
    const resultado = await enviarPregunta(limpia);
    setConversacion((previa) => previa.map((i) => (i.id === id ? { ...i, resultado } : i)));
  }

  const alEnviar = (evento: FormEvent) => {
    evento.preventDefault();
    void preguntar(texto);
  };

  const alPulsarTecla = (evento: KeyboardEvent<HTMLTextAreaElement>) => {
    // isComposing: el teclado todavía está armando una letra.
    if (evento.key === "Enter" && !evento.shiftKey && !evento.nativeEvent.isComposing) {
      evento.preventDefault();
      void preguntar(texto);
    }
  };

  return (
    <div className="flex h-dvh flex-col bg-fondo text-texto">
      <header className="flex items-center gap-2 border-b border-borde bg-barra px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 text-barra-texto sm:gap-3 sm:px-5">
        <Logo className="size-10 shrink-0" />
        <div className="min-w-0 flex-1">
          <h1 className="m-0 truncate text-base leading-tight font-extrabold sm:text-lg">Chat de Tránsito IA</h1>
          {/* La frase puede pasar a dos líneas en celulares angostos, para que no se corte. */}
          <span className="block text-xs leading-tight">Tu asistente inteligente de tránsito</span>
        </div>
        {conversacion.length > 0 && (
          <button
            type="button"
            className={BOTON_DE_BARRA}
            disabled={ocupado}
            onClick={() => setConversacion([])}
            aria-label="Nueva conversación"
          >
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
            <span className="hidden md:inline">Nueva</span>
          </button>
        )}
        <button
          type="button"
          className={BOTON_DE_BARRA}
          onClick={cambiarTema}
          aria-label={tema === "oscuro" ? "Cambiar al tema claro" : "Cambiar al tema oscuro"}
        >
          <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {tema === "oscuro" ? (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5" />
              </>
            ) : (
              <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
            )}
          </svg>
        </button>
      </header>

      <div className="relative flex min-h-0 flex-1 overflow-x-clip">
        <PestanaInstalar {...instalacion} />
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-4 p-4 sm:p-6" aria-live="polite">
              {conversacion.length === 0 && (
                // El espacio a la derecha evita que la pestaña de instalar tape el texto.
                <div className={`flex flex-col gap-3 ${instalacion.instalada ? "" : "max-lg:pr-6"}`}>
                  <h2 className="m-0 text-2xl leading-tight font-extrabold">¿Qué quieres saber de tránsito?</h2>
                  <p className="m-0 text-tenue">
                    Pregunta con tus palabras sobre normas, multas y trámites. Cada pregunta se responde por separado.
                  </p>
                  <Aviso>
                    La información es orientativa. No escribas ni digas datos personales, como cédulas, placas o nombres:
                    tus preguntas se envían a Google Gemini, que puede usarlas para mejorar sus productos.
                  </Aviso>
                </div>
              )}

              {conversacion.map((intercambio, indice) => (
                <div
                  key={intercambio.id}
                  ref={indice === conversacion.length - 1 ? ultimo : undefined}
                  className={`flex scroll-mt-4 flex-col gap-4 ${instalacion.instalada ? "" : "max-lg:[&>*:first-child]:mr-6"}`}
                >
                  <Pregunta texto={intercambio.pregunta} />
                  {intercambio.resultado ? (
                    <Respuesta pregunta={intercambio.pregunta} resultado={intercambio.resultado} />
                  ) : (
                    <Esperando />
                  )}
                </div>
              ))}

              {/* En celular los ejemplos solo estorban cuando ya hay conversación. */}
              {conversacion.length === 0 && (
                <div className="mt-auto lg:hidden">
                  <Ejemplos elegir={preguntar} ocupado={ocupado} />
                </div>
              )}
            </div>
          </div>

          <form
            onSubmit={alEnviar}
            className="border-t border-borde bg-superficie px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6"
          >
            <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
              <div className="flex items-end gap-2">
                <textarea
                  ref={campo}
                  rows={1}
                  value={texto}
                  maxLength={LARGO_MAXIMO}
                  onChange={(e) => setTexto(e.target.value)}
                  onKeyDown={alPulsarTecla}
                  aria-label="Escribe tu pregunta"
                  placeholder="Escribe tu pregunta"
                  enterKeyHint="send"
                  className="max-h-32 min-h-12 min-w-0 flex-1 resize-none rounded-lg border-2 border-campo-borde bg-campo px-3.5 py-2.5 text-base text-texto placeholder:text-tenue"
                />
                {/* Un solo botón: micrófono con el cuadro vacío y enviar con texto. Las
                    "key" evitan que el navegador convierta un botón en el otro. */}
                {conMicrofono ? (
                  <button
                    key="voz"
                    type="button"
                    onClick={voz.alternar}
                    disabled={voz.estado === "preparando" || voz.estado === "transcribiendo"}
                    aria-label={voz.estado === "grabando" ? "Terminar grabación" : "Preguntar hablando"}
                    className={`${BOTON_DE_ENVIO} ${
                      voz.estado === "grabando"
                        ? "border-multa-borde bg-campo text-multa-borde"
                        : "border-accion bg-accion text-accion-texto"
                    }`}
                  >
                    <svg className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      {voz.estado === "grabando" ? (
                        <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
                      ) : (
                        <>
                          <rect x="9" y="3" width="6" height="11" rx="3" />
                          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                        </>
                      )}
                    </svg>
                  </button>
                ) : (
                  <button
                    key="enviar"
                    type="submit"
                    disabled={ocupado || !texto.trim()}
                    aria-label="Enviar"
                    className={`${BOTON_DE_ENVIO} border-accion bg-accion text-accion-texto`}
                  >
                    <svg className="size-6" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M3 4.5 21.5 12 3 19.5v-5.8L14 12 3 10.3z" />
                    </svg>
                  </button>
                )}
              </div>
              <div className="flex justify-between gap-3 text-xs text-tenue">
                <span role="status">{avisoDeVoz || "Orientativo. No des datos personales."}</span>
                <span>
                  {texto.length}/{LARGO_MAXIMO}
                </span>
              </div>
            </div>
          </form>
        </main>

        <aside
          className={`hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-borde bg-superficie p-5 lg:flex ${instalacion.instalada ? "" : "pr-11"}`}
        >
          <Ejemplos elegir={preguntar} ocupado={ocupado} />
          <p className="mt-auto mb-0 text-xs leading-relaxed text-tenue">
            Basado en la Ley 769 de 2002, según la Secretaría del Senado. No reemplaza la asesoría de una autoridad de
            tránsito.
          </p>
        </aside>
      </div>
    </div>
  );
}
