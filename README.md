# ollama-test-runner

A web interface for sending prompts to models running locally in [Ollama](https://ollama.com).

![Chat mode with a pasted request loaded: messages in the left column, tools in the right column, and option fields below](images/image.png)

## Folders

| Folder | What it is |
|--------|------------|
| [`ollama_app/`](ollama_app/) | The application. The React front end in `frontend/` provides the interface, and `intro.py` is a Python (FastAPI) wrapper around the Ollama service. |
| `ollama_env/` | The Python virtual environment that the wrapper runs in. It holds installed packages, not project code, and is not committed to Git. |

The pieces connect like this:

```
Browser → front end (port 5173) → intro.py (port 8000) → Ollama (port 11434)
```

## Getting started

See [`ollama_app/README.md`](ollama_app/README.md) for requirements, setup, running and the API.

A fresh clone has no `ollama_env/`, so create it from this folder:

```powershell
py -3.14 -m venv ollama_env
.\ollama_env\Scripts\Activate.ps1
python -m pip install fastapi requests uvicorn
```
