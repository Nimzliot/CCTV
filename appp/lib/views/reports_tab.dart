import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../models/alert.dart';
import '../providers/app_provider.dart';

class ReportsTab extends StatefulWidget {
  const ReportsTab({super.key});

  @override
  State<ReportsTab> createState() => _ReportsTabState();
}

class _ReportsTabState extends State<ReportsTab> {
  bool _isRefreshing = false;

  Future<void> _refresh(AppProvider provider) async {
    setState(() => _isRefreshing = true);
    await provider.refreshAllData();
    if (mounted) setState(() => _isRefreshing = false);
  }

  @override
  Widget build(BuildContext context) {
    final provider = Provider.of<AppProvider>(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final alerts = provider.alerts;
    final cameras = provider.cameras;

    // Compute stats from real data
    final highCount = alerts.where((a) => a.riskLevel == RiskLevel.high).length;
    final moderateCount =
        alerts.where((a) => a.riskLevel == RiskLevel.moderate).length;
    final lowCount = alerts.where((a) => a.riskLevel == RiskLevel.low).length;

    // Alert type breakdown
    final typeCounts = <String, int>{};
    for (final a in alerts) {
      typeCounts[a.typeLabel] = (typeCounts[a.typeLabel] ?? 0) + 1;
    }
    final sortedTypes = typeCounts.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));

    // Most active camera
    final cameraCounts = <String, int>{};
    for (final a in alerts) {
      cameraCounts[a.cameraId] = (cameraCounts[a.cameraId] ?? 0) + 1;
    }
    String? mostActiveId;
    int mostActiveCount = 0;
    cameraCounts.forEach((id, count) {
      if (count > mostActiveCount) {
        mostActiveCount = count;
        mostActiveId = id;
      }
    });
    final mostActiveName = cameras
        .where((c) => c.id == mostActiveId)
        .map((c) => c.name)
        .firstOrNull;

    // Avg confidence
    final avgConf = alerts.isNotEmpty
        ? alerts.map((a) => a.confidence).reduce((a, b) => a + b) /
            alerts.length
        : 0.0;

    final cardColor = isDark ? const Color(0xFF1E293B) : Colors.white;
    final borderColor = isDark ? Colors.white10 : Colors.black12;

