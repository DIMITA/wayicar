import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/network/app_failure.dart';
import 'package:wayicar/features/reviews/domain/review_models.dart';
import 'package:wayicar/features/reviews/presentation/screens/my_reviews_screen.dart';
import 'package:wayicar/features/reviews/presentation/screens/review_screen.dart';
import 'package:wayicar/features/reviews/presentation/widgets/review_entry_points.dart';

import '../../../helpers/fake_reviews_repository.dart';
import '../../../helpers/pump_app.dart';
import '../../../helpers/small_phone.dart';

void main() {
  late FakeReviewsRepository repository;

  setUp(() => repository = FakeReviewsRepository(booking: openBookingReviews()));

  Future<void> pumpReview(WidgetTester tester, {int? rating}) => pumpScreen(
    tester,
    ReviewScreen(bookingId: 'b1', initialRating: rating),
    signedIn: true,
    reviews: repository,
    stubs: ['/booking/:id/review'],
  );

  Future<void> typeComment(WidgetTester tester, String text) async {
    await tester.scrollUntilVisible(find.byType(TextField), 200, scrollable: find.byType(Scrollable).first);
    await tester.enterText(find.byType(TextField), text);
  }

  Future<void> tapText(WidgetTester tester, String text) async {
    await tester.ensureVisible(find.text(text));
    await tester.tap(find.text(text));
    await tester.pumpAndSettle();
  }

  group('donner son avis (MFC-10A)', () {
    testWidgets('la note et le commentaire sont exigés avant l’envoi', (tester) async {
      await pumpReview(tester);
      expect(find.text('Notez Boris S. et son véhicule'), findsOneWidget);
      await tapText(tester, 'Publier mon avis');
      expect(find.text('Choisissez une note.'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.text('Ajoutez un commentaire sur la location.'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      expect(repository.calls, isNot(contains('submit')));
    });

    testWidgets('l’étoile choisie au retour est reprise, l’avis part masqué', (tester) async {
      await pumpReview(tester, rating: 4);
      expect(find.text('Bien'), findsOneWidget);
      await tester.scrollUntilVisible(
        find.bySemanticsLabel('Communication : 5 sur 5'),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.tap(find.bySemanticsLabel('Communication : 5 sur 5'));
      await typeComment(tester, 'Véhicule propre, remise à l’heure.');
      await tapText(tester, 'Publier mon avis');
      expect(repository.sent.last, {
        'rating': 4,
        'criteria': {'COMMUNICATION': 5},
        'comment': 'Véhicule propre, remise à l’heure.',
      });
      expect(find.text('Masqué jusqu’à l’avis de Boris S.'), findsOneWidget);
      expect(find.text('Merci ! Votre avis est envoyé.'), findsOneWidget);
    });

    testWidgets('si l’autre partie a déjà noté, les deux avis sont publiés ensemble', (tester) async {
      repository.booking = openBookingReviews(theirsWaiting: true);
      await pumpReview(tester, rating: 5);
      expect(find.textContaining('a déjà donné son avis'), findsOneWidget);
      await typeComment(tester, 'Parfait du début à la fin.');
      await tapText(tester, 'Publier mon avis');
      expect(find.text('L’avis de Boris S.'), findsOneWidget);
      expect(find.text('Publié'), findsOneWidget);
    });

    testWidgets('un refus de l’API s’affiche, la même clé sert à la relance réseau', (tester) async {
      await pumpReview(tester, rating: 5);
      await typeComment(tester, 'Parfait du début à la fin.');
      repository.nextFailure = const AppFailure(code: AppFailure.networkCode, message: 'Connexion impossible.');
      await tapText(tester, 'Publier mon avis');
      expect(find.text('Connexion impossible.'), findsOneWidget);
      await tapText(tester, 'Publier mon avis');
      expect(repository.idempotencyKeys.toSet(), hasLength(1));
    });

    testWidgets('avant la restitution, pas de formulaire', (tester) async {
      repository.booking = {'role': 'RENTER', 'canWrite': false, 'mine': null};
      await pumpReview(tester);
      expect(find.text('Vous pourrez donner votre avis une fois le véhicule restitué.'), findsOneWidget);
      expect(find.text('Publier mon avis'), findsNothing);
    });
  });

  group('réponse et signalement (MFC-10C, 10D)', () {
    setUp(() {
      repository.booking = {
        ...openBookingReviews(),
        'canWrite': false,
        'mine': draftJson(status: 'PUBLISHED', rating: 5, comment: 'Très bien'),
        'theirs': theirsJson(),
      };
    });

    testWidgets('la personne notée répond une fois', (tester) async {
      await pumpReview(tester);
      await tapText(tester, 'Répondre');
      await tester.enterText(find.byType(TextField), 'Merci Boris !');
      await tapText(tester, 'Publier la réponse');
      expect(repository.calls, contains('respond'));
      expect(find.text('Merci Boris !'), findsOneWidget);
      expect(find.text('Répondre'), findsNothing);
    });

    testWidgets('signaler demande un motif et donne la référence du dossier', (tester) async {
      await pumpReview(tester);
      await tapText(tester, 'Signaler');
      await tapText(tester, 'Envoyer le signalement');
      expect(find.text('Choisissez un motif.'), findsOneWidget);
      await tapText(tester, ReportReason.fakeReview.label);
      await tapText(tester, 'Envoyer le signalement');
      expect(repository.calls, contains('report:FAKE_REVIEW'));
      expect(find.textContaining('SIG-ABC234'), findsOneWidget);
    });
  });

  group('écrans annexes', () {
    testWidgets('avis et réputation : résumé, onglets et avis à donner', (tester) async {
      repository.myReviews = MyReviews(
        pending: [
          Review.fromJson({...draftJson(), 'deadline': '2026-11-04T10:00:00Z'}),
        ],
        received: [
          Review.fromJson({...theirsJson(), 'bookingId': 'b1'}),
        ],
        asRenter: Reputation.fromJson(const {
          'count': 1,
          'average': 5,
          'distribution': {'5': 1},
          'badges': ['RELIABLE_DRIVER'],
        }),
      );
      await pumpScreen(
        tester,
        const MyReviewsScreen(),
        signedIn: true,
        reviews: repository,
        stubs: ['/booking/:id/review'],
      );
      expect(find.text('Comme conducteur'), findsOneWidget);
      expect(find.text('Conducteur fiable'), findsOneWidget);
      expect(find.text('Notez Boris S.'), findsOneWidget);
      await tester.tap(find.text('Reçus (1)'));
      await tester.pumpAndSettle();
      expect(find.text('Répondre'), findsOneWidget);
    });

    testWidgets('l’invitation du retour ouvre l’avis avec l’étoile touchée', (tester) async {
      final router = await pumpScreen(
        tester,
        const Scaffold(body: RateRentalPrompt(bookingId: 'b1', counterpart: 'Koffi')),
        reviews: repository,
        stubs: ['/booking/:id/review'],
      );
      expect(find.text('Comment s’est passée la location ?'), findsOneWidget);
      await tester.tap(find.bySemanticsLabel('Noter la location : 4 sur 5'));
      await tester.pumpAndSettle();
      expect(router.state.uri.toString(), '/booking/b1/review?rating=4');
    });

    testWidgets('fiche véhicule sans avis', (tester) async {
      await pumpScreen(
        tester,
        const Scaffold(
          body: SingleChildScrollView(child: VehicleReviewsSection(vehicleId: 'v1')),
        ),
        reviews: repository,
      );
      expect(find.text('Pas encore d’avis'), findsOneWidget);
      expect(find.text('Soyez le premier à louer ce véhicule et à le noter.'), findsOneWidget);
    });
  });

  group('débordements à 320 × 568, texte à 200 %', () {
    testWidgets('formulaire d’avis', (tester) async {
      await pumpReview(tester, rating: 3);
      await useSmallPhoneWithLargeText(tester);
      await scrollThrough(tester);
      expect(tester.takeException(), isNull);
    });

    testWidgets('avis publiés, réponse et réputation', (tester) async {
      repository.booking = {
        ...openBookingReviews(),
        'canWrite': false,
        'mine': {...draftJson(status: 'PUBLISHED', rating: 5, comment: 'x' * 400), 'canEdit': true},
        'theirs': {
          ...theirsJson(),
          'response': {'text': 'Merci beaucoup pour ce retour très détaillé !'},
        },
      };
      await pumpReview(tester);
      await useSmallPhoneWithLargeText(tester);
      await scrollThrough(tester);
      expect(tester.takeException(), isNull);
    });

    testWidgets('avis et réputation', (tester) async {
      repository.myReviews = MyReviews(
        asOwner: Reputation.fromJson(const {
          'count': 12,
          'average': 4.83,
          'distribution': {'5': 10, '4': 2},
          'badges': ['VERIFIED_HOST', 'SUPER_HOST', 'FAST_RESPONDER'],
        }),
        received: [Review.fromJson(theirsJson())],
      );
      await pumpScreen(tester, const MyReviewsScreen(), signedIn: true, reviews: repository);
      await useSmallPhoneWithLargeText(tester);
      await scrollThrough(tester);
      expect(tester.takeException(), isNull);
    });
  });
}
