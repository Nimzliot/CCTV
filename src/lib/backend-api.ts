export interface BackendBootstrapResponse {
  tenant_id: string;
  tenant_name: string;
  api_key: string;
}

export interface TenantDashboardResponse {
  tenant_id: string;
  tenant_name: string;
  total_cameras: number;
  running_cameras: number;
  total_alerts: number;
}

export type AlertType =
  | "person_detected"
  | "loitering"
  | "crowd_detected"
  | "activity_detected"
  | "restricted_zone_intrusion"
  | "theft_suspected"
  | "unwanted_behavior"
  | "chase_detected"
  | "aggressive_interaction"
  | "attack_suspected";

export interface BackendAlert {
  id: string;
  camera_id: string;
  type: AlertType;
  risk_level: "low" | "moderate" | "high";
  confidence: number;
  anomaly_score: number;
  activity?: string | null;
  person_count?: number | null;
  details?: Record<string, string | number | boolean | null>;
  timestamp: string;
}

export interface BackendCamera {
  id: string;
  tenant_id: string;
  name: string;
  source: string;
  status: "running" | "stopped" | "error" | string;
  last_error: string | null;
  created_at: string;
  updated_at: string;
  runtime?: {
    person_count?: number;
    activity?: string;
    avg_speed_px_s?: number;
    confidence?: number;
    last_alert_type?: string;
    last_alert_at?: number;
    last_anomaly_score?: number;
    updated_at?: number;
  } | null;
}

export interface Anomaly {
  id: string;
  timestamp: string;
  location?: string;
  description: string;
  severity: "low" | "medium" | "high" | string;
  alertType: AlertType;
  riskLevel: "low" | "moderate" | "high";
  anomalyScore: number;
  activity?: string;
  personCount?: number;
  cameraId: string;
  evidenceUrl?: string;
}

export interface CameraCreateInput {
  name: string;
  source?: string;
}

const API_KEY_STORAGE = "cctv_api_key";
const TENANT_NAME_STORAGE = "cctv_tenant_name";
const DEFAULT_TENANT_NAME = "Campus Sentinel Demo Tenant";

function getBackendBaseUrl() {
  return (process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000").replace(/\/$/, "");
}

export function buildEvidenceUrl(pathOrUrl: string): string {
  if (!pathOrUrl) {
    return "";
  }
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
    return pathOrUrl;
  }
  if (pathOrUrl.startsWith("/")) {
    return `${getBackendBaseUrl()}${pathOrUrl}`;
  }
  return `${getBackendBaseUrl()}/${pathOrUrl}`;
}

