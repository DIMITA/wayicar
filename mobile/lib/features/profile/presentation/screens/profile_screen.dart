import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../assistant/assistant_repository.dart';
import '../../../../core/network/app_failure.dart';
import '../../../../core/config/public_config.dart';
import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/models/app_user.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/completeness_bar.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/menu_card.dart';
import '../../../auth/presentation/session_controller.dart';
import '../../../payments/presentation/last_operator_controller.dart';
import '../../../reviews/presentation/widgets/review_entry_points.dart';
import '../../data/photo_picker.dart';
import '../current_user_controller.dart';
import '../profile_labels.dart';
import '../widgets/become_owner_card.dart';
import '../widgets/photo_source_sheet.dart';
import '../widgets/profile_avatar.dart';

/// Figma 14 · Profil.
class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      body: SafeArea(
        bottom: false,
        child: switch (user) {
          AsyncValue(:final value?) => _ProfileContent(user: value),
          AsyncValue(:final error?) => ErrorView(
              message: error is AppFailure ? error.message : AppFailure.unknownMessage,
              onRetry: () => ref.invalidate(currentUserProvider),
            ),
          _ => const LoadingView(),
        },
      ),
    );
  }
}

class _ProfileContent extends ConsumerStatefulWidget {
  const _ProfileContent({required this.user});

  final AppUser user;

  @override
  ConsumerState<_ProfileContent> createState() => _ProfileContentState();
}

class _ProfileContentState extends ConsumerState<_ProfileContent> {
  bool _becomingOwner = false;

  CurrentUserController get _controller => ref.read(currentUserProvider.notifier);

  Future<void> _becomeOwner() async {
    setState(() => _becomingOwner = true);
    final failure = await _controller.becomeOwner();
    if (!mounted) return;
    setState(() => _becomingOwner = false);
    showMessage(context, failure?.message ?? 'Vous êtes maintenant propriétaire.');
  }

  Future<void> _changePhoto() async {
    final source = await showPhotoSourceSheet(context);
    if (source == null) return;
    final photo = await ref.read(photoPickerProvider).pick(source);
    if (photo == null) return;
    final failure = await _controller.uploadPhoto(bytes: photo.bytes, fileName: photo.fileName);
    if (mounted) showMessage(context, failure?.message ?? 'Photo de profil mise à jour.');
  }

  Future<void> _logout() async {
    final confirmed = await confirmAction(
      context,
      title: 'Se déconnecter ?',
      message: 'Vous devrez saisir à nouveau vos identifiants pour accéder à votre compte.',
      confirmLabel: 'Se déconnecter',
    );
    if (confirmed) await ref.read(sessionControllerProvider.notifier).logout();
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.user;
    return RefreshIndicator(
      onRefresh: _controller.refresh,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.screenMargin,
          AppSpacing.s8,
          AppSpacing.screenMargin,
          AppSpacing.s24,
        ),
        children: [
          _Identity(user: user, onPhotoTap: _changePhoto),
          AppSpacing.gap16,
          ProfileStats(isOwner: user.isOwner),
          if (!user.isOwner) ...[
            AppSpacing.gap16,
            BecomeOwnerCard(onTap: _becomeOwner, isLoading: _becomingOwner),
          ],
          AppSpacing.gap16,
          MenuCard(rows: [
            MenuRow(
              leading: const MenuIcon(AppIcons.identite),
              label: 'Vérification d’identité',
              value: kycStatusLabel(user.kycStatus),
              onTap: () => context.push(AppRoutes.kyc),
            ),
            MenuRow(
              leading: const MenuIcon(AppIcons.wallet),
              label: 'Moyens de paiement',
              value: ref.watch(lastOperatorProvider)?.label,
              onTap: () => context.push(AppRoutes.payments),
            ),
            MenuRow(
              leading: const MenuIcon(AppIcons.bell),
              label: 'Notifications',
              onTap: () => context.push(AppRoutes.notifications),
            ),
            MenuRow(
              leading: const MenuIcon(AppIcons.langue),
              label: 'Langue',
              value: languageLabel(user.language),
              onTap: () => context.push(AppRoutes.settings),
            ),
            MenuRow(
              leading: const MenuIcon(AppIcons.aide),
              label: 'Aide et assistance',
              onTap: () => showComingSoon(context),
            ),
          ]),
          AppSpacing.gap16,
          _LogoutRow(onTap: _logout),
          AppSpacing.gap16,
          _AccountMenu(user: user),
        ],
      ),
    );
  }
}

class _Identity extends StatelessWidget {
  const _Identity({required this.user, required this.onPhotoTap});

  final AppUser user;
  final VoidCallback onPhotoTap;

