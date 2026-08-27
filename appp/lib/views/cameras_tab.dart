import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import 'package:provider/provider.dart';
import '../models/camera.dart';
import '../providers/app_provider.dart';
import '../widgets/mjpeg_stream_player.dart';

class CamerasTab extends StatefulWidget {
  const CamerasTab({super.key});

  @override
  State<CamerasTab> createState() => _CamerasTabState();
}

class _CamerasTabState extends State<CamerasTab> {
  String _searchQuery = '';
  String _selectedCategory = 'all'; // 'all', 'webcam', 'upload', 'rtsp'
  bool _compactPhoneMode = false;

  @override
  void initState() {
    super.initState();
    _compactPhoneMode = false;
    _selectedCategory = 'all';
    _searchQuery = '';
  }

  void _showAddCameraDialog(BuildContext context) {
    final nameController = TextEditingController();
    final sourceController = TextEditingController(text: '0');
    final provider = Provider.of<AppProvider>(context, listen: false);
    Uint8List? pickedFileBytes;
    String? pickedFilePath;
    String? pickedFileName;
    String selectedPreset = 'webcam_front'; // 'webcam_front', 'webcam_back', 'upload', 'demo', 'rtsp'

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
          title: Row(
            children: const [
              Icon(Icons.video_call_rounded, color: Color(0xFF6366F1), size: 26),
              SizedBox(width: 10),
              Text('Add CCTV Camera Feed', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 18)),
            ],
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                TextField(
                  controller: nameController,
                  decoration: InputDecoration(
                    labelText: 'Camera Name',
                    hintText: 'e.g. Main Entrance Webcam',
                    prefixIcon: const Icon(Icons.videocam_outlined),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                  ),
                ),
                const SizedBox(height: 16),

                const Text('Source Type',
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                const SizedBox(height: 8),

                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ChoiceChip(
                      avatar: const Icon(Icons.camera_front_outlined, size: 16),
                      label: const Text('Selfie / Front Cam'),
                      selected: selectedPreset == 'webcam_front',
                      selectedColor: const Color(0xFF6366F1).withValues(alpha: 0.2),
                      onSelected: (sel) {
                        if (sel) {
                          setDialogState(() {
                            selectedPreset = 'webcam_front';
                            sourceController.text = '0';
                            pickedFileBytes = null;
                            pickedFilePath = null;
                            pickedFileName = null;
                            if (nameController.text.isEmpty || nameController.text.contains('Webcam')) {
                              nameController.text = 'Front Selfie Webcam';
                            }
                          });
                        }
                      },
                    ),
                    ChoiceChip(
                      avatar: const Icon(Icons.camera_rear_outlined, size: 16),
                      label: const Text('Back / External Cam'),
                      selected: selectedPreset == 'webcam_back',
                      selectedColor: const Color(0xFF6366F1).withValues(alpha: 0.2),
                      onSelected: (sel) {
                        if (sel) {
                          setDialogState(() {
                            selectedPreset = 'webcam_back';
                            sourceController.text = '1';
                            pickedFileBytes = null;
                            pickedFilePath = null;
                            pickedFileName = null;
                            if (nameController.text.isEmpty || nameController.text.contains('Webcam')) {
                              nameController.text = 'Back External Camera';
                            }
                          });
                        }
                      },
                    ),
                    ChoiceChip(
                      avatar: const Icon(Icons.play_circle_outline, size: 16),
                      label: const Text('Demo Video'),
                      selected: selectedPreset == 'demo',
                      selectedColor: const Color(0xFF6366F1).withValues(alpha: 0.2),
                      onSelected: (sel) {
                        if (sel) {
                          setDialogState(() {
                            selectedPreset = 'demo';
                            sourceController.text = 'demo.mp4';
                            pickedFileBytes = null;
                            pickedFilePath = null;
                            pickedFileName = null;
                            if (nameController.text.isEmpty) {
                              nameController.text = 'AI Detection Demo Stream';
                            }
                          });
                        }
                      },
                    ),
                    ChoiceChip(
                      avatar: const Icon(Icons.upload_file_outlined, size: 16),
                      label: const Text('Upload Video'),
                      selected: selectedPreset == 'upload',
                      selectedColor: const Color(0xFF6366F1).withValues(alpha: 0.2),
                      onSelected: (sel) {
                        if (sel) {
                          setDialogState(() {
                            selectedPreset = 'upload';
                          });
                        }
                      },
                    ),
                    ChoiceChip(
                      avatar: const Icon(Icons.link_rounded, size: 16),
                      label: const Text('RTSP Stream'),
                      selected: selectedPreset == 'rtsp',
                      selectedColor: const Color(0xFF6366F1).withValues(alpha: 0.2),
                      onSelected: (sel) {
                        if (sel) {
                          setDialogState(() {
                            selectedPreset = 'rtsp';
                            sourceController.text = 'rtsp://...';
                            pickedFileBytes = null;
                            pickedFilePath = null;
                            pickedFileName = null;
                          });
                        }
                      },
                    ),
                  ],
                ),
                const SizedBox(height: 16),

