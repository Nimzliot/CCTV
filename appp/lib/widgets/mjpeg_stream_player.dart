import 'dart:async';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import '../models/camera.dart';

class MjpegStreamPlayer extends StatefulWidget {
  final CameraModel camera;
  final String streamUrl;
  final String? frameUrl;
  final String? apiKey;
  final bool isDemoMode;

  const MjpegStreamPlayer({
    super.key,
    required this.camera,
    required this.streamUrl,
    this.frameUrl,
    this.apiKey,
    this.isDemoMode = false,
  });

  @override
  State<MjpegStreamPlayer> createState() => _MjpegStreamPlayerState();
}

class _MjpegStreamPlayerState extends State<MjpegStreamPlayer>
    with SingleTickerProviderStateMixin {
  Timer? _fetchTimer;
  Uint8List? _lastFrameBytes;
  bool _isFetching = false;

  // Animation controller for Demo Mode simulated bounding boxes
  late AnimationController _demoAnimController;

  @override
  void initState() {
    super.initState();
    _demoAnimController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 4),
    )..repeat(reverse: true);

    if (widget.camera.isRunning) {
      _startFetching();
    }
  }

  @override
  void didUpdateWidget(covariant MjpegStreamPlayer oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.camera.isRunning != oldWidget.camera.isRunning ||
        widget.frameUrl != oldWidget.frameUrl ||
        widget.streamUrl != oldWidget.streamUrl) {
      if (widget.camera.isRunning) {
        _startFetching();
      } else {
        _stopFetching();
      }
    }
  }

  void _startFetching() {
    _stopFetching();

    // Fetch snapshot frame every 120ms (~8 FPS)
    _fetchTimer = Timer.periodic(const Duration(milliseconds: 120), (_) {
      _fetchNextFrame();
    });
    _fetchNextFrame();
  }

  void _stopFetching() {
    _fetchTimer?.cancel();
    _fetchTimer = null;
    _isFetching = false;
  }

  Future<void> _fetchNextFrame() async {
    if (_isFetching || !widget.camera.isRunning) return;
    _isFetching = true;

    final baseUrl = widget.frameUrl != null && widget.frameUrl!.isNotEmpty
        ? widget.frameUrl!
        : widget.streamUrl;

    if (baseUrl.isEmpty ||
        (!baseUrl.startsWith('http://') && !baseUrl.startsWith('https://'))) {
      _isFetching = false;
      return;
    }

    final separator = baseUrl.contains('?') ? '&' : '?';
    final timestamp = DateTime.now().millisecondsSinceEpoch;
    final targetUrl = '$baseUrl${separator}_ts=$timestamp';

    try {
      final headers = <String, String>{};
      if (widget.apiKey != null && widget.apiKey!.isNotEmpty) {
        headers['x-api-key'] = widget.apiKey!;
      }

      final response = await http
          .get(Uri.parse(targetUrl), headers: headers)
          .timeout(const Duration(seconds: 3));

      if (response.statusCode == 200 && response.bodyBytes.isNotEmpty) {
        if (mounted) {
          setState(() {
            _lastFrameBytes = response.bodyBytes;
          });
        }
      }
    } catch (_) {
      // Ignored
    } finally {
      _isFetching = false;
    }
  }

  @override
  void dispose() {
    _stopFetching();
    _demoAnimController.dispose();
    super.dispose();
  }

  void _showFullscreen(BuildContext context) {
    showDialog(
      context: context,
      builder: (ctx) => Dialog(
        backgroundColor: Colors.black,
        insetPadding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            AppBar(
              title: Text(widget.camera.name),
              backgroundColor: Colors.black,
              foregroundColor: Colors.white,
              elevation: 0,
              actions: [
                IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.pop(ctx),
                ),
              ],
            ),
            Flexible(
              child: AspectRatio(
                aspectRatio: 16 / 9,
                child: _lastFrameBytes != null
                    ? Image.memory(
                        _lastFrameBytes!,
                        fit: BoxFit.contain,
                        gaplessPlayback: true,
                      )
                    : _SimulatedDemoFeed(
                        camera: widget.camera,
                        anim: _demoAnimController,
                      ),
              ),
            ),
            const SizedBox(height: 12),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    // ── Case 1: Camera Stopped / Offline ──────────────────────────────────────
    if (!widget.camera.isRunning) {
      return Container(
        decoration: const BoxDecoration(
          color: Color(0xFF0F172A),
          borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
        ),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.05),
                  shape: BoxShape.circle,
                ),
                child: const Icon(Icons.videocam_off_rounded,
                    color: Color(0xFF64748B), size: 38),
              ),
              const SizedBox(height: 12),
              const Text(
                'Camera Stream Offline',
                style: TextStyle(
                    color: Colors.white70,
                    fontSize: 14,
                    fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 4),
              Text(
                'Source: ${widget.camera.source}',
                style: const TextStyle(color: Colors.white38, fontSize: 11),
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      );
    }

    // ── Case 2: Frame Bytes Received (Real Video Stream from Backend / demo.mp4)
    if (_lastFrameBytes != null) {
      return Container(
        color: Colors.black,
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.memory(
              _lastFrameBytes!,
              fit: BoxFit.cover,
              gaplessPlayback: true,
            ),
            _buildLiveOverlay(isDemo: widget.isDemoMode),
            Positioned(
              top: 8,
              right: 8,
              child: IconButton(
                icon: const Icon(Icons.fullscreen, color: Colors.white),
                tooltip: 'Expand Stream',
                onPressed: () => _showFullscreen(context),
              ),
            ),
            if (widget.camera.runtime != null) _buildRuntimeBanner(),
          ],
        ),
      );
    }

    // ── Case 3: Offline / Loading / Fallback Preview ─────────────────────────
    final isUrlAvailable = (widget.frameUrl != null && widget.frameUrl!.isNotEmpty) ||
        (widget.streamUrl.isNotEmpty && widget.streamUrl.startsWith('http'));

    if (isUrlAvailable) {
      return Container(
        color: const Color(0xFF0F172A),
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(
                width: 28,
                height: 28,
                child: CircularProgressIndicator(
                  strokeWidth: 2.5,
                  color: Color(0xFF6366F1),
                ),
              ),
              const SizedBox(height: 14),
              const Text(
                'Connecting to Backend Video Stream…',
                style: TextStyle(
                    color: Colors.white70,
                    fontSize: 13,
                    fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 4),
              Text(
                'Source: ${widget.camera.source}',
                style: const TextStyle(color: Colors.white38, fontSize: 11),
              ),
            ],
          ),
        ),
      );
    }

    // Pure Demo Offline Simulated Canvas
    return Stack(
      fit: StackFit.expand,
      children: [
        _SimulatedDemoFeed(
          camera: widget.camera,
          anim: _demoAnimController,
        ),
        _buildLiveOverlay(isDemo: true),
      ],
    );
  }

  Widget _buildRuntimeBanner() {
    return Positioned(
      bottom: 8,
      left: 8,
      right: 8,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: 0.70),
          borderRadius: BorderRadius.circular(8),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Row(
              children: [
                const Icon(Icons.person, size: 13, color: Color(0xFF6366F1)),
                const SizedBox(width: 4),
                Text(
                  '${widget.camera.runtime!.personCount} person(s)',
                  style: const TextStyle(
                      color: Colors.white,
                      fontSize: 11,
                      fontWeight: FontWeight.w600),
                ),
              ],
            ),
            Row(
              children: [
                const Icon(Icons.directions_run,
                    size: 13, color: Colors.amberAccent),
                const SizedBox(width: 4),
                Text(
                  widget.camera.runtime!.activity.toUpperCase(),
                  style: const TextStyle(
                      color: Colors.amberAccent,
                      fontSize: 11,
                      fontWeight: FontWeight.bold),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildLiveOverlay({required bool isDemo}) {
    return Positioned(
      top: 10,
      left: 10,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: 0.75),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: isDemo
                ? Colors.amber.withValues(alpha: 0.5)
                : Colors.redAccent.withValues(alpha: 0.5),
            width: 1,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(
                color: isDemo ? Colors.amber : Colors.redAccent,
                shape: BoxShape.circle,
              ),
            ),
            const SizedBox(width: 6),
            Text(
              isDemo ? 'SIMULATED DEMO FEED' : 'LIVE AI DETECT',
              style: TextStyle(
                color: isDemo ? Colors.amber : Colors.white,
                fontSize: 10,
                fontWeight: FontWeight.bold,
                letterSpacing: 0.5,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Simulated AI Canvas Stream for Demo Mode / Offline Preview
class _SimulatedDemoFeed extends StatelessWidget {
  final CameraModel camera;
  final Animation<double> anim;

  const _SimulatedDemoFeed({
    required this.camera,
    required this.anim,
  });

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: anim,
      builder: (context, child) {
        final progress = anim.value;
        return Container(
          decoration: const BoxDecoration(
            color: Color(0xFF020617),
          ),
          child: CustomPaint(
            painter: _DemoCanvasPainter(
              progress: progress,
              personCount: camera.runtime?.personCount ?? 2,
              activity: camera.runtime?.activity ?? 'walking',
            ),
          ),
        );
      },
    );
  }
}

class _DemoCanvasPainter extends CustomPainter {
  final double progress;
  final int personCount;
  final String activity;

  _DemoCanvasPainter({
    required this.progress,
    required this.personCount,
    required this.activity,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final gridPaint = Paint()
      ..color = const Color(0xFF1E293B).withValues(alpha: 0.4)
      ..strokeWidth = 1.0;

    // Draw grid background lines
    const step = 40.0;
    for (double x = 0; x < size.width; x += step) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), gridPaint);
    }
    for (double y = 0; y < size.height; y += step) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), gridPaint);
    }

    // Scanning line effect
    final scanY = progress * size.height;
    final scanPaint = Paint()
      ..color = const Color(0xFF6366F1).withValues(alpha: 0.3)
      ..strokeWidth = 2.0;
    canvas.drawLine(Offset(0, scanY), Offset(size.width, scanY), scanPaint);

    // Draw Simulated Persons with YOLO Bounding Boxes
    final boxPaint = Paint()
      ..color = const Color(0xFF10B981)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.0;

    final boxFill = Paint()
      ..color = const Color(0xFF10B981).withValues(alpha: 0.12);

    final fontStyle = TextStyle(
      color: Colors.white,
      fontSize: 10,
      backgroundColor: const Color(0xFF10B981),
      fontWeight: FontWeight.bold,
    );

    // Person 1 (moving across canvas)
    final p1X = (0.2 + progress * 0.4) * size.width;
    final p1Y = 0.25 * size.height;
    final rect1 = Rect.fromLTWH(p1X, p1Y, 65, 120);

    canvas.drawRect(rect1, boxFill);
    canvas.drawRect(rect1, boxPaint);

    final textSpan1 = TextSpan(text: ' Person 94% • $activity ', style: fontStyle);
    final textPainter1 = TextPainter(
      text: textSpan1,
      textDirection: TextDirection.ltr,
    )..layout();
    textPainter1.paint(canvas, Offset(p1X, p1Y - 16));

    // Person 2
    if (personCount >= 2) {
      final p2X = (0.65 - progress * 0.15) * size.width;
      final p2Y = 0.35 * size.height;
      final rect2 = Rect.fromLTWH(p2X, p2Y, 70, 130);

      final boxPaint2 = Paint()
        ..color = const Color(0xFF6366F1)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 2.0;
      final boxFill2 = Paint()
        ..color = const Color(0xFF6366F1).withValues(alpha: 0.12);

      canvas.drawRect(rect2, boxFill2);
      canvas.drawRect(rect2, boxPaint2);

      final textSpan2 = TextSpan(
        text: ' Person 89% • standing ',
        style: fontStyle.copyWith(backgroundColor: const Color(0xFF6366F1)),
      );
      final textPainter2 = TextPainter(
        text: textSpan2,
        textDirection: TextDirection.ltr,
      )..layout();
      textPainter2.paint(canvas, Offset(p2X, p2Y - 16));
    }
  }

  @override
  bool shouldRepaint(covariant _DemoCanvasPainter oldDelegate) {
    return oldDelegate.progress != progress;
  }
}
