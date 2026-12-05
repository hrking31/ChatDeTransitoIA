// PREGUNTAR HABLANDO
//
// Para qué sirve: grabar la voz con el micrófono y convertirla en texto.
//
// Qué hace:
//   - Graba hasta SEGUNDOS_MAXIMOS y luego se detiene solo.
//   - Envía el audio al servidor y entrega el texto. No envía la pregunta: la
//     persona la revisa primero.
//   - Apaga el micrófono apenas termina de grabar.
//   - Si el navegador no puede grabar, disponible es false.
//
// Usa:     servidor.ts
// Lo usa:  App.tsx
//
// Android graba en "webm" y iPhone en "mp4": el servidor admite los dos.
import { useEffect, useRef, useState } from "react";
import { transcribirAudio } from "./servidor.ts";

export const SEGUNDOS_MAXIMOS = 30;
const FORMATOS = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

export type EstadoDeVoz = "libre" | "preparando" | "grabando" | "transcribiendo";

export function useVoz(alEntender: (texto: string) => void) {
  const disponible = typeof MediaRecorder !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
  const [estado, setEstado] = useState<EstadoDeVoz>("libre");
  const [segundos, setSegundos] = useState(0);
  const [error, setError] = useState("");
  const grabadora = useRef<MediaRecorder | null>(null);
  const enPantalla = useRef(true);

  function terminar() {
    if (grabadora.current?.state === "recording") grabadora.current.stop();
  }

  useEffect(() => {
    enPantalla.current = true;
    return () => {
      enPantalla.current = false;
      terminar();
    };
  }, []);

  useEffect(() => {
    if (estado !== "grabando") return;
    const reloj = setInterval(() => setSegundos((previos) => previos + 1), 1000);
    const tope = setTimeout(terminar, SEGUNDOS_MAXIMOS * 1000);
    return () => {
      clearInterval(reloj);
      clearTimeout(tope);
    };
  }, [estado]);

  async function entender(audio: Blob) {
    setEstado("transcribiendo");
    const resultado = await transcribirAudio(audio);
    if (resultado.ok) alEntender(resultado.texto);
    else setError(resultado.error);
    setEstado("libre");
  }

  function fallar(aviso: string) {
    setError(aviso);
    setEstado("libre");
  }

  async function empezar() {
    setError("");
    setSegundos(0);
    setEstado("preparando");
    let sonido: MediaStream;
    try {
      sonido = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      fallar("No pude usar el micrófono. Revisa el permiso en tu navegador.");
      return;
    }
    const apagar = () => sonido.getTracks().forEach((pista) => pista.stop());
    if (!enPantalla.current) return apagar();
    try {
      const formato = FORMATOS.find((f) => MediaRecorder.isTypeSupported(f));
      const nueva = new MediaRecorder(sonido, { mimeType: formato, audioBitsPerSecond: 32_000 });
      const partes: Blob[] = [];
      nueva.ondataavailable = (evento) => partes.push(evento.data);
      nueva.onstop = () => {
        apagar();
        if (enPantalla.current) void entender(new Blob(partes, { type: nueva.mimeType || formato }));
      };
      nueva.start();
      grabadora.current = nueva;
      setEstado("grabando");
    } catch {
      apagar();
      fallar("Este equipo no permitió grabar. Escribe tu pregunta.");
    }
  }

  return {
    disponible,
    estado,
    segundos,
    error,
    /** Empieza a grabar, o termina si ya está grabando. */
    alternar: () => {
      if (estado === "grabando") terminar();
      else if (estado === "libre") void empezar();
    },
  };
}
