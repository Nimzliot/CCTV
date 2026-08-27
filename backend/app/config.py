import os
from pathlib import Path
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    cors_origins: list[str]
    yolo_model_name: str
    person_confidence_threshold: float
    inference_every_n_frames: int
    alert_cooldown_seconds: int
    include_person_detected_alerts: bool
    activity_report_interval_seconds: int
    default_demo_source: str
    loitering_seconds: int
    stationary_pixel_threshold: float
    track_ttl_seconds: int
    crowd_person_threshold: int
    walking_speed_threshold: float
    running_speed_threshold: float
    restricted_zone_enabled: bool
    restricted_zone_x1: float
    restricted_zone_y1: float
    restricted_zone_x2: float
    restricted_zone_y2: float
    notification_mode: str
    local_notification_log: str
    sms_enabled: bool
    twilio_account_sid: str
    twilio_auth_token: str
    twilio_from_number: str
    alert_sms_to_number: str
    enable_evidence_snapshots: bool
    evidence_snapshot_min_risk: str
    evidence_dir: str
    email_enabled: bool
    smtp_host: str
    smtp_port: int
    smtp_user: str
    smtp_password: str
    alert_email_to: str


def get_settings() -> Settings:
    raw_origins = os.getenv("CORS_ORIGINS", "*")
    origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    if not origins:
        origins = ["*"]

    # Resolve demo source against project root so it works whether uvicorn is started
    # from repo root or from backend/.
    default_demo_source = os.getenv("DEFAULT_DEMO_SOURCE", "demo.mp4")
    if not os.path.isabs(default_demo_source):
        project_root = Path(__file__).resolve().parents[2]
        candidate = project_root / default_demo_source
        if candidate.exists():
            default_demo_source = str(candidate)

    return Settings(
        cors_origins=origins,
        yolo_model_name=os.getenv("YOLO_MODEL_NAME", "yolov8m.pt"),
        person_confidence_threshold=float(os.getenv("PERSON_CONFIDENCE_THRESHOLD", "0.5")),
        inference_every_n_frames=int(os.getenv("INFERENCE_EVERY_N_FRAMES", "3")),
        alert_cooldown_seconds=int(os.getenv("ALERT_COOLDOWN_SECONDS", "30")),

        include_person_detected_alerts=os.getenv("INCLUDE_PERSON_DETECTED_ALERTS", "false").lower() == "true",
        activity_report_interval_seconds=int(os.getenv("ACTIVITY_REPORT_INTERVAL_SECONDS", "8")),
        default_demo_source=default_demo_source,
        loitering_seconds=int(os.getenv("LOITERING_SECONDS", "15")),
        stationary_pixel_threshold=float(os.getenv("STATIONARY_PIXEL_THRESHOLD", "20.0")),
        track_ttl_seconds=int(os.getenv("TRACK_TTL_SECONDS", "4")),
        crowd_person_threshold=int(os.getenv("CROWD_PERSON_THRESHOLD", "4")),
        walking_speed_threshold=float(os.getenv("WALKING_SPEED_THRESHOLD", "12.0")),
        running_speed_threshold=float(os.getenv("RUNNING_SPEED_THRESHOLD", "40.0")),
        restricted_zone_enabled=os.getenv("RESTRICTED_ZONE_ENABLED", "false").lower() == "true",
        restricted_zone_x1=float(os.getenv("RESTRICTED_ZONE_X1", "0.0")),
        restricted_zone_y1=float(os.getenv("RESTRICTED_ZONE_Y1", "0.0")),
        restricted_zone_x2=float(os.getenv("RESTRICTED_ZONE_X2", "0.25")),
        restricted_zone_y2=float(os.getenv("RESTRICTED_ZONE_Y2", "1.0")),
        notification_mode=os.getenv("NOTIFICATION_MODE", "local").lower(),
        local_notification_log=os.getenv("LOCAL_NOTIFICATION_LOG", str(Path(__file__).resolve().parents[1] / "local_notifications.log")),
        sms_enabled=os.getenv("SMS_ENABLED", "false").lower() == "true",
        twilio_account_sid=os.getenv("TWILIO_ACCOUNT_SID", ""),
        twilio_auth_token=os.getenv("TWILIO_AUTH_TOKEN", ""),
        twilio_from_number=os.getenv("TWILIO_FROM_NUMBER", ""),
        alert_sms_to_number=os.getenv("ALERT_SMS_TO_NUMBER", ""),
        enable_evidence_snapshots=os.getenv("ENABLE_EVIDENCE_SNAPSHOTS", "false").lower() == "true",
        evidence_snapshot_min_risk=os.getenv("EVIDENCE_SNAPSHOT_MIN_RISK", "high").lower(),
        evidence_dir=os.getenv("EVIDENCE_DIR", str(Path(__file__).resolve().parents[1] / "evidence")),
        email_enabled=os.getenv("EMAIL_ENABLED", "true").lower() == "true",
        smtp_host=os.getenv("SMTP_HOST", os.getenv("SMTP_SERVER", "smtp.gmail.com")),
        smtp_port=int(os.getenv("SMTP_PORT", "587")),
        smtp_user=os.getenv("SMTP_USER", os.getenv("GMAIL_USER", os.getenv("FROM_EMAIL", ""))),
        smtp_password=os.getenv("SMTP_PASSWORD", os.getenv("GMAIL_APP_PASSWORD", "")).replace(" ", ""),
        alert_email_to=os.getenv("ALERT_EMAIL_TO", ""),
    )


