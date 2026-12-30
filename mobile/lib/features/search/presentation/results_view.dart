import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme/app_icons.dart';

enum ResultsView {
  list('Liste', AppIcons.liste),
  map('Carte', AppIcons.carte);

  const ResultsView(this.label, this.icon);

  final String label;
  final String icon;
}

/// The view of the results, kept for the next search (Figma « Sélecteur de
/// vue »).
class ResultsViewController extends Notifier<ResultsView> {
  @override
  ResultsView build() => ResultsView.list;

  void show(ResultsView view) => state = view;
}

final resultsViewProvider = NotifierProvider<ResultsViewController, ResultsView>(ResultsViewController.new);
