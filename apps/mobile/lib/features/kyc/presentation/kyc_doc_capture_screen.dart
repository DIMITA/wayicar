import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:hive/hive.dart';
import '../domain/kyc_draft.dart';
import '../../../core/router/routes.dart';
import 'widgets/doc_overlay.dart';

class KycDocCaptureScreen extends ConsumerStatefulWidget {
  /// [isBack] — true when capturing the back side of the document.
  final bool isBack;
  const KycDocCaptureScreen({super.key, required this.isBack});

  @override
  ConsumerState<KycDocCaptureScreen> createState() => _KycDocCaptureScreenState();
}

class _KycDocCaptureScreenState extends ConsumerState<KycDocCaptureScreen> {
  CameraController? _controller;
  List<CameraDescription>? _cameras;
  bool _initialized = false;
  bool _capturing = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _initCamera();
  }

  Future<void> _initCamera() async {
    try {
      _cameras = await availableCameras();
      if (_cameras == null || _cameras!.isEmpty) {
        setState(() => _error = 'Aucune caméra disponible.');
        return;
      }
      // Use the back camera (index 0 is usually back)
      final backCamera = _cameras!.firstWhere(
        (c) => c.lensDirection == CameraLensDirection.back,
        orElse: () => _cameras!.first,
      );
      _controller = CameraController(
        backCamera,
        ResolutionPreset.high,
        enableAudio: false,
      );
      await _controller!.initialize();
      if (mounted) {
        setState(() => _initialized = true);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _error = 'Erreur caméra : $e');
      }
    }
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  Future<void> _capture() async {
    if (_controller == null || !_controller!.value.isInitialized || _capturing) return;
    setState(() => _capturing = true);
    try {
      final file = await _controller!.takePicture();
      final box = Hive.box<KycDraft>('kyc_draft');
      if (box.isEmpty) {
        // Fallback: create a draft if somehow missing
        await box.add(KycDraft(docType: 'unknown'));
      }
      final draft = box.getAt(0) as KycDraft;
      if (widget.isBack) {
        draft.docBackLocalPath = file.path;
      } else {
        draft.docFrontLocalPath = file.path;
      }
      await draft.save();

      if (!mounted) return;
      _navigateNext(draft.docType);
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = 'Impossible de capturer la photo : $e';
          _capturing = false;
        });
      }
    }
  }

  void _navigateNext(String docType) {
    if (!widget.isBack && docType != 'passport') {
      // Documents with a back side — go to doc-back capture
      context.go(Routes.onboardingKycDocBack);
    } else {
      // Passport (single side) or already captured back — go to selfie
      context.go(Routes.onboardingKycSelfie);
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = widget.isBack ? 'Verso du document' : 'Recto du document';

    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        foregroundColor: Colors.white,
        title: Text(title),
      ),
      body: _buildBody(),
      bottomNavigationBar: _initialized && _error == null
          ? SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: ElevatedButton(
                  onPressed: _capturing ? null : _capture,
                  child: _capturing
                      ? const SizedBox(
                          height: 20,
                          width: 20,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Text('Prendre la photo'),
                ),
              ),
            )
          : null,
    );
  }

  Widget _buildBody() {
    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Text(
            _error!,
            style: const TextStyle(color: Colors.white),
            textAlign: TextAlign.center,
          ),
        ),
      );
    }

    if (!_initialized) {
      return const Center(
        child: CircularProgressIndicator(color: Colors.white),
      );
    }

    return Stack(
      fit: StackFit.expand,
      children: [
        CameraPreview(_controller!),
        const DocOverlay(),
      ],
    );
  }
}
