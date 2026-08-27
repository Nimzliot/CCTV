enum RiskLevel { low, moderate, high }

enum AlertType {
  personDetected,
  loitering,
  crowdDetected,
  activityDetected,
  restrictedZoneIntrusion,
  theftSuspected,
  unwantedBehavior,
  chaseDetected,
  aggressiveInteraction,
  attackSuspected,
  unknown
}

class AlertModel {
  final String id;
  final String cameraId;
  final AlertType type;
  final String rawType;
  final RiskLevel riskLevel;
  final double confidence;
  final double anomalyScore;
  final String? activity;
  final int? personCount;
  final Map<String, dynamic>? details;
  final String timestamp;
  final String? evidenceUrl;

  AlertModel({
    required this.id,
    required this.cameraId,
    required this.type,
    required this.rawType,
    required this.riskLevel,
    required this.confidence,
    required this.anomalyScore,
    this.activity,
    this.personCount,
    this.details,
    required this.timestamp,
    this.evidenceUrl,
  });

  static AlertType parseType(String raw) {
    switch (raw.toLowerCase()) {
      case 'person_detected':
        return AlertType.personDetected;
      case 'loitering':
        return AlertType.loitering;
      case 'crowd_detected':
        return AlertType.crowdDetected;
      case 'activity_detected':
        return AlertType.activityDetected;
      case 'restricted_zone_intrusion':
        return AlertType.restrictedZoneIntrusion;
      case 'theft_suspected':
        return AlertType.theftSuspected;
      case 'unwanted_behavior':
        return AlertType.unwantedBehavior;
      case 'chase_detected':
        return AlertType.chaseDetected;
      case 'aggressive_interaction':
        return AlertType.aggressiveInteraction;
      case 'attack_suspected':
        return AlertType.attackSuspected;
      default:
        return AlertType.unknown;
    }
  }

  static RiskLevel parseRiskLevel(String raw) {
    switch (raw.toLowerCase()) {
      case 'high':
        return RiskLevel.high;
      case 'moderate':
      case 'medium':
        return RiskLevel.moderate;
      default:
        return RiskLevel.low;
    }
  }

  String get typeLabel {
    switch (type) {
      case AlertType.personDetected:
        return 'Person Detected';
      case AlertType.loitering:
        return 'Loitering Anomaly';
      case AlertType.crowdDetected:
        return 'Crowd Gathering';
      case AlertType.activityDetected:
        return 'Behavior Shift';
      case AlertType.restrictedZoneIntrusion:
        return 'Restricted Zone Intrusion';
      case AlertType.theftSuspected:
        return 'Theft Suspected';
      case AlertType.unwantedBehavior:
        return 'Unwanted Behavior';
      case AlertType.chaseDetected:
        return 'Chase Pattern';
      case AlertType.aggressiveInteraction:
        return 'Aggressive Interaction';
      case AlertType.attackSuspected:
        return 'Attack Suspected';
      default:
        return rawType.replaceAll('_', ' ').toUpperCase();
    }
  }

  String get formattedDescription {
    final pct = '${(confidence * 100).toStringAsFixed(1)}%';
    final scoreStr = 'Score: ${(anomalyScore * 100).toStringAsFixed(1)}%';
    final actStr = activity != null ? ', Activity: $activity' : '';
    final countStr = personCount != null ? ', Count: $personCount' : '';
    return '$typeLabel ($pct)$actStr$countStr • $scoreStr';
  }

  factory AlertModel.fromJson(Map<String, dynamic> json) {
    final rawType = json['type'] as String? ?? 'unknown';
    final rawRisk = json['risk_level'] as String? ?? 'low';
    final detailsMap = json['details'] is Map<String, dynamic>
        ? json['details'] as Map<String, dynamic>
        : null;

    return AlertModel(
      id: json['id'] as String? ?? DateTime.now().millisecondsSinceEpoch.toString(),
      cameraId: json['camera_id'] as String? ?? 'cam-1',
      type: parseType(rawType),
      rawType: rawType,
      riskLevel: parseRiskLevel(rawRisk),
      confidence: (json['confidence'] as num?)?.toDouble() ?? 0.0,
      anomalyScore: (json['anomaly_score'] as num?)?.toDouble() ?? 0.0,
      activity: json['activity'] as String?,
      personCount: (json['person_count'] as num?)?.toInt(),
      details: detailsMap,
      timestamp: json['timestamp'] as String? ?? DateTime.now().toIso8601String(),
      evidenceUrl: detailsMap?['evidence_url'] as String?,
    );
  }
}
