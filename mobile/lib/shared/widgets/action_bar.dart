import 'package:flutter/material.dart';

import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// « Barre d’action » (Figma 08, 08c, 09): the main action of a screen, on a
/// white bar pinned above the home indicator.
class ActionBar extends StatelessWidget {
  const ActionBar({super.key, required this.child});

  /// With a large system font on a small phone the actions scroll instead of
  /// pushing the content out.
  static const _maxHeightFraction = 0.45;

  final Widget child;

  @override
  Widget build(BuildContext context) => DecoratedBox(
        decoration: BoxDecoration(color: context.colors.surface, boxShadow: context.tokens.bottomBarShadow),
        child: SafeArea(
          top: false,
          minimum: const EdgeInsets.only(bottom: AppSpacing.s12),
          child: ConstrainedBox(
            constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * _maxHeightFraction),
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s12, AppSpacing.screenMargin, 0),
              child: child,
            ),
          ),
        ),
      );
}

/// Scrolling content with one or two stacked buttons under it, without a bar
/// (Figma 08b, 11).
class PinnedActions extends StatelessWidget {
  const PinnedActions({super.key, required this.children, required this.actions, this.top = AppSpacing.s16});

  final List<Widget> children;
  final List<Widget> actions;
  final double top;

  @override
  Widget build(BuildContext context) => SafeArea(
        child: Column(
          children: [
            Expanded(
              child: ListView(
                padding: EdgeInsets.fromLTRB(AppSpacing.screenMargin, top, AppSpacing.screenMargin, AppSpacing.s24),
                children: children,
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, 0, AppSpacing.screenMargin, AppSpacing.s8),
              child: Column(
                children: [
                  for (final (index, action) in actions.indexed) ...[if (index > 0) AppSpacing.gap8, action],
                ],
              ),
            ),
          ],
        ),
      );
}