    return RefreshIndicator(
      onRefresh: () => _refresh(provider),
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Header
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Behavioral Analytics Report',
                      style: TextStyle(
                          fontSize: 18, fontWeight: FontWeight.bold),
                    ),
                    SizedBox(height: 2),
                    Text(
                      'Live summary from connected backend',
                      style: TextStyle(color: Colors.grey, fontSize: 12),
                    ),
                  ],
                ),
                if (_isRefreshing)
                  const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                else
                  IconButton(
                    onPressed: () => _refresh(provider),
                    icon: const Icon(Icons.refresh),
                    tooltip: 'Refresh from backend',
                  ),
              ],
            ),
            const SizedBox(height: 20),

            if (alerts.isEmpty)
              _emptyState(cardColor, borderColor)
            else ...[
              // ── Risk Level Breakdown ──────────────────────────────────────
              _sectionCard(
                cardColor: cardColor,
                borderColor: borderColor,
                title: 'Risk Level Breakdown',
                icon: Icons.pie_chart_outline,
                child: Column(
                  children: [
                    _riskBar('High Risk', highCount, alerts.length,
                        Colors.redAccent),
                    const SizedBox(height: 8),
                    _riskBar('Moderate Risk', moderateCount, alerts.length,
                        Colors.amber),
                    const SizedBox(height: 8),
                    _riskBar(
                        'Low Risk', lowCount, alerts.length, Colors.green),
                  ],
                ),
              ),
              const SizedBox(height: 16),

              // ── Alert Type Frequency ──────────────────────────────────────
              _sectionCard(
                cardColor: cardColor,
                borderColor: borderColor,
                title: 'Alert Type Frequency',
                icon: Icons.bar_chart,
                child: Column(
                  children: sortedTypes.take(6).map((entry) {
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 5),
                      child: Row(
                        children: [
                          Expanded(
                            flex: 3,
                            child: Text(
                              entry.key,
                              style: const TextStyle(fontSize: 13),
                            ),
                          ),
                          Expanded(
                            flex: 4,
                            child: ClipRRect(
                              borderRadius: BorderRadius.circular(4),
                              child: LinearProgressIndicator(
                                value: alerts.isNotEmpty
                                    ? entry.value / alerts.length
                                    : 0,
                                minHeight: 10,
                                backgroundColor: const Color(0xFF6366F1)
                                    .withValues(alpha: 0.1),
                                valueColor:
                                    const AlwaysStoppedAnimation(
                                        Color(0xFF6366F1)),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            '${entry.value}',
                            style: const TextStyle(
                                fontWeight: FontWeight.bold, fontSize: 13),
                          ),
                        ],
                      ),
                    );
                  }).toList(),
                ),
              ),
              const SizedBox(height: 16),

              // ── System Summary ─────────────────────────────────────────────
              _sectionCard(
                cardColor: cardColor,
                borderColor: borderColor,
                title: 'System Summary',
                icon: Icons.summarize_outlined,
                child: Column(
                  children: [
                    _summaryRow('Total Alerts Detected', '${alerts.length}'),
                    _summaryRow(
                        'Total Cameras', '${cameras.length}'),
                    _summaryRow('Active Cameras',
                        '${provider.activeCamerasCount}'),
                    _summaryRow('Avg Detection Confidence',
                        '${(avgConf * 100).toStringAsFixed(1)}%'),
                    if (mostActiveName != null)
                      _summaryRow(
                        'Most Active Camera',
                        '$mostActiveName ($mostActiveCount alerts)',
                      ),
                    _summaryRow(
                      'Data Source',
                      provider.isDemoMode ? 'Demo / Mock Data' : 'Live FastAPI Backend',
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),

              // ── Recent High-Risk Events ─────────────────────────────────────
              if (highCount > 0)
                _sectionCard(
                  cardColor: cardColor,
                  borderColor: borderColor,
                  title: 'Recent High-Risk Events',
                  icon: Icons.warning_amber_rounded,
                  iconColor: Colors.redAccent,
                  child: Column(
                    children: alerts
                        .where((a) => a.riskLevel == RiskLevel.high)
                        .take(4)
                        .map((a) => Padding(
                              padding:
                                  const EdgeInsets.symmetric(vertical: 5),
                              child: Row(
                                children: [
                                  const Icon(Icons.circle,
                                      size: 8, color: Colors.redAccent),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Text(
                                      a.typeLabel,
                                      style: const TextStyle(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 13),
                                    ),
                                  ),
                                  Text(
                                    '${(a.confidence * 100).toStringAsFixed(0)}% conf',
                                    style: const TextStyle(
                                        color: Colors.grey, fontSize: 12),
                                  ),
                                ],
                              ),
                            ))
                        .toList(),
                  ),
                ),
            ],

            const SizedBox(height: 32),
          ],
        ),
      ),
    );
  }

  Widget _emptyState(Color cardColor, Color borderColor) {
    return Container(
      padding: const EdgeInsets.all(32),
      width: double.infinity,
      decoration: BoxDecoration(
        color: cardColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: borderColor),
      ),
      child: const Column(
        children: [
          Icon(Icons.analytics_outlined, size: 44, color: Colors.grey),
          SizedBox(height: 12),
          Text(
            'No Alert Data Yet',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
          ),
          SizedBox(height: 6),
          Text(
            'Start a camera feed and wait for the AI to detect behavioral anomalies. Reports will appear here automatically.',
            textAlign: TextAlign.center,
            style: TextStyle(color: Colors.grey, fontSize: 13),
          ),
        ],
      ),
    );
  }

  Widget _sectionCard({
    required Color cardColor,
    required Color borderColor,
    required String title,
    required IconData icon,
    required Widget child,
    Color? iconColor,
  }) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: cardColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon,
                  color: iconColor ?? const Color(0xFF6366F1), size: 18),
              const SizedBox(width: 8),
              Text(
                title,
                style: const TextStyle(
                    fontWeight: FontWeight.bold, fontSize: 14),
              ),
            ],
          ),
          const Divider(height: 20),
          child,
        ],
      ),
    );
  }

  Widget _riskBar(String label, int count, int total, Color color) {
    return Row(
      children: [
        SizedBox(
          width: 90,
          child: Text(label, style: const TextStyle(fontSize: 12)),
        ),
        Expanded(
          child: ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: total > 0 ? count / total : 0,
              minHeight: 10,
              backgroundColor: color.withValues(alpha: 0.1),
              valueColor: AlwaysStoppedAnimation(color),
            ),
          ),
        ),
        const SizedBox(width: 8),
        SizedBox(
          width: 40,
          child: Text(
            '$count',
            style: TextStyle(
                fontWeight: FontWeight.bold, color: color, fontSize: 13),
            textAlign: TextAlign.right,
          ),
        ),
      ],
    );
  }

  Widget _summaryRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style: const TextStyle(color: Colors.grey, fontSize: 13)),
          Text(value,
              style: const TextStyle(
                  fontWeight: FontWeight.bold, fontSize: 13)),
        ],
      ),
    );
  }
}
