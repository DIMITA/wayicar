import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/companies/data/api_companies_repository.dart';
import 'package:wayicar/features/companies/domain/company.dart';
import 'package:wayicar/features/companies/presentation/companies_screen.dart';
import 'package:wayicar/features/companies/presentation/company_screen.dart';
import 'package:wayicar/shared/data/json_api.dart';

import '../../helpers/fake_http_adapter.dart';
import '../../helpers/pump_app.dart';

class _MockRepository extends Mock implements CompaniesRepository {}

Json membershipJson({String role = 'MANAGER', String status = 'ACTIVE', String companyStatus = 'ACTIVE'}) => {
      'memberId': 'm1',
      'role': role,
      'status': status,
      'monthlyBudget': null,
      'company': {'id': 'c1', 'name': 'Bénin Transport', 'status': companyStatus},
    };

final companyJson = {
  'id': 'c1',
  'name': 'Bénin Transport',
  'registrationNumber': 'RB/COT/22 B 1',
  'taxNumber': null,
  'address': 'Rue 12',
  'billingEmail': 'a@b.bj',
  'status': 'ACTIVE',
  'decisionReason': null,
  'policy': {'maxDays': 5, 'categories': <String>[], 'maxDailyPrice': 60000, 'monthlyBudget': 500000},
  'members': [
    {'id': 'm1', 'name': 'Awa Koné', 'phoneMasked': '** 03', 'role': 'MANAGER', 'status': 'ACTIVE', 'monthlyBudget': null},
    {'id': 'm2', 'name': null, 'phoneMasked': '** 04', 'role': 'DRIVER', 'status': 'INVITED', 'monthlyBudget': 100000},
  ],
};

final usageJson = {
  'month': '2026-12',
  'bookings': 2,
  'total': 140000,
  'monthlyBudget': 500000,
  'remaining': 360000,
  'byDriver': [
    {'label': 'Koffi', 'bookings': 2, 'total': 140000},
  ],
  'byCategory': <Json>[],
};

final billingJson = {
  'enabled': true,
  'creditLimit': 1000000,
  'outstanding': 150000,
  'available': 850000,
  'overdue': true,
  'paymentTermDays': 30,
  'invoices': [
    {'id': 'i1', 'number': 'FE-2026-000001', 'amount': 150000, 'dueAt': '2026-11-30T00:00:00.000Z', 'state': 'OVERDUE'},
  ],
};

void main() {
  late _MockRepository repository;

  setUpAll(() => registerFallbackValue(
        const CompanyDraft(name: '', registrationNumber: '', address: '', billingEmail: ''),
      ));

  setUp(() => repository = _MockRepository());

  Future<void> pump(WidgetTester tester, Widget screen) => pumpScreen(
        tester,
        screen,
        signedIn: true,
        stubs: ['/companies/c1'],
        overrides: [companiesRepositoryProvider.overrideWithValue(repository)],
      );

  test('calls the company routes', () async {
    final adapter = FakeHttpAdapter()
      ..enqueueJson(200, [membershipJson()])
      ..enqueueJson(200, companyJson)
      ..enqueueJson(201, <String, dynamic>{})
      ..enqueueJson(200, companyJson);
    final api = ApiCompaniesRepository(dio: fakeDio(adapter));
    expect(unwrap(await api.mine()).single.canBook, isTrue);
    expect(unwrap(await api.company('c1')).policy.maxDailyPrice, 60000);
    await api.invite('c1', phone: '+2290190000004', role: CompanyRole.driver, monthlyBudget: 100000);
    expect(adapter.requests.last.data, {'phone': '+2290190000004', 'role': 'DRIVER', 'monthlyBudget': 100000});
    await api.changePolicy('c1', const CompanyPolicy(maxDays: 3));
    expect(adapter.requests.last.data,
        {'maxDays': 3, 'maxDailyPrice': null, 'categories': <String>[], 'monthlyBudget': null});
  });

  test('only an active member of an active company books for it', () {
    bool canBook(Json json) => CompanyMembership.fromJson(json).canBook;
    expect(canBook(membershipJson(role: 'DRIVER')), isTrue);
    expect(canBook(membershipJson(status: 'INVITED')), isFalse);
    expect(canBook(membershipJson(companyStatus: 'PENDING')), isFalse);
  });

  testWidgets('an invitation is accepted', (tester) async {
    when(repository.mine).thenAnswer(
        (_) async => Success([CompanyMembership.fromJson(membershipJson(role: 'DRIVER', status: 'INVITED'))]));
    when(() => repository.answer('m1', accept: true)).thenAnswer((_) async => const Success(null));
    await pump(tester, const CompaniesScreen());
    await tester.tap(find.text('Accepter l’invitation'));
    await tester.pumpAndSettle();
    verify(() => repository.answer('m1', accept: true)).called(1);
  });

  testWidgets('a refused creation is explained in the form', (tester) async {
    when(repository.mine).thenAnswer((_) async => const Success([]));
    when(() => repository.create(any())).thenAnswer(
        (_) async => const Failure(AppFailure(code: 'VALIDATION_FAILED', message: 'Numéro RCCM invalide.')));
    await pump(tester, const CompaniesScreen());
    await tester.tap(find.text('Créer un compte entreprise'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Envoyer pour validation'));
    await tester.tap(find.text('Envoyer pour validation'));
    await tester.pumpAndSettle();
    expect(find.text('Numéro RCCM invalide.'), findsOneWidget);
  });

  testWidgets('the manager sees members, rules and spending', (tester) async {
    when(() => repository.company('c1')).thenAnswer((_) async => Success(Company.fromJson(companyJson)));
    when(() => repository.usage('c1', any())).thenAnswer((_) async => Success(CompanyUsage.fromJson(usageJson)));
    when(() => repository.billing('c1')).thenAnswer((_) async => Success(CompanyBilling.fromJson(billingJson)));
    await pump(tester, const CompanyScreen(companyId: 'c1'));
    expect(find.text(formatFcfa(140000)), findsWidgets);
    await tester.scrollUntilVisible(find.text('Awa Koné'), 200, scrollable: find.byType(Scrollable).first);
    expect(find.text('** 04'), findsOneWidget);
  });

  testWidgets('the manager pays a late invoice from the wallet (D-105)', (tester) async {
    when(() => repository.company('c1')).thenAnswer((_) async => Success(Company.fromJson(companyJson)));
    when(() => repository.usage('c1', any())).thenAnswer((_) async => Success(CompanyUsage.fromJson(usageJson)));
    when(() => repository.billing('c1')).thenAnswer((_) async => Success(CompanyBilling.fromJson(billingJson)));
    when(() => repository.payInvoice('c1', 'i1')).thenAnswer((_) async => const Success(null));
    await pump(tester, const CompanyScreen(companyId: 'c1'));
    final pay = find.text('Payer avec mon wallet');
    await tester.scrollUntilVisible(pay, 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(pay);
    await tester.pumpAndSettle();
    expect(find.text('FE-2026-000001'), findsOneWidget);
    expect(find.text('En retard'), findsOneWidget);
    await tester.tap(pay);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Payer'));
    await tester.pumpAndSettle();
    verify(() => repository.payInvoice('c1', 'i1')).called(1);
    expect(find.text('Facture payée.'), findsOneWidget);
  });
}
