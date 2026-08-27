import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/app_provider.dart';
import 'main_shell_view.dart';

class LoginView extends StatefulWidget {
  const LoginView({super.key});

  @override
  State<LoginView> createState() => _LoginViewState();
}

class _LoginViewState extends State<LoginView> {
  final _campusController = TextEditingController(text: 'Green Valley Campus');
  final _apiKeyController = TextEditingController();
  bool _isLoading = false;
  bool _showApiKeyField = false;
  bool _isCheckingSession = true;
  int _pingLatency = -2; // -2 = not checked yet, -1 = offline, >=0 = latency

  @override
  void initState() {
    super.initState();
    _checkExistingSession();
  }

  @override
  void dispose() {
    _campusController.dispose();
    _apiKeyController.dispose();
    super.dispose();
  }

  /// If we already have a stored API key, skip login and go to the main shell.
  Future<void> _checkExistingSession() async {
    final provider = Provider.of<AppProvider>(context, listen: false);

    // Wait for provider init to complete
    if (provider.isLoading) {
      await Future.doWhile(() async {
        await Future.delayed(const Duration(milliseconds: 100));
        return provider.isLoading;
      });
    }

    if (!mounted) return;

    final latency = await provider.pingBackend();
    if (!mounted) return;

    if (latency >= 0 || provider.hasSession || provider.isDemoMode) {
      _navigateToShell();
      return;
    }

    setState(() {
      _pingLatency = latency;
      _isCheckingSession = false;
    });
  }

  void _navigateToShell() {
    Navigator.of(context).pushReplacement(
      MaterialPageRoute(builder: (_) => const MainShellView()),
    );
  }

  // Keep the old signature for call sites that pass context
  void _proceedToMainShell(BuildContext ctx) {
    Navigator.of(ctx).pushReplacement(
      MaterialPageRoute(builder: (_) => const MainShellView()),
    );
  }

  Future<void> _handleBootstrap() async {
    setState(() => _isLoading = true);
    final provider = Provider.of<AppProvider>(context, listen: false);
    await provider.bootstrap(campusName: _campusController.text.trim());
    if (!mounted) return;
    setState(() => _isLoading = false);
    _navigateToShell();
  }

