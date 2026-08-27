import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/app_provider.dart';

class SettingsTab extends StatefulWidget {
  const SettingsTab({super.key});

  @override
  State<SettingsTab> createState() => _SettingsTabState();
}

class _SettingsTabState extends State<SettingsTab> {
  late TextEditingController _urlController;
  bool _isTesting = false;
  String? _testResult;
  bool _testSuccess = false;

  @override
  void initState() {
    super.initState();
    final provider = Provider.of<AppProvider>(context, listen: false);
    _urlController = TextEditingController(text: provider.baseUrl);
  }

  @override
  void dispose() {
    _urlController.dispose();
    super.dispose();
  }

  Future<void> _testConnection(AppProvider provider) async {
    setState(() {
      _isTesting = true;
      _testResult = null;
    });

    final latency = await provider.apiService.pingBackend();
    if (!mounted) return;

    setState(() {
      _isTesting = false;
      if (latency >= 0) {
        _testSuccess = true;
        _testResult = '✓  Backend online — ${latency}ms response time';
      } else {
        _testSuccess = false;
        _testResult = '✗  Cannot reach backend at ${_urlController.text}';
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final provider = Provider.of<AppProvider>(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final cardColor = isDark ? const Color(0xFF1E293B) : Colors.white;
    final borderColor = isDark ? Colors.white10 : Colors.black12;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Backend & Environment Settings',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 4),
          const Text(
            'Configure your CCTV Python FastAPI server connection and authentication preferences.',
            style: TextStyle(color: Colors.grey, fontSize: 13),
          ),
          const SizedBox(height: 20),

          // ── Backend URL Card ──────────────────────────────────────────────────
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: cardColor,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: borderColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('FastAPI Server Base URL',
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                const SizedBox(height: 6),
                const Text(
                  'Use http://localhost:8000 for local desktop/web, or http://10.0.2.2:8000 for Android Emulator.',
                  style: TextStyle(color: Colors.grey, fontSize: 12),
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _urlController,
                        decoration: const InputDecoration(
                          hintText: 'http://localhost:8000',
                          border: OutlineInputBorder(),
                          contentPadding: EdgeInsets.symmetric(
                              horizontal: 12, vertical: 12),
                          prefixIcon: Icon(Icons.dns_outlined),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    ElevatedButton(
                      onPressed: () async {
                        await provider.setBackendUrl(_urlController.text);
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(content: Text('Backend URL updated!')),
                          );
                        }
                      },
                      child: const Text('Save'),
                    ),
                  ],
                ),
                const SizedBox(height: 12),

                // Test Connection
                Row(
                  children: [
                    OutlinedButton.icon(
                      onPressed: _isTesting ? null : () => _testConnection(provider),
                      icon: _isTesting
                          ? const SizedBox(
                              width: 14,
                              height: 14,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(Icons.network_check, size: 16),
                      label: Text(_isTesting ? 'Testing…' : 'Test Connection'),
                    ),
                    if (_testResult != null) ...[
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          _testResult!,
                          style: TextStyle(
                            fontSize: 12,
                            color: _testSuccess ? Colors.green : Colors.redAccent,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // ── Tenant & API Key Card ─────────────────────────────────────────────
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: cardColor,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: borderColor),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('Tenant Credentials',
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                const SizedBox(height: 12),
                _infoRow('Campus / Tenant Name', provider.tenantName),
                const SizedBox(height: 8),
                _infoRow(
                  'Tenant API Key',
                  provider.apiKey != null && provider.apiKey!.length > 12
                      ? '${provider.apiKey!.substring(0, 12)}…'
                      : (provider.apiKey ?? 'Not set'),
                  mono: true,
                ),
                const SizedBox(height: 8),
                _infoRow(
                  'Connection Mode',
                  provider.isDemoMode
                      ? 'Demo / Offline'
                      : provider.isConnectedToBackend
                          ? 'Live – FastAPI Backend'
                          : 'Backend Unreachable',
                ),
                const Divider(height: 24),
                Material(
                  color: Colors.transparent,
                  child: SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Demo Offline Mode'),
                    subtitle: const Text(
                      'Use mock cameras and alerts without connecting to the FastAPI server.',
                    ),
                    value: provider.isDemoMode,
                    onChanged: (val) => provider.setDemoMode(val),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // ── Email Alert Notification Settings Card ──────────────────────────────
          Container(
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
                  children: const [
                    Icon(Icons.email_outlined, color: Color(0xFF6366F1), size: 20),
                    SizedBox(width: 8),
                    Text('Email Alert Notifications',
                        style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14)),
                  ],
                ),
                const SizedBox(height: 12),
                const Text(
                  'Receive instant email alerts when critical anomalies or vehicle intrusions occur.',
                  style: TextStyle(fontSize: 12, color: Colors.grey),
                ),
                const SizedBox(height: 12),
                TextField(
                  decoration: const InputDecoration(
                    labelText: 'Recipient Email Address',
                    hintText: 'security-admin@campus.edu',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.mail_outline),
                  ),
                ),
                const SizedBox(height: 12),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text('Enable Email Notifications'),
                  subtitle: const Text('Send SMTP email notifications on High Risk Alerts'),
                  value: true,
                  onChanged: (val) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text(val ? 'Email alerts enabled!' : 'Email alerts disabled.')),
                    );
                  },
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // ── Re-Bootstrap ──────────────────────────────────────────────────────
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: () async {
                await provider.bootstrap();
                if (context.mounted) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                        content: Text('Re-bootstrapped tenant credentials!')),
                  );
                }
              },
              icon: const Icon(Icons.refresh),
              label: const Text('Re-Bootstrap Tenant Key'),
            ),
          ),
        ],
      ),
    );
  }

  Widget _infoRow(String label, String value, {bool mono = false}) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: const TextStyle(color: Colors.grey, fontSize: 13)),
        Flexible(
          child: Text(
            value,
            textAlign: TextAlign.right,
            style: TextStyle(
              fontFamily: mono ? 'monospace' : null,
              fontWeight: FontWeight.bold,
              fontSize: 13,
            ),
          ),
        ),
      ],
    );
  }
}
