import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/theme/app_spacing.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/utils/clock.dart';
import '../../../core/utils/date_formats.dart';
import '../../../core/utils/fcfa_formatter.dart';
import '../../../core/utils/identifier.dart';
import '../../../core/utils/phone_number_validator.dart';
import '../../../shared/data/file_download.dart';
import '../../../shared/widgets/amount_row.dart';
import '../../../shared/widgets/app_buttons.dart';
import '../../../shared/widgets/app_dropdown_field.dart';
import '../../../shared/widgets/app_text_field.dart';
import '../../../shared/widgets/async_body.dart';
import '../../../shared/widgets/async_states.dart';
import '../../../shared/widgets/feedback.dart';
import '../../../shared/widgets/form_screen.dart';
import '../../../shared/widgets/phone_field.dart';
import '../../../shared/widgets/section_card.dart';
import '../../../shared/widgets/selectable_chip.dart';
import '../../../shared/widgets/status_badge.dart';
import '../../payments/presentation/wallet_controllers.dart';
import '../../vehicles/domain/vehicle_codes.dart';
import '../../vehicles/presentation/vehicle_catalog_controller.dart';
import '../data/api_companies_repository.dart';
import '../domain/company.dart';
import 'companies_providers.dart';

String _limit(int? value, String Function(int value) label) => value == null ? 'Sans limite' : label(value);

/// One company, for its managers: spending, rules, drivers (WF-40).
class CompanyScreen extends ConsumerWidget {
  const CompanyScreen({super.key, required this.companyId});

  final String companyId;

  Future<void> _editPolicy(BuildContext context, WidgetRef ref, CompanyPolicy policy) async {
    final repository = ref.read(companiesRepositoryProvider);
    final categories = ref.read(catalogOrFallbackProvider).categories;
    TextEditingController field(int? value) => TextEditingController(text: value?.toString() ?? '');
    final days = field(policy.maxDays);
    final price = field(policy.maxDailyPrice);
    final budget = field(policy.monthlyBudget);
    final allowed = {...policy.categories};
    Widget number(String label, TextEditingController controller) => AppTextField(
          label: label,
          controller: controller,
          hint: 'Sans limite',
          keyboardType: TextInputType.number,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        );
    final done = await showFormSheet(
      context,
      title: 'Règles de réservation',
      confirmLabel: 'Enregistrer',
      fields: (setState) => [
        number('Durée maximale (jours)', days),
        number('Prix par jour maximal (FCFA)', price),
        number('Budget par mois (FCFA)', budget),
        Text('Catégories autorisées (aucune : toutes)', style: context.textStyles.labelMedium),
        Wrap(
          spacing: AppSpacing.s8,
          runSpacing: AppSpacing.s8,
          children: [
            for (final category in categories)
              SelectableChip(
                label: categoryLabel(category),
                selected: allowed.contains(category),
                onTap: () => setState(() {
                  if (!allowed.remove(category)) allowed.add(category);
                }),
              ),
          ],
        ),
      ],
      onSubmit: () async => failureOf(await repository.changePolicy(
        companyId,
        CompanyPolicy(
          maxDays: int.tryParse(days.text),
          maxDailyPrice: int.tryParse(price.text),
          monthlyBudget: int.tryParse(budget.text),
          categories: allowed,
        ),
      )),
    );
    if (done) ref.invalidate(companyProvider(companyId));
  }

  Future<void> _invite(BuildContext context, WidgetRef ref) async {
    final repository = ref.read(companiesRepositoryProvider);
    final phone = TextEditingController();
    final budget = TextEditingController();
    var country = defaultCountry;
    var role = CompanyRole.driver;
    final done = await showFormSheet(
      context,
      title: 'Inviter un collaborateur',
      confirmLabel: 'Envoyer l’invitation',
      fields: (setState) => [
        PhoneField(controller: phone, country: country, onCountryChanged: (value) => setState(() => country = value)),
        AppDropdownField<CompanyRole>(
          label: 'Rôle',
          value: role,
          items: {for (final value in CompanyRole.values) value: value.label},
          onChanged: (value) => setState(() => role = value ?? role),
        ),
        AppTextField(
          label: 'Budget par mois (FCFA, facultatif)',
          controller: budget,
          keyboardType: TextInputType.number,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
        ),
      ],
      onSubmit: () async {
        final number = const PhoneNumberValidator().normalize(phone.text, country: country);
        if (number == null) return PhoneNumberValidator.invalidMessage;
        return failureOf(
          await repository.invite(companyId, phone: number, role: role, monthlyBudget: int.tryParse(budget.text)),
        );
      },
    );
    if (!done) return;
    ref.invalidate(companyProvider(companyId));
    if (context.mounted) showMessage(context, 'Invitation envoyée.');
  }

