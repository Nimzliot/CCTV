import time
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, Response, UploadFile
from fastapi.responses import StreamingResponse

from ..auth import get_tenant_dependency
from ..notifier import SmsNotifier
from ..schemas import (

    ActionResponse,
    AlertResponse,
    CameraCreateRequest,
    CameraResponse,
    DashboardResponse,
    EmailSettingsResponse,
    EmailSettingsUpdateRequest,
    TestEmailRequest,
    VehicleCreateRequest,
    VehicleResponse,
)
from ..storage import (
    create_camera,
    dashboard_for_tenant,
    delete_camera,
    delete_detected_vehicle,
    get_camera_for_tenant,
    get_detected_vehicle_by_id,
    get_tenant_by_api_key,
    get_tenant_email_recipients,
    list_alerts_for_tenant,
    list_cameras_for_tenant,
    list_detected_vehicles,
    save_detected_vehicle,
    set_tenant_email_recipients,
)


router = APIRouter(prefix="/api/tenant", tags=["tenant"])
UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads"
ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".webm"}


@router.get("/dashboard", response_model=DashboardResponse)
def tenant_dashboard(tenant: dict = Depends(get_tenant_dependency)) -> DashboardResponse:
    stats = dashboard_for_tenant(tenant["id"])
    return DashboardResponse(
        tenant_id=tenant["id"],
        tenant_name=tenant["name"],
        total_cameras=stats["total_cameras"],
        running_cameras=stats["running_cameras"],
        total_alerts=stats["total_alerts"],
    )


@router.get("/alerts", response_model=list[AlertResponse])
def tenant_alerts(tenant: dict = Depends(get_tenant_dependency)) -> list[AlertResponse]:
    return [AlertResponse(**row) for row in list_alerts_for_tenant(tenant["id"])]


@router.get("/cameras", response_model=list[CameraResponse])
def tenant_cameras(request: Request, tenant: dict = Depends(get_tenant_dependency)) -> list[CameraResponse]:
    manager = request.app.state.camera_manager
    rows = list_cameras_for_tenant(tenant["id"])
    return [CameraResponse(**row, runtime=manager.get_runtime(row["id"])) for row in rows]


@router.post("/cameras", response_model=CameraResponse)
def tenant_create_camera(payload: CameraCreateRequest, tenant: dict = Depends(get_tenant_dependency)) -> CameraResponse:
    source = payload.source if payload.source else ""
    camera = create_camera(tenant_id=tenant["id"], name=payload.name, source=source)
    return CameraResponse(**camera)


@router.post("/cameras/upload", response_model=CameraResponse)
async def tenant_upload_camera_video(
    request: Request,
    name: str = Query(..., min_length=1, max_length=120),
    file: UploadFile = File(...),
    tenant: dict = Depends(get_tenant_dependency),
) -> CameraResponse:
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Unsupported video format")

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    safe_file_name = f"{tenant['id']}_{uuid4().hex}{suffix}"
    destination = UPLOAD_DIR / safe_file_name

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    destination.write_bytes(content)

    camera = create_camera(
        tenant_id=tenant["id"],
        name=name.strip(),
        source=str(destination.resolve()),
    )
    return CameraResponse(**camera)


@router.get("/cameras/{camera_id}/runtime")
def tenant_camera_runtime(
    camera_id: str,
    request: Request,
    tenant: dict = Depends(get_tenant_dependency),
) -> dict:
    camera = get_camera_for_tenant(tenant["id"], camera_id)
    if camera is None:
        raise HTTPException(status_code=404, detail="Camera not found")
    manager = request.app.state.camera_manager
    return manager.get_runtime(camera_id) or {}


def _mjpeg_stream(manager, camera_id: str):
    boundary = b"--frame\r\n"
    while True:
        frame = manager.get_latest_frame(camera_id)
        if frame is None:
            time.sleep(0.08)
            continue
        yield boundary + b"Content-Type: image/jpeg\r\n\r\n" + frame + b"\r\n"
        time.sleep(0.08)


