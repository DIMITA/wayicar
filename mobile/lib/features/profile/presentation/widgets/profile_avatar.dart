import 'package:flutter/material.dart';

import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/models/app_user.dart';

/// Figma « Avatar 80 »: photo when available, initials otherwise.
class ProfileAvatar extends StatelessWidget {
  const ProfileAvatar({super.key, required this.user, this.onTap});

  final AppUser user;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final photoUrl = user.photoUrl;
    return Semantics(
      button: onTap != null,
      label: 'Modifier la photo de profil',
      excludeSemantics: true,
      child: GestureDetector(
        onTap: onTap,
        child: Stack(
          children: [
            CircleAvatar(
              radius: AppSizes.avatar / 2,
              backgroundColor: context.tokens.brandSoft,
              foregroundImage: photoUrl == null ? null : NetworkImage(photoUrl),
              child: Text(
                user.initials,
                style: context.textStyles.headlineMedium?.copyWith(
                  color: context.colors.onPrimaryContainer,
                ),
              ),
            ),
            Positioned(
              right: 0,
              bottom: 0,
              child: CircleAvatar(
                radius: AppSizes.iconL / 2 + AppSizes.focusBorderWidth,
                backgroundColor: context.colors.surface,
                child: CircleAvatar(
                  radius: AppSizes.iconL / 2,
                  backgroundColor: context.colors.primary,
                  child: Icon(Icons.photo_camera_outlined, size: AppSizes.iconS, color: context.colors.onPrimary),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
