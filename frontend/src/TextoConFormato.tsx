// MOSTRAR EL TEXTO CON FORMATO
//
// Para qué sirve: la respuesta llega con marcas sencillas (**negrita**,
// *cursiva* y listas con "*", "-" o "1."). Este archivo las dibuja.
//
// No inserta HTML: todo se muestra como texto, así una respuesta no puede meter
// código en la página.
// Lo usa:  Mensajes.tsx
import type { ReactNode } from "react";

const ELEMENTO_DE_LISTA = /^\s*(?:[*-]|\d+\.)\s+/;

function resaltar(linea: string): ReactNode[] {
  return linea.split(/(\*\*[^*]+\*\*|\*[^*\n]+\*)/g).map((trozo, i) => {
    if (/^\*\*[^*]+\*\*$/.test(trozo)) return <strong key={i}>{trozo.slice(2, -2)}</strong>;
    if (/^\*[^*\n]+\*$/.test(trozo)) return <em key={i}>{trozo.slice(1, -1)}</em>;
    return trozo;
  });
}

export function TextoConFormato({ texto }: { texto: string }) {
  // Se agrupan las líneas seguidas del mismo tipo: párrafos o listas.
  const bloques: { lista: boolean; lineas: string[] }[] = [];
  let separado = true;
  for (const linea of texto.split("\n")) {
    if (!linea.trim()) {
      separado = true;
      continue;
    }
    const lista = ELEMENTO_DE_LISTA.test(linea);
    const ultimo = bloques.at(-1);
    if (ultimo && !separado && ultimo.lista === lista) ultimo.lineas.push(linea);
    else bloques.push({ lista, lineas: [linea] });
    separado = false;
  }

  return (
    <>
      {bloques.map((bloque, i) =>
        bloque.lista ? (
          <ul key={i} className="m-0 flex list-disc flex-col gap-1 pl-5">
            {bloque.lineas.map((linea, j) => (
              <li key={j}>{resaltar(linea.replace(ELEMENTO_DE_LISTA, ""))}</li>
            ))}
          </ul>
        ) : (
          <p key={i} className="m-0 whitespace-pre-line">
            {resaltar(bloque.lineas.join("\n"))}
          </p>
        ),
      )}
    </>
  );
}