@router.get("/cameras/{camera_id}/frame")
def tenant_camera_frame(
    camera_id: str,
    request: Request,
    api_key: str | None = Query(default=None),
) -> Response:
    header_key = request.headers.get("x-api-key", "")
    effective_key = header_key or (api_key or "")
    if not effective_key:
        raise HTTPException(status_code=401, detail="Missing API key")

    tenant = get_tenant_by_api_key(effective_key)
    if tenant is None:
        raise HTTPException(status_code=401, detail="Invalid API key")

    camera = get_camera_for_tenant(tenant["id"], camera_id)
    if camera is None:
        raise HTTPException(status_code=404, detail="Camera not found")

    manager = request.app.state.camera_manager
    frame = manager.get_latest_frame(camera_id)
    if frame is None:
        manager.start_camera(tenant=tenant, camera=camera)
        time.sleep(0.1)
        frame = manager.get_latest_frame(camera_id)
        if frame is None:
            raise HTTPException(status_code=404, detail="No frame available yet")

    return Response(
        content=frame,
        media_type="image/jpeg",
        headers={"Cache-Control": "no-cache, no-store, must-revalidate"},
    )


@router.get("/cameras/{camera_id}/stream")
def tenant_camera_stream(
    camera_id: str,
    request: Request,
    api_key: str | None = Query(default=None),
) -> StreamingResponse:
    header_key = request.headers.get("x-api-key", "")
    effective_key = header_key or (api_key or "")
    if not effective_key:
        raise HTTPException(status_code=401, detail="Missing API key")

    tenant = get_tenant_by_api_key(effective_key)
    if tenant is None:
        raise HTTPException(status_code=401, detail="Invalid API key")

    camera = get_camera_for_tenant(tenant["id"], camera_id)
    if camera is None:
        raise HTTPException(status_code=404, detail="Camera not found")

    manager = request.app.state.camera_manager
    return StreamingResponse(
        _mjpeg_stream(manager, camera_id),
        media_type="multipart/x-mixed-replace; boundary=frame",
        headers={"Cache-Control": "no-cache, no-store, must-revalidate"},
    )


@router.post("/cameras/{camera_id}/start", response_model=ActionResponse)
def tenant_start_camera(
    camera_id: str,
    request: Request,
    tenant: dict = Depends(get_tenant_dependency),
) -> ActionResponse:
    manager = request.app.state.camera_manager
    camera = get_camera_for_tenant(tenant["id"], camera_id)
    if camera is None:
        raise HTTPException(status_code=404, detail="Camera not found")

    started = manager.start_camera(tenant=tenant, camera=camera)
    if not started:
        return ActionResponse(detail="Camera already running")

    return ActionResponse(detail="Camera started")


@router.post("/cameras/{camera_id}/stop", response_model=ActionResponse)
def tenant_stop_camera(
    camera_id: str,
    request: Request,
    tenant: dict = Depends(get_tenant_dependency),
) -> ActionResponse:
    manager = request.app.state.camera_manager
    camera = get_camera_for_tenant(tenant["id"], camera_id)
    if camera is None:
        raise HTTPException(status_code=404, detail="Camera not found")

    stopped = manager.stop_camera(camera_id)
    if not stopped:
        return ActionResponse(detail="Camera already stopped")

    return ActionResponse(detail="Camera stopped")


