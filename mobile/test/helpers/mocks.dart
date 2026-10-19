import 'dart:typed_data';

import 'package:mocktail/mocktail.dart';
import 'package:wayicar/features/auth/domain/auth_repository.dart';
import 'package:wayicar/features/auth/domain/registration_request.dart';
import 'package:wayicar/features/profile/domain/profile_repository.dart';
import 'package:wayicar/features/profile/domain/profile_update.dart';
import 'package:wayicar/features/settings/domain/settings_repository.dart';
import 'package:wayicar/features/settings/domain/user_settings.dart';
import 'package:wayicar/shared/models/app_user.dart';

import 'fixtures.dart';

class MockAuthRepository extends Mock implements AuthRepository {}

class MockProfileRepository extends Mock implements ProfileRepository {}

class MockSettingsRepository extends Mock implements SettingsRepository {}

void registerFallbacks() {
  registerFallbackValue(const RegistrationRequest(
    registrationToken: '',
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    roles: {},
  ));
  registerFallbackValue(const ProfileUpdate());
  registerFallbackValue(UserRole.driver);
  registerFallbackValue(Uint8List(0));
  registerFallbackValue(UserSettings.fromJson(settingsJson()));
}
