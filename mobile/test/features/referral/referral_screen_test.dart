import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/referral/data/api_referral_repository.dart';
import 'package:wayicar/features/referral/domain/referral.dart';
import 'package:wayicar/features/referral/presentation/referral_screen.dart';

import '../../helpers/fake_http_adapter.dart';
import '../../helpers/pump_app.dart';

class _MockReferralRepository extends Mock implements ReferralRepository {}

Map<String, dynamic> overviewJson({
  bool canClaim = true,
  Map<String, dynamic>? attribution,
  List<Map<String, dynamic>> referrals = const [],
  int earned = 0,
}) =>
    {
      'code': 'ABCD2345',
      'rewards': {'referrer': 5000, 'referee': 2000, 'validityDays': 180},
      'canClaim': canClaim,
      'attribution': attribution,
      'earned': earned,
      'referrals': referrals,
    };

Map<String, dynamic> friendJson(String status) => {
      'id': 'r1',
      'firstName': 'Koffi',
      'status': status,
      'amount': 5000,
      'createdAt': '2026-10-01T09:00:00.000Z',
      'expiresAt': '2027-03-30T09:00:00.000Z',
    };

void main() {
  late _MockReferralRepository repository;

  setUp(() => repository = _MockReferralRepository());

  void show(Map<String, dynamic> json) =>
      when(repository.overview).thenAnswer((_) async => Success(ReferralOverview.fromJson(json)));

  Future<void> pump(WidgetTester tester, {bool online = true}) => pumpScreen(
        tester,
        const ReferralScreen(),
        signedIn: true,
        online: online,
        overrides: [referralRepositoryProvider.overrideWithValue(repository)],
      );

  Future<void> submit(WidgetTester tester, String label, String code, String button) async {
    final field = find.descendant(
      of: find.ancestor(of: find.text(label), matching: find.byType(Column)).first,
      matching: find.byType(TextField),
    );
    await tester.scrollUntilVisible(find.text(button), 200, scrollable: find.byType(Scrollable).first);
    await tester.enterText(field.first, code);
    await tester.tap(find.text(button));
    await tester.pumpAndSettle();
  }

  test('reads the overview and sends the codes', () async {
    final adapter = FakeHttpAdapter()
      ..enqueueJson(200, overviewJson(referrals: [friendJson('REWARDED')], earned: 5000))
      ..enqueueJson(200, overviewJson())
      ..enqueueJson(200, {'amount': 3000, 'reason': 'offre', 'expiresAt': null});
    final api = ApiReferralRepository(dio: fakeDio(adapter));
    final overview = (await api.overview() as Success<ReferralOverview>).value;
    expect(overview.friends.single.status, ReferralStatus.rewarded);
    await api.claim('ABCD2345');
    expect([adapter.requests.last.path, adapter.requests.last.data], ['/me/referral/claim', {'code': 'ABCD2345'}]);
    expect((await api.redeemCoupon('NOEL') as Success<int>).value, 3000);
    expect(adapter.requests.last.path, '/me/coupons/redeem');
  });

  testWidgets('shares the code', (tester) async {
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') copied = (call.arguments as Map)['text'] as String;
      return null;
    });
    show(overviewJson(referrals: [friendJson('REWARDED')], earned: 5000));
    await pump(tester);

    expect(find.text('ABCD2345'), findsOneWidget);
    expect(find.text('Vous avez gagné ${formatFcfa(5000)}.'), findsOneWidget);
    expect(find.text('Koffi'), findsOneWidget);
    await tester.tap(find.text('Copier l’invitation'));
    await tester.pumpAndSettle();
    expect(copied, contains('ABCD2345'));
  });

  testWidgets('enters the code of a friend, once', (tester) async {
    show(overviewJson());
    when(() => repository.claim('WXYZ6789')).thenAnswer((_) async => Success(ReferralOverview.fromJson(overviewJson(
          canClaim: false,
          attribution: {'status': 'PENDING', 'amount': 2000, 'expiresAt': '2027-03-30T09:00:00.000Z'},
        ))));
    await pump(tester);
    await submit(tester, 'Code de parrainage', 'WXYZ6789', 'Enregistrer le code');

    expect(find.textContaining('${formatFcfa(2000)} vous attendent'), findsOneWidget);
    expect(find.text('Enregistrer le code'), findsNothing);
  });

  testWidgets('a coupon goes to the wallet; a refusal is explained', (tester) async {
    show(overviewJson(canClaim: false));
    when(() => repository.redeemCoupon('NOEL2026')).thenAnswer((_) async => const Success(3000));
    when(() => repository.redeemCoupon('PERIME')).thenAnswer((_) async => const Failure(
          AppFailure(code: 'COUPON_UNKNOWN', message: 'Ce coupon n’existe pas ou n’est plus valable.'),
        ));
    await pump(tester);
    await submit(tester, 'Code du coupon', 'PERIME', 'Utiliser le coupon');
    expect(find.text('Ce coupon n’existe pas ou n’est plus valable.'), findsOneWidget);
    await submit(tester, 'Code du coupon', 'NOEL2026', 'Utiliser le coupon');
    expect(find.text('${formatFcfa(3000)} ajoutés à votre wallet.'), findsOneWidget);
  });

  testWidgets('sends nothing offline', (tester) async {
    show(overviewJson(canClaim: false));
    await pump(tester, online: false);
    await submit(tester, 'Code du coupon', 'NOEL2026', 'Utiliser le coupon');
    verifyNever(() => repository.redeemCoupon(any()));
  });
}
