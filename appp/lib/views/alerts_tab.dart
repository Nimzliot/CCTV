import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models/alert.dart';
import '../providers/app_provider.dart';
import '../widgets/risk_badge.dart';

class AlertsTab extends StatefulWidget {
  const AlertsTab({super.key});

  @override
  State<AlertsTab> createState() => _AlertsTabState();
}

class _AlertsTabState extends State<AlertsTab> {
  RiskLevel? _selectedFilter;

  void _showAlertDetail(BuildContext context, AlertModel alert) {
    final provider = Provider.of<AppProvider>(context, listen: false);
    final evidenceUrl = _buildEvidenceUrl(alert, provider);

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => DraggableScrollableSheet(
        initialChildSize: 0.6,
        minChildSize: 0.4,
        maxChildSize: 0.95,
        expand: false,
        builder: (ctx, scrollController) => SingleChildScrollView(
          controller: scrollController,
          padding: const EdgeInsets.all(24.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Handle
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 20),
                  decoration: BoxDecoration(
                    color: Colors.grey.withValues(alpha: 0.3),
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),

              // Header
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      alert.typeLabel,
                      style: const TextStyle(
                          fontSize: 18, fontWeight: FontWeight.bold),
                    ),
                  ),
                  RiskBadge(riskLevel: alert.riskLevel),
                ],
              ),
              const SizedBox(height: 12),

              // Evidence image (if available)
              if (evidenceUrl != null && evidenceUrl.isNotEmpty) ...[
                ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: Image.network(
                    evidenceUrl,
                    width: double.infinity,
                    height: 200,
                    fit: BoxFit.cover,
                    errorBuilder: (context, error, _) => Container(
                      width: double.infinity,
                      height: 120,
                      decoration: BoxDecoration(
                        color: Colors.grey.withValues(alpha: 0.1),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.broken_image_outlined,
                              color: Colors.grey, size: 36),
                          SizedBox(height: 4),
                          Text('Evidence image unavailable',
                              style:
                                  TextStyle(color: Colors.grey, fontSize: 12)),
                        ],
                      ),
                    ),
                    loadingBuilder: (_, child, progress) => progress == null
                        ? child
                        : Container(
                            width: double.infinity,
                            height: 200,
                            alignment: Alignment.center,
                            child: const CircularProgressIndicator(),
                          ),
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    const Icon(Icons.photo_camera_outlined,
                        size: 14, color: Colors.grey),
                    const SizedBox(width: 4),
                    const Text(
                      'Evidence snapshot from camera',
                      style: TextStyle(color: Colors.grey, fontSize: 11),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
              ],

              Text(
                'Camera ID: ${alert.cameraId}',
                style: const TextStyle(color: Colors.grey, fontSize: 13),
              ),
              const SizedBox(height: 4),
              Text(
                'Timestamp: ${_formatTimestamp(alert.timestamp)}',
                style: const TextStyle(color: Colors.grey, fontSize: 13),
              ),
              const Divider(height: 28),

              _buildDetailRow(
                'Anomaly Confidence',
                '${(alert.confidence * 100).toStringAsFixed(1)}%',
              ),
              _buildDetailRow(
                'Anomaly Score',
                '${(alert.anomalyScore * 100).toStringAsFixed(1)}%',
              ),
              if (alert.activity != null)
                _buildDetailRow('Detected Activity', alert.activity!),
              if (alert.personCount != null)
                _buildDetailRow('Person Count', '${alert.personCount}'),

              if (alert.details != null && alert.details!.isNotEmpty) ...[
                const SizedBox(height: 16),
                const Text(
                  'Technical Details',
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                ),
                const SizedBox(height: 8),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.grey.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: Colors.grey.withValues(alpha: 0.2)),
                  ),
                  child: Text(
                    alert.details.toString(),
                    style: const TextStyle(fontFamily: 'monospace', fontSize: 11),
                  ),
                ),
              ],

              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  /// Constructs the full evidence URL from either the stored URL or details map.
  String? _buildEvidenceUrl(AlertModel alert, AppProvider provider) {
    if (alert.evidenceUrl != null && alert.evidenceUrl!.isNotEmpty) {
      final eu = alert.evidenceUrl!;
      // If it's already a full URL, return as-is
      if (eu.startsWith('http')) return eu;
      // Otherwise prefix with base URL
      final base = provider.baseUrl.endsWith('/')
          ? provider.baseUrl.substring(0, provider.baseUrl.length - 1)
          : provider.baseUrl;
      return '$base$eu';
    }
    return null;
  }

  String _formatTimestamp(String ts) {
    try {
      final dt = DateTime.parse(ts).toLocal();
      return '${dt.year}-${_p(dt.month)}-${_p(dt.day)}  ${_p(dt.hour)}:${_p(dt.minute)}:${_p(dt.second)}';
    } catch (_) {
      return ts;
    }
  }

  String _p(int n) => n.toString().padLeft(2, '0');

  Widget _buildDetailRow(String title, String val) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(title,
              style: const TextStyle(color: Colors.grey, fontSize: 13)),
          Text(val,
              style: const TextStyle(
                  fontWeight: FontWeight.bold, fontSize: 13)),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final provider = Provider.of<AppProvider>(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;

    final filteredAlerts = _selectedFilter == null
        ? provider.alerts
        : provider.alerts.where((a) => a.riskLevel == _selectedFilter).toList();

    return Padding(
      padding: const EdgeInsets.all(16.0),
      child: Column(
        children: [
          // Filter Chips Bar
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                FilterChip(
                  label: Text('All (${provider.alerts.length})'),
                  selected: _selectedFilter == null,
                  selectedColor: const Color(0xFF6366F1),
                  labelStyle: TextStyle(
                    color: _selectedFilter == null ? Colors.white : Colors.black87,
                    fontWeight: _selectedFilter == null ? FontWeight.bold : FontWeight.normal,
                    fontSize: 12,
                  ),
                  onSelected: (_) => setState(() => _selectedFilter = null),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                ),
                const SizedBox(width: 8),
                FilterChip(
                  label: Text('High Risk (${provider.alerts.where((a) => a.riskLevel == RiskLevel.high).length})'),
                  selected: _selectedFilter == RiskLevel.high,
                  selectedColor: const Color(0xFFEF4444),
                  labelStyle: TextStyle(
                    color: _selectedFilter == RiskLevel.high ? Colors.white : Colors.black87,
                    fontWeight: _selectedFilter == RiskLevel.high ? FontWeight.bold : FontWeight.normal,
                    fontSize: 12,
                  ),
                  onSelected: (_) => setState(() => _selectedFilter = RiskLevel.high),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                ),
                const SizedBox(width: 8),
                FilterChip(
                  label: Text('Moderate (${provider.alerts.where((a) => a.riskLevel == RiskLevel.moderate).length})'),
                  selected: _selectedFilter == RiskLevel.moderate,
                  selectedColor: const Color(0xFFF59E0B),
                  labelStyle: TextStyle(
                    color: _selectedFilter == RiskLevel.moderate ? Colors.white : Colors.black87,
                    fontWeight: _selectedFilter == RiskLevel.moderate ? FontWeight.bold : FontWeight.normal,
                    fontSize: 12,
                  ),
                  onSelected: (_) => setState(() => _selectedFilter = RiskLevel.moderate),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                ),
                const SizedBox(width: 8),
                FilterChip(
                  label: Text('Low Risk (${provider.alerts.where((a) => a.riskLevel == RiskLevel.low).length})'),
                  selected: _selectedFilter == RiskLevel.low,
                  selectedColor: const Color(0xFF10B981),
                  labelStyle: TextStyle(
                    color: _selectedFilter == RiskLevel.low ? Colors.white : Colors.black87,
                    fontWeight: _selectedFilter == RiskLevel.low ? FontWeight.bold : FontWeight.normal,
                    fontSize: 12,
                  ),
                  onSelected: (_) => setState(() => _selectedFilter = RiskLevel.low),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Alerts List
          Expanded(
            child: filteredAlerts.isEmpty
                ? Center(
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: const [
                        Icon(Icons.shield_outlined, size: 52, color: Colors.grey),
                        SizedBox(height: 12),
                        Text(
                          'No Alerts Logged',
                          style: TextStyle(
                              fontWeight: FontWeight.bold, fontSize: 16),
                        ),
                        SizedBox(height: 4),
                        Text(
                          'No behavioral anomalies match the selected filter criteria.',
                          style: TextStyle(color: Colors.grey, fontSize: 12),
                        ),
                      ],
                    ),
                  )
                : ListView.builder(
                    itemCount: filteredAlerts.length,
                    itemBuilder: (context, index) {
                      final alert = filteredAlerts[index];
                      return Container(
                        margin: const EdgeInsets.only(bottom: 12),
                        decoration: BoxDecoration(
                          color: isDark ? const Color(0xFF1E293B) : Colors.white,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(
                            color: isDark
                                ? Colors.white.withValues(alpha: 0.08)
                                : Colors.black.withValues(alpha: 0.05),
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.03),
                              blurRadius: 10,
                              offset: const Offset(0, 3),
                            ),
                          ],
                        ),
                        child: Material(
                          color: Colors.transparent,
                          borderRadius: BorderRadius.circular(18),
                          child: ListTile(
                            onTap: () => _showAlertDetail(context, alert),
                            contentPadding: const EdgeInsets.symmetric(
                                horizontal: 16, vertical: 10),
                            leading: CircleAvatar(
                              radius: 20,
                              backgroundColor: alert.riskLevel == RiskLevel.high
                                  ? const Color(0xFFEF4444).withValues(alpha: 0.15)
                                  : alert.riskLevel == RiskLevel.moderate
                                      ? const Color(0xFFF59E0B).withValues(alpha: 0.15)
                                      : const Color(0xFF10B981).withValues(alpha: 0.15),
                              child: Icon(
                                alert.riskLevel == RiskLevel.high
                                    ? Icons.error_outline_rounded
                                    : alert.riskLevel == RiskLevel.moderate
                                        ? Icons.warning_amber_rounded
                                        : Icons.check_circle_outline_rounded,
                                color: alert.riskLevel == RiskLevel.high
                                    ? const Color(0xFFEF4444)
                                    : alert.riskLevel == RiskLevel.moderate
                                        ? const Color(0xFFF59E0B)
                                        : const Color(0xFF10B981),
                                size: 22,
                              ),
                            ),
                            title: Text(
                              alert.typeLabel,
                              style: const TextStyle(
                                  fontWeight: FontWeight.bold, fontSize: 15),
                            ),
                            subtitle: Padding(
                              padding: const EdgeInsets.only(top: 4),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    alert.formattedDescription,
                                    style: TextStyle(
                                        fontSize: 12,
                                        color: isDark ? Colors.white70 : Colors.grey[700]),
                                  ),
                                  const SizedBox(height: 4),
                                  Row(
                                    children: [
                                      const Icon(Icons.access_time, size: 12, color: Colors.grey),
                                      const SizedBox(width: 4),
                                      Text(
                                        _formatTimestamp(alert.timestamp),
                                        style: const TextStyle(
                                            fontSize: 11, color: Colors.grey, fontWeight: FontWeight.w500),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                            isThreeLine: true,
                            trailing: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              crossAxisAlignment: CrossAxisAlignment.end,
                              children: [
                                RiskBadge(riskLevel: alert.riskLevel),
                                const SizedBox(height: 6),
                                const Icon(Icons.chevron_right_rounded,
                                    size: 20, color: Colors.grey),
                              ],
                            ),
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}

