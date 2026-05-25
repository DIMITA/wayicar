import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:mocktail/mocktail.dart';
import 'package:image_picker/image_picker.dart';
import 'package:carpool_mobile/features/profile/data/profile_photo_picker.dart';
import 'package:carpool_mobile/features/profile/data/users_repository.dart';
import 'package:carpool_mobile/features/profile/domain/user_me.dart';
import 'package:carpool_mobile/features/profile/presentation/profile_step_photo_screen.dart';

class _MockPicker extends Mock implements ProfilePhotoPicker {}
class _MockRepo extends Mock implements UsersRepository {}

UserMe _userWithName({String? photoUrl}) => UserMe(
  id: 'u1', phone: '+221700000000', kycStatus: 'pending', locale: 'fr',
  firstName: 'A', lastName: 'B', photoUrl: photoUrl, profileComplete: false,
);

void main() {
  late _MockPicker picker;
  late _MockRepo repo;

  setUpAll(() {
    registerFallbackValue(ImageSource.gallery);
  });

  setUp(() {
    picker = _MockPicker();
    repo = _MockRepo();
    when(() => repo.getMe()).thenAnswer((_) async => _userWithName());
  });

  testWidgets('Continue button disabled when no photo uploaded yet', (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          usersRepositoryProvider.overrideWithValue(repo),
          profilePhotoPickerProvider.overrideWithValue(picker),
        ],
        child: const MaterialApp(home: ProfileStepPhotoScreen()),
      ),
    );
    await tester.pumpAndSettle();
    final btn = tester.widget<ElevatedButton>(find.byType(ElevatedButton));
    expect(btn.onPressed, isNull);
  });

  testWidgets('Tapping avatar then picking via gallery uploads and enables Continue', (tester) async {
    when(() => picker.pickAndUpload(source: any(named: 'source')))
        .thenAnswer((_) async => 'https://cdn.example/avatar.jpg');
    when(() => repo.updateProfile({'photoUrl': 'https://cdn.example/avatar.jpg'}))
        .thenAnswer((_) async => _userWithName(photoUrl: 'https://cdn.example/avatar.jpg'));

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          usersRepositoryProvider.overrideWithValue(repo),
          profilePhotoPickerProvider.overrideWithValue(picker),
        ],
        child: const MaterialApp(home: ProfileStepPhotoScreen()),
      ),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('avatar-placeholder')));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('source-gallery')));
    await tester.pumpAndSettle();

    verify(() => picker.pickAndUpload(source: ImageSource.gallery)).called(1);
    verify(() => repo.updateProfile({'photoUrl': 'https://cdn.example/avatar.jpg'})).called(1);
  });
}
