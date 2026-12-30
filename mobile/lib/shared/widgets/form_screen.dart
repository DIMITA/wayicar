import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/app_icons.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';

/// Header with a back button and a centred title (Figma « En-tête »): 56 high,
/// 44 × 44 buttons on the 16 margin. As drawn, the title is centred in the
/// room the buttons leave.
class AppHeader extends StatelessWidget implements PreferredSizeWidget {
  const AppHeader({super.key, required this.title, this.showBack = true, this.actions, this.backgroundColor});

  final String title;
  final bool showBack;
  final List<Widget>? actions;

  /// Colour of the screen behind it, white by default.
  final Color? backgroundColor;

  @override
  Size get preferredSize => const Size.fromHeight(AppSizes.headerHeight);

  @override
  Widget build(BuildContext context) {
    final canPop = showBack && context.canPop();
    return AppBar(
      backgroundColor: backgroundColor,
      toolbarHeight: AppSizes.headerHeight,
      automaticallyImplyLeading: false,
      titleSpacing: AppSpacing.screenMargin,
      title: Row(
        children: [
          if (canPop) ...[
            SizedBox.square(
              dimension: AppSizes.minTouchTarget,
              child: IconButton(
                tooltip: 'Retour',
                icon: const AppIcon(AppIcons.chevronLeft),
                onPressed: context.pop,
              ),
            ),
            AppSpacing.gap8,
          ],
          Expanded(child: Text(title, textAlign: TextAlign.center, overflow: TextOverflow.ellipsis)),
          for (final action in actions ?? const <Widget>[]) ...[AppSpacing.gap8, action],
        ],
      ),
    );
  }
}

/// Heading block of a form step (Figma « Titre »): H1 and a muted lead.
class StepHeading extends StatelessWidget {
  const StepHeading({super.key, required this.title, this.subtitle});

  final String title;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(title, style: context.textStyles.headlineMedium),
        if (subtitle != null) ...[
          AppSpacing.gap8,
          Text(
            subtitle!,
            style: context.textStyles.bodyLarge?.copyWith(color: context.tokens.textMuted),
          ),
        ],
      ],
    );
  }
}

/// Scrollable form with its actions pinned at the bottom, above the keyboard.
class FormScreen extends StatelessWidget {
  const FormScreen({
    super.key,
    required this.title,
    required this.content,
    this.actions = const [],
    this.showBack = true,
  });

  final String title;
  final List<Widget> content;
  final List<Widget> actions;
  final bool showBack;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppHeader(title: title, showBack: showBack),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(
                  AppSpacing.screenMargin,
                  AppSpacing.s16,
                  AppSpacing.screenMargin,
                  AppSpacing.s24,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: _spaced(content, AppSpacing.gap24),
                ),
              ),
            ),
            if (actions.isNotEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  AppSpacing.screenMargin,
                  0,
                  AppSpacing.screenMargin,
                  AppSpacing.s8,
                ),
                child: Column(children: _spaced(actions, AppSpacing.gap8)),
              ),
          ],
        ),
      ),
    );
  }

  static List<Widget> _spaced(List<Widget> items, Widget gap) => [
        for (var i = 0; i < items.length; i++) ...[if (i > 0) gap, items[i]],
      ];
}
