import 'package:flutter/material.dart';

import '../../../shared/widgets/coming_soon.dart';
import 'home_tab.dart';

// MFC-04 (recherche), MFC-05 (réservation) and the messaging module will
// replace these screens.

class ExploreScreen extends StatelessWidget {
  const ExploreScreen({super.key});

  @override
  Widget build(BuildContext context) => ComingSoonScreen(
        title: HomeTab.explore.label,
        icon: HomeTab.explore.icon,
        message: 'La recherche de véhicules arrive bientôt.',
      );
}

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
