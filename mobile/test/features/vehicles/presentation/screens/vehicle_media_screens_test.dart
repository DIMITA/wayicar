import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/core/router/app_routes.dart';
import 'package:wayicar/features/kyc/presentation/widgets/kyc_upload_widgets.dart';
import 'package:wayicar/features/vehicles/domain/photo_slots.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_records.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_document_upload_screen.dart';
import 'package:wayicar/features/vehicles/presentation/screens/vehicle_media_screens.dart';
import 'package:wayicar/features/vehicles/presentation/widgets/vehicle_photos_panel.dart';
import 'package:wayicar/shared/media/photo_capture.dart';
import 'package:wayicar/shared/widgets/network_photo.dart';
import 'package:wayicar/shared/widgets/app_buttons.dart';
import 'package:wayicar/shared/widgets/photo_slot.dart';

import '../../../../helpers/pump_app.dart';
import '../../vehicle_fakes.dart';
import '../../vehicle_fixtures.dart';
import '../../vehicle_screen_harness.dart';

List<VehiclePhoto> _photos(int count) => [
      for (var i = 0; i < count; i++)
        VehiclePhoto.fromJson(photoJson(id: 'p$i', position: i, angle: PhotoAngle.guided[i].apiName)),
    ];

void main() {
  setUpAll(registerVehicleFallbacks);

  late VehicleHarness harness;

  setUp(() => harness = VehicleHarness());

  group('photos', () {
    Future<void> pump(WidgetTester tester, {String status = 'DRAFT', int count = 2}) {
      final photos = [for (final photo in _photos(count)) photoJson(id: photo.id, position: photo.position, angle: photo.angle!.apiName)];
      harness.showVehicle(Vehicle.fromJson(vehicleJson(status: status, photos: photos)));
      return harness.pump(tester, const VehiclePhotosScreen(vehicleId: 'v1'));
    }

    testWidgets('counts the photos against the minimum and guides the shots', (tester) async {
      await pump(tester);

      expect(find.text('2 photos · 5 minimum, 20 maximum'), findsOneWidget);
      expect(find.text('Encore 3 photos pour soumettre l’annonce.'), findsOneWidget);
      expect(find.text('Principale'), findsOneWidget);
      await tapVisible(tester, find.text('Ajouter d’autres photos'));
      for (final angle in PhotoAngle.guided.skip(2)) {
        expect(find.text(photoSlotLabels[angle] ?? angle.label), findsWidgets);
      }
    });

    testWidgets('takes the photo of an angle and sends it', (tester) async {
      when(() => harness.repository.uploadPhoto('v1', any(), angle: any(named: 'angle'), onProgress: any(named: 'onProgress')))
          .thenAnswer((_) async => Success(_photos(3)));
      await pump(tester);

      await tapVisible(tester, find.widgetWithText(PhotoSlot, 'Côté gauche'));

      expect(harness.capture.calls.single.source, CaptureSource.camera);
      verify(() => harness.repository.uploadPhoto('v1', any(), angle: PhotoAngle.left, onProgress: any(named: 'onProgress'))).called(1);
      expect(find.text('3 photos · 5 minimum, 20 maximum'), findsOneWidget);
    });

    testWidgets('offline, keeps the photo and offers to retry', (tester) async {
      when(() => harness.repository.uploadPhoto('v1', any(), angle: any(named: 'angle'), onProgress: any(named: 'onProgress')))
          .thenAnswer((_) async => const Failure(offlineFailure));
      await pump(tester);

      await tapVisible(tester, find.text('Ajouter d’autres photos'));
      await tapVisible(tester, find.text('Prendre une photo'));

      expect(find.text('En attente d’envoi'), findsOneWidget);
      expect(find.text(VehiclePhotosPanel.draftKept), findsOneWidget);
      expect(find.text('Réessayer l’envoi'), findsOneWidget);
    });

    testWidgets('sets another photo as the main one', (tester) async {
      when(() => harness.repository.setMainPhoto('v1', 'p1')).thenAnswer((_) async => Success(_photos(2)));
      await pump(tester);

      await tapVisible(tester, find.byTooltip('Actions sur la photo').last);
      await tapVisible(tester, find.text('Définir comme photo principale'));

      verify(() => harness.repository.setMainPhoto('v1', 'p1')).called(1);
    });

    testWidgets('deletes a photo after confirmation', (tester) async {
      when(() => harness.repository.deletePhoto('v1', 'p0')).thenAnswer((_) async => Success(_photos(1)));
      await pump(tester);

      await tapVisible(tester, find.byTooltip('Actions sur la photo').first);
      await tapVisible(tester, find.text('Supprimer'));
      await tapVisible(tester, find.widgetWithText(DangerButton, 'Supprimer'));

      verify(() => harness.repository.deletePhoto('v1', 'p0')).called(1);
    });

    testWidgets('the cross of a photo deletes it after confirmation', (tester) async {
      when(() => harness.repository.deletePhoto('v1', 'p1')).thenAnswer((_) async => Success(_photos(1)));
      await pump(tester);

      await tapVisible(tester, find.byTooltip('Supprimer la photo').last);
      await tapVisible(tester, find.widgetWithText(DangerButton, 'Supprimer'));

      verify(() => harness.repository.deletePhoto('v1', 'p1')).called(1);
    });

    testWidgets('a refused photo is shown as withdrawn, with its reason', (tester) async {
      harness.showVehicle(Vehicle.fromJson(vehicleJson(photos: [
        photoJson(),
        photoJson(id: 'p9', position: 1, status: 'REJECTED', rejectionReason: 'Plaque lisible sur la photo.'),
      ])));
      await harness.pump(tester, const VehiclePhotosScreen(vehicleId: 'v1'));

      expect(find.text('Photo retirée'), findsOneWidget);
      expect(find.text('Plaque lisible sur la photo.'), findsOneWidget);
      expect(find.byWidgetPredicate((w) => w is NetworkPhoto && w.url == null), findsNothing);
    });

    testWidgets('photos are frozen during the review', (tester) async {
      await pump(tester, status: 'PENDING_REVIEW');

      expect(find.text('Les photos sont figées pendant la validation de votre annonce.'), findsOneWidget);
      expect(find.text('Prendre une photo'), findsNothing);
      expect(find.byTooltip('Actions sur la photo'), findsNothing);
    });
  });

  group('documents', () {
    testWidgets('lists the required documents with their validity', (tester) async {
      when(() => harness.repository.fetchDocuments('v1')).thenAnswer((_) async => Success([
            VehicleDocument.fromJson(documentJson(id: 'd1', type: 'REGISTRATION', status: 'ACCEPTED', validity: 'VALID', expiryDate: null)),
          ]));
      await harness.pump(
        tester,
        const VehicleDocumentsScreen(vehicleId: 'v1'),
        stubs: [AppRoutes.vehicleDocument('v1', 'INSURANCE')],
      );

      expect(find.text('Carte grise'), findsOneWidget);
      expect(find.text(DocumentValidity.valid.label), findsOneWidget);
      expect(find.text('Attestation d’assurance'), findsOneWidget);
      expect(find.text(DocumentValidity.absent.label), findsOneWidget);

      await tapVisible(tester, find.text('Ajouter').first);
      expect(find.text(stubFor(AppRoutes.vehicleDocument('v1', 'INSURANCE'))), findsOneWidget);
    });

    testWidgets('shows the reason of a refused document and allows withdrawing it', (tester) async {
      when(() => harness.repository.fetchDocuments('v1')).thenAnswer((_) async => Success([
            VehicleDocument.fromJson(documentJson(status: 'REJECTED', validity: 'REJECTED', rejectionReason: 'UNREADABLE')),
          ]));
      when(() => harness.repository.withdrawDocument('v1', 'd1')).thenAnswer((_) async => const Success(null));
      await harness.pump(tester, const VehicleDocumentsScreen(vehicleId: 'v1'));

      expect(find.text('Motif : Document illisible'), findsOneWidget);
      await tapVisible(tester, find.text('Retirer'));
      await tapVisible(tester, find.widgetWithText(DangerButton, 'Retirer'));

      verify(() => harness.repository.withdrawDocument('v1', 'd1')).called(1);
    });

    testWidgets('upload: the carte grise asks the holder, the insurance its expiry', (tester) async {
      await harness.pump(tester, const VehicleDocumentUploadScreen(vehicleId: 'v1', type: VehicleDocumentType.registration));
      expect(find.text('Nom du titulaire'), findsOneWidget);
      expect(find.text('Date d’expiration'), findsNothing);

      await harness.pump(tester, const VehicleDocumentUploadScreen(vehicleId: 'v1', type: VehicleDocumentType.insurance));
      expect(find.text('Nom du titulaire'), findsNothing);
      expect(find.text('Date d’expiration'), findsOneWidget);
    });

    testWidgets('upload: refuses without the photo, then sends it', (tester) async {
      when(() => harness.repository.uploadDocument(
            'v1',
            type: VehicleDocumentType.registration,
            fields: any(named: 'fields'),
            front: any(named: 'front'),
            back: any(named: 'back'),
            onProgress: any(named: 'onProgress'),
          )).thenAnswer((_) async => Success(VehicleDocument.fromJson(documentJson(type: 'REGISTRATION'))));
      await harness.pump(tester, const VehicleDocumentUploadScreen(vehicleId: 'v1', type: VehicleDocumentType.registration));

      await tapVisible(tester, find.text('Envoyer le document'));
      expect(find.text('Ajoutez la photo du document (recto).'), findsOneWidget);

      await tapVisible(tester, find.text('Prendre la photo').first);
      await tester.enterText(fieldLabelled('Nom du titulaire'), 'Awa Diallo');
      await tapVisible(tester, find.text('Envoyer le document'));

      verify(() => harness.repository.uploadDocument(
            'v1',
            type: VehicleDocumentType.registration,
            fields: {'holderName': 'Awa Diallo'},
            front: any(named: 'front'),
            back: null,
            onProgress: any(named: 'onProgress'),
          )).called(1);
      expect(find.text('Document envoyé. L’équipe Wayicar le vérifie.'), findsOneWidget);
    });

    testWidgets('upload: offline, says the draft is kept', (tester) async {
      when(() => harness.repository.uploadDocument(
            any(),
            type: any(named: 'type'),
            fields: any(named: 'fields'),
            front: any(named: 'front'),
            back: any(named: 'back'),
            onProgress: any(named: 'onProgress'),
          )).thenAnswer((_) async => const Failure(offlineFailure));
      await harness.pump(tester, const VehicleDocumentUploadScreen(vehicleId: 'v1', type: VehicleDocumentType.registration));

      await tapVisible(tester, find.text('Prendre la photo').first);
      await tester.enterText(fieldLabelled('Nom du titulaire'), 'Awa Diallo');
      await tapVisible(tester, find.text('Envoyer le document'));

      expect(find.text(KycUploadStatus.draftKept), findsOneWidget);
    });
  });
}
