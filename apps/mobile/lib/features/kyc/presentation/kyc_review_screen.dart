import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:hive/hive.dart';
import '../../../core/router/routes.dart';
import '../../auth/application/auth_controller.dart';
import '../../auth/domain/auth_state.dart';
import '../data/kyc_repository.dart';
import '../domain/kyc_draft.dart';

class KycReviewScreen extends ConsumerStatefulWidget {
  const KycReviewScreen({super.key});
  @override
  ConsumerState<KycReviewScreen> createState() => _State();
}

class _State extends ConsumerState<KycReviewScreen> {
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    final box = Hive.box<KycDraft>('kyc_draft');
    final draft = box.get('current');
    if (draft == null ||
        draft.docFrontLocalPath == null ||
        draft.selfieLocalPath == null) {
      setState(() {
        _error = 'Documents manquants';
        _busy = false;
      });
      return;
    }
    try {
      final repo = ref.read(kycRepositoryProvider);
      final ts = DateTime.now().millisecondsSinceEpoch;
      final frontUrl = await repo.uploadSlot(
        slot: 'doc-front',
        publicId: 'doc-front-$ts',
        filePath: draft.docFrontLocalPath!,
      );
      String? backUrl;
      if (draft.docBackLocalPath != null) {
        backUrl = await repo.uploadSlot(
          slot: 'doc-back',
          publicId: 'doc-back-$ts',
          filePath: draft.docBackLocalPath!,
        );
      }
      final selfieUrl = await repo.uploadSlot(
        slot: 'selfie',
        publicId: 'selfie-$ts',
        filePath: draft.selfieLocalPath!,
      );
      await repo.submit(
        docType: draft.docType,
        docFrontUrl: frontUrl,
        docBackUrl: backUrl,
        selfieUrl: selfieUrl,
      );
      await box.delete('current');
      if (!mounted) return;
      final auth = ref.read(authControllerProvider);
      if (auth is AuthAuthenticated) {
        ref.read(authControllerProvider.notifier).setAuthenticated(
          userId: auth.userId,
          firstName: auth.firstName,
          kycStatus: 'submitted',
          profileComplete: true,
        );
      }
      context.go(Routes.onboardingKycPending);
    } catch (e) {
      setState(() {
        _error = e.toString();
        _busy = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final box = Hive.box<KycDraft>('kyc_draft');
    final draft = box.get('current');
    return Scaffold(
      appBar: AppBar(title: const Text('Vérifier les photos')),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (draft?.docFrontLocalPath != null) ...[
                const Text('Document recto'),
                const SizedBox(height: 4),
                Image.file(
                  File(draft!.docFrontLocalPath!),
                  height: 180,
                  fit: BoxFit.contain,
                ),
                const SizedBox(height: 12),
              ],
              if (draft?.docBackLocalPath != null) ...[
                const Text('Document verso'),
                const SizedBox(height: 4),
                Image.file(
                  File(draft!.docBackLocalPath!),
                  height: 180,
                  fit: BoxFit.contain,
                ),
                const SizedBox(height: 12),
              ],
              if (draft?.selfieLocalPath != null) ...[
                const Text('Selfie'),
                const SizedBox(height: 4),
                Image.file(
                  File(draft!.selfieLocalPath!),
                  height: 200,
                  fit: BoxFit.cover,
                ),
              ],
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(
                    _error!,
                    style: const TextStyle(color: Colors.red),
                  ),
                ),
              const Spacer(),
              ElevatedButton(
                onPressed: _busy ? null : _submit,
                child: Text(_busy ? 'Envoi…' : 'Soumettre'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
