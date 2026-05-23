import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:hive/hive.dart';
import '../../../core/router/routes.dart';
import '../domain/kyc_draft.dart';

class KycSelfieScreen extends ConsumerStatefulWidget {
  const KycSelfieScreen({super.key});
  @override
  ConsumerState<KycSelfieScreen> createState() => _State();
}

class _State extends ConsumerState<KycSelfieScreen> {
  CameraController? _ctl;
  bool _ready = false;

  @override
  void initState() {
    super.initState();
    _init();
  }

  Future<void> _init() async {
    final cams = await availableCameras();
    final front = cams.firstWhere(
      (c) => c.lensDirection == CameraLensDirection.front,
      orElse: () => cams.first,
    );
    _ctl = CameraController(front, ResolutionPreset.high, enableAudio: false);
    await _ctl!.initialize();
    if (!mounted) return;
    setState(() => _ready = true);
  }

  @override
  void dispose() {
    _ctl?.dispose();
    super.dispose();
  }

  Future<void> _capture() async {
    if (!_ready || _ctl == null) return;
    final pic = await _ctl!.takePicture();
    final box = Hive.box<KycDraft>('kyc_draft');
    final draft = box.get('current')!;
    draft.selfieLocalPath = pic.path;
    await box.put('current', draft);
    if (!mounted) return;
    context.go(Routes.onboardingKycReview);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      body: SafeArea(
        child: Stack(
          children: [
            if (_ready)
              Positioned.fill(child: CameraPreview(_ctl!))
            else
              const Center(child: CircularProgressIndicator()),
            const Positioned(
              bottom: 100,
              left: 0,
              right: 0,
              child: Center(
                child: Text(
                  'Place ton visage dans le cadre',
                  style: TextStyle(color: Colors.white, fontSize: 16),
                ),
              ),
            ),
            Positioned(
              bottom: 30,
              left: 0,
              right: 0,
              child: Center(
                child: ElevatedButton(
                  onPressed: _ready ? _capture : null,
                  style: ElevatedButton.styleFrom(
                    shape: const CircleBorder(),
                    padding: const EdgeInsets.all(20),
                  ),
                  child: const Icon(Icons.camera, size: 32),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
