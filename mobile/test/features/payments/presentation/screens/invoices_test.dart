import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/payments/data/payments_providers.dart';
import 'package:wayicar/features/payments/data/payments_local_store.dart';
import 'package:wayicar/features/payments/domain/payment_models.dart';
import 'package:wayicar/features/payments/presentation/screens/receipt_screen.dart';
import 'package:wayicar/features/payments/presentation/screens/receipts_screen.dart';
import 'package:wayicar/shared/data/file_download.dart';
import 'package:wayicar/shared/models/paged_result.dart';

import '../../../../helpers/pump_app.dart';
import '../../payment_fakes.dart';

final _invoice = {
  'id': 'f1',
  'number': 'FA-2026-000001',
  'type': 'CLIENT_INVOICE',
  'amount': 70000,
  'currency': 'XOF',
  'details': {
    'lines': [
      {'kind': 'RENTAL', 'amount': 70000},
    ],
  },
  'issuer': 'Wayicar',
  'issuedAt': '2026-12-30T22:12:47.106Z',
};

void main() {
  final payments = MockPaymentsRepository();
  final overrides = [
    paymentsRepositoryProvider.overrideWithValue(payments),
    paymentsLocalStoreProvider.overrideWithValue(InMemoryOfflineCopyStore()),
  ];

  testWidgets('invoices are listed by name', (tester) async {
    when(() => payments.invoices(page: 1, pageSize: any(named: 'pageSize'))).thenAnswer(
      (_) async => Success(PagedResult.fromJson(
        {'items': [_invoice], 'total': 1, 'page': 1, 'pageSize': 20},
        Receipt.fromJson,
      )),
    );
    await pumpScreen(tester, const ReceiptsScreen.invoices(),
        signedIn: true, overrides: overrides, stubs: [AppRoutes.receiptPattern]);
    expect(find.text('Facture de location'), findsOneWidget);
    await tester.tap(find.text('FA-2026-000001'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.receiptPattern)), findsOneWidget);
  });

  testWidgets('the PDF is saved', (tester) async {
    when(() => payments.receipt('f1')).thenAnswer((_) async => Success(Receipt.fromJson(_invoice)));
    when(() => payments.receiptPdf('f1')).thenAnswer(
        (_) async => Success(DownloadedFile(bytes: DownloadedFile.empty.bytes, filename: 'FA-2026-000001.pdf')));
    await pumpScreen(tester, const ReceiptScreen(receiptId: 'f1'), signedIn: true, overrides: [
      ...overrides,
      fileSaverProvider.overrideWithValue((file) async => '/docs/${file.filename}'),
    ]);
    await tester.tap(find.text('Télécharger le PDF'));
    await tester.pumpAndSettle();
    expect(find.textContaining('FA-2026-000001.pdf'), findsOneWidget);
  });
}
