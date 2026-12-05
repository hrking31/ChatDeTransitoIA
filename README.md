**Español** · [English](README.en.md)

<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/logo-oscuro.svg">
    <img alt="Chat de Tránsito IA" src="docs/logo/logo-claro.svg" width="420">
  </picture>
</h1>

<p align="center">Tu asistente inteligente de tránsito</p>

<p align="center">
  <a href="https://chat-transito.web.app"><strong>Probar la demo →</strong></a>
</p>

Asistente conversacional que responde preguntas sobre el Código Nacional de Tránsito de Colombia (Ley 769 de 2002) y muestra los artículos consultados.

## Capturas

<p align="center">
  <img src="docs/capturas/pc.png" alt="El chat en un computador, con tema oscuro, respondiendo cuánto vale pasarse un semáforo en rojo" width="68%">
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="docs/capturas/movil.png" alt="El chat en un celular, con tema claro, respondiendo la misma pregunta" width="22%">
</p>

## Funciones

<table>
  <tr><td>💬 <b>Lenguaje natural</b></td><td>Preguntas con tus propias palabras.</td></tr>
  <tr><td>🎙️ <b>Preguntas por voz</b></td><td>Se transcriben con Gemini y se revisan antes de enviarlas.</td></tr>
  <tr><td>🔎 <b>Búsqueda híbrida</b></td><td>Busca en la ley por significado y por palabras, mediante <i>tool calling</i>.</td></tr>
  <tr><td>💰 <b>Cálculo de multas</b></td><td>En pesos, con la tabla oficial del año.</td></tr>
  <tr><td>📖 <b>Artículos consultados</b></td><td>Aparecen junto a cada respuesta.</td></tr>
  <tr><td>📲 <b>Aplicación instalable</b></td><td>PWA con tema claro y oscuro.</td></tr>
  <tr><td>🔒 <b>Protección</b></td><td>Límite de consultas y ocultamiento de datos personales.</td></tr>
</table>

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

Necesitas [Node.js](https://nodejs.org) 22 (probado con 22.13.1) y Git.

```bash
git clone https://github.com/hrking31/ChatDeTransitoIA.git
cd ChatDeTransitoIA
npm install
npm --prefix frontend install
npm run chat      # pantalla en http://localhost:5173
```

La pantalla local usa por defecto el servidor publicado, así que cada pregunta cuenta para sus límites de consultas.

## Variables de entorno

Para ver la pantalla no necesitas ninguna. Para preparar los datos o usar el agente desde la consola, crea un archivo `.env` en la carpeta del proyecto con tus propias claves:

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Conexión a la base de datos en Neon |
| `GEMINI_API_KEY` | Clave de la API de Gemini |
| `VITE_URL_SERVIDOR` | Opcional: dirección de otro servidor para la pantalla (va en `frontend/.env.local`) |

## Uso

En el chat puedes preguntar, por ejemplo:

- ¿Cuánto vale pasarse un semáforo en rojo?
- Me pusieron un parte, ¿hay descuento?
- ¿Qué debe tener el equipo de carretera?

Desde la consola, en la carpeta del proyecto:

```bash
npm run buscar -- casco moto                     # busca en la ley, sin internet
npm run preguntar -- me pasé el semáforo en rojo # pregunta al agente (usa las claves)
```

## Pruebas

| Comando | Qué revisa | Internet y claves |
|---|---|---|
| `npm test` | El código del servidor, los datos y la pantalla | No |
| `npm run probar-servidor` | El servidor con Neon y Gemini reales | Sí |
| `npm run evaluar` | La calidad de las respuestas | Sí |

## Preparar los datos

<details>
<summary><b>Ver cómo se preparan los datos de la ley</b></summary>

> **Nota:** la fuente cambió de PDF a la web, para facilitar el trabajo y contar con información más actualizada.

```bash
npm run extraer-ley     # descarga la ley y crea datos/ley769.json
npm run cargar-ley      # la guarda en Neon
npm run crear-vectores  # crea los vectores de búsqueda con Gemini
```

El texto de la ley se obtiene de la [Secretaría del Senado](http://www.secretariasenado.gov.co/senado/basedoc/ley_0769_2002.html). Se guarda solo el articulado, sin las notas editoriales de la compilación.

</details>

> La información es orientativa y no reemplaza la consulta de la norma oficial. No escribas datos personales en el chat.

## Licencia

El código se publica bajo la licencia [MIT](LICENSE). © 2026 Hernando Rey. El texto de la ley procede de la Secretaría del Senado y no está cubierto por esta licencia.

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
