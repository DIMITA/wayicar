import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_icons.dart';

/// Figma « Barre d’onglets »: 4 destinations.
enum HomeTab {
  explore('Explorer', AppIcons.search, AppRoutes.explore),
  bookings('Réservations', AppIcons.reservations, AppRoutes.bookings),
  messages('Messages', AppIcons.message, AppRoutes.messages),
  profile('Profil', AppIcons.user, AppRoutes.profile);

  const HomeTab(this.label, this.icon, this.path);

  final String label;
  final String icon;
  final String path;
}
