"""Serve the built React app and the API on one origin with a persistent volume."""
import os
import secrets
from contextlib import asynccontextmanager, closing
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

mount = os.getenv("RAILWAY_VOLUME_MOUNT_PATH") or os.getenv("CAMPUS_DATA_DIR")
if not mount or not Path(mount).is_dir():
    raise RuntimeError("Attach a persistent volume before starting Campus")
os.environ["CAMPUS_DATA_DIR"] = mount

# Keep secrets across restarts. Run one instance per SQLite volume.
for key in ("SECRET_KEY", "EMAIL_OTP_SECRET"):
    if not os.getenv(key):
        path = Path(mount) / ("." + key.lower())
        if not path.exists():
            with open(path, "x", opener=lambda p, flags: os.open(p, flags, 0o600)) as file:
                file.write(secrets.token_urlsafe(48))
        os.environ[key] = path.read_text().strip()
    if len(os.environ[key]) < 32:
        raise RuntimeError(f"Invalid {key}")

from database import get_connection, initialize_database
from main import app as api

dist = Path(__file__).resolve().parent.parent / "dist"


@asynccontextmanager
async def lifespan(app):
    initialize_database()
    yield


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.mount("/api", api)
app.mount("/assets", StaticFiles(directory=dist / "assets"), name="assets")


@app.middleware("http")
async def headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["X-Frame-Options"] = "DENY"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/health")
def health():
    with closing(get_connection()) as db:
        db.execute("SELECT id FROM students LIMIT 1")
    return {"status": "ok"}


@app.get("/campus.svg")
def illustration():
    return FileResponse(dist / "campus.svg")


@app.get("/favicon.svg")
def icon():
    return FileResponse(dist / "favicon.svg")


@app.get("/{route:path}")
def frontend(route: str):
    return FileResponse(dist / "index.html", headers={"Cache-Control": "no-cache"})
