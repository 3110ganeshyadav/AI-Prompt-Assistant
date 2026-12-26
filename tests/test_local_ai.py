"""Test the real HTTP handler in memory using a simulated Ollama service."""
import io
import json
import unittest
from http.client import HTTPResponse
from types import SimpleNamespace
from unittest.mock import patch

import local_ai as app

ADDRESS = "127.0.0.1:8765"
ORIGIN = "http://" + ADDRESS


class Socket:
    def __init__(self, content):
        self.request = io.BytesIO(content)
        self.output = io.BytesIO()

    def makefile(self, *args):
        return self.request

    def sendall(self, block):
        self.output.write(block)


class Handler(app.AssistantHandler):
    def log_message(self, *args):
        pass


def invoke(path, data=None, host=ADDRESS, origin=ORIGIN, content_type="application/json"):
    body = b"" if data is None else json.dumps(data, ensure_ascii=False).encode()
    method = "GET" if data is None else "POST"
    headers = (f"{method} {path} HTTP/1.1\r\nHost: {host}\r\n"
               f"Origin: {origin}\r\nContent-Type: {content_type}\r\n"
               f"Content-Length: {len(body)}\r\n\r\n").encode()
    client = Socket(headers + body)
    Handler(client, ("127.0.0.1", 56000), SimpleNamespace(server_port=8765))
    response = HTTPResponse(Socket(client.output.getvalue()))
    response.begin()
    return response.status, response.read()


class TestLocalAssistant(unittest.TestCase):
    def test_serves_complete_app(self):
        self.assertIn(b"AI Prompt Assistant", invoke("/")[1])
        for name in app.ASSETS:
            status, body = invoke("/" + name)
            self.assertEqual(status, 200, name)
            self.assertTrue(body)
        self.assertIn(b"window.LOCAL_PROMPT_SERVER=true", invoke("/app.js")[1])

    def test_does_not_serve_private_files(self):
        for path in ("/local_ai.py", "/../local_ai.py", "/tests/test_local_ai.py", "/.env"):
            self.assertEqual(invoke(path)[0], 404)

    def test_rejects_external_requests(self):
        self.assertEqual(invoke("/", host="other.invalid")[0], 403)
        self.assertEqual(invoke("/api/generate", {}, origin="https://other.invalid")[0], 403)
        self.assertEqual(invoke("/api/generate", {}, content_type="text/plain")[0], 415)

    @patch("local_ai.model_request")
    def test_validates_inputs(self, model_request):
        for prompt in (" ", "", None, 42, "x" * 24001):
            self.assertEqual(invoke("/api/generate", {"prompt":prompt, "model":"test"})[0], 400)
        model_request.assert_not_called()
        self.assertEqual(invoke("/api/generate", {"prompt":"x"*120001})[0], 413)

    @patch("local_ai.model_request")
    def test_excludes_remote_models_and_rejects_unknown_names(self, model_request):
        model_request.return_value = {"models":[{"name":"tiny"}, {"name":"tiny:cloud"},
                                                 {"name":"test","remote_host":"example.org"}]}
        self.assertEqual(json.loads(invoke("/api/models")[1]), {"models":["tiny"]})
        self.assertEqual(invoke("/api/generate", {"model":"other","prompt":"Test"})[0], 400)
        self.assertEqual(model_request.call_args.args[0],"/api/tags")

    @patch("local_ai.model_request")
    def test_response_and_utf8(self, model_request):
        model_request.side_effect = [{"models":[{"name":"fixture:1"}]}, {"response":"నమస్కారం"}]
        status, raw = invoke("/api/generate", {"model":"fixture:1", "prompt":"Hello"})
        self.assertEqual(status,200)
        self.assertEqual(json.loads(raw)["response"], "నమస్కారం")
        call = model_request.call_args.args
        self.assertEqual(call[0],"/api/generate")
        self.assertEqual(call[1]["prompt"],"Hello")
        self.assertFalse(call[1]["stream"])

    @patch("local_ai.model_request")
    def test_service_unavailable(self, model_request):
        model_request.side_effect = ValueError("No service")
        self.assertEqual(invoke("/api/models")[0],503)
        self.assertEqual(invoke("/api/generate", {"model":"test","prompt":"Hello"})[0],400)

    @patch("local_ai.model_request")
    def test_marks_truncated_response(self, model_request):
        model_request.side_effect = [{"models":[{"name":"tiny"}]},
                                     {"response":"Partial", "done_reason":"length"}]
        status, raw = invoke("/api/generate", {"model":"tiny","prompt":"Hello"})
        self.assertEqual(status,200)
        self.assertIn(b"limit reached",raw)


if __name__ == "__main__":
    unittest.main()
