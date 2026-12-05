// TEMA INICIAL
//
// Para qué sirve: poner el tema claro u oscuro antes de dibujar la pantalla, para
// que no se vea un destello del color equivocado. Usa la elección guardada o, si
// no hay, el ajuste del celular o computador.
//
// Está en un archivo aparte porque la publicación no permite programas escritos
// dentro de la página (Content-Security-Policy en firebase.json).
// Lo usa:  index.html. El resto del manejo del tema está en src/tema.ts.
(function () {
  var guardado;
  try {
    guardado = localStorage.getItem("tema");
  } catch (e) {}
  var oscuro = guardado ? guardado === "oscuro" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.tema = oscuro ? "oscuro" : "claro";
  document.querySelector('meta[name="theme-color"]').content = oscuro ? "#141414" : "#0057A8";
})();
