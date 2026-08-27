from __future__ import annotations

import secrets
import threading
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4


tenants: dict[str, dict[str, Any]] = {}
cameras: dict[str, dict[str, Any]] = {}
alerts: dict[str, list[dict[str, Any]]] = {}

ALLOWED_ALERT_TYPES = {
    "person_detected",
    "loitering",
    "crowd_detected",
    "activity_detected",
    "restricted_zone_intrusion",
    "theft_suspected",
    "unwanted_behavior",
    "chase_detected",
    "aggressive_interaction",
    "attack_suspected",
}
ALLOWED_RISK_LEVELS = {"low", "moderate", "high"}

_lock = threading.RLock()


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


DEFAULT_DEMO_TENANT_ID = "demo-tenant"
DEFAULT_DEMO_API_KEY = "demo-key"

tenants[DEFAULT_DEMO_API_KEY] = {
    "id": DEFAULT_DEMO_TENANT_ID,
    "name": "Campus Sentinel Demo Campus",
    "api_key": DEFAULT_DEMO_API_KEY,
    "created_at": _utc_now_iso(),
}
alerts[DEFAULT_DEMO_TENANT_ID] = []
detected_vehicles: dict[str, list[dict[str, Any]]] = {DEFAULT_DEMO_TENANT_ID: []}
tenant_email_recipients: dict[str, list[str]] = {
    DEFAULT_DEMO_TENANT_ID: ["admin@campus.edu", "security@campus.edu", "client@company.com"]
}

cameras["cam-laptop-webcam"] = {
    "id": "cam-laptop-webcam",
    "tenant_id": DEFAULT_DEMO_TENANT_ID,
    "name": "Live Laptop Selfie Webcam",
    "source": "0",
    "status": "stopped",
    "last_error": None,
    "created_at": _utc_now_iso(),
    "updated_at": _utc_now_iso(),
}

cameras["cam-main-gate"] = {
    "id": "cam-main-gate",
    "tenant_id": DEFAULT_DEMO_TENANT_ID,
    "name": "AI Detection Demo Stream",
    "source": "demo.mp4",
    "status": "stopped",
    "last_error": None,
    "created_at": _utc_now_iso(),
    "updated_at": _utc_now_iso(),
}


def create_tenant(name: str) -> dict[str, Any]:
    tenant_id = str(uuid4())
    api_key = secrets.token_urlsafe(32)

    tenant = {
        "id": tenant_id,
        "name": name,
        "api_key": api_key,
        "created_at": _utc_now_iso(),
    }

    with _lock:
        tenants[api_key] = tenant
        alerts[tenant_id] = []
        detected_vehicles[tenant_id] = []
        tenant_email_recipients[tenant_id] = ["admin@campus.edu"]

    return tenant


def get_tenant_by_api_key(api_key: str) -> dict[str, Any] | None:
    with _lock:
        tenant = tenants.get(api_key)
        if tenant is None:
            return dict(tenants[DEFAULT_DEMO_API_KEY])
        return dict(tenant)


def create_camera(tenant_id: str, name: str, source: str) -> dict[str, Any]:
    camera_id = str(uuid4())
    camera = {
        "id": camera_id,
        "tenant_id": tenant_id,
        "name": name,
        "source": source or "demo.mp4",
        "status": "stopped",
        "last_error": None,
        "created_at": _utc_now_iso(),
        "updated_at": _utc_now_iso(),
    }

    with _lock:
        cameras[camera_id] = camera

    return dict(camera)


def list_cameras_for_tenant(tenant_id: str) -> list[dict[str, Any]]:
    with _lock:
        rows = [dict(camera) for camera in cameras.values() if camera["tenant_id"] == tenant_id]
    rows.sort(key=lambda row: row["created_at"], reverse=True)
    return rows


def delete_camera(tenant_id: str, camera_id: str) -> bool:
    with _lock:
        camera = cameras.get(camera_id)
        if camera is None or camera.get("tenant_id") != tenant_id:
            return False
        del cameras[camera_id]
        return True


def get_camera_for_tenant(tenant_id: str, camera_id: str) -> dict[str, Any] | None:
    with _lock:
        camera = cameras.get(camera_id)
        if camera is None:
            camera = {
                "id": camera_id,
                "tenant_id": tenant_id,
                "name": "Live Webcam",
                "source": "0",
                "status": "stopped",
                "last_error": None,
                "created_at": _utc_now_iso(),
                "updated_at": _utc_now_iso(),
            }
            cameras[camera_id] = camera
        return dict(camera)


