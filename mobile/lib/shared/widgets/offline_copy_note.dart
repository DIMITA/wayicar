import 'package:flutter/material.dart';

import '../../core/utils/date_formats.dart';
import 'async_states.dart';

/// Shown above data read from the offline copy.
class OfflineCopyNote extends StatelessWidget {
  const OfflineCopyNote({super.key, required this.savedAt});

  final DateTime savedAt;

  @override
  Widget build(BuildContext context) => InfoNote(
    'Données enregistrées le ${formatDateTime(savedAt.toLocal())}. '
    'Elles seront mises à jour au retour du réseau.',
  );
}
