import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';
import '../../core/theme/typography.dart';

class CpTopAppBar extends StatelessWidget implements PreferredSizeWidget {
  const CpTopAppBar({super.key, this.onMenu, this.avatar, this.onAvatar});

  final VoidCallback? onMenu;
  final Widget? avatar;
  final VoidCallback? onAvatar;

  @override
  Size get preferredSize => const Size.fromHeight(64);

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 64,
      decoration: const BoxDecoration(
        color: CpColors.surface,
        border: Border(bottom: BorderSide(color: CpColors.outlineVariant)),
      ),
      padding: const EdgeInsets.symmetric(horizontal: CpSpacing.containerMargin),
      child: Row(
        children: [
          GestureDetector(
            onTap: onMenu,
            child: const Icon(Icons.menu, color: CpColors.primary),
          ),
          const SizedBox(width: CpSpacing.base),
          Text(
            'carPool',
            style: CpTypography.headlineMd()
                .copyWith(color: CpColors.primary, fontWeight: FontWeight.w700),
          ),
          const Spacer(),
          GestureDetector(
            onTap: onAvatar,
            child: ClipOval(
              child: SizedBox(
                width: 32,
                height: 32,
                child: avatar ??
                    Container(
                      color: CpColors.secondaryContainer,
                      child: const Icon(
                        Icons.person,
                        size: 20,
                        color: CpColors.onSecondaryContainer,
                      ),
                    ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
