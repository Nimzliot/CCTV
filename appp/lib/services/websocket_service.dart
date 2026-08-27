import 'dart:async';
import 'dart:convert';
import 'dart:math';
import 'package:flutter/foundation.dart';
import 'package:web_socket_channel/web_socket_channel.dart';
import '../models/alert.dart';

class AlertWebSocketService {
  WebSocketChannel? _channel;
  final StreamController<AlertModel> _alertController =
      StreamController<AlertModel>.broadcast();
  final ValueNotifier<bool> isConnected = ValueNotifier(false);

  String? _wsUrl;
  bool _disposed = false;
  int _retryDelay = 2; // seconds, doubles on each failure up to 60s

  Stream<AlertModel> get alertStream => _alertController.stream;

  /// Connect (or reconnect) to the given WebSocket URL.
  void connect(String wsUrl) {
    _wsUrl = wsUrl;
    _retryDelay = 2;
    _connect();
  }

  void _connect() {
    if (_disposed || _wsUrl == null) return;
    _closeChannel();

    try {
      final uri = Uri.parse(_wsUrl!);
      _channel = WebSocketChannel.connect(uri);
      isConnected.value = true;
      _retryDelay = 2; // reset on success

      _channel!.stream.listen(
        (message) {
          try {
            final json = jsonDecode(message as String) as Map<String, dynamic>;
            final alert = AlertModel.fromJson(json);
            _alertController.add(alert);
          } catch (_) {
            // Ignore unparseable frames (ping/pong, etc.)
          }
        },
        onError: (error) {
          isConnected.value = false;
          _scheduleReconnect();
        },
        onDone: () {
          isConnected.value = false;
          if (!_disposed) _scheduleReconnect();
        },
        cancelOnError: true,
      );
    } catch (_) {
      isConnected.value = false;
      _scheduleReconnect();
    }
  }

  void _scheduleReconnect() {
    if (_disposed) return;
    final delay = Duration(seconds: _retryDelay);
    _retryDelay = min(_retryDelay * 2, 60);
    Future.delayed(delay, () {
      if (!_disposed) _connect();
    });
  }

  void _closeChannel() {
    try {
      _channel?.sink.close();
    } catch (_) {}
    _channel = null;
  }

  void disconnect() {
    _closeChannel();
    isConnected.value = false;
  }

  void dispose() {
    _disposed = true;
    disconnect();
    _alertController.close();
    isConnected.dispose();
  }
}
