# Chat de Tránsito

Asistente conversacional que responde preguntas sobre el Código Nacional de Tránsito de Colombia (Ley 769 de 2002) y muestra los artículos consultados.

> 🚧 En desarrollo

Proyecto iniciado el 11 de septiembre de 2025.

## Funciones

- Preguntas en lenguaje natural.
- Búsqueda en la ley mediante *tool calling*.
- Cálculo del valor de las multas.
- Artículos consultados junto a cada respuesta.
- Historial de conversaciones.

## Tecnologías

React · TypeScript · Hono · Cloudflare Workers · PostgreSQL (Neon) · Gemini · Firebase Hosting

## Cómo funciona

1. Escribes tu pregunta.
2. El agente decide qué herramienta usar.
3. Busca en la ley o calcula la multa.
4. Responde y cita los artículos.

## Preparar los datos

> **Nota:** la fuente cambió de PDF a la web, para facilitar el trabajo y contar con información más actualizada.

```bash
cd chatbot-transito
npm install
npm run extraer-ley
```

El texto de la ley se obtiene de la [Secretaría del Senado](http://www.secretariasenado.gov.co/senado/basedoc/ley_0769_2002.html). Se guarda solo el articulado, sin las notas editoriales de la compilación.

> La información es orientativa y no reemplaza la consulta de la norma oficial.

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
