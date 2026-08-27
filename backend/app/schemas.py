from typing import Literal

from pydantic import BaseModel, Field


class BootstrapRequest(BaseModel):
    tenant_name: str = Field(min_length=1, max_length=120)


class BootstrapResponse(BaseModel):
    tenant_id: str
    tenant_name: str
    api_key: str


class DashboardResponse(BaseModel):
    tenant_id: str
    tenant_name: str
    total_cameras: int
    running_cameras: int
    total_alerts: int
    total_vehicles: int = 0


class AlertResponse(BaseModel):
    id: str
    camera_id: str
    type: Literal[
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
    ]
    risk_level: Literal["low", "moderate", "high"]
    confidence: float
    anomaly_score: float
    activity: str | None = None
    person_count: int | None = None
    details: dict = {}
    timestamp: str


class VehicleCreateRequest(BaseModel):
    vehicle_type: str = Field(default="car", min_length=1, max_length=50)
    plate_number: str = Field(min_length=3, max_length=30)
    camera_id: str | None = Field(default="cam-main-gate")
    confidence: float | None = Field(default=0.92, ge=0.0, le=1.0)


class VehicleResponse(BaseModel):
    id: str
    tenant_id: str
    camera_id: str
    vehicle_type: str
    plate_number: str
    confidence: float
    evidence_url: str | None = None
    details: dict = {}
    timestamp: str


class EmailSettingsResponse(BaseModel):
    recipients: list[str]
    smtp_user: str
    email_enabled: bool


class EmailSettingsUpdateRequest(BaseModel):
    recipients: list[str] = Field(min_items=1, max_items=5)


class TestEmailRequest(BaseModel):
    recipients: list[str] | None = None


class CameraCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    source: str | None = Field(default=None, description="RTSP URL or local file path")


class CameraResponse(BaseModel):
    id: str
    tenant_id: str
    name: str
    source: str
    status: str
    last_error: str | None
    created_at: str
    updated_at: str
    runtime: dict | None = None


class ActionResponse(BaseModel):
    detail: str

