<p align="center">
  <img src="chatbot-transito/frontend/public/icono.svg" alt="Ícono de un semáforo" width="96">
</p>

<h1 align="center">Chat de Tránsito IA</h1>

<p align="center">Tu asistente inteligente de tránsito</p>

<p align="center">
  <a href="https://chat-transito.web.app"><strong>Probar la demo →</strong></a>
</p>

Asistente conversacional que responde preguntas sobre el Código Nacional de Tránsito de Colombia (Ley 769 de 2002) y muestra los artículos consultados.

Proyecto iniciado el 11 de septiembre de 2025.

## Funciones

- Preguntas en lenguaje natural.
- Preguntas por voz: se transcriben con Gemini y se revisan antes de enviarlas.
- Búsqueda híbrida en la ley (por significado y por palabras) mediante *tool calling*.
- Cálculo en pesos de las multas con la tabla oficial del año.
- Artículos consultados junto a cada respuesta.
- Aplicación instalable (PWA), con tema claro y oscuro.
- Límite de consultas y ocultamiento de datos personales.

Próximamente: historial de conversaciones.

## Tecnologías

React · TypeScript · Vite · Tailwind CSS · Cloudflare Workers · PostgreSQL (Neon, pgvector) · Gemini · Firebase Hosting · Vitest

## Cómo funciona

```
Pantalla (Firebase) → Servidor (Cloudflare) → Agente → Neon + Gemini
```

1. Escribes tu pregunta.
2. El agente decide qué herramienta usar.
3. Busca en la ley o calcula la multa.
4. Responde y cita los artículos.

## Probar en local

```bash
cd chatbot-transito
npm install
npm --prefix frontend install
npm test         # pruebas automáticas
npm run chat     # pantalla en http://localhost:5173
```

## Preparar los datos

> **Nota:** la fuente cambió de PDF a la web, para facilitar el trabajo y contar con información más actualizada.

```bash
npm run extraer-ley
```

El texto de la ley se obtiene de la [Secretaría del Senado](http://www.secretariasenado.gov.co/senado/basedoc/ley_0769_2002.html). Se guarda solo el articulado, sin las notas editoriales de la compilación.

> La información es orientativa y no reemplaza la consulta de la norma oficial. No escribas datos personales en el chat.

---

<p align="center">
  <a href="https://hernandorey-31.web.app/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/firma-es-oscuro.svg">
      <img alt="Hernando Rey, Desarrollador Full Stack e Ingeniero Electrónico" src="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/firma-es-claro.svg" width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://hernandorey-31.web.app/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-portafolio-oscuro.svg"><img alt="Portafolio" src="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-portafolio-claro.svg" height="41"></picture></a>
  <a href="https://www.linkedin.com/in/hernandorey/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-linkedin-oscuro.svg"><img alt="LinkedIn" src="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-linkedin-claro.svg" height="41"></picture></a>
  <a href="https://github.com/hrking31"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-github-oscuro.svg"><img alt="GitHub" src="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-github-claro.svg" height="41"></picture></a>
  <a href="https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=hrking31@gmail.com"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-correo-oscuro.svg"><img alt="hrking31@gmail.com" src="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-correo-claro.svg" height="41"></picture></a>
</p>
