import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:wayicar/features/payments/data/payments_local_store.dart';
import 'package:wayicar/shared/data/offline_copy_store.dart';

void main() {
  late Directory dir;
  late Box<String> box;
  late HiveOfflineCopyStore store;

  final savedAt = DateTime.utc(2026, 10, 20, 10, 15);

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('wayicar_payments_hive');
    Hive.init(dir.path);
    box = await Hive.openBox<String>(paymentsBoxName);
    store = HiveOfflineCopyStore(box);
  });

  tearDown(() async {
    await Hive.deleteFromDisk();
    await dir.delete(recursive: true);
  });

  test('keeps a copy per user and key, with its date', () async {
    await store.write('u1', 'overview', {'availableAmount': 52500}, savedAt);

    final cached = store.read('u1', 'overview')!;
    expect(cached.value, {'availableAmount': 52500});
    expect(cached.savedAt, savedAt);
    expect(store.read('u2', 'overview'), isNull);
    expect(store.read('u1', 'payouts'), isNull);
  });

  test('an explicit « nothing » is kept apart from no copy', () async {
    await store.write('u1', 'payoutAccount', null, savedAt);
    final cached = store.read('u1', 'payoutAccount');
    expect(cached, isNotNull);
    expect(cached!.value, isNull);
  });

  test('a corrupted copy is ignored', () async {
    await box.put('u1:overview', '{oops');
    await box.put('u1:payouts', '{"value":[]}');
    expect(store.read('u1', 'overview'), isNull);
    expect(store.read('u1', 'payouts'), isNull);
  });
}
