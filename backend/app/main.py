from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from .config import settings
from .seed import seed
from .routers import auth, schedule, events


FRONTEND_DIR = (
    Path(__file__).resolve().parents[2] / "frontend" / "dist"
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    seed(reset=False)
    yield


app = FastAPI(
    title=settings.app_name,
    lifespan=lifespan,
)

app.include_router(auth.router)
app.include_router(schedule.router)
app.include_router(events.router)


@app.get("/api/health")
def health():
    return {"status": "ok"}


if FRONTEND_DIR.is_dir():
    app.mount(
        "/assets",
        StaticFiles(directory=FRONTEND_DIR / "assets"),
        name="assets",
    )

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_frontend(full_path: str):
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=404)

        requested_file = (FRONTEND_DIR / full_path).resolve()

        if (
            requested_file.is_relative_to(FRONTEND_DIR.resolve())
            and requested_file.is_file()
        ):
            return FileResponse(requested_file)

        return FileResponse(FRONTEND_DIR / "index.html")