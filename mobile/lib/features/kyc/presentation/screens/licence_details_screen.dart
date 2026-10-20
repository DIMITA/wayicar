import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/identifier.dart';
import '../../../../shared/models/app_user.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../domain/kyc_document.dart';
import '../../domain/kyc_fields.dart';
import '../kyc_requirements_controller.dart';
import '../kyc_upload_controller.dart';
import '../widgets/kyc_document_form.dart';
import '../widgets/kyc_form_fields.dart';
import '../widgets/kyc_upload_widgets.dart';

/// MFC-02B: information printed on the driving licence, then upload.
class LicenceDetailsScreen extends ConsumerWidget {
  const LicenceDetailsScreen({super.key});

  /// Categories of the CEDEAO harmonised licence offered as chips.
  static const categories = ['A', 'B', 'C', 'D', 'E'];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // The profile prefills the names: wait for its (usually cached) value.
    final user = ref.watch(currentUserProvider);
    if (user.isLoading && !user.hasValue) {
      return Scaffold(appBar: AppHeader(title: KycDocumentType.drivingLicence.label), body: const LoadingView());
    }
    return _LicenceDetailsForm(user: user.value);
  }
}

class _LicenceDetailsForm extends ConsumerStatefulWidget {
  const _LicenceDetailsForm({required this.user});

  final AppUser? user;

  @override
  ConsumerState<_LicenceDetailsForm> createState() => _LicenceDetailsFormState();
}

class _LicenceDetailsFormState extends ConsumerState<_LicenceDetailsForm> with KycDocumentForm<_LicenceDetailsForm> {
  late final Map<String, String> _initial = draft.fields;
  late final AppUser? _user = widget.user;

  late final _number = TextEditingController(text: _initial[KycFields.documentNumber]);
  late final _firstName = TextEditingController(text: _initial[KycFields.firstName] ?? _user?.firstName);
  late final _lastName = TextEditingController(text: _initial[KycFields.lastName] ?? _user?.lastName);
  late final _restrictions = TextEditingController(text: _initial[KycFields.restrictions]);
  late String? _country = _initial[KycFields.issuingCountry] ?? defaultCountry.isoCode.name;
  late DateTime? _issueDate = parseApiDate(_initial[KycFields.issueDate]);
  late DateTime? _expiryDate = parseApiDate(_initial[KycFields.expiryDate]);
  late Set<String> _categories = parseCategories(_initial[KycFields.categories] ?? '');

  @override
  KycDocumentType get documentType => KycDocumentType.drivingLicence;

  @override
  String get sentMessage => 'Permis de conduire envoyé.';

  @override
  Map<String, String> collectFields() => {
        KycFields.documentNumber: _number.text,
        KycFields.issuingCountry: ?_country,
        KycFields.firstName: _firstName.text,
        KycFields.lastName: _lastName.text,
        KycFields.issueDate: ?_apiDate(_issueDate),
        KycFields.expiryDate: ?_apiDate(_expiryDate),
        KycFields.categories: joinCategories(_categories),
        KycFields.restrictions: _restrictions.text,
      };

  @override
  Map<String, String> validate(Map<String, String> fields, {required DateTime today}) =>
      validateLicenceFields(
        fields,
        today: today,
        acceptedCategories: ref.read(currentKycRequirementsProvider).acceptedLicenceCategories,
      );

  static String? _apiDate(DateTime? date) => date == null ? null : formatApiDate(date);

  @override
  void dispose() {
    for (final controller in [_number, _firstName, _lastName, _restrictions]) {
      controller.dispose();
    }
    super.dispose();
  }

  void _set(VoidCallback change) {
    setState(change);
    persist();
  }

  void _toggle(String category, bool selected) => _set(() {
        _categories = selected ? {..._categories, category} : ({..._categories}..remove(category));
      });

  @override
  Widget build(BuildContext context) {
    final upload = ref.watch(kycUploadProvider);
    final now = today;
    return FormScreen(
      title: KycDocumentType.drivingLicence.label,
      content: [
        const StepHeading(
          title: 'Informations du permis',
          subtitle: 'Recopiez-les exactement comme elles sont imprimées sur votre permis.',
        ),
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AppTextField(
              label: 'Numéro du permis',
              controller: _number,
              textCapitalization: TextCapitalization.characters,
              errorText: errors[KycFields.documentNumber],
              onChanged: (_) => persist(),
            ),
            AppSpacing.gap16,
            KycCountryField(
              label: 'Pays de délivrance',
              value: _country,
              errorText: errors[KycFields.issuingCountry],
              onChanged: (value) => _set(() => _country = value),
            ),
            AppSpacing.gap16,
            AppTextField(
              label: 'Nom',
              controller: _lastName,
              textCapitalization: TextCapitalization.words,
              errorText: errors[KycFields.lastName],
              onChanged: (_) => persist(),
            ),
            AppSpacing.gap16,
            AppTextField(
              label: 'Prénoms',
              controller: _firstName,
              textCapitalization: TextCapitalization.words,
              errorText: errors[KycFields.firstName],
              onChanged: (_) => persist(),
            ),
            AppSpacing.gap16,
            KycDateField(
              label: 'Date de délivrance',
              value: _issueDate,
              firstDate: DateTime(1950),
              lastDate: now,
              errorText: errors[KycFields.issueDate],
              onChanged: (date) => _set(() => _issueDate = date),
            ),
            AppSpacing.gap16,
            KycDateField(
              label: 'Date d’expiration',
              value: _expiryDate,
              firstDate: DateTime(now.year - 1),
              lastDate: DateTime(now.year + 30),
              errorText: errors[KycFields.expiryDate],
              onChanged: (date) => _set(() => _expiryDate = date),
            ),
            AppSpacing.gap16,
            _CategoryChips(
              accepted: ref.watch(currentKycRequirementsProvider).acceptedLicenceCategories,
              selected: _categories,
              errorText: errors[KycFields.categories],
              onToggle: _toggle,
            ),
            AppSpacing.gap16,
            AppTextField(
              label: 'Restrictions (facultatif)',
              controller: _restrictions,
              hint: 'Ex. : port de lunettes',
              errorText: errors[KycFields.restrictions],
              onChanged: (_) => persist(),
            ),
          ],
        ),
        KycUploadStatus(state: upload),
      ],
      actions: [
        PrimaryButton(label: 'Envoyer ce document', isLoading: upload.isBusy, onPressed: submit),
      ],
    );
  }
}

class _CategoryChips extends StatelessWidget {
  const _CategoryChips({required this.accepted, required this.selected, required this.onToggle, this.errorText});

  /// `acceptedLicenceCategories` of the API.
  final Set<String> accepted;
  final Set<String> selected;
  final void Function(String category, bool selected) onToggle;
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('Catégories du permis', style: context.textStyles.labelMedium),
        AppSpacing.gap4,
        Text(
          'Cochez toutes les catégories inscrites. ${licenceCategoryRule(accepted)}',
          style: context.textStyles.bodySmall,
        ),
        AppSpacing.gap8,
        Wrap(
          spacing: AppSpacing.s8,
          runSpacing: AppSpacing.s8,
          children: [
            for (final category in {...LicenceDetailsScreen.categories, ...(accepted.toList()..sort())})
              FilterChip(
                label: Text(category),
                selected: selected.contains(category),
                onSelected: (value) => onToggle(category, value),
              ),
          ],
        ),
        if (errorText != null) ...[
          AppSpacing.gap8,
          Text(errorText!, style: context.textStyles.bodySmall?.copyWith(color: context.tokens.danger)),
        ],
      ],
    );
  }
}