  Future<void> _remove(BuildContext context, WidgetRef ref, CompanyMember member) async {
    final confirmed = await confirmAction(
      context,
      title: 'Retirer ${member.label} ?',
      message: 'Cette personne ne pourra plus réserver pour l’entreprise. Ses locations en cours continuent.',
      confirmLabel: 'Retirer',
      isDestructive: true,
    );
    if (!confirmed) return;
    final result = await ref.read(companiesRepositoryProvider).removeMember(companyId, member.id);
    ref.invalidate(companyProvider(companyId));
    if (context.mounted) showMessage(context, failureOf(result) ?? 'Collaborateur retiré.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final company = ref.watch(companyProvider(companyId));
    return Scaffold(
      backgroundColor: context.tokens.surfaceMuted,
      appBar: AppHeader(title: company.value?.name ?? 'Entreprise'),
      body: AsyncBody(
        value: company,
        onRefresh: () async => ref.refresh(companyProvider(companyId).future).then((_) {}, onError: (_) {}),
        builder: (company) => [
          if (company.status != CompanyStatus.active) ...[
            InfoNote(
              company.decisionReason ??
                  'Compte ${company.status.label.toLowerCase()} : les réservations d’entreprise ne sont pas encore ouvertes.',
            ),
            AppSpacing.gap16,
          ],
          _Usage(companyId: companyId),
          AppSpacing.gap16,
          _Billing(companyId: companyId),
          AppSpacing.gap16,
          _Policy(policy: company.policy, onEdit: () => _editPolicy(context, ref, company.policy)),
          AppSpacing.gap24,
          const SectionLabel('Collaborateurs'),
          SecondaryButton(label: 'Inviter un collaborateur', onPressed: () => _invite(context, ref)),
          for (final member in company.members) ...[
            AppSpacing.gap12,
            SectionCard(
              title: member.label,
              trailing: member.isActive ? null : const StatusBadge(label: 'Invité', tone: StatusTone.info),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    '${member.role.label} · ${_limit(member.monthlyBudget, (value) => '${formatFcfa(value)} par mois')}',
                    style: context.textStyles.bodyMedium,
                  ),
                  if (member.role == CompanyRole.driver)
                    GhostButton(label: 'Retirer', onPressed: () => _remove(context, ref, member)),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _Policy extends StatelessWidget {
  const _Policy({required this.policy, required this.onEdit});

  final CompanyPolicy policy;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) => SectionCard(
        title: 'Règles de réservation',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AmountRow('Durée maximale', _limit(policy.maxDays, (days) => '$days jours')),
            AmountRow('Prix par jour', _limit(policy.maxDailyPrice, formatFcfa)),
            AmountRow('Budget par mois', _limit(policy.monthlyBudget, formatFcfa)),
            AmountRow('Catégories', policy.categories.isEmpty ? 'Toutes' : policy.categories.map(categoryLabel).join(', ')),
            AppSpacing.gap12,
            SecondaryButton(label: 'Modifier les règles', onPressed: onEdit),
          ],
        ),
      );
}

/// What the company owes, and its monthly invoices (D-105).
class _Billing extends ConsumerWidget {
  const _Billing({required this.companyId});

  final String companyId;

  Future<void> _pay(BuildContext context, WidgetRef ref, CompanyInvoice invoice) async {
    final confirmed = await confirmAction(
      context,
      title: 'Payer la facture ${invoice.number} ?',
      message: '${formatFcfa(invoice.amount)} seront débités de votre wallet.',
      confirmLabel: 'Payer',
    );
    if (!confirmed) return;
    final result = await ref.read(companiesRepositoryProvider).payInvoice(companyId, invoice.id);
    ref
      ..invalidate(companyBillingProvider(companyId))
      ..invalidate(walletProvider);
    if (context.mounted) showMessage(context, failureOf(result) ?? 'Facture payée.');
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) => SectionCard(
        title: 'Factures',
        child: switch (ref.watch(companyBillingProvider(companyId))) {
          AsyncValue(:final value?) => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                AmountRow('Reste à payer', formatFcfa(value.outstanding), emphasised: true),
                if (value.isEnabled) ...[
                  AmountRow('Encore disponible', formatFcfa(value.available)),
                  AmountRow('Délai de paiement', '${value.paymentTermDays} jours'),
                ],
                if (value.isOverdue) ...[
                  AppSpacing.gap12,
                  const InfoNote('Une facture est en retard. Réglez-la pour réserver de nouveau sur facture.'),
                ],
                for (final invoice in value.invoices) ...[
                  AppSpacing.gap16,
                  _InvoiceRow(
                    invoice,
                    onPay: () => _pay(context, ref, invoice),
                    onDownload: () async => savedFileMessage(
                      await ref.read(companiesRepositoryProvider).invoiceDocument(companyId, invoice),
                      ref.read(fileSaverProvider),
                    ),
                  ),
                ],
              ],
            ),
          AsyncValue(hasError: true) => const Text('Les factures ne sont pas disponibles.'),
          _ => const LoadingView(),
        },
      );
}

class _InvoiceRow extends StatelessWidget {
  const _InvoiceRow(this.invoice, {required this.onPay, required this.onDownload});

  final CompanyInvoice invoice;
  final VoidCallback onPay;
  final Future<String?> Function() onDownload;

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: Text(invoice.number, style: context.textStyles.titleSmall)),
              StatusBadge(label: invoice.state.label, tone: invoice.state.tone),
            ],
          ),
          AppSpacing.gap4,
          Text(
            '${formatFcfa(invoice.amount)} · échéance le ${formatDay(invoice.dueAt)}',
            style: context.textStyles.bodyMedium,
          ),
          AppSpacing.gap8,
          ActionButton(label: 'Télécharger la facture', onRun: onDownload),
          if (invoice.state != CompanyInvoiceState.paid) ...[
            AppSpacing.gap8,
            SecondaryButton(label: 'Payer avec mon wallet', onPressed: onPay),
          ],
        ],
      );
}

