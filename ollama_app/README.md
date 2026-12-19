# Ollama chat app

A FastAPI server and React front end that send prompts to a local Ollama model, chosen from a dropdown. The default is `qwen3.5:2b`.

## Folder layout

```
ollama\
├── ollama_app\    # code (this folder)
│   ├── intro.py
│   └── frontend\    # web page (React)
└── ollama_env\    # virtual environment
```

## Requirements

- Python 3.14
- [Ollama](https://ollama.com/download)
- Node.js 22.12+ (for the web page)

## Setup (first time only)

Run all commands in PowerShell from the `ollama` folder.

1. Download the model:

   ```powershell
   ollama pull qwen3.5:2b
   ```

2. Create the virtual environment (skip if `ollama_env` already works):

   ```powershell
   py -3.14 -m venv ollama_env
   ```

3. Activate it and install the packages:

   ```powershell
   .\ollama_env\Scripts\Activate.ps1
   python -m pip install fastapi requests uvicorn
   ```

4. Install the web page's packages:

   ```powershell
   cd .\ollama_app\frontend
   npm install
   cd ..\..
   ```

## Run

1. Make sure Ollama is running. If it isn't, start it in a separate terminal:

   ```powershell
   ollama serve
   ```

2. Start the Python server and the web page together:

   ```powershell
   cd .\ollama_app\frontend
   npm run dev
   ```

3. Open <http://localhost:5173>.

Press `Ctrl+C` to stop both. There is no need to activate the environment, because `npm run dev` uses `ollama_env` directly. The Python server reloads automatically when you change its code.

To run only the API server, activate the environment and start it from the `ollama` folder:

```powershell
.\ollama_env\Scripts\Activate.ps1
python .\ollama_app\intro.py
```

More commands are listed in [frontend/README.md](frontend/README.md).

## How the web page reaches the server

The browser talks only to Vite on port 5173. Vite forwards API calls to the Python server on port 8000, so no CORS settings are needed. This is set in `frontend\vite.config.ts`:

```ts
const BACKEND = "http://127.0.0.1:8000";
// ...
proxy: { "/models": BACKEND, "/chat": BACKEND, "/generate": BACKEND },
```

To check the connection, run this in a second terminal while `npm run dev` is running. It should list your models:

```powershell
Invoke-RestMethod http://localhost:5173/models
```

When changing the app:

- **New endpoint:** add its path to `proxy`, then restart `npm run dev`.
- **Calls from React:** use relative URLs such as `fetch("/models")`, not `http://127.0.0.1:8000/models`.
- **Different server port:** change it in both `intro.py` and `BACKEND`.

## API

| Method | Path    | Description                                   |
|--------|---------|-----------------------------------------------|
| GET    | `/models` | Installed models and the default one        |
| POST   | `/generate` | Takes JSON `prompt`, optional `model`, `think`, `options` and `content_type` (`text` or `json`), streams events |
| POST   | `/chat` | Takes JSON `messages`, optional `tools`, `model`, `options`, `format`, `think` and `keep_alive`, forwards them to Ollama `/api/chat`, returns its reply |
| GET    | `/docs` | Interactive API documentation (from FastAPI)  |

Example:

```powershell
$body = @{ prompt = "Hello"; model = "gemma3:270m" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/generate" -ContentType "application/json" -Body $body
```

`model` is optional and defaults to `OLLAMA_MODEL` in `intro.py`. This example prints the events once the answer is complete.

`/generate` turns thinking off and uses temperature 0 unless the request sets `think` or `options`. The web page's Generate mode sends neither.

The response is NDJSON (one JSON object per line), sent as the model generates it:

```json
{"type": "text", "text": "Hello"}
{"type": "summary", "wall_s": 1.2, "total_s": 1.1, "load_s": 0.8, "prompt_tokens": 12, "output_tokens": 3, "total_tokens": 15, "tokens_per_s": 40.0}
```

If Ollama fails partway, the last line is `{"type": "error", "message": "..."}` instead of the summary. The server terminal also prints the summary.

The web page shows a live word count, timer and words per second (measured from the first piece of text), then the server summary. While an answer is streaming, the **Stop** button cancels it and keeps the partial text.

## Editing messages and tools

Chat mode lists messages in the left column and tools in the right, one row each. The columns scroll separately. Untick a row to leave it out of the request, or press **×** to remove it.

- **Messages:** click a row to fold or unfold it. System and user messages are shown as Markdown, assistant tool calls as `name(arguments)`, and a tool reply as one line with the tool name and status. **Edit** opens a popup that edits the text, or an assistant's list of tool calls, with a second view for the JSON. **{ }** opens the JSON view directly, and **Edit all as JSON** edits the whole list.
- **Tools:** each row shows the signature, such as `scanItem(sku, quantity)`, and the description. Hover over the function name or a parameter to see its description. Click the row to edit its JSON.

**Save** stays disabled while the content is invalid.

Below the lists, **Think** turns thinking on or off, and **Options** has a field for each of the common model options, such as `temperature` and `num_ctx`. Empty fields are not sent.

Each reply is checked for valid JSON when `format` is set, or when it holds a JSON block or starts with `{` or `[`.

## Pasting a request body

In Chat mode, **Paste payload** takes a whole `/chat` body. It may be stringified or over-escaped, as often happens when copied from a log. The dialog says whether the text is valid JSON. If it isn't but can be converted, press **Convert**, then **Load**.

Each element of `messages` and `tools` becomes a row in its list, and `model` is selected if it is installed. `think` sets the checkbox, and `options` fill the option fields; an option without a field gets one. `format` and `keep_alive` are kept and sent with the next requests until you press **Remove**. Other fields, including `stream`, are ignored.

### Templates

**Payload templates**, below the **Paste payload** button, holds example bodies: a basic chat, a conversation, a tool call, a tool reply, a JSON reply and model settings. Press **Copy** next to one, then paste it into the **Paste payload** box and edit it there. Click a name to see its JSON first. Each one carries the model that is selected on the page.

To add or change a template, edit `frontend/src/lib/templates.ts`.

## What is saved

The page saves what you enter in the browser's `localStorage`: when you leave a field, every 5 seconds, and when you close or reload the page. This includes the mode, model, prompt, messages, tools, options and unsaved edits in an open popup. Replies are not saved. With two tabs open, the last save wins.

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `ModuleNotFoundError` | Activate the environment, then install the packages (setup step 3). |
| Activation doesn't switch Python, or `pip`/`uvicorn` fail to launch | The environment was moved or renamed. Delete `ollama_env` and repeat setup steps 2 and 3. Any other packages you had installed must be reinstalled. |
| "running scripts is disabled" on activate | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`. |
| The check above fails, or the web page can't load models | Look for Python errors in the `npm run dev` terminal, and check that the server is on port 8000. |
| HTTP 503 | Ollama isn't running: `ollama serve`. |
| HTTP 502 mentioning "model not found" | `ollama pull <model name>`. |
| HTTP 504 | Ollama sent nothing for 120 seconds. Try again once the model has loaded. |
