import 'package:flutter/material.dart';

/// Time picker of the app: French labels, always on a 24-hour clock.
///
/// The French display is already 24-hour, but in keyboard mode Flutter
/// validates the typed hour against the phone setting: on a phone set to
/// 12-hour time, « 19 » would be refused.
Future<TimeOfDay?> pickTimeOfDay(BuildContext context, {required TimeOfDay initial, required String help}) =>
    showTimePicker(
      context: context,
      initialTime: initial,
      helpText: help,
      confirmText: 'Valider',
      cancelText: 'Annuler',
      builder: (context, child) =>
          MediaQuery(data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: true), child: child!),
    );