@router.delete("/cameras/{camera_id}", response_model=ActionResponse)
def tenant_delete_camera(
    camera_id: str,
    request: Request,
    tenant: dict = Depends(get_tenant_dependency),
) -> ActionResponse:
    manager = request.app.state.camera_manager
    manager.stop_camera(camera_id)
    deleted = delete_camera(tenant["id"], camera_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Camera not found")
    return ActionResponse(detail="Camera deleted successfully")


# ── Vehicle & License Plate Recognition Endpoints ──────────────────────────────
@router.get("/vehicles", response_model=list[VehicleResponse])
def tenant_list_vehicles(tenant: dict = Depends(get_tenant_dependency)) -> list[VehicleResponse]:
    rows = list_detected_vehicles(tenant["id"])
    return [VehicleResponse(**row) for row in rows]


def _get_notifier(request: Request) -> SmsNotifier:
    if hasattr(request.app.state, "notifier") and request.app.state.notifier is not None:
        return request.app.state.notifier
    from ..config import get_settings
    return SmsNotifier(settings=get_settings())


def _get_settings(request: Request):
    if hasattr(request.app.state, "settings") and request.app.state.settings is not None:
        return request.app.state.settings
    from ..config import get_settings
    return get_settings()


@router.post("/vehicles", response_model=VehicleResponse)
def tenant_create_vehicle(

    payload: VehicleCreateRequest,
    request: Request,
    tenant: dict = Depends(get_tenant_dependency),
) -> VehicleResponse:
    camera_id = payload.camera_id or "cam-main-gate"
    confidence = payload.confidence if payload.confidence is not None else 0.92
    vehicle = save_detected_vehicle(
        tenant_id=tenant["id"],
        camera_id=camera_id,
        vehicle_type=payload.vehicle_type,
        plate_number=payload.plate_number,
        confidence=confidence,
    )
    # Send email notification to client recipients
    recipients = get_tenant_email_recipients(tenant["id"])
    notifier = _get_notifier(request)
    notifier.send_vehicle_alert(
        camera_id=camera_id,
        vehicle_type=payload.vehicle_type,
        plate_number=payload.plate_number,
        confidence=confidence,
        timestamp=vehicle["timestamp"],
        recipients=recipients,
    )
    return VehicleResponse(**vehicle)


@router.delete("/vehicles/{vehicle_id}", response_model=ActionResponse)
def tenant_delete_vehicle(
    vehicle_id: str,
    tenant: dict = Depends(get_tenant_dependency),
) -> ActionResponse:
    deleted = delete_detected_vehicle(tenant["id"], vehicle_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Vehicle detection record not found")
    return ActionResponse(detail="Vehicle detection deleted successfully")


@router.post("/vehicles/{vehicle_id}/send-email", response_model=ActionResponse)
def tenant_send_vehicle_email(
    vehicle_id: str,
    request: Request,
    tenant: dict = Depends(get_tenant_dependency),
) -> ActionResponse:
    vehicle = get_detected_vehicle_by_id(tenant["id"], vehicle_id)
    if not vehicle:
        raise HTTPException(status_code=404, detail="Vehicle detection record not found")

    recipients = get_tenant_email_recipients(tenant["id"])
    notifier = _get_notifier(request)
    notifier.send_vehicle_alert(
        camera_id=vehicle["camera_id"],
        vehicle_type=vehicle["vehicle_type"],
        plate_number=vehicle["plate_number"],
        confidence=vehicle["confidence"],
        timestamp=vehicle["timestamp"],
        recipients=recipients,
    )
    return ActionResponse(detail=f"Email alert sent to {len(recipients)} client recipient(s)")


# ── Client Email Notification Management Endpoints ─────────────────────────────
@router.get("/email-settings", response_model=EmailSettingsResponse)
def tenant_get_email_settings(
    request: Request,
    tenant: dict = Depends(get_tenant_dependency),
) -> EmailSettingsResponse:
    recipients = get_tenant_email_recipients(tenant["id"])
    settings = _get_settings(request)
    return EmailSettingsResponse(
        recipients=recipients,
        smtp_user=settings.smtp_user or "configured-in-env",
        email_enabled=settings.email_enabled,
    )


@router.post("/email-settings", response_model=EmailSettingsResponse)
def tenant_update_email_settings(
    payload: EmailSettingsUpdateRequest,
    request: Request,
    tenant: dict = Depends(get_tenant_dependency),
) -> EmailSettingsResponse:
    updated_recipients = set_tenant_email_recipients(tenant["id"], payload.recipients)
    settings = _get_settings(request)
    return EmailSettingsResponse(
        recipients=updated_recipients,
        smtp_user=settings.smtp_user or "configured-in-env",
        email_enabled=settings.email_enabled,
    )


@router.post("/send-test-email", response_model=ActionResponse)
def tenant_send_test_email(
    payload: TestEmailRequest,
    request: Request,
    tenant: dict = Depends(get_tenant_dependency),
) -> ActionResponse:
    recipients = payload.recipients if payload.recipients else get_tenant_email_recipients(tenant["id"])
    if not recipients:
        raise HTTPException(status_code=400, detail="No client recipient emails configured")

    notifier = _get_notifier(request)
    success = notifier.send_test_email(recipients)
    if success:
        return ActionResponse(detail=f"Test email sent successfully to {', '.join(recipients)}")
    else:
        return ActionResponse(detail=f"Test email logged locally for {', '.join(recipients)} (Check backend/local_notifications.log)")


