import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:hive_ce/hive.dart';

import '../models/app_user.dart';

/// Offline copy of GET /me so the profile displays without network.
abstract interface class UserCache {
  AppUser? read();
  Future<void> write(AppUser user);
  Future<void> clear();
}

class HiveUserCache implements UserCache {
  HiveUserCache(this._box);

  static const boxName = 'user_cache';
  static const _key = 'me';

  final Box<String> _box;

  @override
  AppUser? read() {
    final raw = _box.get(_key);
    if (raw == null) return null;
    try {
      return AppUser.fromJson(jsonDecode(raw) as Map<String, dynamic>);
    } on FormatException {
      return null;
    }
  }

  @override
  Future<void> write(AppUser user) => _box.put(_key, jsonEncode(user.toJson()));

  @override
  Future<void> clear() => _box.delete(_key);
}

/// Overridden in `main` once the Hive box is open.
final userCacheProvider = Provider<UserCache>(
  (ref) => throw UnimplementedError('userCacheProvider must be overridden'),
);
