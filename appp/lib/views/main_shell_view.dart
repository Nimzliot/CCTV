import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../providers/app_provider.dart';
import 'alerts_tab.dart';
import 'cameras_tab.dart';
import 'dashboard_tab.dart';
import 'reports_tab.dart';
import 'settings_tab.dart';
import 'login_view.dart';

class MainShellView extends StatefulWidget {
  const MainShellView({super.key});

  @override
  State<MainShellView> createState() => _MainShellViewState();
}

class _MainShellViewState extends State<MainShellView> {
  int _currentIndex = 0;

  final List<Widget> _tabs = const [
    DashboardTab(),
    CamerasTab(),
    AlertsTab(),
    ReportsTab(),
    SettingsTab(),
  ];

  final List<String> _titles = const [
    'Dashboard Overview',
    'CCTV Camera Manager',
    'Anomaly Alerts Feed',
    'Behavioral Reports',
    'App Settings',
  ];

  @override
  Widget build(BuildContext context) {
    final provider = Provider.of<AppProvider>(context);

    return Scaffold(
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              _titles[_currentIndex],
              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 18),
            ),
            Text(
              provider.tenantName,
              style: const TextStyle(fontSize: 11, color: Colors.grey),
            ),
          ],
        ),
        actions: [
          // Live / Demo status chip
          _ConnectionChip(
            isDemo: provider.isDemoMode,
            isConnected: provider.isConnectedToBackend,
          ),
          const SizedBox(width: 4),

          // Refresh / Loading indicator
          if (provider.isLoading)
            const Padding(
              padding: EdgeInsets.all(16.0),
              child: SizedBox(
                width: 18,
                height: 18,
                child: CircularProgressIndicator(strokeWidth: 2),
              ),
            )
          else
            IconButton(
              icon: const Icon(Icons.refresh),
              tooltip: 'Refresh Data',
              onPressed: () => provider.refreshAllData(),
            ),

          // Logout
          PopupMenuButton<String>(
            icon: const Icon(Icons.more_vert),
            onSelected: (value) async {
              if (value == 'logout') {
                await provider.clearSession();
                if (context.mounted) {
                  Navigator.of(context).pushReplacement(
                    MaterialPageRoute(builder: (_) => const LoginView()),
                  );
                }
              } else if (value == 'demo') {
                await provider.setDemoMode(!provider.isDemoMode);
              }
            },
            itemBuilder: (_) => [
              PopupMenuItem(
                value: 'demo',
                child: Row(
                  children: [
                    Icon(
                      provider.isDemoMode ? Icons.wifi : Icons.play_circle_outline,
                      size: 18,
                    ),
                    const SizedBox(width: 8),
                    Text(provider.isDemoMode ? 'Switch to Live Mode' : 'Switch to Demo Mode'),
                  ],
                ),
              ),
              const PopupMenuItem(
                value: 'logout',
                child: Row(
                  children: [
                    Icon(Icons.logout, size: 18, color: Colors.redAccent),
                    SizedBox(width: 8),
                    Text('Logout', style: TextStyle(color: Colors.redAccent)),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: IndexedStack(
        index: _currentIndex,
        children: _tabs,
      ),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _currentIndex,
        onTap: (index) => setState(() => _currentIndex = index),
        type: BottomNavigationBarType.fixed,
        selectedItemColor: const Color(0xFF6366F1),
        unselectedItemColor: Colors.grey,
        items: const [
          BottomNavigationBarItem(
            icon: Icon(Icons.dashboard_outlined),
            activeIcon: Icon(Icons.dashboard),
            label: 'Dashboard',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.videocam_outlined),
            activeIcon: Icon(Icons.videocam),
            label: 'Cameras',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.notifications_outlined),
            activeIcon: Icon(Icons.notifications),
            label: 'Alerts',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.auto_awesome_outlined),
            activeIcon: Icon(Icons.auto_awesome),
            label: 'Reports',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.settings_outlined),
            activeIcon: Icon(Icons.settings),
            label: 'Settings',
          ),
        ],
      ),
    );
  }
}

class _ConnectionChip extends StatelessWidget {
  final bool isDemo;
  final bool isConnected;

  const _ConnectionChip({required this.isDemo, required this.isConnected});

  @override
  Widget build(BuildContext context) {
    final Color color;
    final String label;
    final IconData icon;

    if (isDemo) {
      color = Colors.amber;
      label = 'DEMO';
      icon = Icons.play_circle_fill;
    } else if (isConnected) {
      color = const Color(0xFF10B981);
      label = 'LIVE';
      icon = Icons.circle;
    } else {
      color = Colors.grey;
      label = 'OFFLINE';
      icon = Icons.cloud_off;
    }

    return Container(
      margin: const EdgeInsets.symmetric(vertical: 10),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 8, color: color),
          const SizedBox(width: 5),
          Text(
            label,
            style: TextStyle(
              color: color,
              fontSize: 10,
              fontWeight: FontWeight.bold,
              letterSpacing: 0.5,
            ),
          ),
        ],
      ),
    );
  }
}
