import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';
import 'package:wayicar/features/payments/presentation/payment_operators_controller.dart';
import 'package:wayicar/shared/data/cached.dart';

import '../../../helpers/test_container.dart';
import '../payment_fakes.dart';

void main() {
  setUpAll(registerPaymentFallbacks);

  late MockPaymentsRepository repository;
  late InMemoryOfflineCopyStore store;

  const wave = PaymentOperator('WAVE', 'Wave');
  const unreachable = AppFailure(code: AppFailure.networkCode, message: 'Connexion impossible.');

  setUp(() {
    repository = MockPaymentsRepository();
    store = InMemoryOfflineCopyStore();
  });

  Future<ProviderContainer> container({bool online = true}) async {
    final c = makeContainer(
      signedIn: true,
      overrides: paymentOverrides(repository: repository, store: store, online: online),
    );
    c.listen(connectivityProvider, (_, _) {});
    await c.read(connectivityProvider.future);
    c.listen(paymentOperatorsProvider, (_, _) {});
    return c;
  }

  test('reads the list of the API and keeps it for offline use', () async {
    when(() => repository.operators()).thenAnswer((_) async => const Success([PaymentOperator.mtn, wave]));
    final c = await container();

    expect(await c.read(paymentOperatorsProvider.future), [PaymentOperator.mtn, wave]);
    await pumpEventQueue();

    expect(store.copies.values.single.value, [
      {'code': 'MTN', 'label': 'MTN Mobile Money'},
      {'code': 'WAVE', 'label': 'Wave'},
    ]);
  });

  test('offline, the last list loaded is offered', () async {
    store.copies['${PaymentOperatorsController.copyOwner}:${PaymentOperatorsController.cacheKey}'] = Cached([
      {'code': 'WAVE', 'label': 'Wave'},
    ], paymentsNow);
    when(() => repository.operators()).thenAnswer((_) async => const Failure(unreachable));
    final c = await container(online: false);

    expect(await c.read(paymentOperatorsProvider.future), [wave]);
  });

  test('never loaded and unreachable: MTN and Moov are offered', () async {
    when(() => repository.operators()).thenAnswer((_) async => const Failure(unreachable));
    final c = await container(online: false);

    expect(await c.read(paymentOperatorsProvider.future), PaymentOperator.fallback);
  });

  test('an empty answer keeps the fallback rather than an empty choice', () async {
    when(() => repository.operators()).thenAnswer((_) async => const Success([]));
    final c = await container();

    expect(await c.read(paymentOperatorsProvider.future), PaymentOperator.fallback);
  });

  test('the copy shows first, then the fresh list replaces it', () async {
    store.copies['${PaymentOperatorsController.copyOwner}:${PaymentOperatorsController.cacheKey}'] = Cached([
      {'code': 'MTN', 'label': 'MTN Mobile Money'},
    ], paymentsNow);
    when(() => repository.operators()).thenAnswer((_) async => const Success([PaymentOperator.mtn, wave]));
    final c = await container();

    expect(await c.read(paymentOperatorsProvider.future), [PaymentOperator.mtn]);
    await pumpEventQueue();
    expect(c.read(paymentOperatorsProvider).value, [PaymentOperator.mtn, wave]);
  });
}
