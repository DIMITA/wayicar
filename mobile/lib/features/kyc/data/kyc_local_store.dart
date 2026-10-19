import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_ce/hive.dart';

import '../domain/kyc_draft.dart';
import '../domain/kyc_file.dart';

/// Offline copy of GET /me/kyc and the draft in progress, per user so a shared
/// phone never shows someone else's documents.
abstract interface class KycLocalStore {
  KycFile? readFile(String userId);

  Future<void> writeFile(String userId, KycFile file);

  KycDraft readDraft(String userId);

  Future<void> writeDraft(String userId, KycDraft draft);
}

class HiveKycLocalStore implements KycLocalStore {
  HiveKycLocalStore(this._box);

  static const boxName = 'kyc';

  final Box<String> _box;

  @override
  KycFile? readFile(String userId) {
    final json = _decode('file:$userId');
    return json == null ? null : KycFile.fromJson(json);
  }

  @override
  Future<void> writeFile(String userId, KycFile file) =>
      _box.put('file:$userId', jsonEncode(file.toJson()));

  @override
  KycDraft readDraft(String userId) {
    final json = _decode('draft:$userId');
    return json == null ? KycDraft.empty : KycDraft.fromJson(json);
  }

  @override
  Future<void> writeDraft(String userId, KycDraft draft) =>
      _box.put('draft:$userId', jsonEncode(draft.toJson()));

  Map<String, dynamic>? _decode(String key) {
    final raw = _box.get(key);
    if (raw == null) return null;
    try {
      final json = jsonDecode(raw);
      return json is Map<String, dynamic> ? json : null;
    } on FormatException {
      return null;
    }
  }
}

/// Overridden in `main` once the Hive box is open.
final kycLocalStoreProvider = Provider<KycLocalStore>(
  (ref) => throw UnimplementedError('kycLocalStoreProvider must be overridden'),
);
