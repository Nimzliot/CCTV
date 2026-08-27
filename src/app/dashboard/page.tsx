"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { useAnomalyContext } from "@/context/anomaly-context";

import { AppSidebar } from "@/components/app-sidebar";
import { Header } from "@/components/header";
import { StatCard } from "@/components/dashboard/stat-card";
import { AnomalyTable } from "@/components/dashboard/anomaly-table";
import { AnomalyChart } from "@/components/dashboard/anomaly-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertTriangle,
  Camera,
  Download,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Siren,
  Car,
  Mail,
  Plus,
  Trash2,
  Truck,
  Bike,
  Bus,
} from "lucide-react";
import {
  BackendCamera,
  DetectedVehicle,
  buildCameraStreamUrl,
  fetchDashboard,
  fetchCameras,
  createCamera,
  startCamera,
  stopCamera,
  uploadCameraVideo,
  fetchDetectedVehicles,
  createDetectedVehicle,
  deleteDetectedVehicle,
  sendVehicleEmailNotice,
} from "@/lib/backend-api";
import { getCampusName } from "@/lib/supabase";

interface DashboardStats {
  total_cameras: number;
  running_cameras: number;
  total_alerts: number;
  total_vehicles?: number;
}

export default function DashboardPage() {
  const [isSidebarOpen, setSidebarOpen] = useState(false);
  const { anomalies, apiKey, tenantName, isInitializing, refreshAlerts } = useAnomalyContext();
  const { toast } = useToast();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [cameras, setCameras] = useState<BackendCamera[]>([]);
  const [vehicles, setVehicles] = useState<DetectedVehicle[]>([]);
  const [isBusy, setIsBusy] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Camera inputs
  const [cameraName, setCameraName] = useState("");
  const [cameraSource, setCameraSource] = useState("");
  const [uploadCameraName, setUploadCameraName] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [campusName, setCampusName] = useState("");

  // Demo Plate Entry Inputs
  const [showAddPlateModal, setShowAddPlateModal] = useState(false);
  const [newPlateText, setNewPlateText] = useState("");
  const [newPlateType, setNewPlateType] = useState("car");
  const [newPlateCamera, setNewPlateCamera] = useState("cam-main-gate");

  const highSeverityCount = useMemo(
    () => anomalies.filter((a) => a.severity.toLowerCase() === "high").length,
    [anomalies]
  );

  const analytics = useMemo(() => {
    const riskCounts = { low: 0, moderate: 0, high: 0 };
    const activityCounts: Record<string, number> = {};
    const cameraCounts: Record<string, number> = {};
    const typeCounts: Record<string, number> = {};
    let scoreTotal = 0;

    for (const anomaly of anomalies) {
      if (anomaly.riskLevel === "high") riskCounts.high += 1;
      else if (anomaly.riskLevel === "moderate") riskCounts.moderate += 1;
      else riskCounts.low += 1;

      const activity = anomaly.activity || "unknown";
      activityCounts[activity] = (activityCounts[activity] || 0) + 1;
      cameraCounts[anomaly.cameraId] = (cameraCounts[anomaly.cameraId] || 0) + 1;
      typeCounts[anomaly.alertType] = (typeCounts[anomaly.alertType] || 0) + 1;
      scoreTotal += anomaly.anomalyScore;
    }

    const topActivity = Object.entries(activityCounts).sort((a, b) => b[1] - a[1])[0];
    const topCamera = Object.entries(cameraCounts).sort((a, b) => b[1] - a[1])[0];
    const topType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0];
    const avgScore = anomalies.length ? (scoreTotal / anomalies.length) * 100 : 0;
    const activityRows = Object.entries(activityCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return {
      riskCounts,
      topActivity: topActivity ? `${topActivity[0]} (${topActivity[1]})` : "N/A",
      topCamera: topCamera ? `${topCamera[0].slice(0, 8)}... (${topCamera[1]})` : "N/A",
      topType: topType ? `${topType[0]} (${topType[1]})` : "N/A",
      avgScore: avgScore.toFixed(1),
      activityRows,
    };
  }, [anomalies]);

  const attackRiskScore = useMemo(() => {
    if (anomalies.length === 0) {
      return 0;
    }
    const recent = anomalies.slice(0, 30);
    let weighted = 0;
    for (const item of recent) {
      const typeWeight =
        item.alertType === "attack_suspected"
          ? 1.0
          : item.alertType === "aggressive_interaction"
          ? 0.9
          : item.alertType === "chase_detected"
          ? 0.75
          : item.alertType === "unwanted_behavior"
          ? 0.65
          : item.alertType === "theft_suspected"
          ? 0.6
          : 0.35;
      const severityWeight =
        item.riskLevel === "high" ? 1.0 : item.riskLevel === "moderate" ? 0.7 : 0.4;
      weighted += item.anomalyScore * typeWeight * severityWeight;
    }
    const normalized = Math.min(1, weighted / Math.max(recent.length * 0.7, 1));
    return Math.round(normalized * 100);
  }, [anomalies]);

  const timelineRows = useMemo(
    () =>
      anomalies
        .slice(0, 10)
        .map((item) => ({
          id: item.id,
          time: new Date(item.timestamp).toLocaleTimeString(),
          camera: item.location || item.cameraId,
          type: item.alertType,
          risk: item.riskLevel,
          score: Math.round(item.anomalyScore * 100),
          desc: item.description,
        })),
    [anomalies]
  );

  const evidenceRows = useMemo(
    () =>
      anomalies
        .filter((item) => item.riskLevel === "high" && item.evidenceUrl)
        .slice(0, 6),
    [anomalies]
  );

  const loadTenantData = useCallback(async (silent = false) => {
    if (!apiKey) {
      return;
    }

    if (!silent) {
      setIsBusy(true);
    }
    try {
      const [dashboard, cameraRows, vehicleRows] = await Promise.all([
        fetchDashboard(apiKey).catch(() => ({ total_cameras: 0, running_cameras: 0, total_alerts: 0, total_vehicles: 0 })),
        fetchCameras(apiKey).catch(() => []),
        fetchDetectedVehicles(apiKey).catch(() => []),
      ]);

      setStats({
        total_cameras: dashboard.total_cameras,
        running_cameras: dashboard.running_cameras,
        total_alerts: dashboard.total_alerts,
        total_vehicles: dashboard.total_vehicles || vehicleRows.length,
      });
      setCameras(cameraRows);
      setVehicles(vehicleRows);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to load tenant data";
      if (!silent) {
        toast({ title: "Load notice", description: message });
      }
    } finally {
      if (!silent) {
        setIsBusy(false);
      }
    }
  }, [apiKey, toast]);

  useEffect(() => {
    setCampusName(getCampusName());
  }, []);

  useEffect(() => {
    void loadTenantData();
  }, [loadTenantData]);

  useEffect(() => {
    if (!apiKey) {
      return;
    }
    const timer = setInterval(() => {
      void loadTenantData(true);
    }, 4000);
    return () => clearInterval(timer);
  }, [apiKey, loadTenantData]);

  const onCreateCamera = async (event: FormEvent) => {
    event.preventDefault();
    if (!apiKey) return;
    if (!cameraName.trim()) {
      toast({ title: "Validation error", description: "Camera name is required.", variant: "destructive" });
      return;
    }

    setIsBusy(true);
    try {
      await createCamera(apiKey, {
        name: cameraName.trim(),
        source: cameraSource.trim() || undefined,
      });
      setCameraName("");
      setCameraSource("");
      await loadTenantData();
      toast({ title: "Camera added", description: "Camera was added successfully." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to create camera";
      toast({ title: "Create failed", description: message, variant: "destructive" });
    } finally {
      setIsBusy(false);
    }
  };

  const onStartDemo = async () => {
    if (!apiKey) return;

    setIsBusy(true);
    try {
      const camera = await createCamera(apiKey, {
        name: `Demo Camera ${new Date().toLocaleTimeString()}`,
      });
      await startCamera(apiKey, camera.id);
      await Promise.all([loadTenantData(), refreshAlerts()]);
      toast({
        title: "Demo started",
        description: "Demo camera is running. Vehicle detection & behavioral alerts active.",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to start demo camera";
      toast({ title: "Demo failed", description: message, variant: "destructive" });
    } finally {
      setIsBusy(false);
    }
  };

  const onToggleCamera = async (camera: BackendCamera) => {
    if (!apiKey) return;

    setIsBusy(true);
    try {
      if (camera.status === "running") {
        await stopCamera(apiKey, camera.id);
        toast({ title: "Camera stopped", description: `${camera.name} stopped.` });
      } else {
        await startCamera(apiKey, camera.id);
        toast({ title: "Camera started", description: `${camera.name} started.` });
      }
      await Promise.all([loadTenantData(), refreshAlerts()]);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to update camera";
      toast({ title: "Camera action failed", description: message, variant: "destructive" });
    } finally {
      setIsBusy(false);
    }
  };

  const onUploadCameraVideo = async (event: FormEvent) => {
    event.preventDefault();
    if (!apiKey) return;
    if (!uploadCameraName.trim()) {
      toast({ title: "Validation error", description: "Upload camera name is required.", variant: "destructive" });
      return;
    }
    if (!uploadFile) {
      toast({ title: "Validation error", description: "Please select a video file to upload.", variant: "destructive" });
      return;
    }

    setIsBusy(true);
    try {
      await uploadCameraVideo(apiKey, uploadCameraName.trim(), uploadFile);
      setUploadCameraName("");
      setUploadFile(null);
      await loadTenantData();
      toast({ title: "Video uploaded", description: "Camera was created from uploaded video." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to upload video";
      toast({ title: "Upload failed", description: message, variant: "destructive" });
    } finally {
      setIsBusy(false);
    }
  };

  // Vehicle Actions
  const handleSendVehicleEmail = async (v: DetectedVehicle) => {
    if (!apiKey) return;
    setActionLoadingId(v.id);
    try {
      const res = await sendVehicleEmailNotice(apiKey, v.id);
      toast({
        title: "Email Notice Sent!",
        description: `${res.detail || "Email dispatched"} for plate ${v.plate_number}.`,
      });
    } catch (err: any) {
      toast({
        title: "Email Dispatch Failed",
        description: err?.message || "Could not send email.",
        variant: "destructive",
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDeleteVehicle = async (id: string) => {
    if (!apiKey) return;
    setActionLoadingId(id);
    try {
      await deleteDetectedVehicle(apiKey, id);
      setVehicles((prev) => prev.filter((item) => item.id !== id));
      toast({ title: "Vehicle Record Removed", description: "Entry deleted successfully." });
    } catch (err: any) {
      toast({ title: "Delete Failed", description: err?.message || "Could not delete entry.", variant: "destructive" });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleAddDemoPlate = async (e: FormEvent) => {
    e.preventDefault();
    if (!apiKey || !newPlateText.trim()) return;

    try {
      const created = await createDetectedVehicle(apiKey, {
        vehicle_type: newPlateType,
        plate_number: newPlateText.trim().toUpperCase(),
        camera_id: newPlateCamera || "cam-main-gate",
        confidence: 0.95,
      });

      setVehicles((prev) => [created, ...prev]);
      setShowAddPlateModal(false);
      setNewPlateText("");
      toast({
        title: "Vehicle Plate Logged!",
        description: `License plate ${created.plate_number} saved & email sent to client receivers.`,
      });
    } catch (err: any) {
      toast({ title: "Save Failed", description: err?.message || "Could not save plate.", variant: "destructive" });
    }
  };

  const getVehicleIcon = (type: string) => {
    const t = type.toLowerCase();
    if (t === "truck") return <Truck className="h-4 w-4 text-amber-400" />;
    if (t === "bus") return <Bus className="h-4 w-4 text-purple-400" />;
    if (t === "motorcycle" || t === "bicycle") return <Bike className="h-4 w-4 text-cyan-400" />;
    return <Car className="h-4 w-4 text-blue-400" />;
  };

  const onExportCsv = () => {
    const rows = [
      ["timestamp", "camera_id", "location", "alert_type", "risk_level", "anomaly_score", "description"],
      ...anomalies.map((item) => [
        item.timestamp,
        item.cameraId,
        item.location || "",
        item.alertType,
        item.riskLevel,
        item.anomalyScore.toFixed(4),
        `"${item.description.replace(/"/g, '""')}"`,
      ]),
    ];
    const csv = rows.map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `campus_alerts_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="page-shell soft-grid flex min-h-screen w-full bg-muted/40">
      <AppSidebar isSidebarOpen={isSidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex flex-1 flex-col">
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto p-4 md:p-8 surface-enter space-y-6">
          {/* Header Banner */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold font-headline">{tenantName || "Campus Sentinel AI Dashboard"}</h1>
              {campusName && <p className="text-sm font-medium text-primary">Campus: {campusName}</p>}
              <p className="text-sm text-muted-foreground">Realtime CCTV Status, Behavioral Anomaly Detection & Vehicle ANPR</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={onExportCsv} disabled={isInitializing || anomalies.length === 0}>
                <Download className="mr-2 h-4 w-4" />
                Export CSV
              </Button>
              <Button variant="secondary" onClick={() => { void onStartDemo(); }} disabled={isBusy || isInitializing}>
                <PlayCircle className="mr-2 h-4 w-4" />
                Start Demo
              </Button>
              <Button variant="outline" onClick={() => { void Promise.all([loadTenantData(), refreshAlerts()]); }} disabled={isBusy || isInitializing}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Refresh
              </Button>
            </div>
          </div>

          {/* Main Stat Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Alerts"
              value={(stats?.total_alerts ?? anomalies.length).toString()}
              description="All AI alerts for this tenant."
              Icon={AlertTriangle}
            />
            <StatCard
              title="Detected Vehicles"
              value={(stats?.total_vehicles ?? vehicles.length).toString()}
              description="Logged vehicle & license plates."
              Icon={Car}
            />
            <StatCard
              title="High-Severity Alerts"
              value={highSeverityCount.toString()}
              description="High risk anomalies."
              Icon={AlertTriangle}
            />
            <StatCard
              title="Running Cameras"
              value={`${stats?.running_cameras ?? 0}/${stats?.total_cameras ?? 0}`}
              description="Currently processing video feeds."
              Icon={ShieldCheck}
            />
          </div>

          {/* Advanced Analytics Stat Cards */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
            <StatCard
              title="Average Anomaly Score"
              value={`${analytics.avgScore}%`}
              description="Mean score across recent anomalies."
              Icon={AlertTriangle}
            />
            <StatCard
              title="Top Activity"
              value={analytics.topActivity}
              description="Most frequent detected behavior."
              Icon={Camera}
            />
            <StatCard
              title="Top Alert Type"
              value={analytics.topType}
              description="Most frequent anomaly category."
              Icon={AlertTriangle}
            />
            <StatCard
              title="Most Active Camera"
              value={analytics.topCamera}
              description="Highest alert volume camera."
              Icon={Camera}
            />
            <StatCard
              title="Attack Risk Score"
              value={`${attackRiskScore}%`}
              description="Composite risk from recent aggression/chase/attack patterns."
              Icon={Siren}
            />
          </div>

          {/* ── Vehicle & License Plate Recognition Section (Integrated) ── */}
          <Card className="panel-hero border-primary/20">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <CardTitle className="font-headline text-lg flex items-center gap-2">
                  <Car className="h-5 w-5 text-primary" />
                  Real-Time Vehicle & License Plate Recognition (ANPR)
                </CardTitle>
                <CardDescription>
                  Automatic live YOLOv8 vehicle detection & license plate OCR. Real-time camera detections automatically trigger email notifications to all configured client receivers.
                </CardDescription>
              </div>
              <Button size="sm" onClick={() => setShowAddPlateModal(true)} variant="outline" className="gap-1.5 shrink-0 border-primary/30">
                <Plus className="h-4 w-4" />
                Manual Test Plate Log
              </Button>
            </CardHeader>
            <CardContent>
              {vehicles.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground space-y-2">
                  <Car className="h-8 w-8 mx-auto text-muted-foreground/40" />
                  <p className="text-sm font-medium">No live vehicle detections logged yet.</p>
                  <p className="text-xs text-muted-foreground">
                    Start a live camera stream under &quot;Cameras&quot; below to begin automated vehicle & license plate detection.
                  </p>
                </div>

              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>License Plate</TableHead>
                        <TableHead>Vehicle Type</TableHead>
                        <TableHead>Camera Source</TableHead>
                        <TableHead>Confidence</TableHead>
                        <TableHead>Detected Time</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {vehicles.map((v) => (
                        <TableRow key={v.id}>
                          <TableCell className="font-mono font-bold">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-amber-400/10 border border-amber-400/30 text-amber-300 text-xs tracking-wider">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                              {v.plate_number}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1.5 capitalize font-medium text-xs">
                              {getVehicleIcon(v.vehicle_type)}
                              {v.vehicle_type}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">{v.camera_id}</TableCell>
                          <TableCell>
                            <Badge variant="secondary" className="text-[11px] bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
                              {(v.confidence * 100).toFixed(1)}%
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {new Date(v.timestamp).toLocaleTimeString()}
                          </TableCell>
                          <TableCell className="text-right space-x-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleSendVehicleEmail(v)}
                              disabled={actionLoadingId === v.id}
                              className="text-xs h-7 px-2 border-blue-500/30 hover:bg-blue-500/10 hover:text-blue-400 gap-1"
                            >
                              <Mail className="h-3 w-3 text-blue-400" />
                              Send Mail to Clients
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteVehicle(v.id)}
                              disabled={actionLoadingId === v.id}
                              className="h-7 w-7 p-0 text-red-400 hover:bg-red-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Risk Distribution & Activity Breakdown */}
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="font-headline">Risk Distribution</CardTitle>
                <CardDescription>Low/Moderate/High risk split from recent alerts.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {(["low", "moderate", "high"] as const).map((risk) => {
                  const value = analytics.riskCounts[risk];
                  const total = Math.max(anomalies.length, 1);
                  const pct = (value / total) * 100;
                  return (
                    <div key={risk} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="capitalize">{risk}</span>
                        <span>{value}</span>
                      </div>
                      <div className="h-2 rounded bg-muted">
                        <div
                          className="h-2 rounded bg-primary"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="font-headline">Activity Breakdown</CardTitle>
                <CardDescription>Top behaviors detected in current session.</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Activity</TableHead>
                      <TableHead className="text-right">Count</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {analytics.activityRows.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={2} className="h-20 text-center text-muted-foreground">
                          No activity data yet.
                        </TableCell>
                      </TableRow>
                    )}
                    {analytics.activityRows.map(([activity, count]) => (
                      <TableRow key={activity}>
                        <TableCell className="capitalize">{activity}</TableCell>
                        <TableCell className="text-right">{count}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          {/* Add Camera Card */}
          <Card>
            <CardHeader>
              <CardTitle className="font-headline">Add Camera</CardTitle>
              <CardDescription>Add RTSP URL, local video path, or webcam source like webcam:0. Leave source blank to use backend demo.mp4 fallback.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="grid gap-3 md:grid-cols-3" onSubmit={onCreateCamera}>
                <Input
                  placeholder="Camera name"
                  value={cameraName}
                  onChange={(e) => setCameraName(e.target.value)}
                  disabled={isBusy || isInitializing}
                />
                <Input
                  placeholder="Source (rtsp://..., demo.mp4, or webcam:0)"
                  value={cameraSource}
                  onChange={(e) => setCameraSource(e.target.value)}
                  disabled={isBusy || isInitializing}
                />
                <Button type="submit" disabled={isBusy || isInitializing}>Add Camera</Button>
              </form>
            </CardContent>
          </Card>

          {/* Threat Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="font-headline">Threat Timeline</CardTitle>
              <CardDescription>Recent incident sequence for rapid situational review.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Camera</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Risk</TableHead>
                    <TableHead className="text-right">Score</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {timelineRows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        No incidents yet.
                      </TableCell>
                    </TableRow>
                  )}
                  {timelineRows.map((row) => (
                    <TableRow key={row.id} title={row.desc}>
                      <TableCell className="font-medium">{row.time}</TableCell>
                      <TableCell>{row.camera}</TableCell>
                      <TableCell className="capitalize">{row.type.replace(/_/g, " ")}</TableCell>
                      <TableCell className="uppercase">{row.risk}</TableCell>
                      <TableCell className="text-right">{row.score}%</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Evidence Snapshots */}
          <Card>
            <CardHeader>
              <CardTitle className="font-headline">High-Risk Evidence Snapshots</CardTitle>
              <CardDescription>Auto-captured frames for high-risk incidents.</CardDescription>
            </CardHeader>
            <CardContent>
              {evidenceRows.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No evidence snapshots yet. Enable evidence flag and trigger a high-risk alert.
                </p>
              )}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {evidenceRows.map((item) => (
                  <a
                    key={`evidence-${item.id}`}
                    href={item.evidenceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="overflow-hidden rounded-lg border border-border/60 bg-background/45 transition hover:border-primary/50"
                  >
                    <img
                      src={item.evidenceUrl}
                      alt={`Evidence ${item.id}`}
                      className="aspect-video w-full object-cover"
                    />
                    <div className="space-y-1 px-3 py-2 text-xs">
                      <p className="font-medium">{new Date(item.timestamp).toLocaleString()}</p>
                      <p className="capitalize text-muted-foreground">{item.alertType.replace(/_/g, " ")}</p>
                      <p className="uppercase text-destructive">{item.riskLevel} risk</p>
                    </div>
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Upload Video Camera */}
          <Card>
            <CardHeader>
              <CardTitle className="font-headline">Upload Video Camera</CardTitle>
              <CardDescription>Upload a local video file and use it as a CCTV source for live demo.</CardDescription>
            </CardHeader>
            <CardContent>
              <form className="grid gap-3 md:grid-cols-3" onSubmit={onUploadCameraVideo}>
                <Input
                  placeholder="Camera name"
                  value={uploadCameraName}
                  onChange={(e) => setUploadCameraName(e.target.value)}
                  disabled={isBusy || isInitializing}
                />
                <Input
                  type="file"
                  accept=".mp4,.avi,.mov,.mkv,.webm"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  disabled={isBusy || isInitializing}
                />
                <Button type="submit" disabled={isBusy || isInitializing}>Upload & Add Camera</Button>
              </form>
            </CardContent>
          </Card>

          {/* Cameras Table */}
          <Card>
            <CardHeader>
              <CardTitle className="font-headline">Cameras</CardTitle>
              <CardDescription>Start/stop streams and inspect errors for broken sources.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last Error</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cameras.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                        No cameras configured.
                      </TableCell>
                    </TableRow>
                  )}
                  {cameras.map((camera) => (
                    <TableRow key={camera.id}>
                      <TableCell className="font-medium">{camera.name}</TableCell>
                      <TableCell>{camera.source || "demo.mp4 fallback"}</TableCell>
                      <TableCell className="capitalize">{camera.status}</TableCell>
                      <TableCell>{camera.last_error || "-"}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant={camera.status === "running" ? "destructive" : "default"}
                          onClick={() => { void onToggleCamera(camera); }}
                          disabled={isBusy || isInitializing}
                        >
                          <Camera className="mr-2 h-4 w-4" />
                          {camera.status === "running" ? "Stop" : "Start"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Live Camera Feeds */}
          <Card>
            <CardHeader>
              <CardTitle className="font-headline">Live Camera Feeds</CardTitle>
              <CardDescription>Realtime CCTV footage with live AI analysis for each running camera.</CardDescription>
            </CardHeader>
            <CardContent>
              {cameras.length === 0 && (
                <p className="text-sm text-muted-foreground">No cameras configured yet.</p>
              )}
              <div className="grid gap-4 md:grid-cols-2">
                {cameras.map((camera) => {
                  const runtime = camera.runtime || {};
                  const isRunning = camera.status === "running";
                  return (
                    <div key={`live-${camera.id}`} className="overflow-hidden rounded-lg border border-border/60 bg-background/45">
                      <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
                        <div>
                          <p className="font-medium">{camera.name}</p>
                          <p className="text-xs text-muted-foreground capitalize">{camera.status}</p>
                        </div>
                        <p className="text-xs text-muted-foreground">{camera.id.slice(0, 8)}...</p>
                      </div>
                      <div className="aspect-video w-full bg-muted/40">
                        {isRunning ? (
                          <img
                            className="h-full w-full object-cover"
                            src={buildCameraStreamUrl(apiKey || "", camera.id)}
                            alt={`${camera.name} live stream`}
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                            Start camera to view live feed
                          </div>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-2 px-3 py-3 text-xs sm:grid-cols-3">
                        <div className="rounded border border-border/60 px-2 py-1">People: {runtime.person_count ?? 0}</div>
                        <div className="rounded border border-border/60 px-2 py-1 capitalize">Activity: {runtime.activity || "none"}</div>
                        <div className="rounded border border-border/60 px-2 py-1">Speed: {runtime.avg_speed_px_s ?? 0}</div>
                        <div className="rounded border border-border/60 px-2 py-1">Confidence: {runtime.confidence ? `${(runtime.confidence * 100).toFixed(1)}%` : "0.0%"}</div>
                        <div className="rounded border border-border/60 px-2 py-1 capitalize">Last Alert: {runtime.last_alert_type || "-"}</div>
                        <div className="rounded border border-border/60 px-2 py-1">Score: {runtime.last_anomaly_score ? `${(runtime.last_anomaly_score * 100).toFixed(1)}%` : "-"}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-8">
            <AnomalyTable anomalies={anomalies} />
            <AnomalyChart anomalies={anomalies} />
          </div>
        </main>
      </div>

      {/* Demo Plate Modal */}
      {showAddPlateModal && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <Card className="w-full max-w-md panel-hero shadow-2xl border-primary/30">
            <CardHeader>
              <CardTitle className="font-headline text-lg flex items-center gap-2">
                <Car className="h-5 w-5 text-primary" />
                Add Demo License Plate Log
              </CardTitle>
              <CardDescription>
                Simulate a detected vehicle & license plate to test auto-saving and instant Gmail notification dispatches.
              </CardDescription>
            </CardHeader>
            <form onSubmit={handleAddDemoPlate}>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="plate-text">License / Number Plate Text</Label>
                  <Input
                    id="plate-text"
                    value={newPlateText}
                    onChange={(e) => setNewPlateText(e.target.value)}
                    placeholder="e.g. DL-01-AB-1234 or MH-12-XY-9999"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="plate-type">Vehicle Type</Label>
                  <select
                    id="plate-type"
                    value={newPlateType}
                    onChange={(e) => setNewPlateType(e.target.value)}
                    className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="car">Car</option>
                    <option value="motorcycle">Motorcycle</option>
                    <option value="truck">Truck</option>
                    <option value="bus">Bus</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="plate-camera">Camera Source ID</Label>
                  <Input
                    id="plate-camera"
                    value={newPlateCamera}
                    onChange={(e) => setNewPlateCamera(e.target.value)}
                    placeholder="cam-main-gate"
                  />
                </div>
              </CardContent>

              <div className="p-6 pt-0 flex items-center justify-end gap-3">
                <Button variant="outline" type="button" onClick={() => setShowAddPlateModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="glow-pill">
                  Save & Dispatch Email
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
