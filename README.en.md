[Español](README.md) · **English**

<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/logo-oscuro.svg">
    <img alt="Chat de Tránsito IA" src="docs/logo/logo-claro.svg" width="420">
  </picture>
</h1>

<p align="center">Your smart traffic assistant</p>

<p align="center">
  <a href="https://chat-transito.web.app"><strong>Try the demo →</strong></a>
</p>

A conversational assistant that answers questions about Colombia's National Traffic Code (Law 769 of 2002) and shows the articles it consulted. The app is in Spanish.

## Screenshots

<p align="center">
  <img src="docs/capturas/pc.png" alt="The chat on a computer, dark theme, answering how much the fine for running a red light is" width="68%">
  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="docs/capturas/movil.png" alt="The chat on a phone, light theme, answering the same question" width="22%">
</p>

## Features

<table>
  <tr><td>💬 <b>Natural language</b></td><td>Ask in your own words.</td></tr>
  <tr><td>🎙️ <b>Voice questions</b></td><td>Transcribed with Gemini and reviewed before sending.</td></tr>
  <tr><td>🔎 <b>Hybrid search</b></td><td>Searches the law by meaning and by words, through <i>tool calling</i>.</td></tr>
  <tr><td>💰 <b>Fine calculation</b></td><td>In Colombian pesos, with the official table for the year.</td></tr>
  <tr><td>📖 <b>Consulted articles</b></td><td>Shown with each answer.</td></tr>
  <tr><td>📲 <b>Installable app</b></td><td>PWA with light and dark themes.</td></tr>
  <tr><td>🔒 <b>Protection</b></td><td>Query limits and hiding of personal data.</td></tr>
</table>

Coming soon: conversation history.

## Technologies

React · TypeScript · Vite · Tailwind CSS · Cloudflare Workers · PostgreSQL (Neon, pgvector) · Gemini · Firebase Hosting · Vitest

## How it works

```
Screen (Firebase) → Server (Cloudflare) → Agent → Neon + Gemini
```

1. You type your question.
2. The agent decides which tool to use.
3. It searches the law or calculates the fine.
4. It answers and cites the articles.

## Run locally

You need [Node.js](https://nodejs.org) 22 (tested with 22.13.1) and Git.

```bash
git clone https://github.com/hrking31/ChatDeTransitoIA.git
cd ChatDeTransitoIA
npm install
npm --prefix frontend install
npm run chat      # screen at http://localhost:5173
```

By default the local screen uses the published server, so every question counts toward its query limits.

## Environment variables

You need none to see the screen. To prepare the data or use the agent from the console, create a `.env` file in the project folder with your own keys:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Connection to the Neon database |
| `GEMINI_API_KEY` | Gemini API key |
| `VITE_URL_SERVIDOR` | Optional: address of another server for the screen (goes in `frontend/.env.local`) |

## Usage

Questions are asked in Spanish, for example:

- ¿Cuánto vale pasarse un semáforo en rojo? *(How much is the fine for running a red light?)*
- Me pusieron un parte, ¿hay descuento? *(I got a ticket, is there a discount?)*
- ¿Qué debe tener el equipo de carretera? *(What must the roadside kit include?)*

From the console, in the project folder:

```bash
npm run buscar -- casco moto                     # searches the law, offline
npm run preguntar -- me pasé el semáforo en rojo # asks the agent (uses the keys)
```

## Tests

| Command | What it checks | Internet and keys |
|---|---|---|
| `npm test` | Server code, data and screen | No |
| `npm run probar-servidor` | The server with real Neon and Gemini | Yes |
| `npm run evaluar` | Quality of the answers | Yes |

## Preparing the data

<details>
<summary><b>See how the law data is prepared</b></summary>

> **Note:** the source changed from a PDF to the web, to make the work easier and to have more up-to-date information.

```bash
npm run extraer-ley     # downloads the law and creates datos/ley769.json
npm run cargar-ley      # saves it in Neon
npm run crear-vectores  # creates the search vectors with Gemini
```

The text of the law comes from the [Colombian Senate Secretariat](http://www.secretariasenado.gov.co/senado/basedoc/ley_0769_2002.html). Only the articles are stored, without the compilation's editorial notes.

</details>

> The information is for guidance only and does not replace the official regulation. Do not type personal data in the chat.

## License

The code is released under the [MIT](LICENSE) license. © 2026 Hernando Rey. The text of the law comes from the Colombian Senate Secretariat and is not covered by this license.

---

<p align="center">
  <a href="https://hernandorey-31.web.app/en">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/firma-en-oscuro.svg">
      <img alt="Hernando Rey, Full Stack Developer and Electronics Engineer" src="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/firma-en-claro.svg" width="100%">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://hernandorey-31.web.app/en"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-portfolio-oscuro.svg"><img alt="Portfolio" src="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-portfolio-claro.svg" height="41"></picture></a>
  <a href="https://www.linkedin.com/in/hernandorey/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-linkedin-oscuro.svg"><img alt="LinkedIn" src="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-linkedin-claro.svg" height="41"></picture></a>
  <a href="https://github.com/hrking31"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-github-oscuro.svg"><img alt="GitHub" src="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-github-claro.svg" height="41"></picture></a>
  <a href="https://mail.google.com/mail/?view=cm&amp;fs=1&amp;to=hrking31@gmail.com"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-correo-oscuro.svg"><img alt="hrking31@gmail.com" src="https://raw.githubusercontent.com/hrking31/hrking31/main/firma/boton-correo-claro.svg" height="41"></picture></a>
</p>
