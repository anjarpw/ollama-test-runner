# Ollama chat (React + TypeScript)

A React front end for the FastAPI server in `../intro.py`. One command runs both.

## Run

Needs Node.js 22.12+, a running [Ollama](https://ollama.com/download) with at least one model (`ollama pull qwen3.5:2b`), and the Python environment from [the setup steps](../README.md#setup-first-time-only).

From this folder:

```powershell
npm install
npm run dev
```

Open <http://localhost:5173>. Press `Ctrl+C` to stop both.

| Command | What it runs |
|---------|--------------|
| `npm run dev` | The Python server and the front end together |
| `npm run api` | Only the Python server, on port 8000 |
| `npm run web` | Only the front end, on port 5173 |

The browser talks to the front end, which forwards `/models`, `/chat` and `/generate` to the Python server. The server's terminal output (answer text and usage) appears in the same window.

`npm run api` uses `..\..\ollama_env\Scripts\python.exe`, so there is no need to activate the environment. It is Windows-only.

`npm run build` writes static files to `dist/`. `npm run preview` serves them, and needs the Python server running (`npm run api`).

The default model is `OLLAMA_MODEL` in `intro.py`.

## Layout

| Path | What it holds |
|------|---------------|
| `src/api/backend.ts` | Calls to `/models`, `/generate` and `/chat` |
| `src/hooks/` | Model list, and the state of the request being run |
| `src/components/` | One component per mode (`GenerateMode`, `ChatMode`), message and tool lists, popups, Markdown view, response area |
| `src/lib/` | Payload templates and cleanup, JSON checks, tool calls, saving to `localStorage`, text formatting |
| `vite.config.ts` | Forwards API calls to the Python server |
