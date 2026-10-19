import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/kyc/data/kyc_photo_capture.dart';
import 'package:wayicar/features/kyc/domain/kyc_document.dart';
import 'package:wayicar/features/kyc/domain/kyc_draft.dart';
import 'package:wayicar/features/kyc/domain/kyc_fields.dart';
import 'package:wayicar/features/kyc/presentation/kyc_draft_controller.dart';
import 'package:wayicar/features/kyc/presentation/screens/identity_type_screen.dart';
import 'package:wayicar/features/kyc/presentation/screens/kyc_photos_screen.dart';

import '../../../../helpers/pump_app.dart';
import '../../kyc_fakes.dart';

void main() {
  late InMemoryKycLocalStore store;
  late FakeKycPhotoCapture capture;

  setUp(() {
    store = InMemoryKycLocalStore();
    capture = FakeKycPhotoCapture();
  });

  Future<void> pump(WidgetTester tester, Widget screen, {List<String> stubs = const []}) => pumpScreen(
        tester,
        screen,
        signedIn: true,
        overrides: kycOverrides(repository: MockKycRepository(), store: store, capture: capture),
        stubs: stubs,
      );

  KycDraft draftOf(WidgetTester tester, Type screen) =>
      ProviderScope.containerOf(tester.element(find.byType(screen))).read(kycDraftProvider);

  Future<void> tapVisible(WidgetTester tester, Finder finder) async {
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.tap(finder);
    await tester.pumpAndSettle();
  }

  FilledButton continueButton(WidgetTester tester) =>
      tester.widget<FilledButton>(find.widgetWithText(FilledButton, 'Continuer'));

  group('identity type', () {
    testWidgets('offers the three accepted documents', (tester) async {
      await pump(tester, const IdentityTypeScreen());

      expect(find.text('Carte nationale d’identité'), findsOneWidget);
      expect(find.text('Passeport'), findsOneWidget);
      expect(find.text('Titre de séjour'), findsOneWidget);
      expect(continueButton(tester).onPressed, isNull);
    });

    testWidgets('saves the choice and opens the photos', (tester) async {
      await pump(tester, const IdentityTypeScreen(), stubs: [AppRoutes.kycIdentityPhotos]);

      await tester.tap(find.text('Passeport'));
      await tester.pumpAndSettle();
      expect(draftOf(tester, IdentityTypeScreen).of(KycDocumentType.identity).fields[KycFields.kind], 'PASSPORT');

      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.kycIdentityPhotos)), findsOneWidget);
    });

    testWidgets('resumes the kind chosen earlier', (tester) async {
      store.drafts[kycUserId] = KycDraft.empty
          .withFields(KycDocumentType.identity, {KycFields.kind: 'RESIDENCE_PERMIT'});
      await pump(tester, const IdentityTypeScreen());

      expect(continueButton(tester).onPressed, isNotNull);
    });
  });

  group('document photos', () {
    testWidgets('asks the front and back of a national ID', (tester) async {
      store.drafts[kycUserId] =
          KycDraft.empty.withFields(KycDocumentType.identity, {KycFields.kind: 'NATIONAL_ID'});
      await pump(tester, const KycPhotosScreen(type: KycDocumentType.identity));

      expect(find.text('Recto'), findsOneWidget);
      expect(find.text('Verso'), findsOneWidget);
      expect(find.text('Galerie'), findsNWidgets(2));
      expect(continueButton(tester).onPressed, isNull);
    });

    testWidgets('asks only the photo page of a passport', (tester) async {
      store.drafts[kycUserId] =
          KycDraft.empty.withFields(KycDocumentType.identity, {KycFields.kind: 'PASSPORT'});
      await pump(tester, const KycPhotosScreen(type: KycDocumentType.identity));

      expect(find.text('Page avec votre photo'), findsOneWidget);
      expect(find.text('Verso'), findsNothing);
    });

    testWidgets('takes both sides with the camera, then continues to the details', (tester) async {
      await pump(
        tester,
        const KycPhotosScreen(type: KycDocumentType.drivingLicence),
        stubs: [AppRoutes.kycLicenceDetails],
      );

      await tapVisible(tester, find.text('Prendre la photo').first);
      await tapVisible(tester, find.text('Prendre la photo'));

      expect(capture.calls.map((c) => c.source), [CaptureSource.camera, CaptureSource.camera]);
      expect(find.text('Reprendre'), findsNWidgets(2));
      final images = draftOf(tester, KycPhotosScreen).of(KycDocumentType.drivingLicence).images;
      expect(images.keys, containsAll(DocumentSide.values));

      await tester.tap(find.text('Continuer'));
      await tester.pumpAndSettle();
      expect(find.text(stubFor(AppRoutes.kycLicenceDetails)), findsOneWidget);
    });

    testWidgets('picks a photo from the gallery', (tester) async {
      await pump(tester, const KycPhotosScreen(type: KycDocumentType.drivingLicence));

      await tapVisible(tester, find.text('Galerie').first);

      expect(capture.calls.single.source, CaptureSource.gallery);
    });

    testWidgets('explains how to allow the camera', (tester) async {
      capture.error = PlatformException(code: 'camera_access_denied');
      await pump(tester, const KycPhotosScreen(type: KycDocumentType.drivingLicence));

      await tapVisible(tester, find.text('Prendre la photo').first);

      expect(find.text(KycDraftController.permissionMessage), findsOneWidget);
    });
  });
}
