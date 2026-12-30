import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/theme/app_sizes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../shared/widgets/app_icon.dart';
import '../../auth/presentation/session_controller.dart';
import '../../profile/presentation/current_user_controller.dart';
import 'home_tab.dart';

/// Signed-in shell: each tab keeps its own navigation stack.
class HomeShell extends ConsumerWidget {
  const HomeShell({super.key, required this.navigationShell});

  final StatefulNavigationShell navigationShell;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // A visitor browsing the catalogue has no profile to load.
    final signedIn = ref.watch(sessionControllerProvider) == SessionStatus.authenticated;
    final isOwner = signedIn && ref.watch(currentUserProvider.select((user) => user.value?.isOwner ?? false));
    return Scaffold(
      body: navigationShell,
      bottomNavigationBar: AppTabBar(
        tabs: HomeTab.visibleTo(isOwner: isOwner),
        current: HomeTab.ofBranch(navigationShell.currentIndex),
        onSelected: (tab) => navigationShell.goBranch(
          tab.branch,
          initialLocation: tab.branch == navigationShell.currentIndex,
        ),
      ),
    );
  }
}

/// Active tab: action green + semibold label (two signals, not colour only).
class AppTabBar extends StatelessWidget {
  const AppTabBar({super.key, required this.tabs, required this.current, required this.onSelected});

  final List<HomeTab> tabs;
  final HomeTab current;
  final ValueChanged<HomeTab> onSelected;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: BoxDecoration(
        color: context.colors.surface,
        border: Border(top: BorderSide(color: context.tokens.divider)),
      ),
      child: Padding(
          padding: EdgeInsets.fromLTRB(
            AppSpacing.s8,
            AppSpacing.s8 + AppSizes.borderWidth,
            AppSpacing.s8,
            math.max(AppSpacing.s4, MediaQuery.paddingOf(context).bottom - AppSizes.tabBarOverlap),
          ),
          child: Row(
            children: [
              for (final tab in tabs)
                Expanded(
                  child: _TabItem(tab: tab, selected: tab == current, onTap: () => onSelected(tab)),
                ),
            ],
          ),
        ),
    );
  }
}

class _TabItem extends StatelessWidget {
  const _TabItem({required this.tab, required this.selected, required this.onTap});

  final HomeTab tab;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = selected ? context.colors.primary : context.tokens.textMuted;
    final labelStyle = context.textStyles.labelSmall?.copyWith(
      color: color,
      fontWeight: selected ? FontWeight.w600 : null,
    );
    return Semantics(
      button: true,
      selected: selected,
      child: InkWell(
        onTap: onTap,
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: AppSizes.minTouchTarget),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              AppIcon(tab.icon, size: AppSizes.iconL, color: color),
              AppSpacing.gap4,
              Text(tab.label, style: labelStyle, maxLines: 1, overflow: TextOverflow.ellipsis),
            ],
          ),
        ),
      ),
    );
  }
}
