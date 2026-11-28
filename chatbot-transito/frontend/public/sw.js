// TRABAJADOR EN SEGUNDO PLANO DE LA PWA ("service worker")
//
// Para qué sirve: que la aplicación se pueda abrir sin conexión.
//
// Qué hace: pide siempre los archivos a internet y guarda una copia. Solo usa la
// copia cuando no hay conexión, así nunca muestra una versión vieja teniendo red.
// No guarda las preguntas ni las respuestas del servidor.
//
// Solo se activa en la versión publicada (ver src/main.tsx).
const COPIA = "chat-transito-v1";

self.addEventListener("install", (evento) => {
  self.skipWaiting();
  evento.waitUntil(caches.open(COPIA).then((copia) => copia.addAll(["/", "/icono.svg"])));
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nombres) => Promise.all(nombres.filter((n) => n !== COPIA).map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  // Solo archivos propios: las preguntas van a otro dominio y no se tocan.
  if (peticion.method !== "GET" || new URL(peticion.url).origin !== self.location.origin) return;

  evento.respondWith(
    fetch(peticion)
      .then((respuesta) => {
        if (respuesta.ok) {
          const duplicado = respuesta.clone();
          evento.waitUntil(caches.open(COPIA).then((copia) => copia.put(peticion, duplicado)));
        }
        return respuesta;
      })
      .catch(async () => {
        const guardada = await caches.match(peticion);
        if (guardada) return guardada;
        if (peticion.mode === "navigate") return (await caches.match("/")) ?? Response.error();
        return Response.error();
      }),
  );
});
