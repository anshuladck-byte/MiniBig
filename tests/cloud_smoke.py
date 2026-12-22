"""Build the frontend first. Uses a disposable database and mocked email delivery."""
import json
import os
import re
import socket
import sys
import threading
import time
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.request import Request, urlopen

import uvicorn

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))


def run():
    import cloud
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        url = f"http://127.0.0.1:{sock.getsockname()[1]}"
        server = uvicorn.Server(uvicorn.Config(cloud.app, log_level="error"))
        thread = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        thread.start()
        try:
            for _ in range(100):
                if server.started:
                    break
                time.sleep(0.05)
            assert server.started
            def fetch(path, data=None, token=None):
                headers = {"Content-Type": "application/json"}
                if token:
                    headers["Authorization"] = "Bearer " + token
                req = Request(url + path, json.dumps(data).encode() if data else None, headers)
                with urlopen(req, timeout=5) as response:
                    content = response.read()
                    return json.loads(content) if "application/json" in response.headers["Content-Type"] else content

            assert fetch("/health")["status"] == "ok"
            page = fetch("/")
            assert page == fetch("/rides") == fetch("/register")
            assert fetch("/campus.svg")
            bundle = fetch(re.search(rb'src="(/assets/[^"]+.js)"', page)[1].decode())
            assert b"127.0.0.1:8000" not in bundle
            with patch("registration_email.urlopen") as send:
                send.return_value.__enter__.return_value.status = 201
                email = "demo@example.test"
                result = fetch("/api/register/email-code", {"email": email})
                message = json.loads(send.call_args.args[0].data)
                assert message["sender"] == {"id": 42}
                assert message["to"] == [{"email": email}]
                code = re.search(r"\b[0-9]{6}\b", message["textContent"])[0]
            credentials = {"usn": "TESTCAMPUS", "password": "example-only"}
            fetch("/api/register", dict(credentials, full_name="Test Student", email=email,
                  email_code=code, verification_id=result["verification_id"]))
            token = fetch("/api/login", credentials)["access_token"]
            assert fetch("/api/me", token=token)["usn"] == credentials["usn"]
            print("PASS health, deep links, bundle, mocked OTP, registration, login and profile")
        finally:
            server.should_exit = True
            thread.join(timeout=5)


if __name__ == "__main__":
    with TemporaryDirectory() as folder:
        os.environ.update(RAILWAY_VOLUME_MOUNT_PATH=folder, BREVO_API_KEY="test-only",
                          BREVO_SENDER_ID="42", BREVO_FROM="sender@example.test")
        run()
