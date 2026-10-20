import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/connectivity.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/payments/domain/payment_codes.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/features/payments/domain/payment_rules.dart';
import 'package:wayicar/features/payments/domain/payments_repository.dart';
import 'package:wayicar/features/payments/presentation/payment_controllers.dart';
import 'package:wayicar/features/profile/presentation/current_user_controller.dart';
import 'package:wayicar/shared/data/cached.dart';
import 'package:wayicar/shared/models/paged_result.dart';
import 'package:wayicar/shared/models/sms_code_ticket.dart';

import '../../../helpers/test_container.dart';
import '../../bookings/booking_fakes.dart';
import '../payment_fakes.dart';
import '../payment_fixtures.dart';

void main() {
  setUpAll(registerPaymentFallbacks);

  late MockPaymentsRepository repository;
  late InMemoryOfflineCopyStore store;

  setUp(() {
    repository = MockPaymentsRepository();
    store = InMemoryOfflineCopyStore();
  });

  final savedAt = DateTime.utc(2026, 10, 19, 18);

  Future<ProviderContainer> container({bool online = true}) async {
    final c = makeContainer(
      signedIn: true,
      overrides: paymentOverrides(repository: repository, store: store, online: online),
    );
    await c.read(currentUserProvider.future);
    c.listen(isOfflineProvider, (_, _) {});
    await c.read(connectivityProvider.future);
    return c;
  }

  Future<void> listen(ProviderContainer c, ProviderListenable<Object?> provider) async {
    c.listen(provider, (_, _) {});
    await pumpEventQueue();
  }

  group('history', () {
    void answer(List<Map<String, dynamic>> items, {int total = -1, int page = 1}) =>
        when(() => repository.transactions(any(), page: page, pageSize: paymentsPageSize)).thenAnswer(
          (_) async => Success(PagedResult.fromJson(
            pageJson(items, total: total < 0 ? items.length : total, page: page),
            PaymentTransaction.fromJson,
          )),
        );

    test('loads the first page, keeps it offline, then the next', () async {
      answer([transactionJson()], total: 21);
      answer([transactionJson(id: 't2')], total: 21, page: 2);
      final c = await container();
      await listen(c, transactionsProvider);

      expect(c.read(transactionsProvider).items.value!.single.id, 't1');
      expect(c.read(transactionsProvider).hasMore, isTrue);
      expect(store.copies['u1:transactions:ALL:all']!.value, hasLength(1));

      await c.read(transactionsProvider.notifier).loadMore();
      expect(c.read(transactionsProvider).items.value!.map((item) => item.id), ['t1', 't2']);
      expect(c.read(transactionsProvider).hasMore, isFalse);
    });

    test('a filter sends its type and start date', () async {
      answer(const []);
      final c = await container();
      await listen(c, transactionsProvider);

      c.read(transactionFilterProvider.notifier).set(
            const TransactionFilter(type: TransactionType.payout, period: TransactionPeriod.last30Days),
          );
      await pumpEventQueue();

      final query = verify(() => repository.transactions(captureAny(), page: 1, pageSize: paymentsPageSize))
          .captured
          .last as TransactionQuery;
      expect(query.type, TransactionType.payout);
      expect(query.from, DateTime.utc(2026, 9, 20, 10));
    });

    test('offline, the saved copy is shown with its date', () async {
      store.copies['u1:transactions:ALL:all'] = Cached([transactionJson(id: 'old')], savedAt);
      when(() => repository.transactions(any(), page: 1, pageSize: paymentsPageSize))
          .thenAnswer((_) async => const Failure(offlineFailure));
      final c = await container();
      await listen(c, transactionsProvider);

      final state = c.read(transactionsProvider);
      expect(state.items.value!.single.id, 'old');
      expect(state.savedAt, savedAt);
    });

    test('offline without a copy, the failure is shown', () async {
      when(() => repository.transactions(any(), page: 1, pageSize: paymentsPageSize))
          .thenAnswer((_) async => const Failure(offlineFailure));
      final c = await container();
      await listen(c, transactionsProvider);

      expect(c.read(transactionsProvider).items.error, offlineFailure);
    });
  });

  group('booking financials', () {
    test('are read from the API and kept offline', () async {
      when(() => repository.bookingFinancials('b1'))
          .thenAnswer((_) async => Success(BookingFinancials.fromJson(renterFinancialsJson())));
      final c = await container();

      final snapshot = await c.read(bookingFinancialsProvider('b1').future);
      expect(snapshot.value.collected.total, 120000);
      expect(snapshot.savedAt, isNull);
      expect(store.copies['u1:financials:b1'], isNotNull);
    });

    test('the copy shows first, then the fresh data replaces it', () async {
      store.copies['u1:financials:b1'] = Cached(ownerFinancialsJson(), savedAt);
      when(() => repository.bookingFinancials('b1'))
          .thenAnswer((_) async => Success(BookingFinancials.fromJson(renterFinancialsJson())));
      final c = await container();

      final first = await c.read(bookingFinancialsProvider('b1').future);
      expect(first.savedAt, savedAt);
      expect(first.value.owner, isNotNull);
      await listen(c, bookingFinancialsProvider('b1'));
      final fresh = c.read(bookingFinancialsProvider('b1')).value!;
      expect(fresh.savedAt, isNull);
      expect(fresh.value.owner, isNull);
    });

    test('a corrupted copy is ignored', () async {
      store.copies['u1:financials:b1'] = Cached('oops', savedAt);
      when(() => repository.bookingFinancials('b1'))
          .thenAnswer((_) async => Success(BookingFinancials.fromJson(renterFinancialsJson())));
      final c = await container();

      expect((await c.read(bookingFinancialsProvider('b1').future)).savedAt, isNull);
    });
  });

  group('payout account', () {
    const input = PayoutAccountInput(operator: 'MOOV', phone: '+2290197000002', holderName: 'Koffi', code: '123456');

    test('none yet', () async {
      when(() => repository.payoutAccount()).thenAnswer((_) async => const Success(null));
      final c = await container();

      expect((await c.read(payoutAccountProvider.future)).value, isNull);
      expect(store.copies['u1:payoutAccount']!.value, isNull);
    });

    test('is saved, kept and the overview reloaded', () async {
      when(() => repository.payoutAccount()).thenAnswer((_) async => const Success(null));
      when(() => repository.payoutOverview())
          .thenAnswer((_) async => Success(PayoutOverview.fromJson(overviewJson())));
      when(() => repository.savePayoutAccount(any()))
          .thenAnswer((_) async => Success(PayoutAccount.fromJson(payoutAccountJson(operator: 'MOOV'))));
      final c = await container();
      await listen(c, payoutAccountProvider);
      await listen(c, payoutOverviewProvider);
      clearInteractions(repository);

      final failure = await c.read(payoutAccountProvider.notifier).save(input);
      await pumpEventQueue();

      expect(failure, isNull);
      expect(c.read(payoutAccountProvider).value!.value!.operator, 'MOOV');
      expect((store.copies['u1:payoutAccount']!.value as Map)['operator'], 'MOOV');
      verify(() => repository.payoutOverview()).called(1);
    });

    test('offline, nothing is sent nor queued', () async {
      when(() => repository.payoutAccount())
          .thenAnswer((_) async => Success(PayoutAccount.fromJson(payoutAccountJson())));
      final c = await container(online: false);
      await listen(c, payoutAccountProvider);

      final failure = await c.read(payoutAccountProvider.notifier).save(input);

      expect(failure!.code, 'OFFLINE_ACTION');
      verifyNever(() => repository.savePayoutAccount(any()));
    });

    test('the code is requested for the new number, never offline', () async {
      when(() => repository.payoutAccount()).thenAnswer((_) async => const Success(null));
      when(() => repository.requestPayoutAccountCode(operator: 'MOOV', phone: '+2290197000002')).thenAnswer(
        (_) async => const Success(SmsCodeTicket(expiresIn: Duration(minutes: 10), phoneMasked: '+229 01 ** ** 99 99')),
      );
      final online = await container();
      await listen(online, payoutAccountProvider);

      final (ticket, failure) =
          await online.read(payoutAccountProvider.notifier).requestCode(operator: 'MOOV', phone: '+2290197000002');
      expect(failure, isNull);
      expect(ticket!.phoneMasked, '+229 01 ** ** 99 99');

      final offline = await container(online: false);
      await listen(offline, payoutAccountProvider);
      final (_, offlineFailure) =
          await offline.read(payoutAccountProvider.notifier).requestCode(operator: 'MOOV', phone: '+2290197000002');
      expect(offlineFailure!.code, 'OFFLINE_ACTION');
      verify(() => repository.requestPayoutAccountCode(operator: any(named: 'operator'), phone: any(named: 'phone')))
          .called(1);
    });

    test('a refusal of the API is returned, the current account stays', () async {
      when(() => repository.payoutAccount())
          .thenAnswer((_) async => Success(PayoutAccount.fromJson(payoutAccountJson())));
      when(() => repository.savePayoutAccount(any())).thenAnswer((_) async => const Failure(AppFailure(
            code: 'PAYER_PHONE_INVALID',
            message: 'Ce numéro ne peut pas recevoir de paiement.',
            statusCode: 422,
          )));
      final c = await container();
      await listen(c, payoutAccountProvider);

      final failure = await c.read(payoutAccountProvider.notifier).save(input);

      expect(failure!.code, 'PAYER_PHONE_INVALID');
      expect(c.read(payoutAccountProvider).value!.value!.operator, 'MTN');
    });
  });

  test('receipts, payouts and overview follow the same pattern', () async {
    when(() => repository.receipts(page: 1, pageSize: paymentsPageSize))
        .thenAnswer((_) async => Success(PagedResult.fromJson(pageJson([receiptJson()]), Receipt.fromJson)));
    when(() => repository.receipt('rc1')).thenAnswer((_) async => Success(Receipt.fromJson(receiptJson())));
    when(() => repository.payouts(page: 1, pageSize: paymentsPageSize))
        .thenAnswer((_) async => Success(PagedResult.fromJson(pageJson([payoutJson()]), Payout.fromJson)));
    when(() => repository.payoutOverview())
        .thenAnswer((_) async => Success(PayoutOverview.fromJson(overviewJson())));
    final c = await container();
    await listen(c, receiptsProvider);
    await listen(c, payoutsProvider);

    expect(c.read(receiptsProvider).items.value!.single.number, 'RP-2026-000001');
    expect(c.read(payoutsProvider).items.value!.single.status, PayoutStatus.paid);
    expect((await c.read(receiptProvider('rc1').future)).value.number, 'RP-2026-000001');
    expect((await c.read(payoutOverviewProvider.future)).value.availableAmount, 52500);
    expect(store.copies.keys, containsAll(['u1:receipts', 'u1:payouts', 'u1:receipt:rc1', 'u1:overview']));
  });
}
