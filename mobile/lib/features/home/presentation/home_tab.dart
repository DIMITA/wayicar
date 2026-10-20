import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_icons.dart';

/// Figma « Barre d’onglets »: 4 destinations, plus « Véhicules » for owners.
/// [branch] is the index of the router shell branch; the enum order is the
/// display order.
enum HomeTab {
  explore('Explorer', AppIcons.search, AppRoutes.explore, branch: 0),
  bookings('Réservations', AppIcons.reservations, AppRoutes.bookings, branch: 1),
  vehicles('Véhicules', AppIcons.car, AppRoutes.vehicles, branch: 4, ownerOnly: true),
  messages('Messages', AppIcons.message, AppRoutes.messages, branch: 2),
  profile('Profil', AppIcons.user, AppRoutes.profile, branch: 3);

  const HomeTab(this.label, this.icon, this.path, {required this.branch, this.ownerOnly = false});

  final String label;
  final String icon;
  final String path;
  final int branch;
  final bool ownerOnly;

  static HomeTab ofBranch(int branch) => values.firstWhere((tab) => tab.branch == branch, orElse: () => explore);

  static List<HomeTab> visibleTo({required bool isOwner}) =>
      values.where((tab) => !tab.ownerOnly || isOwner).toList();
}
