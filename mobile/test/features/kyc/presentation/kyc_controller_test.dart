import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/kyc/domain/kyc_file.dart';
import 'package:wayicar/features/kyc/domain/kyc_status.dart';
import 'package:wayicar/features/kyc/presentation/kyc_controller.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/features/profile/presentation/current_user_controller.dart';

import '../../../helpers/fixtures.dart';
import '../../../helpers/mocks.dart';
import '../../../helpers/test_container.dart';
import '../kyc_fakes.dart';
import '../kyc_fixtures.dart';

const _offline = AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage);

KycFile _file(String status) => KycFile.fromJson(kycFileJson(status: status));

void main() {
  late MockKycRepository repository;
  late MockProfileRepository profile;
  late InMemoryKycLocalStore store;
  late ProviderContainer container;

  setUp(() {
    repository = MockKycRepository();
    profile = MockProfileRepository();
    store = InMemoryKycLocalStore();
    when(() => profile.cachedUser()).thenReturn(sampleUser());
    when(() => profile.fetchMe()).thenAnswer((_) async => Success(sampleUser()));
    container = makeContainer(
      signedIn: true,
      overrides: [
        ...kycOverrides(repository: repository, store: store),
        profileRepositoryProvider.overrideWithValue(profile),
      ],
    );
  });

  KycController controller() => container.read(kycControllerProvider.notifier);

  test('loads the file and keeps an offline copy', () async {
    when(() => repository.fetch()).thenAnswer((_) async => Success(_file('NOT_STARTED')));

    final file = await container.read(kycControllerProvider.future);

    expect(file.status, KycStatus.notStarted);
    expect(store.files[kycUserId]?.status, KycStatus.notStarted);
  });

  test('shows the offline copy first, then the fresh file', () async {
    store.files[kycUserId] = _file('NOT_STARTED');
    when(() => repository.fetch()).thenAnswer((_) async => Success(_file('MANUAL_REVIEW')));

    expect((await container.read(kycControllerProvider.future)).status, KycStatus.notStarted);
    await pumpEventQueue();

    expect(container.read(kycControllerProvider).value?.status, KycStatus.manualReview);
  });

  test('keeps the offline copy when the network is down', () async {
    store.files[kycUserId] = _file('INFO_REQUIRED');
    when(() => repository.fetch()).thenAnswer((_) async => const Failure(_offline));

    await container.read(kycControllerProvider.future);
    await pumpEventQueue();

    expect(container.read(kycControllerProvider).value?.status, KycStatus.infoRequired);
  });

  test('errors without offline copy and without network', () async {
    when(() => repository.fetch()).thenAnswer((_) async => const Failure(_offline));

    await expectLater(container.read(kycControllerProvider.future), throwsA(isA<AppFailure>()));
  });

  test('submit moves the file to review and refreshes the profile status', () async {
    when(() => repository.fetch()).thenAnswer((_) async => Success(KycFile.fromJson(readyKycFileJson())));
    when(() => repository.submit()).thenAnswer((_) async => Success(_file('MANUAL_REVIEW')));
    await container.read(kycControllerProvider.future);
    await container.read(currentUserProvider.future);
    await pumpEventQueue();
    clearInteractions(profile);

    final failure = await controller().submit();
    await pumpEventQueue();

    expect(failure, isNull);
    expect(container.read(kycControllerProvider).value?.status, KycStatus.manualReview);
    expect(store.files[kycUserId]?.status, KycStatus.manualReview);
    verify(() => profile.fetchMe()).called(1);
  });

  test('a refused submission reloads the file to show what changed', () async {
    when(() => repository.fetch()).thenAnswer((_) async => Success(_file('NOT_STARTED')));
    when(() => repository.submit()).thenAnswer((_) async => const Failure(AppFailure(
          code: 'KYC_INCOMPLETE',
          message: 'Votre dossier est incomplet.',
          statusCode: 422,
        )));
    await container.read(kycControllerProvider.future);

    final failure = await controller().submit();
    await pumpEventQueue();

    expect(failure?.code, 'KYC_INCOMPLETE');
    verify(() => repository.fetch()).called(2);
  });

  test('appeal validates the message before calling the API', () async {
    when(() => repository.fetch()).thenAnswer((_) async => Success(_file('REJECTED')));
    await container.read(kycControllerProvider.future);

    final failure = await controller().appeal('court');

    expect(failure?.message, 'Expliquez votre recours en 10 à 1 000 caractères.');
    verifyNever(() => repository.appeal(any()));
  });

  test('appeal sends the trimmed message', () async {
    when(() => repository.fetch()).thenAnswer((_) async => Success(_file('REJECTED')));
    when(() => repository.appeal(any())).thenAnswer((_) async => Success(_file('APPEAL_PENDING')));
    await container.read(kycControllerProvider.future);

    final failure = await controller().appeal('  Mon permis est bien valide.  ');

    expect(failure, isNull);
    verify(() => repository.appeal('Mon permis est bien valide.')).called(1);
    expect(container.read(kycControllerProvider).value?.status, KycStatus.appealPending);
  });
}