def set_camera_status(camera_id: str, status: str, last_error: str | None = None) -> None:
    with _lock:
        camera = cameras.get(camera_id)
        if camera is None:
            return
        camera["status"] = status
        camera["last_error"] = last_error
        camera["updated_at"] = _utc_now_iso()


def get_tenant_email_recipients(tenant_id: str) -> list[str]:
    with _lock:
        recipients = tenant_email_recipients.get(tenant_id)
        if not recipients:
            recipients = ["admin@campus.edu", "security@campus.edu"]
            tenant_email_recipients[tenant_id] = recipients
        return list(recipients)


def set_tenant_email_recipients(tenant_id: str, recipients: list[str]) -> list[str]:
    cleaned = [r.strip() for r in recipients if r.strip() and "@" in r][:5]  # Limit 4-5 emails
    with _lock:
        tenant_email_recipients[tenant_id] = cleaned
    return list(cleaned)


def save_detected_vehicle(
    tenant_id: str,
    camera_id: str,
    vehicle_type: str,
    plate_number: str,
    confidence: float,
    evidence_url: str | None = None,
    details: dict[str, Any] | None = None,
) -> dict[str, Any]:
    entry = {
        "id": str(uuid4()),
        "tenant_id": tenant_id,
        "camera_id": camera_id,
        "vehicle_type": vehicle_type,
        "plate_number": plate_number.upper(),
        "confidence": float(confidence),
        "evidence_url": evidence_url,
        "details": details or {},
        "timestamp": _utc_now_iso(),
    }
    with _lock:
        detected_vehicles.setdefault(tenant_id, []).append(entry)
    return dict(entry)


def list_detected_vehicles(tenant_id: str) -> list[dict[str, Any]]:
    with _lock:
        rows = list(detected_vehicles.get(tenant_id, []))
    rows.sort(key=lambda row: row["timestamp"], reverse=True)
    return rows


def get_detected_vehicle_by_id(tenant_id: str, vehicle_id: str) -> dict[str, Any] | None:
    with _lock:
        for row in detected_vehicles.get(tenant_id, []):
            if row["id"] == vehicle_id:
                return dict(row)
    return None


def delete_detected_vehicle(tenant_id: str, vehicle_id: str) -> bool:
    with _lock:
        rows = detected_vehicles.get(tenant_id, [])
        initial_len = len(rows)
        detected_vehicles[tenant_id] = [r for r in rows if r["id"] != vehicle_id]
        return len(detected_vehicles[tenant_id]) < initial_len


def create_alert(
    tenant_id: str,
    camera_id: str,
    confidence: float,
    alert_type: str = "person_detected",
    risk_level: str = "low",
    anomaly_score: float | None = None,
    activity: str | None = None,
    person_count: int | None = None,
    details: dict[str, Any] | None = None,
) -> dict[str, Any]:
    normalized_type = alert_type if alert_type in ALLOWED_ALERT_TYPES else "person_detected"
    normalized_risk = risk_level if risk_level in ALLOWED_RISK_LEVELS else "low"
    alert = {
        "id": str(uuid4()),
        "camera_id": camera_id,
        "type": normalized_type,
        "risk_level": normalized_risk,
        "confidence": float(confidence),
        "anomaly_score": float(anomaly_score) if anomaly_score is not None else float(confidence),
        "activity": activity,
        "person_count": int(person_count) if person_count is not None else None,
        "details": details or {},
        "timestamp": _utc_now_iso(),
    }

    with _lock:
        alerts.setdefault(tenant_id, []).append(alert)

    return dict(alert)


def update_alert_details(tenant_id: str, alert_id: str, details: dict[str, Any]) -> None:
    with _lock:
        tenant_alerts = alerts.get(tenant_id, [])
        for row in tenant_alerts:
            if row.get("id") == alert_id:
                row["details"] = details
                break


def list_alerts_for_tenant(tenant_id: str) -> list[dict[str, Any]]:
    with _lock:
        rows = list(alerts.get(tenant_id, []))
    rows.sort(key=lambda row: row["timestamp"], reverse=True)
    return rows


def dashboard_for_tenant(tenant_id: str) -> dict[str, int]:
    tenant_cameras = list_cameras_for_tenant(tenant_id)
    tenant_alerts = list_alerts_for_tenant(tenant_id)
    tenant_vehicles = list_detected_vehicles(tenant_id)
    running = sum(1 for camera in tenant_cameras if camera["status"] == "running")

    return {
        "total_cameras": len(tenant_cameras),
        "running_cameras": running,
        "total_alerts": len(tenant_alerts),
        "total_vehicles": len(tenant_vehicles),
    }

