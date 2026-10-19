import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:wayicar/core/network/kyc_required_interceptor.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/core/theme/app_theme.dart';
import 'package:wayicar/features/kyc/presentation/kyc_required_listener.dart';

import '../../../helpers/pump_app.dart';

const _event = KycRequiredEvent(
  message: 'Vérifiez votre identité et votre permis de conduire pour réserver un véhicule.',
  purpose: 'BOOKING',
);

void main() {
  late KycRequiredEvents events;
  late GoRouter router;

  Future<void> pump(WidgetTester tester, {String initial = '/'}) async {
    usePhoneSurface(tester);
    events = KycRequiredEvents();
    addTearDown(events.dispose);
    router = GoRouter(
      initialLocation: initial,
      routes: [
        GoRoute(path: '/', builder: (_, _) => const Scaffold(body: Text('réservation'))),
        GoRoute(path: AppRoutes.kyc, builder: (_, _) => Scaffold(body: Text(stubFor(AppRoutes.kyc)))),
      ],
    );
    await tester.pumpWidget(ProviderScope(
      overrides: [kycRequiredEventsProvider.overrideWithValue(events)],
      child: MaterialApp.router(
        theme: AppTheme.light(),
        locale: const Locale('fr', 'FR'),
        supportedLocales: const [Locale('fr', 'FR')],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        routerConfig: router,
        builder: (_, child) => KycRequiredListener(router: router, child: child!),
      ),
    ));
    await tester.pumpAndSettle();
  }

  testWidgets('offers to verify the identity with the message of the API', (tester) async {
    await pump(tester);

    events.notify(_event);
    await tester.pumpAndSettle();

    expect(find.text(_event.message), findsOneWidget);
    await tester.tap(find.text('Vérifier mon identité'));
    await tester.pumpAndSettle();
    expect(find.text(stubFor(AppRoutes.kyc)), findsOneWidget);
  });

  testWidgets('can be postponed', (tester) async {
    await pump(tester);

    events.notify(_event);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Plus tard'));
    await tester.pumpAndSettle();

    expect(find.text('réservation'), findsOneWidget);
    expect(find.text(_event.message), findsNothing);
  });

  testWidgets('stays silent inside the KYC journey', (tester) async {
    await pump(tester, initial: AppRoutes.kyc);

    events.notify(_event);
    await tester.pumpAndSettle();

    expect(find.text(_event.message), findsNothing);
  });
}
