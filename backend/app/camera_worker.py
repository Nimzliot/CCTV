from __future__ import annotations

import asyncio
import math
import threading
import time
from dataclasses import dataclass
from pathlib import Path

import cv2

from .config import Settings
from .ml import YoloPersonDetector
from .storage import (
    create_alert,
    get_camera_for_tenant,
    get_tenant_email_recipients,
    save_detected_vehicle,
    set_camera_status,
    update_alert_details,
)



@dataclass
class CameraWorkerState:
    thread: threading.Thread
    stop_event: threading.Event


class CameraManager:
    def __init__(
        self,
        settings: Settings,
        detector: YoloPersonDetector,
        ws_manager: WebSocketManager,
        notifier: SmsNotifier,
        event_loop: asyncio.AbstractEventLoop,
    ) -> None:
        self._settings = settings
        self._detector = detector
        self._ws_manager = ws_manager
        self._notifier = notifier
        self._loop = event_loop
        self._workers: dict[str, CameraWorkerState] = {}
        self._latest_frames: dict[str, bytes] = {}
        self._camera_runtime: dict[str, dict] = {}
        self._evidence_dir = Path(self._settings.evidence_dir)
        self._evidence_dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.Lock()
        self._runtime_lock = threading.Lock()

    def start_camera(self, tenant: dict, camera: dict) -> bool:
        camera_id = camera["id"]
        with self._lock:
            if camera_id in self._workers:
                return False

            stop_event = threading.Event()
            worker = threading.Thread(
                target=self._process_camera,
                args=(
                    tenant["id"],
                    tenant["api_key"],
                    camera_id,
                    camera["source"],
                    stop_event,
                ),
                daemon=True,
            )
            self._workers[camera_id] = CameraWorkerState(thread=worker, stop_event=stop_event)
            set_camera_status(camera_id, "running")
            worker.start()
            return True

    def stop_camera(self, camera_id: str) -> bool:
        with self._lock:
            state = self._workers.pop(camera_id, None)

        if state is None:
            return False

        state.stop_event.set()
        state.thread.join(timeout=4)
        set_camera_status(camera_id, "stopped")
        with self._runtime_lock:
            self._camera_runtime.pop(camera_id, None)
            self._latest_frames.pop(camera_id, None)
        return True

    def stop_all(self) -> None:
        with self._lock:
            ids = list(self._workers.keys())
        for camera_id in ids:
            self.stop_camera(camera_id)

    def get_latest_frame(self, camera_id: str) -> bytes | None:
        with self._runtime_lock:
            frame = self._latest_frames.get(camera_id)
            return bytes(frame) if frame is not None else None

    def get_runtime(self, camera_id: str) -> dict | None:
        with self._runtime_lock:
            runtime = self._camera_runtime.get(camera_id)
            return dict(runtime) if runtime is not None else None

    def _process_camera(
        self,
        tenant_id: str,
        api_key: str,
        camera_id: str,
        configured_source: str,
        stop_event: threading.Event,
    ) -> None:
        source = configured_source or "0"
        cap_source, is_file_source = self._resolve_capture_source(source)
        cap = self._open_video_capture(cap_source)

        if not cap.isOpened() and source != "0":
            # Fallback to host webcam 0 if the specified source (e.g. demo.mp4) fails to open
            cap_source, is_file_source = self._resolve_capture_source("0")
            cap = self._open_video_capture(cap_source)

        if not cap.isOpened():
            set_camera_status(camera_id, "error", f"Unable to open video source: {source} (Webcam 0 also unavailable)")
            self._remove_worker(camera_id)
            return

        frame_index = 0
        last_type_alert_at: dict[str, float] = {
            "person_detected": 0.0,
            "loitering": 0.0,
            "crowd_detected": 0.0,
            "activity_detected": 0.0,
            "restricted_zone_intrusion": 0.0,
            "theft_suspected": 0.0,
            "unwanted_behavior": 0.0,
            "chase_detected": 0.0,
            "aggressive_interaction": 0.0,
            "attack_suspected": 0.0,
        }
        last_reported_activity = ""
        last_activity_report_at = 0.0
        last_vehicle_alert_at: dict[str, float] = {}

        tracks: dict[int, dict] = {}
        next_track_id = 1
        last_detections: list[dict] = []
        last_activity = "none"
        last_person_count = 0

        try:
            while not stop_event.is_set():
                ok, frame = cap.read()
                if not ok or frame is None:
                    if is_file_source:
                        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        ok, frame = cap.read()
                        if not ok or frame is None:
                            cap.release()
                            cap = self._open_video_capture(cap_source)
                            ok, frame = cap.read()
                            if not ok or frame is None:
                                time.sleep(0.5)
                                continue
                    else:
                        cap.release()
                        time.sleep(1.0)
                        cap = self._open_video_capture(cap_source)
                        if not cap.isOpened():
                            set_camera_status(camera_id, "error", f"Stream reconnect failed: {source}")
                            continue
                        set_camera_status(camera_id, "running")
                        continue

                frame_index += 1
                if frame_index % self._settings.inference_every_n_frames != 0:
                    annotated = self._annotate_frame(
                        frame=frame,
                        detections=last_detections,
                        activity=last_activity,
                        person_count=last_person_count,
                        tracks=tracks,
                    )
                    self._store_latest_frame(camera_id, annotated)
                    continue

                detections = self._detector.detect_people(frame)
                now = time.time()
                last_detections = detections

                # Check and process detected vehicles & license plates
                for det in detections:
                    plate_num = det.get("plate_number")
                    v_type = det.get("class_name", "car")
                    if plate_num and (now - last_vehicle_alert_at.get(plate_num, 0.0)) >= 30.0:
                        last_vehicle_alert_at[plate_num] = now
                        v_conf = float(det.get("confidence", 0.85))
                        saved_v = save_detected_vehicle(
                            tenant_id=tenant_id,
                            camera_id=camera_id,
                            vehicle_type=v_type,
                            plate_number=plate_num,
                            confidence=v_conf,
                        )
                        recipients = get_tenant_email_recipients(tenant_id)
                        self._notifier.send_vehicle_alert(
                            camera_id=camera_id,
                            vehicle_type=v_type,
                            plate_number=plate_num,
                            confidence=v_conf,
                            timestamp=saved_v["timestamp"],
                            recipients=recipients,
                        )



                tracks, next_track_id = self._update_tracks(
                    tracks=tracks,
                    detections=detections,
                    now=now,
                    next_track_id=next_track_id,
                )
                self._prune_tracks(tracks, now)

                max_confidence = max((item["confidence"] for item in detections), default=0.0)
                person_count = sum(1 for item in detections if item.get("class_id", 0) == 0)
                dominant_activity = self._dominant_activity(tracks)
                avg_speed = self._average_speed(tracks)
                min_pair_distance = self._minimum_pair_distance(tracks)
                last_person_count = person_count
                last_activity = dominant_activity or "none"
                self._update_runtime(
                    camera_id=camera_id,
                    person_count=person_count,
                    activity=dominant_activity or "none",
                    avg_speed=avg_speed,
                    confidence=max_confidence,
                )
                annotated = self._annotate_frame(
                    frame=frame,
                    detections=detections,
                    activity=last_activity,
                    person_count=last_person_count,
                )
                self._store_latest_frame(camera_id, annotated)

                if (
                    self._settings.include_person_detected_alerts
                    and person_count > 0
                    and self._can_emit(last_type_alert_at, "person_detected", now)
                ):
                    anomaly_score = self._compute_anomaly_score(
                        alert_type="person_detected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        avg_speed=avg_speed,
                    )
                    risk_level = self._compute_risk_level(
                        alert_type="person_detected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        now=now,
                        anomaly_score=anomaly_score,
                    )
                    self._create_and_emit_alert(
                        tenant_id=tenant_id,
                        api_key=api_key,
                        camera_id=camera_id,
                        confidence=max_confidence,
                        alert_type="person_detected",
                        risk_level=risk_level,
                        anomaly_score=anomaly_score,
                        activity=dominant_activity,
                        person_count=person_count,
                    )
                    last_type_alert_at["person_detected"] = now

                if person_count >= self._settings.crowd_person_threshold and self._can_emit(last_type_alert_at, "crowd_detected", now):
                    anomaly_score = self._compute_anomaly_score(
                        alert_type="crowd_detected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        avg_speed=avg_speed,
                    )
                    risk_level = self._compute_risk_level(
                        alert_type="crowd_detected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        now=now,
                        anomaly_score=anomaly_score,
                    )
                    self._create_and_emit_alert(
                        tenant_id=tenant_id,
                        api_key=api_key,
                        camera_id=camera_id,
                        confidence=max_confidence,
                        alert_type="crowd_detected",
                        risk_level=risk_level,
                        anomaly_score=anomaly_score,
                        activity=dominant_activity,
                        person_count=person_count,
                    )
                    last_type_alert_at["crowd_detected"] = now

                loitering_confidence = self._get_loitering_confidence(tracks, now)
                if loitering_confidence > 0.0 and self._can_emit(last_type_alert_at, "loitering", now):
                    anomaly_score = self._compute_anomaly_score(
                        alert_type="loitering",
                        confidence=loitering_confidence,
                        activity="standing",
                        person_count=person_count,
                        avg_speed=avg_speed,
                    )
                    risk_level = self._compute_risk_level(
                        alert_type="loitering",
                        confidence=loitering_confidence,
                        activity="standing",
                        person_count=person_count,
                        now=now,
                        anomaly_score=anomaly_score,
                    )
                    self._create_and_emit_alert(
                        tenant_id=tenant_id,
                        api_key=api_key,
                        camera_id=camera_id,
                        confidence=loitering_confidence,
                        alert_type="loitering",
                        risk_level=risk_level,
                        anomaly_score=anomaly_score,
                        activity="standing",
                        person_count=person_count,
                    )
                    last_type_alert_at["loitering"] = now

                # Heuristic theft signal:
                # Loitering followed by sudden running/multi-person movement in a short window.
                if (
                    dominant_activity == "running"
                    and person_count >= 2
                    and (
                        (now - last_type_alert_at.get("loitering", 0.0)) <= 45.0
                        or self._is_unusual_timing(now)
                    )
                    and self._can_emit(last_type_alert_at, "theft_suspected", now)
                ):
                    anomaly_score = self._compute_anomaly_score(
                        alert_type="theft_suspected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        avg_speed=avg_speed,
                    )
                    risk_level = self._compute_risk_level(
                        alert_type="theft_suspected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        now=now,
                        anomaly_score=anomaly_score,
                    )
                    self._create_and_emit_alert(
                        tenant_id=tenant_id,
                        api_key=api_key,
                        camera_id=camera_id,
                        confidence=max_confidence,
                        alert_type="theft_suspected",
                        risk_level=risk_level,
                        anomaly_score=anomaly_score,
                        activity=dominant_activity,
                        person_count=person_count,
                        details={"reason": "loitering_then_sudden_run"},
                    )
                    last_type_alert_at["theft_suspected"] = now

                # Heuristic unwanted behavior:
                # Dense running movement (possible fight/chase/panic).
                if (
                    dominant_activity == "running"
                    and person_count >= 3
                    and avg_speed >= (self._settings.running_speed_threshold * 1.2)
                    and self._can_emit(last_type_alert_at, "unwanted_behavior", now)
                ):
                    anomaly_score = self._compute_anomaly_score(
                        alert_type="unwanted_behavior",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        avg_speed=avg_speed,
                    )
                    risk_level = self._compute_risk_level(
                        alert_type="unwanted_behavior",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        now=now,
                        anomaly_score=anomaly_score,
                    )
                    self._create_and_emit_alert(
                        tenant_id=tenant_id,
                        api_key=api_key,
                        camera_id=camera_id,
                        confidence=max_confidence,
                        alert_type="unwanted_behavior",
                        risk_level=risk_level,
                        anomaly_score=anomaly_score,
                        activity=dominant_activity,
                        person_count=person_count,
                        details={"reason": "dense_fast_running_cluster"},
                    )
                    last_type_alert_at["unwanted_behavior"] = now

                if (
                    dominant_activity == "running"
                    and person_count >= 2
                    and avg_speed >= (self._settings.running_speed_threshold * 1.05)
                    and self._can_emit(last_type_alert_at, "chase_detected", now)
                ):
                    anomaly_score = self._compute_anomaly_score(
                        alert_type="chase_detected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        avg_speed=avg_speed,
                    )
                    risk_level = self._compute_risk_level(
                        alert_type="chase_detected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        now=now,
                        anomaly_score=anomaly_score,
                    )
                    self._create_and_emit_alert(
                        tenant_id=tenant_id,
                        api_key=api_key,
                        camera_id=camera_id,
                        confidence=max_confidence,
                        alert_type="chase_detected",
                        risk_level=risk_level,
                        anomaly_score=anomaly_score,
                        activity=dominant_activity,
                        person_count=person_count,
                        details={"reason": "multi_person_fast_running"},
                    )
                    last_type_alert_at["chase_detected"] = now

                if (
                    dominant_activity == "running"
                    and person_count >= 2
                    and min_pair_distance <= 120.0
                    and avg_speed >= (self._settings.running_speed_threshold * 0.9)
                    and self._can_emit(last_type_alert_at, "aggressive_interaction", now)
                ):
                    anomaly_score = self._compute_anomaly_score(
                        alert_type="aggressive_interaction",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        avg_speed=avg_speed,
                    )
                    risk_level = self._compute_risk_level(
                        alert_type="aggressive_interaction",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        now=now,
                        anomaly_score=anomaly_score,
                    )
                    self._create_and_emit_alert(
                        tenant_id=tenant_id,
                        api_key=api_key,
                        camera_id=camera_id,
                        confidence=max_confidence,
                        alert_type="aggressive_interaction",
                        risk_level=risk_level,
                        anomaly_score=anomaly_score,
                        activity=dominant_activity,
                        person_count=person_count,
                        details={"reason": "high_speed_close_proximity"},
                    )
                    last_type_alert_at["aggressive_interaction"] = now

                if (
                    person_count >= 2
                    and dominant_activity == "running"
                    and min_pair_distance <= 95.0
                    and (
                        (now - last_type_alert_at.get("chase_detected", 0.0)) <= 25.0
                        or (now - last_type_alert_at.get("aggressive_interaction", 0.0)) <= 25.0
                    )
                    and self._can_emit(last_type_alert_at, "attack_suspected", now)
                ):
                    anomaly_score = self._compute_anomaly_score(
                        alert_type="attack_suspected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        avg_speed=avg_speed,
                    )
                    risk_level = self._compute_risk_level(
                        alert_type="attack_suspected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        now=now,
                        anomaly_score=anomaly_score,
                    )
                    self._create_and_emit_alert(
                        tenant_id=tenant_id,
                        api_key=api_key,
                        camera_id=camera_id,
                        confidence=max_confidence,
                        alert_type="attack_suspected",
                        risk_level=risk_level,
                        anomaly_score=anomaly_score,
                        activity=dominant_activity,
                        person_count=person_count,
                        details={"reason": "escalated_chase_close_contact"},
                    )
                    last_type_alert_at["attack_suspected"] = now

                if (
                    dominant_activity
                    and person_count > 0
                    and (
                        (
                            dominant_activity != last_reported_activity
                            and (
                                dominant_activity == "running"
                                or (
                                    dominant_activity == "walking"
                                    and self._is_unusual_timing(now)
                                )
                            )
                        )
                        or (
                            dominant_activity == "running"
                            and person_count >= 2
                            and (now - last_activity_report_at) >= self._settings.activity_report_interval_seconds
                        )
                    )
                ):
                    anomaly_score = self._compute_anomaly_score(
                        alert_type="activity_detected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        avg_speed=avg_speed,
                    )
                    if anomaly_score < 0.7:
                        last_reported_activity = dominant_activity
                        continue
                    risk_level = self._compute_risk_level(
                        alert_type="activity_detected",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        now=now,
                        anomaly_score=anomaly_score,
                    )
                    self._create_and_emit_alert(
                        tenant_id=tenant_id,
                        api_key=api_key,
                        camera_id=camera_id,
                        confidence=max_confidence,
                        alert_type="activity_detected",
                        risk_level=risk_level,
                        anomaly_score=anomaly_score,
                        activity=dominant_activity,
                        person_count=person_count,
                    )
                    last_reported_activity = dominant_activity
                    last_activity_report_at = now

                if (
                    self._settings.restricted_zone_enabled
                    and self._is_restricted_zone_intrusion(detections, frame)
                    and self._can_emit(last_type_alert_at, "restricted_zone_intrusion", now)
                ):
                    anomaly_score = self._compute_anomaly_score(
                        alert_type="restricted_zone_intrusion",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        avg_speed=avg_speed,
                    )
                    risk_level = self._compute_risk_level(
                        alert_type="restricted_zone_intrusion",
                        confidence=max_confidence,
                        activity=dominant_activity,
                        person_count=person_count,
                        now=now,
                        anomaly_score=anomaly_score,
                    )
                    self._create_and_emit_alert(
                        tenant_id=tenant_id,
                        api_key=api_key,
                        camera_id=camera_id,
                        confidence=max_confidence,
                        alert_type="restricted_zone_intrusion",
                        risk_level=risk_level,
                        anomaly_score=anomaly_score,
                        activity=dominant_activity,
                        person_count=person_count,
                        details={"zone": "configured_restricted_zone"},
                    )
                    last_type_alert_at["restricted_zone_intrusion"] = now

                current_camera = get_camera_for_tenant(tenant_id, camera_id)
                if current_camera is None:
                    break
        finally:
            cap.release()
            set_camera_status(camera_id, "stopped")
            self._remove_worker(camera_id)

    def _can_emit(self, last_type_alert_at: dict[str, float], alert_type: str, now: float) -> bool:
        return (now - last_type_alert_at.get(alert_type, 0.0)) >= self._settings.alert_cooldown_seconds

    def _open_video_capture(self, cap_source: object) -> cv2.VideoCapture:
        if isinstance(cap_source, int):
            for backend in (cv2.CAP_DSHOW, cv2.CAP_MSMF, cv2.CAP_ANY):
                cap = cv2.VideoCapture(cap_source, backend)
                if cap.isOpened():
                    return cap
            return cv2.VideoCapture(cap_source)
        return cv2.VideoCapture(str(cap_source))

    def _resolve_capture_source(self, source: str) -> tuple[object, bool]:
        normalized = str(source).strip().lower()

        if normalized.isdigit():
            return int(normalized), False

        if ":" in normalized and any(k in normalized for k in ("webcam", "cam", "camera")):
            parts = normalized.split(":", 1)
            try:
                return int(parts[1].strip()), False
            except ValueError:
                return 0, False

        import re
        if any(k in normalized for k in ("webcam", "camera", "cam")):
            digit_match = re.search(r"\b(\d+)\b", normalized)
            if digit_match:
                return int(digit_match.group(1)), False
            return 0, False

        if normalized.startswith("rtsp://") or normalized.startswith("http://") or normalized.startswith("https://"):
            return source, False

        p = Path(source)
        if p.exists():
            return str(p.resolve()), True

        project_root = Path(__file__).resolve().parents[2]
        for candidate in (
            project_root / source,
            project_root / "backend" / source,
            Path.cwd() / source,
            Path.cwd() / "backend" / source,
        ):
            if candidate.exists():
                return str(candidate.resolve()), True

        return source, True

    def _update_tracks(self, tracks: dict[int, dict], detections: list[dict], now: float, next_track_id: int) -> tuple[dict[int, dict], int]:
        unmatched_track_ids = set(tracks.keys())

        for detection in detections:
            center_x, center_y = detection["center"]
            best_track_id: int | None = None
            best_distance = float("inf")

            for track_id in list(unmatched_track_ids):
                track = tracks[track_id]
                tx, ty = track["center"]
                distance = math.hypot(center_x - tx, center_y - ty)
                if distance < best_distance and distance <= 80.0:
                    best_distance = distance
                    best_track_id = track_id

            if best_track_id is None:
                tracks[next_track_id] = {
                    "center": (center_x, center_y),
                    "history": [(center_x, center_y, now)],
                    "first_seen": now,
                    "last_seen": now,
                    "stationary_since": now,
                    "speed_px_s": 0.0,
                    "acceleration": 0.0,
                    "velocity": (0.0, 0.0),
                    "erraticness": 0.0,
                    "activity": "standing",
                }
                next_track_id += 1
                continue

            track = tracks[best_track_id]
            dt = max(now - track["last_seen"], 1e-6)
            prev_x, prev_y = track["center"]
            dx = center_x - prev_x
            dy = center_y - prev_y
            movement = math.hypot(dx, dy)
            speed = movement / dt

            prev_speed = track.get("speed_px_s", 0.0)
            acceleration = (speed - prev_speed) / dt

            # Trajectory history (keep last 15 points)
            history = list(track.get("history", []))
            history.append((center_x, center_y, now))
            if len(history) > 15:
                history.pop(0)

            # Erraticness calculation (angle deviation)
            erraticness = 0.0
            if len(history) >= 3:
                (x1, y1, _), (x2, y2, _), (x3, y3, _) = history[-3:]
                v1 = (x2 - x1, y2 - y1)
                v2 = (x3 - x2, y3 - y2)
                mag1 = math.hypot(v1[0], v1[1])
                mag2 = math.hypot(v2[0], v2[1])
                if mag1 > 2.0 and mag2 > 2.0:
                    dot = (v1[0] * v2[0] + v1[1] * v2[1]) / (mag1 * mag2)
                    dot = max(-1.0, min(1.0, dot))
                    erraticness = math.acos(dot) # Angle in radians

            track["center"] = (center_x, center_y)
            track["history"] = history
            track["last_seen"] = now
            track["speed_px_s"] = speed
            track["acceleration"] = acceleration
            track["velocity"] = (dx / dt, dy / dt)
            track["erraticness"] = erraticness
            track["activity"] = self._classify_activity(speed, erraticness)
            if movement > self._settings.stationary_pixel_threshold:
                track["stationary_since"] = now

            unmatched_track_ids.discard(best_track_id)

        return tracks, next_track_id

    def _prune_tracks(self, tracks: dict[int, dict], now: float) -> None:
        stale = [
            track_id
            for track_id, track in tracks.items()
            if (now - track["last_seen"]) > self._settings.track_ttl_seconds
        ]
        for track_id in stale:
            tracks.pop(track_id, None)

    def _get_loitering_confidence(self, tracks: dict[int, dict], now: float) -> float:
        max_confidence = 0.0
        for track in tracks.values():
            dwell = now - track["stationary_since"]
            if dwell < self._settings.loitering_seconds:
                continue

            confidence = min(0.99, 0.5 + (dwell - self._settings.loitering_seconds) / 60.0)
            if confidence > max_confidence:
                max_confidence = confidence

        return max_confidence

    def _classify_activity(self, speed_px_s: float, erraticness: float = 0.0) -> str:
        if speed_px_s >= self._settings.running_speed_threshold:
            if erraticness > 1.2:
                return "chasing"
            return "running"
        if speed_px_s >= self._settings.walking_speed_threshold:
            if erraticness > 1.5:
                return "erratic_walking"
            return "walking"
        return "standing"

    def _dominant_activity(self, tracks: dict[int, dict]) -> str:
        counts: dict[str, int] = {"standing": 0, "walking": 0, "running": 0}
        for track in tracks.values():
            activity = str(track.get("activity", "standing"))
            if activity in counts:
                counts[activity] += 1
        if sum(counts.values()) == 0:
            return ""
        return max(counts.items(), key=lambda item: item[1])[0]

    def _average_speed(self, tracks: dict[int, dict]) -> float:
        if not tracks:
            return 0.0
        total = 0.0
        n = 0
        for track in tracks.values():
            total += float(track.get("speed_px_s", 0.0))
            n += 1
        return total / max(n, 1)

    def _minimum_pair_distance(self, tracks: dict[int, dict]) -> float:
        centers = [track["center"] for track in tracks.values() if "center" in track]
        if len(centers) < 2:
            return 9999.0
        minimum = float("inf")
        for i in range(len(centers)):
            x1, y1 = centers[i]
            for j in range(i + 1, len(centers)):
                x2, y2 = centers[j]
                dist = math.hypot(x1 - x2, y1 - y2)
                if dist < minimum:
                    minimum = dist
        return minimum if minimum != float("inf") else 9999.0

    def _is_restricted_zone_intrusion(self, detections: list[dict], frame) -> bool:
        frame_h, frame_w = frame.shape[:2]
        x1 = self._settings.restricted_zone_x1 * frame_w
        y1 = self._settings.restricted_zone_y1 * frame_h
        x2 = self._settings.restricted_zone_x2 * frame_w
        y2 = self._settings.restricted_zone_y2 * frame_h
        zone_left, zone_right = min(x1, x2), max(x1, x2)
        zone_top, zone_bottom = min(y1, y2), max(y1, y2)

        for det in detections:
            cx, cy = det["center"]
            if zone_left <= cx <= zone_right and zone_top <= cy <= zone_bottom:
                return True
        return False

    def _is_unusual_timing(self, now: float) -> bool:
        hour = time.localtime(now).tm_hour
        return hour < 6 or hour >= 21

    def _compute_risk_level(
        self,
        alert_type: str,
        confidence: float,
        activity: str,
        person_count: int,
        now: float,
        anomaly_score: float,
    ) -> str:
        if alert_type == "restricted_zone_intrusion":
            return "high"
        if alert_type == "theft_suspected":
            return "high"
        if alert_type == "attack_suspected":
            return "high"
        if alert_type == "aggressive_interaction":
            return "high" if anomaly_score >= 0.82 else "moderate"
        if alert_type == "chase_detected":
            return "high" if anomaly_score >= 0.88 else "moderate"
        if alert_type == "unwanted_behavior" and person_count >= 4:
            return "high"
        if alert_type == "crowd_detected" and person_count >= max(self._settings.crowd_person_threshold + 3, 7):
            return "high"
        if alert_type == "activity_detected" and activity == "running" and anomaly_score >= 0.9:
            return "high"

        if anomaly_score >= 0.85:
            return "high"
        if anomaly_score >= 0.62:
            return "moderate"
        if self._is_unusual_timing(now):
            return "moderate"
        if alert_type in {
            "loitering",
            "crowd_detected",
            "activity_detected",
            "unwanted_behavior",
            "chase_detected",
            "aggressive_interaction",
        }:
            return "moderate"
        return "low"

    def _compute_anomaly_score(
        self,
        alert_type: str,
        confidence: float,
        activity: str,
        person_count: int,
        avg_speed: float,
    ) -> float:
        # Weighted score to avoid saturation at 100% for routine running events.
        speed_factor = min(1.0, max(0.0, avg_speed / max(self._settings.running_speed_threshold, 1.0)))
        crowd_factor = min(
            1.0,
            max(0.0, (person_count - 1) / max(self._settings.crowd_person_threshold + 2, 1)),
        )

        base = (0.58 * confidence) + (0.18 * speed_factor) + (0.14 * crowd_factor)
        context = 0.0

        if alert_type == "loitering":
            context += 0.10
        if alert_type == "crowd_detected":
            context += 0.10
        if alert_type == "activity_detected" and activity == "running":
            context += 0.06
        if alert_type == "restricted_zone_intrusion":
            context += 0.20
        if alert_type == "theft_suspected":
            context += 0.26
        if alert_type == "unwanted_behavior":
            context += 0.18
        if alert_type == "chase_detected":
            context += 0.16
        if alert_type == "aggressive_interaction":
            context += 0.22
        if alert_type == "attack_suspected":
            context += 0.30

        score = base + context
        return float(min(1.0, max(0.0, score)))

    def _remove_worker(self, camera_id: str) -> None:
        with self._lock:
            self._workers.pop(camera_id, None)
        with self._runtime_lock:
            self._latest_frames.pop(camera_id, None)
            self._camera_runtime.pop(camera_id, None)

    def _store_latest_frame(self, camera_id: str, frame) -> None:
        ok, encoded = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 75])
        if not ok:
            return
        with self._runtime_lock:
            self._latest_frames[camera_id] = encoded.tobytes()

    def _annotate_frame(self, frame, detections: list[dict], activity: str, person_count: int, tracks: dict[int, dict] | None = None):
        annotated = frame.copy()
        frame_h, frame_w = annotated.shape[:2]

        # Activity color scheme (BGR format)
        act_lower = str(activity).lower()
        if any(threat in act_lower for threat in ("chase", "intrusion", "attack", "aggressive", "theft", "unwanted")):
            color_bgr = (50, 50, 255)       # Neon Red
            threat_label = "THREAT / ANOMALY"
        elif act_lower in ("running", "loitering", "crowd", "erratic"):
            color_bgr = (0, 190, 255)       # Amber Cyan
            threat_label = "WARNING"
        else:
            color_bgr = (110, 220, 0)       # Emerald Green
            threat_label = "NORMAL"

        # Draw Motion Trajectory Dot Trails
        if tracks:
            for track_id, track in tracks.items():
                history = track.get("history", [])
                if len(history) > 1:
                    for i in range(1, len(history)):
                        pt1 = (int(history[i - 1][0]), int(history[i - 1][1]))
                        pt2 = (int(history[i][0]), int(history[i][1]))
                        alpha_radius = max(1, int(3 * (i / len(history))))
                        cv2.line(annotated, pt1, pt2, color_bgr, 1, cv2.LINE_AA)
                        cv2.circle(annotated, pt2, alpha_radius, color_bgr, -1)

        for det in detections:
            bbox = det.get("bbox")
            if not bbox or len(bbox) != 4:
                continue
            x1, y1, x2, y2 = [int(v) for v in bbox]
            confidence = float(det.get("confidence", 0.0))
            cls_name = str(det.get("class_name", "person")).capitalize()

            # Main bounding box
            cv2.rectangle(annotated, (x1, y1), (x2, y2), color_bgr, 2)

            # Viewfinder Corner Accents
            corner_len = min(18, max(6, (x2 - x1) // 5))
            # Top-Left corner
            cv2.line(annotated, (x1, y1), (x1 + corner_len, y1), color_bgr, 3)
            cv2.line(annotated, (x1, y1), (x1, y1 + corner_len), color_bgr, 3)
            # Top-Right corner
            cv2.line(annotated, (x2, y1), (x2 - corner_len, y1), color_bgr, 3)
            cv2.line(annotated, (x2, y1), (x2, y1 + corner_len), color_bgr, 3)
            # Bottom-Left corner
            cv2.line(annotated, (x1, y2), (x1 + corner_len, y2), color_bgr, 3)
            cv2.line(annotated, (x1, y2), (x1, y2 - corner_len), color_bgr, 3)
            # Bottom-Right corner
            cv2.line(annotated, (x2, y2), (x2 - corner_len, y2), color_bgr, 3)
            cv2.line(annotated, (x2, y2), (x2, y2 - corner_len), color_bgr, 3)

            # Label Text Pill
            plate_num = det.get("plate_number")
            if plate_num:
                label_text = f"{cls_name} [{plate_num}] {confidence * 100:.0f}%"
            else:
                label_text = f"{cls_name} {confidence * 100:.0f}% [{activity.upper()}]"
            (text_w, text_h), baseline = cv2.getTextSize(label_text, cv2.FONT_HERSHEY_SIMPLEX, 0.48, 1)

            badge_y1 = max(4, y1 - text_h - 10)
            badge_y2 = badge_y1 + text_h + 8
            badge_x1 = x1
            badge_x2 = x1 + text_w + 12

            # Label Background Pill
            cv2.rectangle(annotated, (badge_x1, badge_y1), (badge_x2, badge_y2), (15, 23, 42), -1)
            cv2.rectangle(annotated, (badge_x1, badge_y1), (badge_x2, badge_y2), color_bgr, 1)

            # Label Text
            cv2.putText(
                annotated,
                label_text,
                (badge_x1 + 6, badge_y2 - 5),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.48,
                (255, 255, 255),
                1,
                cv2.LINE_AA,
            )

            # Render License Plate (ANPR) Box & Badge
            plate_bbox = det.get("plate_bbox")
            if plate_num and plate_bbox and len(plate_bbox) == 4:
                px1, py1, px2, py2 = [int(v) for v in plate_bbox]
                cv2.rectangle(annotated, (px1, py1), (px2, py2), (255, 235, 0), 2)
                plate_text = f"PLATE: {plate_num}"
                (pt_w, pt_h), _ = cv2.getTextSize(plate_text, cv2.FONT_HERSHEY_SIMPLEX, 0.42, 1)
                cv2.rectangle(annotated, (px1, max(2, py1 - pt_h - 6)), (px1 + pt_w + 8, py1), (15, 23, 42), -1)
                cv2.rectangle(annotated, (px1, max(2, py1 - pt_h - 6)), (px1 + pt_w + 8, py1), (255, 235, 0), 1)
                cv2.putText(annotated, plate_text, (px1 + 4, py1 - 4), cv2.FONT_HERSHEY_SIMPLEX, 0.42, (255, 235, 0), 1, cv2.LINE_AA)

        # ── Top-Left HUD Status Bar ───────────────────────────────────────────
        hud_text = f"AI SENTINEL | People: {person_count} | Mode: {activity.upper()} | Status: {threat_label}"
        (hud_w, hud_h), _ = cv2.getTextSize(hud_text, cv2.FONT_HERSHEY_SIMPLEX, 0.52, 1)

        cv2.rectangle(annotated, (12, 12), (12 + hud_w + 24, 12 + hud_h + 16), (15, 23, 42), -1)
        cv2.rectangle(annotated, (12, 12), (12 + hud_w + 24, 12 + hud_h + 16), color_bgr, 1)

        # Status Indicator Dot
        cv2.circle(annotated, (26, 12 + (hud_h + 16) // 2), 5, color_bgr, -1)

        cv2.putText(
            annotated,
            hud_text,
            (40, 12 + hud_h + 5),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.52,
            (255, 255, 255),
            1,
            cv2.LINE_AA,
        )

        return annotated

    def _update_runtime(
        self,
        camera_id: str,
        person_count: int | None = None,
        activity: str | None = None,
        avg_speed: float | None = None,
        confidence: float | None = None,
        last_alert_type: str | None = None,
        anomaly_score: float | None = None,
    ) -> None:
        with self._runtime_lock:
            runtime = dict(self._camera_runtime.get(camera_id, {}))
            if person_count is not None:
                runtime["person_count"] = int(person_count)
            if activity is not None:
                runtime["activity"] = activity
            if avg_speed is not None:
                runtime["avg_speed_px_s"] = round(float(avg_speed), 2)
            if confidence is not None:
                runtime["confidence"] = round(float(confidence), 4)
            runtime["updated_at"] = time.time()
            if last_alert_type:
                runtime["last_alert_type"] = last_alert_type
                runtime["last_alert_at"] = time.time()
            if anomaly_score is not None:
                runtime["last_anomaly_score"] = round(float(anomaly_score), 4)
            self._camera_runtime[camera_id] = runtime

    def _create_and_emit_alert(
        self,
        tenant_id: str,
        api_key: str,
        camera_id: str,
        confidence: float,
        alert_type: str,
        risk_level: str,
        anomaly_score: float,
        activity: str | None = None,
        person_count: int | None = None,
        details: dict | None = None,
    ) -> dict:
        alert = create_alert(
            tenant_id=tenant_id,
            camera_id=camera_id,
            confidence=confidence,
            alert_type=alert_type,
            risk_level=risk_level,
            anomaly_score=anomaly_score,
            activity=activity,
            person_count=person_count,
            details=details,
        )
        if self._should_capture_evidence(risk_level):
            evidence_url = self._save_evidence_snapshot(camera_id=camera_id, alert_id=alert["id"])
            if evidence_url:
                merged_details = dict(alert.get("details") or {})
                merged_details["evidence_url"] = evidence_url
                alert["details"] = merged_details
                update_alert_details(tenant_id=tenant_id, alert_id=alert["id"], details=merged_details)
        self._update_runtime(
            camera_id=camera_id,
            person_count=person_count if person_count is not None else 0,
            activity=activity or "none",
            confidence=confidence,
            last_alert_type=alert_type,
            anomaly_score=anomaly_score,
        )
        self._emit_realtime_alert(api_key=api_key, alert=alert)
        recipients = get_tenant_email_recipients(tenant_id)
        self._notifier.send_email_alert(
            camera_id=camera_id,
            alert_type=alert_type,
            confidence=confidence,
            timestamp=alert["timestamp"],
            recipients=recipients,
        )
        return alert


    def _should_capture_evidence(self, risk_level: str) -> bool:
        if not self._settings.enable_evidence_snapshots:
            return False
        rank = {"low": 1, "moderate": 2, "high": 3}
        configured_min = self._settings.evidence_snapshot_min_risk
        min_rank = rank.get(configured_min, 3)
        return rank.get(risk_level, 1) >= min_rank

    def _save_evidence_snapshot(self, camera_id: str, alert_id: str) -> str | None:
        with self._runtime_lock:
            frame = self._latest_frames.get(camera_id)
        if frame is None:
            return None
        filename = f"{alert_id}.jpg"
        destination = self._evidence_dir / filename
        try:
            destination.write_bytes(frame)
        except Exception:
            return None
        return f"/evidence/{filename}"

    def _emit_realtime_alert(self, api_key: str, alert: dict) -> None:
        future = asyncio.run_coroutine_threadsafe(
            self._ws_manager.broadcast(api_key, alert),
            self._loop,
        )
        try:
            future.result(timeout=3)
        except Exception:
            pass
