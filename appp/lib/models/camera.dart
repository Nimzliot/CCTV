class CameraRuntime {
  final int personCount;
  final String activity;
  final double avgSpeedPxS;
  final double confidence;
  final String? lastAlertType;
  final double? lastAnomalyScore;
  final double? updatedAt;

  CameraRuntime({
    this.personCount = 0,
    this.activity = 'none',
    this.avgSpeedPxS = 0.0,
    this.confidence = 0.0,
    this.lastAlertType,
    this.lastAnomalyScore,
    this.updatedAt,
  });

  factory CameraRuntime.fromJson(Map<String, dynamic> json) {
    return CameraRuntime(
      personCount: (json['person_count'] as num?)?.toInt() ?? 0,
      activity: json['activity'] as String? ?? 'none',
      avgSpeedPxS: (json['avg_speed_px_s'] as num?)?.toDouble() ?? 0.0,
      confidence: (json['confidence'] as num?)?.toDouble() ?? 0.0,
      lastAlertType: json['last_alert_type'] as String?,
      lastAnomalyScore: (json['last_anomaly_score'] as num?)?.toDouble(),
      updatedAt: (json['updated_at'] as num?)?.toDouble(),
    );
  }
}

class CameraModel {
  final String id;
  final String tenantId;
  final String name;
  final String source;
  final String status; // 'running', 'stopped', 'error'
  final String? lastError;
  final String createdAt;
  final String updatedAt;
  final CameraRuntime? runtime;

  CameraModel({
    required this.id,
    required this.tenantId,
    required this.name,
    required this.source,
    required this.status,
    this.lastError,
    required this.createdAt,
    required this.updatedAt,
    this.runtime,
  });

  bool get isRunning => status.toLowerCase() == 'running';

  factory CameraModel.fromJson(Map<String, dynamic> json) {
    return CameraModel(
      id: json['id'] as String? ?? '',
      tenantId: json['tenant_id'] as String? ?? '',
      name: json['name'] as String? ?? 'Unnamed Camera',
      source: json['source'] as String? ?? '',
      status: json['status'] as String? ?? 'stopped',
      lastError: json['last_error'] as String?,
      createdAt: json['created_at'] as String? ?? '',
      updatedAt: json['updated_at'] as String? ?? '',
      runtime: json['runtime'] != null
          ? CameraRuntime.fromJson(json['runtime'] as Map<String, dynamic>)
          : null,
    );
  }
}
