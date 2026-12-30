import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/home/presentation/home_tab.dart';
import 'package:wayicar/features/payments/data/payments_local_store.dart';
import 'package:wayicar/features/payments/domain/payment_operator.dart';
import 'package:wayicar/features/payments/presentation/last_operator_controller.dart';
import 'package:wayicar/features/profile/data/profile_providers.dart';
import 'package:wayicar/features/profile/presentation/screens/profile_screen.dart';
import 'package:wayicar/features/reviews/domain/review_models.dart';
import 'package:wayicar/features/reviews/presentation/review_controllers.dart';
import 'package:wayicar/shared/models/app_user.dart';

import '../features/payments/payment_fakes.dart';
import '../helpers/fixtures.dart';
import '../helpers/mocks.dart';
import 'support/capture.dart';

void main() {
  testWidgets('14 · Profil', (tester) async {
    final profile = MockProfileRepository();
    final user = AppUser.fromJson(userJson(firstName: 'Boris', lastName: 'S', kycStatus: 'VERIFIED'));
    when(profile.cachedUser).thenReturn(user);
    when(profile.fetchMe).thenAnswer((_) async => Success(user));
    final payments = InMemoryOfflineCopyStore();
    await payments.write(user.id, LastOperatorController.cacheKey, PaymentOperator.wave.toJson(), DateTime(2026));
    await captureScreen(
      tester,
      name: '14-profil',
      screen: inTabBar(const ProfileScreen(), HomeTab.profile),
      signedIn: true,
      homeIndicatorBottom: tabBarIndicatorBottom,
      overrides: [
        profileRepositoryProvider.overrideWithValue(profile),
        paymentsLocalStoreProvider.overrideWithValue(payments),
        myReviewsProvider.overrideWith((ref) async => const MyReviews(
              rentals: 3,
              asRenter: Reputation(average: 4.9, count: 3),
            )),
      ],
    );
  });
}