/// Spending of one month, and its statement.
class _Usage extends ConsumerStatefulWidget {
  const _Usage({required this.companyId});

  final String companyId;

  @override
  ConsumerState<_Usage> createState() => _UsageState();
}

class _UsageState extends ConsumerState<_Usage> {
  late DateTime _month;

  @override
  void initState() {
    super.initState();
    final now = ref.read(clockProvider)();
    _month = DateTime(now.year, now.month);
  }

  String get _key => '${_month.year}-${_month.month.toString().padLeft(2, '0')}';

  void _move(int months) => setState(() => _month = DateTime(_month.year, _month.month + months));

  @override
  Widget build(BuildContext context) => SectionCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                IconButton(onPressed: () => _move(-1), tooltip: 'Mois précédent', icon: const Icon(Icons.chevron_left)),
                Expanded(
                  child: Text(
                    formatMonth(_month.year, _month.month),
                    textAlign: TextAlign.center,
                    style: context.textStyles.titleMedium,
                  ),
                ),
                IconButton(onPressed: () => _move(1), tooltip: 'Mois suivant', icon: const Icon(Icons.chevron_right)),
              ],
            ),
            switch (ref.watch(companyUsageProvider((id: widget.companyId, month: _key)))) {
              AsyncValue(:final value?) => Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    AmountRow('Dépenses', formatFcfa(value.total), emphasised: true),
                    AmountRow('Locations', '${value.bookings}'),
                    if (value.remaining case final remaining?) AmountRow('Budget restant', formatFcfa(remaining)),
                    for (final row in value.byDriver) AmountRow(row.label, formatFcfa(row.total)),
                    for (final row in value.byCategory)
                      AmountRow(categoryLabel(row.label), formatFcfa(row.total)),
                  ],
                ),
              AsyncValue(hasError: true) => const Text('Les dépenses de ce mois ne sont pas disponibles.'),
              _ => const LoadingView(),
            },
            AppSpacing.gap12,
            ActionButton(
              label: 'Télécharger le relevé',
              onRun: () async => savedFileMessage(
                await ref.read(companiesRepositoryProvider).statement(widget.companyId, _key),
                ref.read(fileSaverProvider),
              ),
            ),
          ],
        ),
      );
}
