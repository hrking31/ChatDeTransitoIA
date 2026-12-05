// PRUEBAS DE CÓMO SE ANALIZA Y SE MUESTRA UNA RESPUESTA
//
// Qué comprueban: cuándo aparece la tarjeta de la multa, el orden de los textos
// consultados y el formato (sin permitir código dentro de la respuesta).
// Sin internet ni cuota.  Cómo se usan:  npm test
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ordenarFuentes, valorDeMulta } from "../src/respuesta.ts";
import { TextoConFormato } from "../src/TextoConFormato.tsx";

describe("valorDeMulta", () => {
  it("toma la cifra y el año", () => {
    expect(valorDeMulta("La multa es de **$1.266.222** (año 2026).", "¿cuánto?")).toEqual({
      valor: "$1.266.222",
      anio: "2026",
    });
  });

  it("también cuando dice infracción y repite la misma cifra", () => {
    expect(valorDeMulta("La infracción vale $633.111. Total: $633.111", "")?.valor).toBe("$633.111");
  });

  it("no confunde el año de la ley con el año del valor", () => {
    expect(valorDeMulta("Según la Ley 769 de 2002 la multa es $633.111", "")?.anio).toBeUndefined();
  });

  it.each([
    ["no hay cifra", "La multa es de 30 salarios.", ""],
    ["hay dos cifras distintas", "La multa va de $168.813 a $337.627", ""],
    ["no habla de una multa", "El trámite cuesta $50.000", ""],
    ["la cifra la escribió la persona", "No puedo confirmar esa multa de $500.000", "me cobraron $500.000"],
  ])("no destaca nada si %s", (_caso, respuesta, pregunta) => {
    expect(valorDeMulta(respuesta, pregunta)).toBeNull();
  });
});

describe("ordenarFuentes", () => {
  const fuentes = ["art. 131, D.1", "art. 118", "art. 131, D.4", "art. 2, Casco"];

  it("pone primero lo que la respuesta menciona", () => {
    expect(ordenarFuentes(fuentes, "Es la infracción (art. 131, D.4).")[0]).toBe("art. 131, D.4");
  });

  it("no confunde D.1 con D.12 ni el art. 11 con el 118", () => {
    expect(ordenarFuentes(fuentes, "Ver D.12 y art. 11")).toEqual(fuentes);
  });

  it("conserva todos los textos", () => {
    expect(ordenarFuentes(fuentes, "art. 118")).toHaveLength(fuentes.length);
  });
});

describe("TextoConFormato", () => {
  it("dibuja negritas, cursivas y listas", () => {
    const { container } = render(<TextoConFormato texto={"**Multa** y *nota*\n\n* gato\n* cruceta"} />);
    expect(container.querySelector("strong")?.textContent).toBe("Multa");
    expect(container.querySelector("em")?.textContent).toBe("nota");
    expect([...container.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["gato", "cruceta"]);
  });

  it("muestra el código como texto, sin ejecutarlo", () => {
    const peligro = '<img src=x onerror="alert(1)">';
    const { container } = render(<TextoConFormato texto={peligro} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toBe(peligro);
  });
});