                if (selectedPreset == 'webcam_front' || selectedPreset == 'webcam_back') ...[
                  TextField(
                    controller: sourceController,
                    keyboardType: TextInputType.number,
                    decoration: InputDecoration(
                      labelText: 'Webcam Device Index (0 = Front/Selfie, 1 = Back/External)',
                      hintText: '0',
                      prefixIcon: const Icon(Icons.memory),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                  ),
                ] else if (selectedPreset == 'rtsp') ...[
                  TextField(
                    controller: sourceController,
                    decoration: InputDecoration(
                      labelText: 'RTSP Stream URL',
                      hintText: 'rtsp://admin:pass@192.168.1.100:554/stream1',
                      prefixIcon: const Icon(Icons.wifi_tethering),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                    ),
                  ),
                ] else if (selectedPreset == 'upload') ...[
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () async {
                            final result = await FilePicker.platform.pickFiles(
                              type: FileType.custom,
                              allowedExtensions: ['mp4', 'avi', 'mov', 'mkv', 'webm'],
                              withData: true,
                            );
                            if (result != null && result.files.isNotEmpty) {
                              final file = result.files.single;
                              setDialogState(() {
                                pickedFileBytes = file.bytes;
                                pickedFilePath = file.path;
                                pickedFileName = file.name;
                                if (nameController.text.isEmpty) {
                                  nameController.text = file.name;
                                }
                              });
                            }
                          },
                          icon: const Icon(Icons.upload_file, size: 18),
                          label: Text(
                            pickedFileName ?? 'Select Local Video File…',
                            overflow: TextOverflow.ellipsis,
                          ),
                          style: OutlinedButton.styleFrom(
                            padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                          ),
                        ),
                      ),
                      if (pickedFileName != null) ...[
                        const SizedBox(width: 8),
                        IconButton(
                          onPressed: () => setDialogState(() {
                            pickedFileBytes = null;
                            pickedFilePath = null;
                            pickedFileName = null;
                          }),
                          icon: const Icon(Icons.close, size: 18),
                        ),
                      ],
                    ],
                  ),
                  if (pickedFileName != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 8),
                      child: Row(
                        children: [
                          const Icon(Icons.check_circle, color: Colors.green, size: 16),
                          const SizedBox(width: 6),
                          Expanded(
                            child: Text(
                              'Selected: $pickedFileName',
                              style: const TextStyle(fontSize: 12, color: Colors.green, fontWeight: FontWeight.w600),
                              overflow: TextOverflow.ellipsis,
                            ),
                          ),
                        ],
                      ),
                    ),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            ElevatedButton.icon(
              onPressed: () async {
                final name = nameController.text.trim().isEmpty
                    ? 'Camera Feed'
                    : nameController.text.trim();
                final nav = Navigator.of(ctx);

                if (selectedPreset == 'upload') {
                  if (pickedFileBytes != null) {
                    await provider.uploadCameraBytes(name, pickedFileBytes!, pickedFileName ?? 'uploaded_video.mp4');
                  } else if (pickedFilePath != null) {
                    await provider.uploadCamera(name, pickedFilePath!);
                  }
                } else {
                  String src = sourceController.text.trim();
                  if (selectedPreset == 'webcam_front') {
                    src = '0';
                  } else if (selectedPreset == 'webcam_back') {
                    src = '1';
                  }
                  await provider.addCamera(name, src.isEmpty ? '0' : src);
                }
                nav.pop();
              },
              icon: const Icon(Icons.add, size: 18),
              label: const Text('Add Camera'),
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF6366F1),
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  List<CameraModel> _filterCameras(List<CameraModel> cameras) {
    return cameras.where((cam) {
      final matchesSearch = _searchQuery.isEmpty ||
          cam.name.toLowerCase().contains(_searchQuery.toLowerCase()) ||
          cam.source.toLowerCase().contains(_searchQuery.toLowerCase());

      if (!matchesSearch) return false;

      if (_selectedCategory == 'webcam') {
        return cam.source.startsWith('0') ||
            cam.source.startsWith('1') ||
            cam.source.toLowerCase().contains('webcam') ||
            cam.source.toLowerCase().contains('cam');
      } else if (_selectedCategory == 'upload') {
        return cam.source.contains('uploads') ||
            cam.source.endsWith('.mp4') ||
            cam.source.endsWith('.avi');
      } else if (_selectedCategory == 'rtsp') {
        return cam.source.startsWith('rtsp://') || cam.source.startsWith('http');
      }

      return true;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final provider = Provider.of<AppProvider>(context);
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final filteredCameras = _filterCameras(provider.cameras);
    final isPhoneScreen = MediaQuery.of(context).size.width < 600;

    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _showAddCameraDialog(context),
        backgroundColor: const Color(0xFF6366F1),
        foregroundColor: Colors.white,
        icon: const Icon(Icons.add_a_photo_outlined),
        label: const Text('Add Camera', style: TextStyle(fontWeight: FontWeight.bold)),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          children: [
            // Controls Bar: Search & Category Chips
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: isDark ? const Color(0xFF1E293B) : Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(
                  color: isDark ? Colors.white.withValues(alpha: 0.08) : Colors.black.withValues(alpha: 0.05),
                ),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.03),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Column(
                children: [
                  // Search Input
                  TextField(
                    onChanged: (val) => setState(() => _searchQuery = val),
                    decoration: InputDecoration(
                      hintText: 'Search camera by name or source…',
                      prefixIcon: const Icon(Icons.search, size: 20),
                      suffixIcon: _searchQuery.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.clear, size: 18),
                              onPressed: () => setState(() => _searchQuery = ''),
                            )
                          : null,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(14),
                        borderSide: BorderSide.none,
                      ),
                      filled: true,
                      fillColor: (isDark ? Colors.black : Colors.grey[100])?.withValues(alpha: 0.5),
                      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                    ),
                  ),
                  const SizedBox(height: 12),

                  // Category & Phone Comfort View Mode Filters
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: [
                        // Phone View Mode Toggle Chip
                        ChoiceChip(
                          avatar: Icon(
                            _compactPhoneMode == true ? Icons.phone_android : Icons.videocam,
                            size: 16,
                            color: _compactPhoneMode == true ? Colors.white : const Color(0xFF10B981),
                          ),
                          label: Text(_compactPhoneMode == true ? 'Phone Details View' : 'Video View'),
                          selected: _compactPhoneMode == true,
                          selectedColor: const Color(0xFF10B981),
                          labelStyle: TextStyle(
                            color: _compactPhoneMode == true ? Colors.white : Colors.black87,
                            fontWeight: _compactPhoneMode == true ? FontWeight.bold : FontWeight.normal,
                            fontSize: 12,
                          ),
                          onSelected: (val) => setState(() => _compactPhoneMode = val == true),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                        ),
                        const SizedBox(width: 8),

                        _buildFilterChip('All Feeds', 'all', Icons.videocam, provider.cameras.length),
                        const SizedBox(width: 8),
                        _buildFilterChip('Live Webcams', 'webcam', Icons.camera_alt_outlined, null),
                        const SizedBox(width: 8),
                        _buildFilterChip('Uploaded Videos', 'upload', Icons.video_file_outlined, null),
                        const SizedBox(width: 8),
                        _buildFilterChip('RTSP Streams', 'rtsp', Icons.cell_tower_outlined, null),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),

            // Camera Cards Feed
            Expanded(
              child: filteredCameras.isEmpty
                  ? Center(
                      child: Padding(
                        padding: const EdgeInsets.all(24.0),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              padding: const EdgeInsets.all(20),
                              decoration: BoxDecoration(
                                color: (isDark ? Colors.white : Colors.black).withValues(alpha: 0.05),
                                shape: BoxShape.circle,
                              ),
                              child: const Icon(Icons.videocam_off_outlined, size: 52, color: Colors.grey),
                            ),
                            const SizedBox(height: 16),
                            Text(
                              provider.cameras.isEmpty ? 'No Camera Feeds Connected' : 'No Matching Cameras Found',
                              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              provider.cameras.isEmpty
                                  ? 'Connect your local webcam (Cam 0), upload a video, or add an RTSP stream to start real-time YOLO behavioral anomaly detection.'
                                  : 'Try adjusting your search query or category filter.',
                              textAlign: TextAlign.center,
                              style: const TextStyle(color: Colors.grey, fontSize: 13),
                            ),
                            const SizedBox(height: 20),
                            if (provider.cameras.isEmpty)
                              ElevatedButton.icon(
                                onPressed: () => _showAddCameraDialog(context),
                                icon: const Icon(Icons.video_call),
                                label: const Text('Add Live Camera Feed'),
                                style: ElevatedButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
                                  backgroundColor: const Color(0xFF6366F1),
                                  foregroundColor: Colors.white,
                                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                                ),
                              ),
                          ],
                        ),
                      ),
                    )
                  : ListView.builder(
                      itemCount: filteredCameras.length,
                      itemBuilder: (context, index) {
                        final camera = filteredCameras[index];
                        final effectiveKey = provider.apiKey ?? 'demo-key';
                        final streamUrl = provider.apiService.getCameraStreamUrl(effectiveKey, camera.id);
                        final frameUrl = provider.apiService.getCameraFrameUrl(effectiveKey, camera.id);

                        return Container(
                          margin: const EdgeInsets.only(bottom: 20),
                          decoration: BoxDecoration(
                            color: isDark ? const Color(0xFF1E293B) : Colors.white,
                            borderRadius: BorderRadius.circular(24),
                            border: Border.all(
                              color: isDark ? Colors.white.withValues(alpha: 0.08) : Colors.black.withValues(alpha: 0.06),
                            ),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withValues(alpha: 0.05),
                                blurRadius: 14,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              // Video Stream Player (Capped Height for Comfort or Hidden in Phone Compact Mode)
                              if (!_compactPhoneMode)
                                ClipRRect(
                                  borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
                                  child: ConstrainedBox(
                                    constraints: const BoxConstraints(maxHeight: 210),
                                    child: AspectRatio(
                                      aspectRatio: 16 / 9,
                                      child: MjpegStreamPlayer(
                                        camera: camera,
                                        streamUrl: streamUrl,
                                        frameUrl: frameUrl,
                                        apiKey: provider.apiKey,
                                        isDemoMode: provider.isDemoMode,
                                      ),
                                    ),
                                  ),
                                ),

                              // Camera Header Info & Action Controls
                              Padding(
                                padding: const EdgeInsets.all(18),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Row(
                                                children: [
                                                  if (camera.isRunning)
                                                    Container(
                                                      margin: const EdgeInsets.only(right: 8),
                                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                                      decoration: BoxDecoration(
                                                        color: const Color(0xFF10B981).withValues(alpha: 0.15),
                                                        borderRadius: BorderRadius.circular(12),
                                                        border: Border.all(color: const Color(0xFF10B981)),
                                                      ),
                                                      child: Row(
                                                        children: [
                                                          Container(
                                                            width: 6,
                                                            height: 6,
                                                            decoration: const BoxDecoration(
                                                              color: Color(0xFF10B981),
                                                              shape: BoxShape.circle,
                                                            ),
                                                          ),
                                                          const SizedBox(width: 4),
                                                          const Text('LIVE',
                                                              style: TextStyle(
                                                                  color: Color(0xFF10B981),
                                                                  fontSize: 9,
                                                                  fontWeight: FontWeight.bold)),
                                                        ],
                                                      ),
                                                    ),
                                                  Expanded(
                                                    child: Text(
                                                      camera.name,
                                                      style: const TextStyle(
                                                        fontWeight: FontWeight.bold,
                                                        fontSize: 17,
                                                      ),
                                                      overflow: TextOverflow.ellipsis,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                              const SizedBox(height: 4),
                                              Row(
                                                children: [
                                                  Icon(
                                                    camera.source.startsWith('0') ||
                                                            camera.source.contains('webcam')
                                                        ? Icons.camera_alt_outlined
                                                        : camera.source.contains('uploads')
                                                            ? Icons.video_file_outlined
                                                            : Icons.cell_tower_outlined,
                                                    size: 14,
                                                    color: const Color(0xFF6366F1),
                                                  ),
                                                  const SizedBox(width: 6),
                                                  Expanded(
                                                    child: Text(
                                                      'Source: ${camera.source}',
                                                      style: TextStyle(
                                                          fontSize: 12,
                                                          color: isDark ? Colors.white60 : Colors.grey[600],
                                                          fontWeight: FontWeight.w500),
                                                      overflow: TextOverflow.ellipsis,
                                                    ),
                                                  ),
                                                ],
                                              ),
                                            ],
                                          ),
                                        ),
                                        const SizedBox(width: 12),

                                        // Action Buttons: Start / Stop & Delete
                                        Row(
                                          children: [
                                            ElevatedButton.icon(
                                              onPressed: () => provider.toggleCamera(camera),
                                              style: ElevatedButton.styleFrom(
                                                padding: const EdgeInsets.symmetric(
                                                    horizontal: 14, vertical: 10),
                                                backgroundColor: camera.isRunning
                                                    ? const Color(0xFFEF4444)
                                                    : const Color(0xFF10B981),
                                                foregroundColor: Colors.white,
                                                elevation: 3,
                                                shape: RoundedRectangleBorder(
                                                  borderRadius: BorderRadius.circular(14),
                                                ),
                                              ),
                                              icon: Icon(
                                                camera.isRunning
                                                    ? Icons.stop_circle_outlined
                                                    : Icons.play_circle_fill,
                                                size: 18,
                                              ),
                                              label: Text(
                                                camera.isRunning ? 'Stop Feed' : 'Start Feed',
                                                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                                              ),
                                            ),
                                            const SizedBox(width: 8),
                                            IconButton(
                                              tooltip: 'Delete Camera',
                                              onPressed: () async {
                                                final confirm = await showDialog<bool>(
                                                  context: context,
                                                  builder: (ctx) => AlertDialog(
                                                    title: const Text('Delete Camera?'),
                                                    content: Text('Are you sure you want to remove "${camera.name}"?'),
                                                    actions: [
                                                      TextButton(
                                                        onPressed: () => Navigator.pop(ctx, false),
                                                        child: const Text('Cancel'),
                                                      ),
                                                      ElevatedButton(
                                                        onPressed: () => Navigator.pop(ctx, true),
                                                        style: ElevatedButton.styleFrom(
                                                          backgroundColor: const Color(0xFFEF4444),
                                                          foregroundColor: Colors.white,
                                                        ),
                                                        child: const Text('Delete'),
                                                      ),
                                                    ],
                                                  ),
                                                );
                                                if (confirm == true) {
                                                  await provider.deleteCamera(camera);
                                                }
                                              },
                                              icon: const Icon(Icons.delete_outline_rounded, color: Colors.redAccent, size: 20),
                                            ),
                                          ],
                                        ),
                                      ],
                                    ),

                                    // Live Detection Metrics Grid (Responsive 2x2 on Mobile for High Readability)
                                    if (camera.isRunning && camera.runtime != null) ...[
                                      const Divider(height: 24),
                                      isPhoneScreen
                                          ? Column(
                                              children: [
                                                Row(
                                                  children: [
                                                    Expanded(
                                                      child: _buildPhoneMetricTile(
                                                        'Persons Detected',
                                                        '${camera.runtime!.personCount}',
                                                        Icons.people_alt_outlined,
                                                        const Color(0xFF6366F1),
                                                        isDark,
                                                      ),
                                                    ),
                                                    const SizedBox(width: 10),
                                                    Expanded(
                                                      child: _buildPhoneMetricTile(
                                                        'Dominant Activity',
                                                        camera.runtime!.activity.toUpperCase(),
                                                        Icons.directions_run_outlined,
                                                        Colors.amber[700]!,
                                                        isDark,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                                const SizedBox(height: 10),
                                                Row(
                                                  children: [
                                                    Expanded(
                                                      child: _buildPhoneMetricTile(
                                                        'Movement Speed',
                                                        '${camera.runtime!.avgSpeedPxS.toStringAsFixed(1)} px/s',
                                                        Icons.speed_outlined,
                                                        Colors.teal,
                                                        isDark,
                                                      ),
                                                    ),
                                                    const SizedBox(width: 10),
                                                    Expanded(
                                                      child: _buildPhoneMetricTile(
                                                        'AI Confidence',
                                                        '${(camera.runtime!.confidence * 100).toStringAsFixed(0)}%',
                                                        Icons.verified_outlined,
                                                        Colors.green,
                                                        isDark,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ],
                                            )
                                          : Row(
                                              mainAxisAlignment: MainAxisAlignment.spaceAround,
                                              children: [
                                                _buildRuntimeItem(
                                                  'Persons',
                                                  '${camera.runtime!.personCount}',
                                                  Icons.people_alt_outlined,
                                                  const Color(0xFF6366F1),
                                                ),
                                                _buildRuntimeItem(
                                                  'Activity',
                                                  camera.runtime!.activity.toUpperCase(),
                                                  Icons.directions_run_outlined,
                                                  Colors.amber[700]!,
                                                ),
                                                _buildRuntimeItem(
                                                  'Speed',
                                                  '${camera.runtime!.avgSpeedPxS.toStringAsFixed(1)} px/s',
                                                  Icons.speed_outlined,
                                                  Colors.teal,
                                                ),
                                                _buildRuntimeItem(
                                                  'Confidence',
                                                  '${(camera.runtime!.confidence * 100).toStringAsFixed(0)}%',
                                                  Icons.verified_outlined,
                                                  Colors.green,
                                                ),
                                              ],
                                            ),
                                    ],

                                    if (camera.lastError != null) ...[
                                      const SizedBox(height: 12),
                                      Container(
                                        padding: const EdgeInsets.all(12),
                                        decoration: BoxDecoration(
                                          color: Colors.redAccent.withValues(alpha: 0.1),
                                          borderRadius: BorderRadius.circular(12),
                                          border: Border.all(
                                              color: Colors.redAccent.withValues(alpha: 0.3)),
                                        ),
                                        child: Row(
                                          children: [
                                            const Icon(Icons.error_outline,
                                                color: Colors.redAccent, size: 18),
                                            const SizedBox(width: 10),
                                            Expanded(
                                              child: Text(
                                                camera.lastError!,
                                                style: const TextStyle(
                                                    color: Colors.redAccent,
                                                    fontSize: 12,
                                                    fontWeight: FontWeight.w600),
                                                overflow: TextOverflow.ellipsis,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildFilterChip(String label, String categoryKey, IconData icon, int? count) {
    final isSelected = _selectedCategory == categoryKey;
    return ChoiceChip(
      avatar: Icon(icon, size: 16, color: isSelected ? Colors.white : const Color(0xFF6366F1)),
      label: Text(count != null ? '$label ($count)' : label),
      selected: isSelected,
      selectedColor: const Color(0xFF6366F1),
      labelStyle: TextStyle(
        color: isSelected ? Colors.white : Colors.black87,
        fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
        fontSize: 12,
      ),
      onSelected: (sel) {
        if (sel) {
          setState(() => _selectedCategory = categoryKey);
        }
      },
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    );
  }

  Widget _buildPhoneMetricTile(String title, String value, IconData icon, Color color, bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: (isDark ? Colors.black : Colors.grey[100])?.withValues(alpha: 0.5),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: color.withValues(alpha: 0.25)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.15),
              shape: BoxShape.circle,
            ),
            child: Icon(icon, size: 16, color: color),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  value,
                  style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  title,
                  style: TextStyle(color: isDark ? Colors.white60 : Colors.grey[600], fontSize: 10, fontWeight: FontWeight.w500),
                  overflow: TextOverflow.ellipsis,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRuntimeItem(
      String title, String value, IconData icon, Color color) {
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: color.withValues(alpha: 0.12),
            shape: BoxShape.circle,
          ),
          child: Icon(icon, size: 16, color: color),
        ),
        const SizedBox(height: 4),
        Text(value,
            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
        Text(title, style: const TextStyle(color: Colors.grey, fontSize: 10)),
      ],
    );
  }
}

