import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/router/app_routes.dart';
import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/fcfa_formatter.dart';
import '../../../shared/widgets/app_buttons.dart';
import '../../../shared/widgets/app_text_field.dart';
import '../../../shared/widgets/async_body.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/section_card.dart';
import '../../../shared/widgets/status_badge.dart';
import '../data/api_companies_repository.dart';
import '../domain/company.dart';
import 'companies_providers.dart';

/// Companies the user books for, and invitations (WF-40).
class CompaniesScreen extends ConsumerWidget {
  const CompaniesScreen({super.key});

  Future<void> _create(BuildContext context, WidgetRef ref) async {
    final repository = ref.read(companiesRepositoryProvider);
    final name = TextEditingController();
    final registration = TextEditingController();
    final tax = TextEditingController();
    final address = TextEditingController();
    final email = TextEditingController();
    String? optional(TextEditingController field) => field.text.trim().isEmpty ? null : field.text.trim();
    final created = await showFormSheet(
      context,
      title: 'Nouveau compte entreprise',
      confirmLabel: 'Envoyer pour validation',
      fields: (_) => [
        AppTextField(label: 'Nom de l’entreprise', controller: name),
        AppTextField(label: 'Numéro RCCM', controller: registration, hint: 'RB/COT/22 B 1234'),
        AppTextField(label: 'Numéro fiscal (facultatif)', controller: tax),
        AppTextField(label: 'Adresse', controller: address),
        AppTextField(label: 'E-mail de facturation', controller: email, keyboardType: TextInputType.emailAddress),
      ],
      onSubmit: () async => failureOf(await repository.create(CompanyDraft(
        name: name.text.trim(),
        registrationNumber: registration.text.trim(),
        address: address.text.trim(),
        billingEmail: email.text.trim(),
        taxNumber: optional(tax),
      ))),
    );
    if (!created) return;
    ref.invalidate(myCompaniesProvider);
    if (context.mounted) showMessage(context, 'Votre demande est envoyée à l’équipe Wayicar.');
  }

  Future<String?> _answer(WidgetRef ref, CompanyMembership membership, {required bool accept}) async {
    final result = await ref.read(companiesRepositoryProvider).answer(membership.memberId, accept: accept);
    ref.invalidate(myCompaniesProvider);
    return failureOf(result) ?? (accept ? 'Vous pouvez réserver pour cette entreprise.' : 'Invitation refusée.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
        backgroundColor: context.tokens.surfaceMuted,
        appBar: const AppHeader(title: 'Comptes entreprise'),
        body: AsyncBody(
          value: ref.watch(myCompaniesProvider),
          onRefresh: () async => ref.refresh(myCompaniesProvider.future).then((_) {}, onError: (_) {}),
          builder: (memberships) => [
            if (memberships.isEmpty)
              const EmptyText('Réservez pour votre entreprise : budgets, conducteurs et relevés au même endroit.'),
            for (final membership in memberships) ...[
              _MembershipCard(
                membership: membership,
                onAnswer: ({required accept}) => _answer(ref, membership, accept: accept),
              ),
              AppSpacing.gap12,
            ],
            AppSpacing.gap12,
            SecondaryButton(label: 'Créer un compte entreprise', onPressed: () => _create(context, ref)),
          ],
        ),
      );
}

class _MembershipCard extends StatelessWidget {
  const _MembershipCard({required this.membership, required this.onAnswer});

  final CompanyMembership membership;
  final Future<String?> Function({required bool accept}) onAnswer;

  @override
  Widget build(BuildContext context) => SectionCard(
        title: membership.companyName,
        trailing: StatusBadge(label: membership.companyStatus.label, tone: membership.companyStatus.tone),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              [
                membership.role.label,
                if (membership.monthlyBudget case final budget?) '${formatFcfa(budget)} par mois',
              ].join(' · '),
              style: context.textStyles.bodyMedium,
            ),
            if (!membership.isActive) ...[
              AppSpacing.gap12,
              ActionButton(label: 'Accepter l’invitation', primary: true, onRun: () => onAnswer(accept: true)),
              AppSpacing.gap8,
              ActionButton(label: 'Refuser', onRun: () => onAnswer(accept: false)),
            ] else if (membership.role == CompanyRole.manager) ...[
              AppSpacing.gap12,
              SecondaryButton(
                label: 'Gérer l’entreprise',
                onPressed: () => context.push(AppRoutes.company(membership.companyId)),
              ),
            ],
          ],
        ),
      );
}
