import 'package:flutter/material.dart';

import '../../core/theme/app_spacing.dart';

/// A horizontally scrolling row of filter chips under a header.
class ChipRow extends StatelessWidget {
  const ChipRow({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s8, AppSpacing.screenMargin, 0),
        child: Row(
          children: [
            for (var i = 0; i < children.length; i++) ...[if (i > 0) AppSpacing.gap8, children[i]],
          ],
        ),
      );
}
