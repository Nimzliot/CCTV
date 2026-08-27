class DashboardStatsModel {
  final String tenantId;
  final String tenantName;
  final int totalCameras;
  final int runningCameras;
  final int totalAlerts;

  DashboardStatsModel({
    required this.tenantId,
    required this.tenantName,
    required this.totalCameras,
    required this.runningCameras,
    required this.totalAlerts,
  });

  factory DashboardStatsModel.fromJson(Map<String, dynamic> json) {
    return DashboardStatsModel(
      tenantId: json['tenant_id'] as String? ?? '',
      tenantName: json['tenant_name'] as String? ?? 'Campus Sentinel Tenant',
      totalCameras: (json['total_cameras'] as num?)?.toInt() ?? 0,
      runningCameras: (json['running_cameras'] as num?)?.toInt() ?? 0,
      totalAlerts: (json['total_alerts'] as num?)?.toInt() ?? 0,
    );
  }
}
