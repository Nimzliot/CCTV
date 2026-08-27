import asyncio
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv

from .camera_worker import CameraManager
from .config import get_settings
from .ml import YoloPersonDetector
from .notifier import SmsNotifier
from .routes import admin_router, tenant_router, ws_router
from .websocket_manager import WebSocketManager

load_dotenv(dotenv_path=Path(__file__).resolve().parents[1] / ".env", override=False)
load_dotenv(dotenv_path=Path(__file__).resolve().parents[2] / ".env", override=False)

settings = get_settings()
ws_manager = WebSocketManager()
detector = YoloPersonDetector(
    model_name=settings.yolo_model_name,
    confidence_threshold=settings.person_confidence_threshold,
)
notifier = SmsNotifier(settings=settings)

app = FastAPI(title="AI CCTV SaaS Backend", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
evidence_path = Path(settings.evidence_dir)
evidence_path.mkdir(parents=True, exist_ok=True)
app.mount("/evidence", StaticFiles(directory=str(evidence_path)), name="evidence")


@app.on_event("startup")
async def startup_event() -> None:
    detector.load()
    camera_manager = CameraManager(
        settings=settings,
        detector=detector,
        ws_manager=ws_manager,
        notifier=notifier,
        event_loop=asyncio.get_running_loop(),
    )
    app.state.camera_manager = camera_manager
    app.state.ws_manager = ws_manager
    app.state.notifier = notifier
    app.state.settings = settings



@app.on_event("shutdown")
async def shutdown_event() -> None:
    camera_manager = getattr(app.state, "camera_manager", None)
    if camera_manager is not None:
        camera_manager.stop_all()


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


app.include_router(admin_router)
app.include_router(tenant_router)
app.include_router(ws_router)
