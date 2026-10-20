import 'dart:typed_data';

import 'package:flutter_riverpod/misc.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/utils/clock.dart';
import 'package:wayicar/features/kyc/data/kyc_image_processor.dart';
import 'package:wayicar/features/kyc/data/kyc_local_store.dart';
import 'package:wayicar/features/kyc/data/kyc_photo_capture.dart';
import 'package:wayicar/features/kyc/data/kyc_providers.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/kyc/domain/kyc_file.dart';
import 'package:wayicar/features/kyc/domain/kyc_repository.dart';
import 'package:wayicar/features/kyc/domain/kyc_requirements.dart';
import 'package:wayicar/features/kyc/presentation/kyc_requirements_controller.dart';
import 'package:wayicar/shared/state/current_user_id.dart';

class MockKycRepository extends Mock implements KycRepository {}

const kycUserId = 'u1';

/// 20 October 2026, 10:00 UTC: the date used by every KYC test.
final kycNow = DateTime.utc(2026, 10, 20, 10);

class InMemoryKycLocalStore implements KycLocalStore {
  final Map<String, KycFile> files = {};
  final Map<String, KycDraft> drafts = {};

  @override
  KycFile? readFile(String userId) => files[userId];

  @override
  Future<void> writeFile(String userId, KycFile file) async => files[userId] = file;

  @override
  KycDraft readDraft(String userId) => drafts[userId] ?? KycDraft.empty;

  @override
  Future<void> writeDraft(String userId, KycDraft draft) async => drafts[userId] = draft;

  KycRequirements? requirements;

  @override
  KycRequirements? readRequirements() => requirements;

  @override
  Future<void> writeRequirements(KycRequirements value) async => requirements = value;
}

/// `GET /kyc/requirements` already answered.
class FixedKycRequirements extends KycRequirementsController {
  FixedKycRequirements(this.requirements);

  final KycRequirements requirements;

  @override
  Future<KycRequirements> build() async => requirements;
}

class FakeKycPhotoCapture implements KycPhotoCapture {
  final List<String?> next = [];
  final List<({CaptureSource source, bool selfie})> calls = [];
  final List<String> deleted = [];
  Object? error;
  var _count = 0;

  @override
  Future<String?> capture(CaptureSource source, {bool selfie = false}) async {
    calls.add((source: source, selfie: selfie));
    if (error != null) throw error!;
    if (next.isNotEmpty) return next.removeAt(0);
    return '/photos/photo_${_count++}.jpg';
  }

  @override
  Future<List<String>> captureMany({required int limit}) async {
    calls.add((source: CaptureSource.gallery, selfie: false));
    if (error != null) throw error!;
    return [for (var i = 0; i < limit && next.isNotEmpty; i++) ?next.removeAt(0)];
  }

  @override
  Future<void> delete(String path) async => deleted.add(path);
}

class FakeKycImageProcessor implements KycImageProcessor {
  final Set<String> unreadable = {};
  final List<String> prepared = [];

  @override
  Future<UploadFile?> prepare(String path) async {
    if (unreadable.contains(path)) return null;
    prepared.add(path);
    return UploadFile(
      bytes: Uint8List.fromList(path.codeUnits),
      fileName: path.split('/').last,
      mediaType: 'image/jpeg',
    );
  }
}

void registerKycFallbacks() {
  registerFallbackValue(UploadFile(bytes: Uint8List(0), fileName: 'x.jpg', mediaType: 'image/jpeg'));
  registerFallbackValue(<String, String>{});
}

List<Override> kycOverrides({
  required KycRepository repository,
  KycLocalStore? store,
  KycPhotoCapture? capture,
  KycImageProcessor? processor,
  KycRequirements requirements = KycRequirements.defaults,
  bool realRequirements = false,
}) =>
    [
      if (!realRequirements) kycRequirementsProvider.overrideWith(() => FixedKycRequirements(requirements)),
      kycRepositoryProvider.overrideWithValue(repository),
      kycLocalStoreProvider.overrideWithValue(store ?? InMemoryKycLocalStore()),
      kycPhotoCaptureProvider.overrideWithValue(capture ?? FakeKycPhotoCapture()),
      kycImageProcessorProvider.overrideWithValue(processor ?? FakeKycImageProcessor()),
      currentUserIdProvider.overrideWithValue(kycUserId),
      clockProvider.overrideWithValue(() => kycNow),
    ];
