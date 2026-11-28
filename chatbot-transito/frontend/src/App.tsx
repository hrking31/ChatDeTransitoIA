// LA PANTALLA COMPLETA DEL CHAT
//
// Para qué sirve: armar la aplicación y manejar la conversación.
//
// Partes:
//   - Barra superior: título, nueva conversación, tema e instalar.
//   - Conversación, con bienvenida y preguntas de ejemplo.
//   - Cuadro para escribir (Enter envía; Mayús + Enter hace otra línea).
//   - En pantallas anchas, las preguntas de ejemplo van en un costado.
//
// Usa:  servidor.ts, Mensajes.tsx, tema.ts e instalar.ts
//
// La conversación se pierde al cerrar la página: el historial es de la etapa 2.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useInstalacion } from "./instalar.ts";
import { Aviso, Esperando, Pregunta, Respuesta } from "./Mensajes.tsx";
import { enviarPregunta, LARGO_MAXIMO, type Resultado } from "./servidor.ts";
import { useTema } from "./tema.ts";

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
  const { instalar, explicarEnApple } = useInstalacion();
  const siguienteId = useRef(1);
  const ultimo = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const ocupado = conversacion.some((i) => i.resultado === null);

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
        {/* En celulares angostos se oculta el ícono para que quepan los botones. */}
        <img src="/icono.svg" alt="" className={`size-10 shrink-0 ${instalar ? "max-[430px]:hidden" : ""}`} />
        <div className="min-w-0 flex-1">
          <h1 className="m-0 truncate text-base leading-tight font-extrabold sm:text-lg">Chat de Tránsito</h1>
          <span className="block truncate text-xs">
            <span className="hidden sm:inline">Colombia · </span>Ley 769 de 2002
          </span>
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
        {instalar && (
          <button type="button" className={BOTON_DE_BARRA} onClick={instalar}>
            {/* En celular va solo la palabra, para que no parezca una descarga. */}
            <svg className="hidden size-5 sm:block" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 4v11M7 11l5 5 5-5M5 20h14" />
            </svg>
            Instalar
          </button>
        )}
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto">
            <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-4 p-4 sm:p-6" aria-live="polite">
              {conversacion.length === 0 && (
                <div className="flex flex-col gap-3">
                  <h2 className="m-0 text-2xl leading-tight font-extrabold">¿Qué quieres saber de tránsito?</h2>
                  <p className="m-0 text-tenue">
                    Pregunta con tus palabras sobre normas, multas y trámites. Cada pregunta se responde por separado.
                  </p>
                  <Aviso>La información es orientativa. No escribas datos personales, como cédulas, placas o nombres.</Aviso>
                  {explicarEnApple && (
                    <p className="m-0 text-sm text-tenue">
                      Para instalarla: toca <strong>Compartir</strong> y luego <strong>Agregar a inicio</strong>.
                    </p>
                  )}
                </div>
              )}

              {conversacion.map((intercambio, indice) => (
                <div
                  key={intercambio.id}
                  ref={indice === conversacion.length - 1 ? ultimo : undefined}
                  className="flex scroll-mt-4 flex-col gap-4"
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
                <button
                  type="submit"
                  disabled={ocupado || !texto.trim()}
                  className="h-12 rounded-lg border-0 bg-accion px-5 font-extrabold text-accion-texto disabled:opacity-50"
                >
                  Enviar
                </button>
              </div>
              <div className="flex justify-between gap-3 text-xs text-tenue">
                <span>Orientativo. No escribas datos personales.</span>
                <span>
                  {texto.length}/{LARGO_MAXIMO}
                </span>
              </div>
            </div>
          </form>
        </main>

        <aside className="hidden w-80 shrink-0 flex-col gap-4 overflow-y-auto border-l border-borde bg-superficie p-5 lg:flex">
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
