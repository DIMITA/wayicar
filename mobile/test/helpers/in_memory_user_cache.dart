import 'package:wayicar/shared/data/user_cache.dart';
import 'package:wayicar/shared/models/app_user.dart';

class InMemoryUserCache implements UserCache {
  AppUser? user;

  @override
  AppUser? read() => user;

  @override
  Future<void> write(AppUser value) async => user = value;

  @override
  Future<void> clear() async => user = null;
}
