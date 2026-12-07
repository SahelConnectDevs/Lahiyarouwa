import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/services/voice_recorder.dart';
import 'feature_ui.dart';
import '../core/theme/palette.dart';

/// Enregistre un message vocal (à la place du texte) : enregistrer, arrêter,
/// réécouter, recommencer. [onChanged] reçoit l'enregistrement, ou null
/// quand il est supprimé.
class VoiceNoteRecorder extends StatefulWidget {
  const VoiceNoteRecorder({
    super.key,
    required this.onChanged,
    this.maxDuration = const Duration(minutes: 2),
  });

  final ValueChanged<RecordedVoice?> onChanged;
  final Duration maxDuration;

  @override
  State<VoiceNoteRecorder> createState() => _VoiceNoteRecorderState();
}

enum _Step { idle, recording, recorded }

class _VoiceNoteRecorderState extends State<VoiceNoteRecorder> {
  late final VoiceRecorder _recorder = context.read<VoiceRecorder>();
  late final VoicePlayer _player = context.read<VoicePlayer>();
  _Step _step = _Step.idle;
  RecordedVoice? _voice;
  Duration _elapsed = Duration.zero;
  Timer? _timer;
  bool _playing = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _player.onDone = () {
      if (mounted) setState(() => _playing = false);
    };
  }

  @override
  void dispose() {
    _timer?.cancel();
    if (_step == _Step.recording) _recorder.cancel();
    _player.onDone = null;
    _player.stop();
    super.dispose();
  }

  Future<void> _start() async {
    setState(() => _error = null);
    if (!await _recorder.requestPermission()) {
      setState(
        () => _error =
            'Autorisez l’accès au micro dans les réglages du téléphone '
            'pour enregistrer un message vocal.',
      );
      return;
    }
    try {
      await _recorder.start();
    } catch (_) {
      setState(() => _error = 'Impossible de démarrer l’enregistrement.');
      return;
    }
    setState(() {
      _step = _Step.recording;
      _elapsed = Duration.zero;
    });
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      setState(() => _elapsed += const Duration(seconds: 1));
      if (_elapsed >= widget.maxDuration) _stop();
    });
  }

  Future<void> _stop() async {
    _timer?.cancel();
    final voice = await _recorder.stop();
    if (!mounted) return;
    setState(() {
      _voice = voice;
      _step = voice == null ? _Step.idle : _Step.recorded;
      if (voice == null) _error = 'L’enregistrement est vide. Réessayez.';
    });
    widget.onChanged(voice);
  }

  Future<void> _togglePlay() async {
    final voice = _voice;
    if (voice == null) return;
    if (_playing) {
      await _player.stop();
      setState(() => _playing = false);
    } else {
      setState(() => _playing = true);
      await _player.play(voice.path);
    }
  }

  void _delete() {
    _player.stop();
    setState(() {
      _voice = null;
      _playing = false;
      _step = _Step.idle;
    });
    widget.onChanged(null);
  }

  static String _format(Duration d) =>
      '${d.inMinutes}:${(d.inSeconds % 60).toString().padLeft(2, '0')}';

  @override
  Widget build(BuildContext context) {
    final Widget body = switch (_step) {
      _Step.idle => OutlinedButton.icon(
        onPressed: _start,
        icon: const Icon(Icons.mic_rounded),
        label: const Text('Enregistrer un message vocal'),
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.primary,
          side: BorderSide(color: Palette.bg(0xFFF5D5DD)),
          minimumSize: const Size.fromHeight(48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
      ),
      _Step.recording => Row(
        children: [
          Icon(Icons.fiber_manual_record, color: AppColors.danger),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Enregistrement… ${_format(_elapsed)} / '
              '${_format(widget.maxDuration)}',
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
          ),
          FilledButton.icon(
            onPressed: _stop,
            icon: const Icon(Icons.stop_rounded),
            label: const Text('Arrêter'),
            style: FilledButton.styleFrom(backgroundColor: AppColors.danger),
          ),
        ],
      ),
      _Step.recorded => Row(
        children: [
          IconButton.filledTonal(
            tooltip: _playing ? 'Arrêter la réécoute' : 'Réécouter',
            onPressed: _togglePlay,
            icon: Icon(_playing ? Icons.stop_rounded : Icons.play_arrow),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Message vocal · ${_format(_voice!.duration)}',
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
          ),
          IconButton(
            tooltip: 'Supprimer le message vocal',
            onPressed: _delete,
            icon: Icon(Icons.delete_outline, color: AppColors.danger),
          ),
        ],
      ),
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        body,
        if (_error != null)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Text(
              _error!,
              style: TextStyle(color: AppColors.danger, fontSize: 12),
            ),
          ),
      ],
    );
  }
}
