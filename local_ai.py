"""Optional Python launcher. Only the web UI and the local Ollama adapter are served."""
from __future__ import annotations

import argparse
import http.client
import json
import mimetypes
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
ASSETS = frozenset({
    "index.html", "app.js", "answers.js", "offline.js", "templates.js", "engine.js", "icons.js", "styles.css",
    "assets/plane.svg", "assets/mark.svg", "assets/DMSans_400Regular.ttf",
    "assets/DMSans_700Bold.ttf", "assets/OFL.txt"
})
MODEL_LOCK = threading.Lock()
MAX_BYTES = 120000


def model_request(endpoint, payload=None):
    """Call a fixed loopback service. No provider key, external URL or shell involved."""
    client = http.client.HTTPConnection("127.0.0.1", 11434, timeout=240 if payload else 4)
    try:
        client.request("POST" if payload else "GET", endpoint,
                       json.dumps(payload).encode("utf-8") if payload else None,
                       {"Content-Type": "application/json"})
        response = client.getresponse()
        if response.status != 200:
            raise ValueError("Ollama could not complete the request. Choose a local text model and try again.")
        body = response.read(4_000_001)
        if len(body) > 4_000_000:
            raise ValueError("The local model returned too much data.")
        value = json.loads(body)
        if not isinstance(value, dict) or "error" in value:
            raise ValueError("Unexpected reply from Ollama. Try a different local text model.")
        return value
    except (OSError, http.client.HTTPException) as exc:
        raise ValueError("Ollama is unavailable. Start Ollama on this computer and try again.") from exc
    finally:
        client.close()


def installed_models():
    """Exclude names and registry metadata that identify a remote model."""
    models = model_request("/api/tags").get("models")
    if not isinstance(models, list):
        raise ValueError("Cannot read the installed models list.")
    names = []
    for item in models:
        if not isinstance(item, dict):
            continue
        name = item.get("name")
        if (isinstance(name, str) and name.strip() and len(name) <= 200 and
                "cloud" not in name.lower() and not item.get("remote_host") and
                not item.get("remote_model")):
            names.append(name)
    return sorted(set(names))


def generate(data):
    if not isinstance(data, dict):
        raise ValueError("Expected a prompt and model.")
    prompt, model = data.get("prompt"), data.get("model")
    if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 24000:
        raise ValueError("Use a non-empty prompt of at most 24,000 characters.")
    if not isinstance(model, str) or model not in installed_models():
        raise ValueError("Choose an installed local model.")
    output = model_request("/api/generate", {
        "model": model, "prompt": prompt, "stream": False,
        "options": {"num_predict": 1500},
    })
    text = output.get("response")
    if not isinstance(text, str) or not text.strip():
        raise ValueError("No answer was returned. Try a shorter prompt or another model.")
    if output.get("done_reason") == "length":
        text += "\n\n[Local output limit reached. Ask for a shorter answer.]"
    return {"response": text, "model": model}


class AssistantHandler(BaseHTTPRequestHandler):
    server_version = "PromptAssistant/1"
    sys_version = ""

    def reply(self, status, body, mime="application/json"):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; style-src 'self'; worker-src 'self' blob:; "
                         "script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; "
                         "connect-src 'self' https://cdn.jsdelivr.net https://huggingface.co "
                         "https://*.huggingface.co https://*.hf.co; "
                         "base-uri 'none'; object-src 'none'; "
                         "frame-ancestors 'none'; form-action 'none'")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        try:
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def allowed(self, post=False):
        expected = f"127.0.0.1:{self.server.server_port}"
        origin = self.headers.get("Origin")
        return (self.headers.get("Host") == expected and
                (origin == f"http://{expected}" or (not post and not origin)) and
                self.headers.get("Sec-Fetch-Site", "none") in ("same-origin", "none"))

    def do_GET(self):
        if not self.allowed():
            return self.reply(403, {"error": "Open the address printed by the launcher."})
        name = urlsplit(self.path).path[1:] or "index.html"
        if name == "api/models":
            try:
                return self.reply(200, {"models": installed_models()})
            except ValueError as exc:
                return self.reply(503, {"error": str(exc)})
        if name not in ASSETS:
            return self.reply(404, {"error": "File not found."})
        try:
            content = (ROOT / name).read_bytes()
        except OSError:
            return self.reply(404, {"error": "Extract the entire project folder before starting."})
        if name == "app.js":
            content = b"window.LOCAL_PROMPT_SERVER=true;\n" + content
        mime = {".js": "text/javascript", ".ttf": "font/ttf", ".svg": "image/svg+xml",
                ".css": "text/css"}.get(Path(name).suffix, mimetypes.guess_type(name)[0])
        return self.reply(200, content, mime or "application/octet-stream")

    def do_POST(self):
        if not self.allowed(post=True):
            return self.reply(403, {"error": "Use this app on its own local address."})
        if self.path != "/api/generate":
            return self.reply(404, {"error": "Unknown action."})
        if self.headers.get_content_type() != "application/json":
            return self.reply(415, {"error": "Expected JSON."})
        try:
            size = int(self.headers.get("Content-Length", -1))
        except ValueError:
            size = -1
        if not 0 < size <= MAX_BYTES:
            return self.reply(413, {"error": "Check the request size."})
        if not MODEL_LOCK.acquire(blocking=False):
            return self.reply(429, {"error": "The local model is busy. Try again in a moment."})
        try:
            try:
                payload = json.loads(self.rfile.read(size))
            except (ValueError, RecursionError):
                return self.reply(400, {"error": "Invalid JSON."})
            result = generate(payload)
            return self.reply(200, result)
        except ValueError as exc:
            return self.reply(400, {"error": str(exc)})
        finally:
            MODEL_LOCK.release()


def main():
    parser = argparse.ArgumentParser(description="Run the AI Prompt Assistant on this computer.")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    try:
        server = ThreadingHTTPServer(("127.0.0.1", args.port), AssistantHandler)
    except OSError:
        raise SystemExit("Port unavailable. Close any previous copy or try python local_ai.py --port 8766")
    with server:
        address = f"http://127.0.0.1:{server.server_port}/"
        print("AI Prompt Assistant is running at", address)
        print("Keep this window open. Press Ctrl+C to stop the server.")
        if not args.no_browser:
            webbrowser.open(address)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nStopped.")


if __name__ == "__main__":
    main()