  Future<void> _handleApiKeyLogin() async {
    final key = _apiKeyController.text.trim();
    if (key.isEmpty) return;
    setState(() => _isLoading = true);
    final provider = Provider.of<AppProvider>(context, listen: false);
    final success = await provider.loginWithApiKey(key);
    setState(() => _isLoading = false);
    if (!mounted) return;
    if (success) {
      _proceedToMainShell(context);
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(provider.errorMessage ?? 'Login failed'),
          backgroundColor: Colors.redAccent,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Scaffold(
      body: Container(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            colors: isDark
                ? [const Color(0xFF0F172A), const Color(0xFF1E1B4B)]
                : [const Color(0xFFF1F5F9), const Color(0xFFEEF2FF)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
        ),
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24.0),
            child: Container(
              constraints: const BoxConstraints(maxWidth: 440),
              padding: const EdgeInsets.all(28.0),
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF1E293B) : Colors.white,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(
                  color: isDark ? Colors.white10 : Colors.black.withValues(alpha: 0.08),
                ),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.08),
                    blurRadius: 32,
                    offset: const Offset(0, 12),
                  ),
                ],
              ),
              child: _isCheckingSession
                  ? const _LoadingSessionWidget()
                  : Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        // Logo & Header
                        Center(
                          child: Container(
                            padding: const EdgeInsets.all(18),
                            decoration: BoxDecoration(
                              gradient: const LinearGradient(
                                colors: [Color(0xFF6366F1), Color(0xFF8B5CF6)],
                              ),
                              shape: BoxShape.circle,
                              boxShadow: [
                                BoxShadow(
                                  color: const Color(0xFF6366F1).withValues(alpha: 0.4),
                                  blurRadius: 20,
                                  offset: const Offset(0, 8),
                                ),
                              ],
                            ),
                            child: const Icon(
                              Icons.shield_rounded,
                              size: 44,
                              color: Colors.white,
                            ),
                          ),
                        ),
                        const SizedBox(height: 20),
                        const Text(
                          'Campus Sentinel',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontSize: 24,
                            fontWeight: FontWeight.bold,
                            letterSpacing: -0.5,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'AI Behavioral Anomaly & CCTV Sentinel',
                          textAlign: TextAlign.center,
                          style: TextStyle(fontSize: 12, color: Colors.grey),
                        ),
                        const SizedBox(height: 16),

                        // Connection Status Badge
                        _ConnectionStatusBadge(latency: _pingLatency),
                        const SizedBox(height: 24),

                        // Campus Name
                        TextField(
                          controller: _campusController,
                          decoration: InputDecoration(
                            labelText: 'Campus / Tenant Name',
                            prefixIcon: const Icon(Icons.location_city_outlined),
                            border: OutlineInputBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                        ),
                        const SizedBox(height: 20),

                        // Login & Signup buttons
                        Row(
                          children: [
                            Expanded(
                              child: ElevatedButton(
                                onPressed: _isLoading ? null : _handleBootstrap,
                                style: ElevatedButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(vertical: 14),
                                  backgroundColor: const Color(0xFF6366F1),
                                  foregroundColor: Colors.white,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                ),
                                child: _isLoading
                                    ? const SizedBox(
                                        width: 18,
                                        height: 18,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                          color: Colors.white,
                                        ),
                                      )
                                    : const Text('Connect & Login'),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),

                        // Demo Mode
                        TextButton.icon(
                          onPressed: _isLoading
                              ? null
                              : () async {
                                  final provider = Provider.of<AppProvider>(context, listen: false);
                                  await provider.setDemoMode(true);
                                  if (context.mounted) _proceedToMainShell(context);
                                },
                          icon: const Icon(Icons.play_circle_fill, size: 18),
                          label: const Text('Continue as Demo User'),
                        ),

                        const Divider(height: 28),

                        // Existing API Key (collapsed by default)
                        GestureDetector(
                          onTap: () => setState(() => _showApiKeyField = !_showApiKeyField),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(
                                _showApiKeyField
                                    ? Icons.keyboard_arrow_up
                                    : Icons.keyboard_arrow_down,
                                size: 16,
                                color: Colors.grey,
                              ),
                              const SizedBox(width: 4),
                              const Text(
                                'Use Existing API Key',
                                style: TextStyle(color: Colors.grey, fontSize: 13),
                              ),
                            ],
                          ),
                        ),

                        if (_showApiKeyField) ...[
                          const SizedBox(height: 12),
                          TextField(
                            controller: _apiKeyController,
                            decoration: InputDecoration(
                              labelText: 'API Key',
                              hintText: 'Paste your tenant API key…',
                              prefixIcon: const Icon(Icons.vpn_key_outlined),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                          ),
                          const SizedBox(height: 12),
                          ElevatedButton.icon(
                            onPressed: _isLoading ? null : _handleApiKeyLogin,
                            icon: const Icon(Icons.login, size: 18),
                            label: const Text('Login with API Key'),
                            style: ElevatedButton.styleFrom(
                              padding: const EdgeInsets.symmetric(vertical: 12),
                              backgroundColor: const Color(0xFF0F766E),
                              foregroundColor: Colors.white,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

class _LoadingSessionWidget extends StatelessWidget {
  const _LoadingSessionWidget();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.symmetric(vertical: 48),
      child: Column(
        children: [
          CircularProgressIndicator(),
          SizedBox(height: 16),
          Text('Connecting to backend…', style: TextStyle(color: Colors.grey)),
        ],
      ),
    );
  }
}

class _ConnectionStatusBadge extends StatelessWidget {
  final int latency; // -2 = unchecked, -1 = offline, >=0 = ms

  const _ConnectionStatusBadge({required this.latency});

  @override
  Widget build(BuildContext context) {
    final isOnline = latency >= 0;
    final isUnchecked = latency == -2;

    Color color;
    String label;
    IconData icon;

    if (isUnchecked) {
      color = Colors.grey;
      label = 'Checking backend…';
      icon = Icons.cloud_outlined;
    } else if (isOnline) {
      color = const Color(0xFF10B981);
      label = 'Backend Online  •  ${latency}ms';
      icon = Icons.cloud_done_outlined;
    } else {
      color = Colors.amber;
      label = 'Backend Offline – Demo mode available';
      icon = Icons.cloud_off_outlined;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(30),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: 14, color: color),
          const SizedBox(width: 6),
          Text(
            label,
            style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w600),
          ),
        ],
      ),
    );
  }
}
