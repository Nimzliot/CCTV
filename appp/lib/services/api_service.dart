import 'dart:convert';
import 'dart:typed_data';
import 'package:http/http.dart' as http;
import '../models/alert.dart';
import '../models/camera.dart';
import '../models/dashboard_stats.dart';

class ApiService {
  String baseUrl;

  ApiService({this.baseUrl = 'http://localhost:8000'});

  String _cleanUrl(String path) {
    final base = baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;
    final sub = path.startsWith('/') ? path : '/$path';
    return '$base$sub';
  }

  Map<String, String> _headers(String? apiKey) {
    final map = <String, String>{
      'Content-Type': 'application/json',
    };
    if (apiKey != null && apiKey.isNotEmpty) {
      map['x-api-key'] = apiKey;
    }
    return map;
  }

  /// Pings the backend health endpoint. Returns latency in ms, or -1 on failure.
  Future<int> pingBackend() async {
    try {
      final uri = Uri.parse(_cleanUrl('/health'));
      final stopwatch = Stopwatch()..start();
      final response = await http.get(uri).timeout(const Duration(seconds: 5));
      stopwatch.stop();
      if (response.statusCode == 200) {
        return stopwatch.elapsedMilliseconds;
      }
      return -1;
    } catch (_) {
      return -1;
    }
  }

  Future<Map<String, dynamic>> bootstrapTenant({String tenantName = 'Campus Sentinel Demo Tenant'}) async {
    final uri = Uri.parse(_cleanUrl('/api/admin/bootstrap'));
    final response = await http.post(
      uri,
      headers: _headers(null),
      body: jsonEncode({'tenant_name': tenantName}),
    );

    if (response.statusCode == 200 || response.statusCode == 201) {
      return jsonDecode(response.body) as Map<String, dynamic>;
    } else {
      throw Exception('Bootstrap failed with status ${response.statusCode}: ${response.body}');
    }
  }

  Future<DashboardStatsModel> fetchDashboard(String apiKey) async {
    final uri = Uri.parse(_cleanUrl('/api/tenant/dashboard'));
    final response = await http.get(uri, headers: _headers(apiKey));

    if (response.statusCode == 200) {
      final json = jsonDecode(response.body) as Map<String, dynamic>;
      return DashboardStatsModel.fromJson(json);
    } else {
      throw Exception('Failed to fetch dashboard stats (${response.statusCode})');
    }
  }

  Future<List<CameraModel>> fetchCameras(String apiKey) async {
    final uri = Uri.parse(_cleanUrl('/api/tenant/cameras'));
    final response = await http.get(uri, headers: _headers(apiKey));

    if (response.statusCode == 200) {
      final list = jsonDecode(response.body) as List;
      return list.map((item) => CameraModel.fromJson(item as Map<String, dynamic>)).toList();
    } else {
      throw Exception('Failed to fetch cameras (${response.statusCode})');
    }
  }

  Future<CameraModel> createCamera(String apiKey, {required String name, String source = ''}) async {
    final uri = Uri.parse(_cleanUrl('/api/tenant/cameras'));
    final response = await http.post(
      uri,
      headers: _headers(apiKey),
      body: jsonEncode({'name': name, 'source': source}),
    );

    if (response.statusCode == 200 || response.statusCode == 201) {
      final json = jsonDecode(response.body) as Map<String, dynamic>;
      return CameraModel.fromJson(json);
    } else {
      throw Exception('Failed to create camera (${response.statusCode}): ${response.body}');
    }
  }

  /// Upload a local video file to create a camera source on the backend.
  Future<CameraModel> uploadCameraVideo(String apiKey, {required String name, required String filePath}) async {
    final uri = Uri.parse(_cleanUrl('/api/tenant/cameras/upload?name=${Uri.encodeComponent(name)}'));
    final request = http.MultipartRequest('POST', uri)
      ..headers['x-api-key'] = apiKey
      ..files.add(await http.MultipartFile.fromPath('file', filePath));

    final streamed = await request.send().timeout(const Duration(minutes: 5));
    final response = await http.Response.fromStream(streamed);

    if (response.statusCode == 200 || response.statusCode == 201) {
      final json = jsonDecode(response.body) as Map<String, dynamic>;
      return CameraModel.fromJson(json);
    } else {
      throw Exception('Failed to upload video (${response.statusCode}): ${response.body}');
    }
  }

  Future<bool> startCamera(String apiKey, String cameraId) async {
    final uri = Uri.parse(_cleanUrl('/api/tenant/cameras/$cameraId/start'));
    final response = await http.post(uri, headers: _headers(apiKey));
    return response.statusCode == 200;
  }

  Future<bool> stopCamera(String apiKey, String cameraId) async {
    final uri = Uri.parse(_cleanUrl('/api/tenant/cameras/$cameraId/stop'));
    final response = await http.post(uri, headers: _headers(apiKey));
    return response.statusCode == 200;
  }

  Future<bool> deleteCamera(String apiKey, String cameraId) async {
    final uri = Uri.parse(_cleanUrl('/api/tenant/cameras/$cameraId'));
    final response = await http.delete(uri, headers: _headers(apiKey));
    return response.statusCode == 200;
  }

  Future<CameraModel?> uploadCameraVideoBytes(
      String apiKey, String name, Uint8List bytes, String fileName) async {
    final uri = Uri.parse(_cleanUrl('/api/tenant/cameras/upload?name=${Uri.encodeComponent(name)}'));
    final request = http.MultipartRequest('POST', uri);
    request.headers.addAll(_headers(apiKey));
    request.files.add(
      http.MultipartFile.fromBytes(
        'file',
        bytes,
        filename: fileName,
      ),
    );
    final streamedResponse = await request.send();
    final response = await http.Response.fromStream(streamedResponse);
    if (response.statusCode == 200 || response.statusCode == 201) {
      return CameraModel.fromJson(jsonDecode(response.body) as Map<String, dynamic>);
    }
    return null;
  }

  Future<List<AlertModel>> fetchAlerts(String apiKey) async {
    final uri = Uri.parse(_cleanUrl('/api/tenant/alerts'));
    final response = await http.get(uri, headers: _headers(apiKey));

    if (response.statusCode == 200) {
      final list = jsonDecode(response.body) as List;
      return list.map((item) => AlertModel.fromJson(item as Map<String, dynamic>)).toList();
    } else {
      throw Exception('Failed to fetch alerts (${response.statusCode})');
    }
  }

  String getCameraStreamUrl(String apiKey, String cameraId) {
    final base = baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;
    return '$base/api/tenant/cameras/$cameraId/stream?api_key=${Uri.encodeComponent(apiKey)}';
  }

  String getCameraFrameUrl(String apiKey, String cameraId) {
    final base = baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;
    return '$base/api/tenant/cameras/$cameraId/frame?api_key=${Uri.encodeComponent(apiKey)}';
  }

  String getWebSocketUrl(String apiKey) {
    var base = baseUrl.endsWith('/') ? baseUrl.substring(0, baseUrl.length - 1) : baseUrl;
    if (base.startsWith('https://')) {
      base = base.replaceFirst('https://', 'wss://');
    } else if (base.startsWith('http://')) {
      base = base.replaceFirst('http://', 'ws://');
    }
    return '$base/ws/alerts/${Uri.encodeComponent(apiKey)}';
  }
}
