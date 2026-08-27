# AI CCTV SaaS Backend (In-Memory)

## Tech
- Python 3.10+
- FastAPI
- Uvicorn
- OpenCV
- Ultralytics YOLOv8n (CPU)
- WebSockets
- CORS
- Multi-tenant via API key
- In-memory dictionaries only (`tenants`, `cameras`, `alerts`)
- Detailed behavior alerts: `person_detected`, `activity_detected`, `loitering`, `crowd_detected`, `restricted_zone_intrusion`
- Optional SMS notifications via Twilio (for anomaly alerts)

## Folder Structure
```text
backend/
  __init__.py
  requirements.txt
  start.ps1
  app/
    __init__.py
    auth.py
    camera_worker.py
    config.py
    ml.py
    schemas.py
    storage.py
    websocket_manager.py
    routes/
      __init__.py
      admin.py
      tenant.py
      ws.py
```

## Install
From project root:
```bash
pip install -r requirements.txt
```

or backend-only:
```bash
pip install -r backend/requirements.txt
```

## Run
From project root (required by your spec):
```bash
uvicorn backend.app:app --reload
```

Optional env setup:
```bash
cp backend/.env.example backend/.env
```

PowerShell helper:
```powershell
cd backend
./start.ps1
```

## Demo with `demo.mp4`
1. Put `demo.mp4` in project root (or set env `DEFAULT_DEMO_SOURCE` to full path).
2. Create camera with `source` omitted or empty.
3. Start camera.
4. YOLO runs every 3rd frame and emits person + anomaly behavior alerts.
5. Behavior labels include `standing`, `walking`, and `running` (derived from movement speed).

## Free Local Notifications (Default)
Set in `backend/.env`:
```env
NOTIFICATION_MODE=local
LOCAL_NOTIFICATION_LOG=backend/local_notifications.log
```
Anomaly alerts are printed in backend console and written to `backend/local_notifications.log`.

## Twilio SMS Notifications (Optional)
Set these vars in `backend/.env`:
```env
NOTIFICATION_MODE=twilio
SMS_ENABLED=true
TWILIO_ACCOUNT_SID=ACxxxxxxxx
TWILIO_AUTH_TOKEN=xxxxxxxx
TWILIO_FROM_NUMBER=+1xxxxxxxxxx
ALERT_SMS_TO_NUMBER=+1your_number
```
SMS is sent when `loitering` or `crowd_detected` alerts fire.

## API Usage
### 1) Bootstrap tenant
```bash
curl -X POST "http://localhost:8000/api/admin/bootstrap" \
  -H "Content-Type: application/json" \
  -d '{"tenant_name":"Acme Security"}'
```

### 2) List cameras
```bash
curl "http://localhost:8000/api/tenant/cameras" -H "x-api-key: <API_KEY>"
```

### 3) Add RTSP camera
```bash
curl -X POST "http://localhost:8000/api/tenant/cameras" \
  -H "x-api-key: <API_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Gate Cam","source":"rtsp://user:pass@ip:554/stream"}'
```

### 4) Add demo camera (fallback)
```bash
curl -X POST "http://localhost:8000/api/tenant/cameras" \
  -H "x-api-key: <API_KEY>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Demo Cam"}'
```

### 5) Start camera
```bash
curl -X POST "http://localhost:8000/api/tenant/cameras/<CAMERA_ID>/start" \
  -H "x-api-key: <API_KEY>"
```

### 6) Stop camera
```bash
curl -X POST "http://localhost:8000/api/tenant/cameras/<CAMERA_ID>/stop" \
  -H "x-api-key: <API_KEY>"
```

## WebSocket Test
Use `wscat`:
```bash
npm i -g wscat
wscat -c "ws://localhost:8000/ws/alerts/<API_KEY>"
```

When a person is detected, payload format:
```json
{
  "id": "...",
  "camera_id": "...",
  "type": "person_detected",
  "confidence": 0.83,
  "timestamp": "2026-02-17T12:34:56.123456+00:00"
}
```
Model and noise controls:
```env
YOLO_MODEL_NAME=yolov8m.pt
INCLUDE_PERSON_DETECTED_ALERTS=false
```
