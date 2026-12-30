import 'package:flutter/material.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// White rounded card with an optional title, as the profile cards.
class SectionCard extends StatelessWidget {
  const SectionCard({super.key, this.title, this.trailing, this.titleGap = AppSpacing.s12, required this.child});

  final String? title;
  final Widget? trailing;

  /// Room under the title.
  final double titleGap;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: AppSpacing.screenPadding,
      decoration: BoxDecoration(
        color: context.colors.surface,
        borderRadius: AppRadii.borderL,
        border: Border.all(color: context.tokens.divider),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (title != null) ...[
            Row(
              children: [
                Expanded(child: Text(title!, style: context.textStyles.titleMedium)),
                ?trailing,
              ],
            ),
            SizedBox(height: titleGap),
          ],
          child,
        ],
      ),
    );
  }
}

/// Muted overline above a group of cards (Figma « Surtitre »).
class SectionLabel extends StatelessWidget {
  const SectionLabel(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(left: AppSpacing.s4, bottom: AppSpacing.s8),
        child: Text(text.toUpperCase(), style: context.tokens.overline),
      );
}
