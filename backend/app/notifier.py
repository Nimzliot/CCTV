from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from .config import Settings

try:
    from twilio.rest import Client
except Exception:  # pragma: no cover
    Client = None  # type: ignore[assignment]


@dataclass
class SmsNotifier:
    settings: Settings

    def __post_init__(self) -> None:
        self._mode = self.settings.notification_mode
        self._local_log_path = Path(self.settings.local_notification_log)
        self._local_log_path.parent.mkdir(parents=True, exist_ok=True)

        self._twilio_enabled = (
            self._mode == "twilio"
            or (
                self._mode not in {"off", "none", "local"}
                and self.settings.sms_enabled
            )
        ) and (
            self.settings.sms_enabled
            and bool(self.settings.twilio_account_sid)
            and bool(self.settings.twilio_auth_token)
            and bool(self.settings.twilio_from_number)
            and bool(self.settings.alert_sms_to_number)
            and Client is not None
        )
        self._client = (
            Client(self.settings.twilio_account_sid, self.settings.twilio_auth_token)
            if self._twilio_enabled
            else None
        )

    def notify_alert(self, camera_id: str, alert_type: str, confidence: float, timestamp: str) -> None:
        body = (
            f"CCTV Alert: {alert_type.replace('_', ' ')} on camera {camera_id}. "
            f"Confidence: {(confidence * 100):.1f}%. Time: {timestamp}"
        )

        # Dispatch email alert asynchronously or in-line
        self.send_email_alert(camera_id, alert_type, confidence, timestamp)

        if self._mode in {"off", "none"}:
            return

        if self._mode == "local":
            self._local_notify(body)
            return

        if not self._twilio_enabled or self._client is None:
            self._local_notify(body)
            return

        try:
            self._client.messages.create(
                body=body,
                from_=self.settings.twilio_from_number,
                to=self.settings.alert_sms_to_number,
            )
        except Exception:
            self._local_notify(body)

    def send_email_alert(
        self,
        camera_id: str,
        alert_type: str,
        confidence: float,
        timestamp: str,
        recipients: list[str] | None = None,
    ) -> None:
        target_emails = [r.strip() for r in (recipients or []) if r.strip()]
        if not target_emails and self.settings.alert_email_to:
            target_emails = [e.strip() for e in self.settings.alert_email_to.split(",") if e.strip()]
        if not target_emails:
            target_emails = ["admin@campus.edu"]

        subject = f"[AI SECURITY ALERT] {alert_type.replace('_', ' ').upper()} Detected on Camera {camera_id}"
        body = (
            f"ALERT NOTICE - CAMPUS SENTINEL AI\n\n"
            f"Anomalous Activity: {alert_type.replace('_', ' ').title()}\n"
            f"Camera ID: {camera_id}\n"
            f"AI Confidence: {(confidence * 100):.1f}%\n"
            f"Timestamp: {timestamp}\n\n"
            f"Please log in to the Campus Sentinel Security Dashboard to view live video streams and evidence snapshots."
        )

        self._dispatch_email(subject, body, target_emails)

    def send_vehicle_alert(
        self,
        camera_id: str,
        vehicle_type: str,
        plate_number: str,
        confidence: float,
        timestamp: str,
        recipients: list[str] | None = None,
    ) -> None:
        target_emails = [r.strip() for r in (recipients or []) if r.strip()]
        if not target_emails and self.settings.alert_email_to:
            target_emails = [e.strip() for e in self.settings.alert_email_to.split(",") if e.strip()]
        if not target_emails:
            target_emails = ["admin@campus.edu"]

        subject = f"[VEHICLE & LICENSE PLATE ALERT] {plate_number} ({vehicle_type.upper()}) Detected"
        body = (
            f"====================================================\n"
            f"   CAMPUS SENTINEL AI - VEHICLE DETECTION NOTICE   \n"
            f"====================================================\n\n"
            f"License / Number Plate : {plate_number}\n"
            f"Vehicle Type           : {vehicle_type.title()}\n"
            f"Camera Source / ID     : Camera {camera_id}\n"
            f"AI Detection Confidence: {(confidence * 100):.1f}%\n"
            f"Timestamp & Date       : {timestamp}\n\n"
            f"Security Action: Recorded in Campus Sentinel AI Database.\n"
            f"Log in to Security Dashboard for full evidence logs.\n"
        )

        self._dispatch_email(subject, body, target_emails)

    def send_test_email(self, recipients: list[str]) -> bool:
        target_emails = [r.strip() for r in recipients if r.strip()]
        if not target_emails:
            target_emails = ["admin@campus.edu"]

        subject = "[CAMPUS SENTINEL AI] Test Gmail Notification"
        body = (
            "Hello,\n\n"
            "This is a test notification email from Campus Sentinel AI Security system.\n"
            "Your Gmail SMTP settings and multi-client notification list are working perfectly!\n\n"
            f"Configured Client Recipients: {', '.join(target_emails)}\n\n"
            "Regards,\n"
            "Campus Sentinel Security Team"
        )
        return self._dispatch_email(subject, body, target_emails)

    def _dispatch_email(self, subject: str, body: str, target_emails: list[str]) -> bool:
        if not self.settings.email_enabled or not self.settings.smtp_user or not self.settings.smtp_password:
            log_entry = (
                f"[EMAIL NOTIFICATION LOG] To: {', '.join(target_emails)}\n"
                f"Subject: {subject}\n"
                f"Body Snippet: {body.splitlines()[0] if body else ''}\n"
            )
            self._local_notify(log_entry)
            print(f"[EMAIL NOTIFIER LOG] Local fallback logged for {target_emails}", flush=True)
            return True

        try:
            import smtplib
            from email.mime.text import MIMEText

            msg = MIMEText(body)
            msg["Subject"] = subject
            msg["From"] = self.settings.smtp_user
            msg["To"] = ", ".join(target_emails)

            with smtplib.SMTP(self.settings.smtp_host, self.settings.smtp_port, timeout=10) as server:
                server.starttls()
                server.login(self.settings.smtp_user, self.settings.smtp_password)
                server.sendmail(self.settings.smtp_user, target_emails, msg.as_string())
            print(f"[EMAIL NOTIFIER] Email alert sent successfully to {target_emails}", flush=True)
            return True
        except Exception as err:
            print(f"[EMAIL NOTIFIER ERROR] SMTP failed ({err}). Logging locally to file.", flush=True)
            log_entry = (
                f"[EMAIL NOTIFICATION LOG - SMTP ERROR: {err}] To: {', '.join(target_emails)}\n"
                f"Subject: {subject}\n"
            )
            self._local_notify(log_entry)
            return False

    def _local_notify(self, body: str) -> None:
        print(body, flush=True)
        try:
            with self._local_log_path.open("a", encoding="utf-8") as log_file:
                log_file.write(body + "\n")
        except Exception:
            pass