  @override
  Widget build(BuildContext context) {
    final verified = user.isIdentityVerified;
    return Column(
      children: [
        ProfileAvatar(user: user, onTap: onPhotoTap),
        AppSpacing.gap8,
        Text(user.displayName, style: context.textStyles.headlineSmall, textAlign: TextAlign.center),
        AppSpacing.gap8,
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            AppIcon(
              AppIcons.shieldCheck,
              size: AppSizes.iconS,
              color: verified ? context.colors.primary : context.tokens.textMuted,
            ),
            AppSpacing.gap6,
            Flexible(child: Text(identityLine(user), style: context.textStyles.bodySmall)),
          ],
        ),
      ],
    );
  }
}

/// What the frame 14 does not draw, under it: the profile and the records.
class _AccountMenu extends ConsumerWidget {
  const _AccountMenu({required this.user});

  final AppUser user;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final config = ref.watch(publicConfigProvider);
    return Column(
        children: [
          _CompletenessCard(percent: user.profileCompleteness),
          AppSpacing.gap16,
          MenuCard(rows: [
            if (user.isOwner) ...[
              MenuRow(
                leading: const MenuIcon(AppIcons.tendance),
                label: 'Espace propriétaire',
                onTap: () => context.push(AppRoutes.ownerDashboard),
              ),
              MenuRow(
                leading: const MenuIcon(AppIcons.car),
                label: 'Mes véhicules',
                onTap: () => context.go(AppRoutes.vehicles),
              ),
              MenuRow(
                leading: const Icon(Icons.insights_outlined),
                label: 'Outils du propriétaire',
                onTap: () => context.push(AppRoutes.ownerTools),
              ),
            ],
            if (config.isOpen('fleet'))
              MenuRow(
                leading: const Icon(Icons.group_outlined),
                label: 'Parcs que je gère',
                onTap: () => context.push(AppRoutes.fleetMemberships),
              ),
            if (config.isOpen('companies'))
              MenuRow(
                leading: const Icon(Icons.business_outlined),
                label: 'Comptes entreprise',
                onTap: () => context.push(AppRoutes.companies),
              ),
            MenuRow(
              leading: const MenuIcon(AppIcons.user),
              label: 'Informations personnelles',
              onTap: () => context.push(AppRoutes.profileEdit),
            ),
            MenuRow(
              leading: const Icon(Icons.mail_outline),
              label: 'Adresse e-mail',
              value: user.emailVerified ? 'Vérifiée' : 'À vérifier',
              onTap: () => context.push(AppRoutes.profileEmail),
            ),
            MenuRow(
              leading: const MenuIcon(AppIcons.star),
              label: 'Avis et réputation',
              onTap: () => context.push(AppRoutes.myReviews),
            ),
            MenuRow(
              leading: const Icon(Icons.description_outlined),
              label: 'Mes contrats',
              onTap: () => context.push(AppRoutes.contracts),
            ),
            MenuRow(
              leading: const Icon(Icons.gavel_outlined),
              label: 'Litiges',
              onTap: () => context.push(AppRoutes.disputes),
            ),
            if (ref.watch(hasAssistantProvider))
              MenuRow(
                leading: const MenuIcon(AppIcons.aide),
                label: 'Assistant Wayicar',
                onTap: () => context.push(AppRoutes.assistant),
              ),
            MenuRow(
              leading: const Icon(Icons.settings_outlined),
              label: 'Paramètres',
              onTap: () => context.push(AppRoutes.settings),
            ),
          ]),
        ],
      );
  }
}

class _CompletenessCard extends StatelessWidget {
  const _CompletenessCard({required this.percent});

  final int percent;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: AppSpacing.screenPadding,
      decoration: BoxDecoration(
        color: context.colors.surface,
        borderRadius: AppRadii.borderM,
        border: Border.all(color: context.tokens.divider),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CompletenessBar(percent: percent),
          if (percent < 100) ...[
            AppSpacing.gap8,
            Text(
              'Un profil complet inspire confiance aux propriétaires et aux conducteurs.',
              style: context.textStyles.bodySmall,
            ),
          ],
        ],
      ),
    );
  }
}

class _LogoutRow extends StatelessWidget {
  const _LogoutRow({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final danger = context.tokens.danger;
    return InkWell(
      onTap: onTap,
      borderRadius: AppRadii.borderM,
      child: SizedBox(
        height: AppSizes.logoutRowHeight,
        child: Padding(
          padding: const EdgeInsets.only(left: AppSpacing.s16),
          child: Row(
            children: [
              AppIcon(AppIcons.deconnexion, size: AppSizes.menuIcon, color: danger),
              AppSpacing.gap12,
              Text('Se déconnecter', style: context.textStyles.labelLarge?.copyWith(color: danger)),
            ],
          ),
        ),
      ),
    );
  }
}