async function request<T>(path: string, options: RequestInit = {}, apiKey?: string): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Content-Type", "application/json");
  if (apiKey) {
    headers.set("x-api-key", apiKey);
  }

  let response: Response;
  try {
    response = await fetch(`${getBackendBaseUrl()}${path}`, {
      ...options,
      headers,
    });
  } catch (networkErr: any) {
    throw new Error(`Backend server offline or unreachable (${networkErr?.message || "Failed to fetch"})`);
  }

  const text = await response.text();
  const data = text ? JSON.parse(text) : {};

  if (!response.ok) {
    const message = (data && data.detail) || `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data as T;
}


export function getStoredApiKey(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return localStorage.getItem(API_KEY_STORAGE);
}

function setStoredTenantName(name: string) {
  if (typeof window !== "undefined") {
    localStorage.setItem(TENANT_NAME_STORAGE, name);
  }
}

export function getStoredTenantName(): string | null {
  if (typeof window === "undefined") {
    return null;
  }
  return localStorage.getItem(TENANT_NAME_STORAGE);
}

function setStoredApiKey(apiKey: string) {
  if (typeof window !== "undefined") {
    localStorage.setItem(API_KEY_STORAGE, apiKey);
  }
}

export function clearStoredTenantAuth() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(API_KEY_STORAGE);
    localStorage.removeItem(TENANT_NAME_STORAGE);
  }
}

export async function bootstrapTenant(name = DEFAULT_TENANT_NAME): Promise<BackendBootstrapResponse> {
  try {
    const payload = await request<BackendBootstrapResponse>("/api/admin/bootstrap", {
      method: "POST",
      body: JSON.stringify({ tenant_name: name }),
    });
    setStoredApiKey(payload.api_key);
    setStoredTenantName(payload.tenant_name);
    return payload;
  } catch (error) {
    console.warn("Backend connection offline, defaulting to demo-key credentials.");
    const fallback: BackendBootstrapResponse = {
      tenant_id: "demo-tenant",
      tenant_name: name,
      api_key: "demo-key",
    };
    setStoredApiKey(fallback.api_key);
    setStoredTenantName(fallback.tenant_name);
    return fallback;
  }
}

export async function ensureTenantApiKey(): Promise<string> {
  const existing = getStoredApiKey();
  if (existing) {
    return existing;
  }
  const created = await bootstrapTenant();
  return created.api_key;
}

function getAlertDescription(type: AlertType, confidence: number): string {
  const pct = `${(confidence * 100).toFixed(1)}%`;
  if (type === "loitering") {
    return `Anomaly: loitering behavior detected (${pct})`;
  }
  if (type === "crowd_detected") {
    return `Anomaly: crowd gathering detected (${pct})`;
  }
  if (type === "restricted_zone_intrusion") {
    return `Anomaly: restricted zone intrusion detected (${pct})`;
  }
  if (type === "activity_detected") {
    return `Behavior shift detected (${pct})`;
  }
  if (type === "theft_suspected") {
    return `Potential theft pattern detected (${pct})`;
  }
  if (type === "unwanted_behavior") {
    return `Unwanted behavior detected (${pct})`;
  }
  if (type === "chase_detected") {
    return `Possible chase pattern detected (${pct})`;
  }
  if (type === "aggressive_interaction") {
    return `Aggressive interaction pattern detected (${pct})`;
  }
  if (type === "attack_suspected") {
    return `Potential attack pattern detected (${pct})`;
  }
  return `Person detected (${pct})`;
}

export function mapAlertToAnomaly(alert: BackendAlert): Anomaly {
  const severity: Anomaly["severity"] =
    alert.risk_level === "high" ? "high" : alert.risk_level === "moderate" ? "medium" : "low";

  const activityLabel = alert.activity ? `, activity: ${alert.activity}` : "";
  const countLabel = alert.person_count ? `, people: ${alert.person_count}` : "";
  const scoreLabel = `, score: ${(alert.anomaly_score * 100).toFixed(1)}%`;
  const baseDescription = getAlertDescription(alert.type, alert.confidence);
  const riskLabel =
    alert.risk_level === "high"
      ? " [HIGH RISK]"
      : alert.risk_level === "moderate"
      ? " [MODERATE RISK]"
      : " [LOW RISK]";

  const evidenceRaw =
    typeof alert.details?.evidence_url === "string" ? alert.details.evidence_url : "";

  return {
    id: `alert-${alert.id}`,
    timestamp: alert.timestamp,
    description: `${baseDescription}${activityLabel}${countLabel}${scoreLabel}${riskLabel}`,
    location: `Camera ${alert.camera_id}`,
    severity,
    alertType: alert.type,
    riskLevel: alert.risk_level,
    anomalyScore: alert.anomaly_score,
    activity: alert.activity || undefined,
    personCount: alert.person_count || undefined,
    cameraId: alert.camera_id,
    evidenceUrl: evidenceRaw ? buildEvidenceUrl(evidenceRaw) : undefined,
  };
}

export async function fetchDashboard(apiKey: string): Promise<TenantDashboardResponse> {
  try {
    return await request<TenantDashboardResponse>("/api/tenant/dashboard", { method: "GET" }, apiKey);
  } catch (error) {
    console.warn("Backend server offline, using fallback dashboard stats.");
    return {
      tenant_id: "demo-tenant",
      tenant_name: getStoredTenantName() || DEFAULT_TENANT_NAME,
      total_cameras: 2,
      running_cameras: 0,
      total_alerts: 0,
    };
  }
}

export async function fetchAlerts(apiKey: string): Promise<BackendAlert[]> {
  try {
    return await request<BackendAlert[]>("/api/tenant/alerts", { method: "GET" }, apiKey);
  } catch (error) {
    console.warn("Backend server offline, returning empty alerts fallback.");
    return [];
  }
}

export async function fetchCameras(apiKey: string): Promise<BackendCamera[]> {
  try {
    return await request<BackendCamera[]>("/api/tenant/cameras", { method: "GET" }, apiKey);
  } catch (error) {
    console.warn("Backend server offline, returning demo fallback cameras.");
    return [
      {
        id: "cam-main-gate",
        tenant_id: "demo-tenant",
        name: "AI Detection Demo Stream",
        source: "demo.mp4",
        status: "stopped",
        last_error: null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
  }
}


export async function createCamera(apiKey: string, input: CameraCreateInput): Promise<BackendCamera> {
  return request<BackendCamera>(
    "/api/tenant/cameras",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    apiKey
  );
}

export async function uploadCameraVideo(apiKey: string, name: string, file: File): Promise<BackendCamera> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(
    `${getBackendBaseUrl()}/api/tenant/cameras/upload?name=${encodeURIComponent(name)}`,
    {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
      },
      body: formData,
    }
  );

  const text = await response.text();
  const data = text ? JSON.parse(text) : {};

  if (!response.ok) {
    const message = (data && data.detail) || `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data as BackendCamera;
}

