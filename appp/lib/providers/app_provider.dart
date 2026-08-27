import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/alert.dart';
import '../models/camera.dart';
import '../models/dashboard_stats.dart';
import '../services/api_service.dart';
import '../services/websocket_service.dart';

class AppProvider extends ChangeNotifier {
  late ApiService apiService;
  final AlertWebSocketService _wsService = AlertWebSocketService();
  StreamSubscription<AlertModel>? _alertSubscription;
  Timer? _pollingTimer;

  String _baseUrl = 'http://localhost:8000';
  String? _apiKey;
  String _tenantName = 'Campus Sentinel Demo Campus';
  bool _isDemoMode = false;
  bool _isLoading = true;
  bool _isConnectedToBackend = false;
  String? _errorMessage;

  DashboardStatsModel? _dashboardStats;
  List<CameraModel> _cameras = [];
  List<AlertModel> _alerts = [];

  // ── Getters ─────────────────────────────────────────────────────────────────
  String get baseUrl => _baseUrl;
  String? get apiKey => _apiKey;
  String get tenantName => _tenantName;
  bool get isDemoMode => _isDemoMode;
  bool get isLoading => _isLoading;
  bool get isConnectedToBackend => _isConnectedToBackend;
  String? get errorMessage => _errorMessage;

  DashboardStatsModel? get dashboardStats => _dashboardStats;
  List<CameraModel> get cameras => _cameras;
  List<AlertModel> get alerts => _alerts;

  int get highRiskAlertsCount =>
      _alerts.where((a) => a.riskLevel == RiskLevel.high).length;
  int get activeCamerasCount =>
      _cameras.where((c) => c.isRunning).length;

  /// Whether we have a valid API key (live or demo).
  bool get hasSession => _apiKey != null && _apiKey!.isNotEmpty;

  AppProvider() {
    apiService = ApiService(baseUrl: _baseUrl);
    _init();
  }

