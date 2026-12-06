import 'dart:async';
import 'dart:io';

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

/// Message vocal enregistré, prêt à être envoyé.
class RecordedVoice {
  const RecordedVoice({
    required this.path,
    required this.duration,
    required this.bytes,
    this.mimeType = 'audio/mp4',
  });

  /// Fichier temporaire sur le téléphone (pour la réécoute).
  final String path;
  final Duration duration;
  final Uint8List bytes;
  final String mimeType;

  /// Durée en secondes, au moins 1.
  int get seconds => duration.inSeconds < 1 ? 1 : duration.inSeconds;
}

/// Enregistrement d'un message vocal par le micro du téléphone.
abstract class VoiceRecorder {
  /// Demande l'accès au micro si besoin ; false s'il est refusé.
  Future<bool> requestPermission();

  Future<void> start();

  /// Arrête et renvoie l'enregistrement (null s'il n'a rien donné).
  Future<RecordedVoice?> stop();

  /// Abandonne l'enregistrement en cours.
  Future<void> cancel();
}

/// [VoiceRecorder] du paquet `record` : AAC mono 16 kHz à 32 kb/s, soit
/// ~240 Ko par minute, lisible par tous les navigateurs de l'équipe.
class DeviceVoiceRecorder implements VoiceRecorder {
  AudioRecorder? _recorder;
  DateTime? _startedAt;

  AudioRecorder get _rec => _recorder ??= AudioRecorder();

  @override
  Future<bool> requestPermission() => _rec.hasPermission();

  @override
  Future<void> start() async {
    final dir = await getTemporaryDirectory();
    final path =
        '${dir.path}/vocal_${DateTime.now().millisecondsSinceEpoch}.m4a';
    await _rec.start(
      const RecordConfig(
        encoder: AudioEncoder.aacLc,
        bitRate: 32000,
        sampleRate: 16000,
        numChannels: 1,
      ),
      path: path,
    );
    _startedAt = DateTime.now();
  }

  @override
  Future<RecordedVoice?> stop() async {
    final path = await _rec.stop();
    final started = _startedAt;
    _startedAt = null;
    if (path == null || started == null) return null;
    final file = File(path);
    if (!await file.exists()) return null;
    final bytes = await file.readAsBytes();
    if (bytes.isEmpty) return null;
    return RecordedVoice(
      path: path,
      duration: DateTime.now().difference(started),
      bytes: bytes,
    );
  }

  @override
  Future<void> cancel() async {
    _startedAt = null;
    await _rec.cancel();
  }
}

/// Réécoute d'un message vocal avant envoi.
abstract class VoicePlayer {
  Future<void> play(String path);

  /// Lit un fichier audio en ligne (enregistrement publié par l'équipe).
  /// Lève une exception si le fichier ne peut pas être lu.
  Future<void> playUrl(String url);
  Future<void> stop();

  /// Appelé quand la lecture se termine.
  set onDone(VoidCallback? callback);
}

/// [VoicePlayer] du paquet `audioplayers`.
class DeviceVoicePlayer implements VoicePlayer {
  AudioPlayer? _player;
  VoidCallback? _onDone;
  StreamSubscription<void>? _done;

  AudioPlayer get _p {
    final player = _player ??= AudioPlayer();
    _done ??= player.onPlayerComplete.listen((_) => _onDone?.call());
    return player;
  }

  @override
  set onDone(VoidCallback? callback) => _onDone = callback;

  @override
  Future<void> play(String path) async {
    await _p.stop();
    await _p.play(DeviceFileSource(path));
  }

  @override
  Future<void> playUrl(String url) async {
    await _p.stop();
    await _p.play(UrlSource(url));
  }

  @override
  Future<void> stop() async => _player?.stop();
}
