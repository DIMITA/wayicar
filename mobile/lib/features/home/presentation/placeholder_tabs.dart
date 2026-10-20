import 'package:flutter/material.dart';

import '../../../core/theme/app_icons.dart';
import '../../../shared/widgets/coming_soon.dart';
import 'home_tab.dart';

// MFC-05 (réservation) and the messaging module will replace these screens.

class BookingsScreen extends StatelessWidget {
  const BookingsScreen({super.key});

  @override
  Widget build(BuildContext context) => ComingSoonScreen(
        title: HomeTab.bookings.label,
        icon: HomeTab.bookings.icon,
        message: 'Vos réservations apparaîtront ici.',
      );
}

class MessagesScreen extends StatelessWidget {
  const MessagesScreen({super.key});

  @override
  Widget build(BuildContext context) => ComingSoonScreen(
        title: HomeTab.messages.label,
        icon: HomeTab.messages.icon,
        message: 'Vos conversations avec les propriétaires apparaîtront ici.',
      );
}

/// Target of « Réserver » (AppRoutes.bookingRequest) until MFC-05 ships its
/// booking request screen behind the same route.
class BookingRequestPlaceholderScreen extends StatelessWidget {
  const BookingRequestPlaceholderScreen({super.key, required this.vehicleId});

  final String vehicleId;

  @override
  Widget build(BuildContext context) => const ComingSoonScreen(
        title: 'Réservation',
        icon: AppIcons.reservations,
        message: 'Réservation bientôt disponible. Vous pourrez bientôt réserver ce véhicule depuis l’application.',
        showBack: true,
      );
}
