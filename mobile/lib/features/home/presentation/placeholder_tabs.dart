import 'package:flutter/material.dart';

import '../../../shared/widgets/coming_soon.dart';
import 'home_tab.dart';

// The messaging module will replace this screen.

class MessagesScreen extends StatelessWidget {
  const MessagesScreen({super.key});

  @override
  Widget build(BuildContext context) => ComingSoonScreen(
        title: HomeTab.messages.label,
        icon: HomeTab.messages.icon,
        message: 'Vos conversations avec les propriétaires apparaîtront ici.',
      );
}