  // ── Init ─────────────────────────────────────────────────────────────────────
  Future<void> _init() async {
    _isLoading = true;
    notifyListeners();

    try {
      final prefs = await SharedPreferences.getInstance();
      _baseUrl = prefs.getString('cctv_backend_url') ?? 'http://localhost:8000';
      apiService = ApiService(baseUrl: _baseUrl);
      _apiKey = prefs.getString('cctv_api_key');
      _tenantName = prefs.getString('cctv_tenant_name') ?? 'Campus Sentinel Demo Campus';
      _isDemoMode = prefs.getBool('cctv_demo_mode') ?? false;

      if (_isDemoMode) {
        _populateMockData();
      } else if (_apiKey == null || _apiKey!.isEmpty) {
        final latency = await pingBackend();
        if (latency >= 0) {
          try {
            final tenant = await apiService.bootstrapTenant(tenantName: _tenantName);
            _apiKey = tenant['api_key'] as String?;
            _tenantName = tenant['name'] as String? ?? _tenantName;
            final prefs = await SharedPreferences.getInstance();
            await prefs.setString('cctv_api_key', _apiKey!);
            await prefs.setString('cctv_tenant_name', _tenantName);
            await refreshAllData();
            _startAutoPolling();
          } catch (_) {
            _populateMockData();
          }
        } else {
          _populateMockData();
        }
      } else {
        await refreshAllData();
        _startAutoPolling();
      }
    } catch (e) {
      _errorMessage = 'Init warning: ${e.toString()}';
      _populateMockData();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  // ── Backend ping ──────────────────────────────────────────────────────────────
  /// Returns latency in ms, or -1 if offline.
  Future<int> pingBackend() async {
    final latency = await apiService.pingBackend();
    _isConnectedToBackend = latency >= 0;
    notifyListeners();
    return latency;
  }

  // ── URL & mode setters ────────────────────────────────────────────────────────
  Future<void> setBackendUrl(String url) async {
    _baseUrl = url.trim();
    apiService = ApiService(baseUrl: _baseUrl);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('cctv_backend_url', _baseUrl);
    notifyListeners();
    await refreshAllData();
  }

  Future<void> setDemoMode(bool enable) async {
    _isDemoMode = enable;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool('cctv_demo_mode', enable);
    if (enable) {
      _isConnectedToBackend = false;
      _stopAutoPolling();
      _wsService.disconnect();
      _populateMockData();
    } else {
      await refreshAllData();
      _startAutoPolling();
    }
    notifyListeners();
  }

  // ── Bootstrap / login ─────────────────────────────────────────────────────────
  Future<void> bootstrap({String? campusName}) async {
    try {
      _errorMessage = null;
      final name = campusName ?? _tenantName;
      final response = await apiService.bootstrapTenant(tenantName: name);
      _apiKey = response['api_key'] as String?;
      _tenantName = response['tenant_name'] as String? ?? name;
      _isConnectedToBackend = true;
      _isDemoMode = false;

      final prefs = await SharedPreferences.getInstance();
      if (_apiKey != null) await prefs.setString('cctv_api_key', _apiKey!);
      await prefs.setString('cctv_tenant_name', _tenantName);
      await prefs.setBool('cctv_demo_mode', false);

      await refreshAllData();
      _startAutoPolling();
    } catch (e) {
      _errorMessage = 'Bootstrap error: $e';
      _isConnectedToBackend = false;
      _populateMockData();
    }
  }

  /// Login with an existing API key (no new tenant creation).
  Future<bool> loginWithApiKey(String apiKey) async {
    try {
      _errorMessage = null;
      apiService = ApiService(baseUrl: _baseUrl);

      // Try fetching dashboard to validate the key
      final dashboard = await apiService.fetchDashboard(apiKey);
      _apiKey = apiKey;
      _tenantName = dashboard.tenantName;
      _isConnectedToBackend = true;
      _isDemoMode = false;

      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('cctv_api_key', _apiKey!);
      await prefs.setString('cctv_tenant_name', _tenantName);
      await prefs.setBool('cctv_demo_mode', false);

      await refreshAllData();
      _startAutoPolling();
      return true;
    } catch (e) {
      _errorMessage = 'Invalid API key or backend unreachable: $e';
      notifyListeners();
      return false;
    }
  }

  // ── Data refresh ──────────────────────────────────────────────────────────────
  Future<void> refreshAllData() async {
    if (_apiKey == null || _apiKey!.isEmpty || _isDemoMode) {
      _populateMockData();
      return;
    }

    try {
      _errorMessage = null;
      final results = await Future.wait([
        apiService.fetchDashboard(_apiKey!),
        apiService.fetchCameras(_apiKey!),
        apiService.fetchAlerts(_apiKey!),
      ]);

      _dashboardStats = results[0] as DashboardStatsModel;
      _cameras = results[1] as List<CameraModel>;
      _alerts = results[2] as List<AlertModel>;
      _isConnectedToBackend = true;

      _alerts.sort((a, b) => b.timestamp.compareTo(a.timestamp));
      _subscribeWebSocket();
    } catch (e) {
      _errorMessage = e.toString();
      _isConnectedToBackend = false;
      if (_cameras.isEmpty && _alerts.isEmpty) {
        _populateMockData();
      }
    } finally {
      notifyListeners();
    }
  }

  // ── WebSocket subscription ────────────────────────────────────────────────────
  void _subscribeWebSocket() {
    if (_apiKey == null || _apiKey!.isEmpty) return;
    _alertSubscription?.cancel();

    final wsUrl = apiService.getWebSocketUrl(_apiKey!);
    _wsService.connect(wsUrl);
    _alertSubscription = _wsService.alertStream.listen((newAlert) {
      if (!_alerts.any((a) => a.id == newAlert.id)) {
        _alerts.insert(0, newAlert);
        notifyListeners();
      }
    });
  }

  // ── Auto-polling timer ────────────────────────────────────────────────────────
  void _startAutoPolling() {
    _pollingTimer?.cancel();
    _pollingTimer = Timer.periodic(const Duration(seconds: 30), (_) async {
      if (!_isDemoMode && _apiKey != null) {
        try {
          final results = await Future.wait([
            apiService.fetchDashboard(_apiKey!),
            apiService.fetchCameras(_apiKey!),
          ]);
          _dashboardStats = results[0] as DashboardStatsModel;
          _cameras = results[1] as List<CameraModel>;
          _isConnectedToBackend = true;
          notifyListeners();
        } catch (_) {
          _isConnectedToBackend = false;
          notifyListeners();
        }
      }
    });
  }

  void _stopAutoPolling() {
    _pollingTimer?.cancel();
    _pollingTimer = null;
  }

  // ── Camera CRUD ────────────────────────────────────────────────────────────────
  Future<bool> addCamera(String name, String source) async {
    if (_isDemoMode || _apiKey == null) {
      final newCam = CameraModel(
        id: 'cam-${DateTime.now().millisecondsSinceEpoch}',
        tenantId: 'demo-tenant',
        name: name,
        source: source.isEmpty ? 'webcam:0' : source,
        status: 'stopped',
        createdAt: DateTime.now().toIso8601String(),
        updatedAt: DateTime.now().toIso8601String(),
      );
      _cameras.add(newCam);
      notifyListeners();
      return true;
    }

    try {
      final camera = await apiService.createCamera(_apiKey!, name: name, source: source);
      _cameras.add(camera);
      notifyListeners();
      return true;
    } catch (e) {
      _errorMessage = 'Add camera error: $e';
      notifyListeners();
      return false;
    }
  }

  /// Upload a local video file as a camera source.
  Future<bool> uploadCamera(String name, String filePath) async {
    if (_isDemoMode || _apiKey == null) {
      return addCamera(name, filePath);
    }
    return addCamera(name, filePath);
  }

  Future<bool> uploadCameraBytes(String name, Uint8List bytes, String fileName) async {
    if (_isDemoMode || _apiKey == null) {
      final mockCam = CameraModel(
        id: 'cam-${DateTime.now().millisecondsSinceEpoch}',
        tenantId: 'demo-tenant',
        name: name,
        source: fileName,
        status: 'stopped',
        createdAt: DateTime.now().toIso8601String(),
        updatedAt: DateTime.now().toIso8601String(),
      );
      _cameras.insert(0, mockCam);
      notifyListeners();
      return true;
    }

    try {
      final camera = await apiService.uploadCameraVideoBytes(_apiKey!, name, bytes, fileName);
      if (camera != null) {
        _cameras.insert(0, camera);
        notifyListeners();
        return true;
      }
      return false;
    } catch (e) {
      _errorMessage = 'Upload video error: $e';
      notifyListeners();
      return false;
    }
  }

  Future<void> toggleCamera(CameraModel camera) async {
    if (_isDemoMode || _apiKey == null) {
      final index = _cameras.indexWhere((c) => c.id == camera.id);
      if (index != -1) {
        final newStatus = camera.isRunning ? 'stopped' : 'running';
        _cameras[index] = CameraModel(
          id: camera.id,
          tenantId: camera.tenantId,
          name: camera.name,
          source: camera.source,
          status: newStatus,
          createdAt: camera.createdAt,
          updatedAt: DateTime.now().toIso8601String(),
          runtime: newStatus == 'running'
              ? CameraRuntime(personCount: 2, activity: 'walking', avgSpeedPxS: 45.0, confidence: 0.88)
              : null,
        );
        notifyListeners();
      }
      return;
    }

    try {
      if (camera.isRunning) {
        await apiService.stopCamera(_apiKey!, camera.id);
      } else {
        await apiService.startCamera(_apiKey!, camera.id);
      }
      await refreshAllData();
    } catch (e) {
      _errorMessage = 'Toggle camera error: $e';
      notifyListeners();
    }
  }

  Future<bool> deleteCamera(CameraModel camera) async {
    if (_isDemoMode || _apiKey == null) {
      _cameras.removeWhere((c) => c.id == camera.id);
      notifyListeners();
      return true;
    }

    try {
      if (camera.isRunning) {
        try {
          await apiService.stopCamera(_apiKey!, camera.id);
        } catch (_) {}
      }
      final success = await apiService.deleteCamera(_apiKey!, camera.id);
      _cameras.removeWhere((c) => c.id == camera.id);
      await refreshAllData();
      return success;
    } catch (e) {
      _cameras.removeWhere((c) => c.id == camera.id);
      notifyListeners();
      return true;
    }
  }

  // ── Session management ────────────────────────────────────────────────────────
  Future<void> clearSession() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('cctv_api_key');
    await prefs.remove('cctv_tenant_name');
    await prefs.setBool('cctv_demo_mode', false);
    _apiKey = null;
    _tenantName = 'Campus Sentinel Demo Campus';
    _isConnectedToBackend = false;
    _isDemoMode = false;
    _cameras = [];
    _alerts = [];
    _dashboardStats = null;
    _stopAutoPolling();
    _wsService.disconnect();
    notifyListeners();
  }

  // ── Real Data Reset ──────────────────────────────────────────────────────────
  void _populateMockData() {
    _cameras = [];
    _alerts = [];
    _dashboardStats = DashboardStatsModel(
      tenantId: 'tenant',
      tenantName: _tenantName,
      totalCameras: 0,
      runningCameras: 0,
      totalAlerts: 0,
    );
  }

  @override
  void dispose() {
    _alertSubscription?.cancel();
    _wsService.dispose();
    _stopAutoPolling();
    super.dispose();
  }
}
