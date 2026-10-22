import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_ce/hive.dart';

import '../domain/inspection.dart';
import '../domain/inspections_repository.dart';

/// Photos taken while the network is down or slow, sent as soon as it comes
/// back (D-057). One queue per user, booking and moment.
abstract interface class InspectionLocalStore {
  List<PendingInspectionPhoto> readQueue(String userId, String bookingId, InspectionPhase phase);

  Future<void> writeQueue(String userId, String bookingId, InspectionPhase phase, List<PendingInspectionPhoto> queue);
}

class HiveInspectionLocalStore implements InspectionLocalStore {
  HiveInspectionLocalStore(this._box);

  static const boxName = 'inspections';

  final Box<String> _box;

  static String _key(String userId, String bookingId, InspectionPhase phase) => 'queue:$userId:$bookingId:${phase.path}';

  @override
  List<PendingInspectionPhoto> readQueue(String userId, String bookingId, InspectionPhase phase) {
    final raw = _box.get(_key(userId, bookingId, phase));
    if (raw == null) return const [];
    final json = jsonDecode(raw);
    if (json is! List) return const [];
    return json.whereType<Map<String, dynamic>>().map(PendingInspectionPhoto.fromJson).toList();
  }

  @override
  Future<void> writeQueue(String userId, String bookingId, InspectionPhase phase, List<PendingInspectionPhoto> queue) {
    final key = _key(userId, bookingId, phase);
    return queue.isEmpty
        ? _box.delete(key)
        : _box.put(key, jsonEncode([for (final photo in queue) photo.toJson()]));
  }
}

/// Replaced in `main` by the Hive store.
final inspectionLocalStoreProvider = Provider<InspectionLocalStore>(
  (ref) => throw UnimplementedError('inspectionLocalStoreProvider must be overridden'),
);
