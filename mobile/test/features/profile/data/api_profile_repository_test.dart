import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/profile/data/api_profile_repository.dart';
import 'package:wayicar/features/profile/domain/profile_update.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../../../helpers/fake_http_adapter.dart';
import '../../../helpers/fixtures.dart';
import '../../../helpers/in_memory_user_cache.dart';

Object? _body(RequestOptions options) =>
    options.data is String ? jsonDecode(options.data as String) : options.data;

void main() {
  late FakeHttpAdapter adapter;
  late InMemoryUserCache cache;
  late ApiProfileRepository repository;

  setUp(() {
    adapter = FakeHttpAdapter();
    cache = InMemoryUserCache();
    repository = ApiProfileRepository(dio: fakeDio(adapter), cache: cache);
  });

  test('fetchMe returns and caches the user', () async {
    adapter.enqueueJson(200, userJson());

    final result = await repository.fetchMe();

    expect((result as Success<AppUser>).value.firstName, 'Awa');
    expect(adapter.requests.single.path, '/me');
    expect(cache.user, isNotNull);
  });

  test('cachedUser reads the offline copy', () async {
    cache.user = sampleUser();
    expect(repository.cachedUser(), cache.user);
  });

  test('fetchMe failure leaves the cache untouched', () async {
    cache.user = sampleUser();
    adapter.enqueueError(DioExceptionType.connectionError);

    final result = await repository.fetchMe();

    expect((result as Failure).failure.isNetwork, isTrue);
    expect(cache.user, isNotNull);
  });

  test('updateMe sends only provided fields with a YYYY-MM-DD birth date', () async {
    adapter.enqueueJson(200, userJson(firstName: 'Aïcha'));

    final result = await repository.updateMe(ProfileUpdate(
      firstName: 'Aïcha',
      birthDate: DateTime(1990, 1, 5),
      city: 'Porto-Novo',
    ));

    expect((result as Success<AppUser>).value.firstName, 'Aïcha');
    expect(adapter.requests.single.method, 'PATCH');
    expect(_body(adapter.requests.single), {
      'firstName': 'Aïcha',
      'birthDate': '1990-01-05',
      'city': 'Porto-Novo',
    });
    expect(cache.user?.firstName, 'Aïcha');
  });

  test('uploadPhoto sends a multipart file field', () async {
    adapter.enqueueJson(200, userJson(photoUrl: 'https://cdn/p.jpg'));

    final result = await repository.uploadPhoto(
      bytes: Uint8List.fromList([1, 2, 3]),
      fileName: 'moi.jpg',
    );

    expect((result as Success<AppUser>).value.photoUrl, 'https://cdn/p.jpg');
    final data = adapter.requests.single.data as FormData;
    expect(data.files.single.key, 'file');
    expect(data.files.single.value.filename, 'moi.jpg');
    expect(data.files.single.value.contentType.toString(), 'image/jpeg');
  });

  test('addRole posts the API role name', () async {
    adapter.enqueueJson(200, userJson(roles: ['DRIVER', 'OWNER']));

    final result = await repository.addRole(UserRole.owner);

    expect((result as Success<AppUser>).value.isOwner, isTrue);
    expect(_body(adapter.requests.single), {'role': 'OWNER'});
  });

  test('email change: request, resend, confirm', () async {
    adapter
      ..enqueueJson(202)
      ..enqueueJson(202)
      ..enqueueJson(200, userJson(email: 'new@example.com'));

    expect(await repository.requestEmailChange('new@example.com'), isA<Success<void>>());
    expect(await repository.sendEmailVerification(), isA<Success<void>>());
    final confirmed = await repository.confirmEmail('222222');

    expect((confirmed as Success<AppUser>).value.email, 'new@example.com');
    expect(adapter.requests.map((r) => '${r.method} ${r.path}'), [
      'PUT /me/email',
      'POST /me/email/verification',
      'POST /me/email/verification/confirm',
    ]);
    expect(_body(adapter.requests.first), {'email': 'new@example.com'});
    expect(_body(adapter.requests.last), {'code': '222222'});
    expect(cache.user?.email, 'new@example.com');
  });
}
