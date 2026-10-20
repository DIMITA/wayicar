import 'package:flutter/widgets.dart';

import '../../core/theme/app_spacing.dart';

/// Cards stacked with the screen spacing.
List<Widget> spacedCards(List<Widget> cards) => [
  for (var i = 0; i < cards.length; i++) ...[if (i > 0) AppSpacing.gap16, cards[i]],
];
