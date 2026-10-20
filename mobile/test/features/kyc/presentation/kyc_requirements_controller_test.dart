import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/kyc/domain/kyc_requirements.dart';
import 'package:wayicar/features/kyc/presentation/kyc_requirements_controller.dart';

import '../../../helpers/test_container.dart';
import '../kyc_fakes.dart';
import '../kyc_fixtures.dart';

void main() {
  late MockKycRepository repository;
  late InMemoryKycLocalStore store;

  const offline = AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage);

  setUp(() {
    repository = MockKycRepository();
    store = InMemoryKycLocalStore();
  });

  ProviderContainer container() => makeContainer(
    signedIn: true,
    overrides: kycOverrides(repository: repository, store: store, realRequirements: true),
  );

  test('reads the requirements of the API and keeps them', () async {
    when(() => repository.requirements())
        .thenAnswer((_) async => Success(KycRequirements.fromJson(kycRequirementsJson(reviewSlaHours: 48))));

    final requirements = await container().read(kycRequirementsProvider.future);
    await pumpEventQueue();

    expect(requirements.reviewSlaHours, 48);
    expect(store.requirements!.reviewSlaHours, 48);
  });

  test('offline, the last requirements read are used', () async {
    store.requirements = KycRequirements.fromJson(kycRequirementsJson(reviewSlaHours: 12));
    when(() => repository.requirements()).thenAnswer((_) async => const Failure(offline));

    expect((await container().read(kycRequirementsProvider.future)).reviewSlaHours, 12);
  });

  test('never loaded and offline: the defaults of the API settings', () async {
    when(() => repository.requirements()).thenAnswer((_) async => const Failure(offline));

    expect((await container().read(kycRequirementsProvider.future)).reviewSlaHours, KycRequirements.defaults.reviewSlaHours);
  });
}