export async function startCamera(apiKey: string, id: string): Promise<{ detail: string }> {
  return request<{ detail: string }>(`/api/tenant/cameras/${id}/start`, { method: "POST" }, apiKey);
}

export async function stopCamera(apiKey: string, id: string): Promise<{ detail: string }> {
  return request<{ detail: string }>(`/api/tenant/cameras/${id}/stop`, { method: "POST" }, apiKey);
}

export function buildAlertsWsUrl(apiKey: string): string {
  const base = getBackendBaseUrl();
  const wsBase = base.startsWith("https://") ? base.replace("https://", "wss://") : base.replace("http://", "ws://");
  return `${wsBase}/ws/alerts/${apiKey}`;
}

export function buildCameraStreamUrl(apiKey: string, cameraId: string): string {
  return `${getBackendBaseUrl()}/api/tenant/cameras/${cameraId}/stream?api_key=${encodeURIComponent(apiKey)}`;
}

export interface DetectedVehicle {
  id: string;
  tenant_id: string;
  camera_id: string;
  vehicle_type: string;
  plate_number: string;
  confidence: number;
  evidence_url?: string | null;
  details?: Record<string, any>;
  timestamp: string;
}

export interface EmailSettings {
  recipients: string[];
  smtp_user: string;
  email_enabled: boolean;
}

export async function fetchDetectedVehicles(apiKey: string): Promise<DetectedVehicle[]> {
  try {
    return await request<DetectedVehicle[]>("/api/tenant/vehicles", { method: "GET" }, apiKey);
  } catch (error) {
    console.warn("Backend offline or vehicles fetch error:", error);
    return [];
  }
}

export async function createDetectedVehicle(
  apiKey: string,
  input: { vehicle_type: string; plate_number: string; camera_id?: string; confidence?: number }
): Promise<DetectedVehicle> {
  return request<DetectedVehicle>(
    "/api/tenant/vehicles",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    apiKey
  );
}

export async function deleteDetectedVehicle(apiKey: string, vehicleId: string): Promise<{ detail: string }> {
  return request<{ detail: string }>(`/api/tenant/vehicles/${vehicleId}`, { method: "DELETE" }, apiKey);
}

export async function sendVehicleEmailNotice(apiKey: string, vehicleId: string): Promise<{ detail: string }> {
  return request<{ detail: string }>(`/api/tenant/vehicles/${vehicleId}/send-email`, { method: "POST" }, apiKey);
}

export async function fetchEmailSettings(apiKey: string): Promise<EmailSettings> {
  try {
    return await request<EmailSettings>("/api/tenant/email-settings", { method: "GET" }, apiKey);
  } catch (error) {
    console.warn("Backend offline or email settings fetch error:", error);
    return {
      recipients: ["admin@campus.edu", "security@campus.edu", "client@company.com"],
      smtp_user: "configured-in-env",
      email_enabled: true,
    };
  }
}


export async function updateEmailSettings(apiKey: string, recipients: string[]): Promise<EmailSettings> {
  return request<EmailSettings>(
    "/api/tenant/email-settings",
    {
      method: "POST",
      body: JSON.stringify({ recipients }),
    },
    apiKey
  );
}

export async function sendTestEmail(apiKey: string, recipients?: string[]): Promise<{ detail: string }> {
  return request<{ detail: string }>(
    "/api/tenant/send-test-email",
    {
      method: "POST",
      body: JSON.stringify({ recipients }),
    },
    apiKey
  );
}

