import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:hive_ce/hive.dart';
import 'package:wayicar/shared/data/user_cache.dart';

import '../helpers/fixtures.dart';

void main() {
  late Directory dir;
  late HiveUserCache cache;

  setUp(() async {
    dir = await Directory.systemTemp.createTemp('wayicar_hive');
    Hive.init(dir.path);
    cache = HiveUserCache(await Hive.openBox<String>(HiveUserCache.boxName));
  });

  tearDown(() async {
    await Hive.deleteFromDisk();
    await dir.delete(recursive: true);
  });

  test('is empty initially', () {
    expect(cache.read(), isNull);
  });

  test('stores and reads back the user', () async {
    final user = sampleUser();
    await cache.write(user);
    expect(cache.read(), user);
  });

  test('clear removes the user', () async {
    await cache.write(sampleUser());
    await cache.clear();
    expect(cache.read(), isNull);
  });

  test('ignores a corrupted entry', () async {
    await Hive.box<String>(HiveUserCache.boxName).put('me', '{not json');
    expect(cache.read(), isNull);
  });
}
