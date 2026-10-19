import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../core/utils/identifier.dart';
import '../../../../shared/models/app_user.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../profile/presentation/current_user_controller.dart';
import '../../domain/kyc_document.dart';
import '../../domain/kyc_fields.dart';
import '../kyc_upload_controller.dart';
import '../widgets/kyc_document_form.dart';
import '../widgets/kyc_form_fields.dart';
import '../widgets/kyc_upload_widgets.dart';

/// MFC-02A step 3: information printed on the identity document, then upload.
class IdentityDetailsScreen extends ConsumerWidget {
  const IdentityDetailsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // The profile prefills the names: wait for its (usually cached) value.
    final user = ref.watch(currentUserProvider);
    if (user.isLoading && !user.hasValue) {
      return Scaffold(appBar: AppHeader(title: KycDocumentType.identity.label), body: const LoadingView());
    }
    return _IdentityDetailsForm(user: user.value);
  }
}

class _IdentityDetailsForm extends ConsumerStatefulWidget {
  const _IdentityDetailsForm({required this.user});

  final AppUser? user;

  @override
  ConsumerState<_IdentityDetailsForm> createState() => _IdentityDetailsFormState();
}

class _IdentityDetailsFormState extends ConsumerState<_IdentityDetailsForm> with KycDocumentForm<_IdentityDetailsForm> {
  late final Map<String, String> _initial = draft.fields;
  late final AppUser? _user = widget.user;

  late final _number = TextEditingController(text: _initial[KycFields.documentNumber]);
  late final _firstName = TextEditingController(text: _initial[KycFields.firstName] ?? _user?.firstName);
  late final _lastName = TextEditingController(text: _initial[KycFields.lastName] ?? _user?.lastName);
  late final _authority = TextEditingController(text: _initial[KycFields.issuingAuthority]);
  late String? _country = _initial[KycFields.issuingCountry] ?? defaultCountry.isoCode.name;
  late String? _nationality = _initial[KycFields.nationality];
  late DateTime? _birthDate = parseApiDate(_initial[KycFields.birthDate]) ?? _user?.birthDate;
  late DateTime? _issueDate = parseApiDate(_initial[KycFields.issueDate]);
  late DateTime? _expiryDate = parseApiDate(_initial[KycFields.expiryDate]);

  @override
  KycDocumentType get documentType => KycDocumentType.identity;

  @override
  String get sentMessage => 'Pièce d’identité envoyée.';

  @override
  Map<String, String> collectFields() => {
        KycFields.kind: ?_initial[KycFields.kind],
        KycFields.documentNumber: _number.text,
        KycFields.issuingCountry: ?_country,
        KycFields.nationality: ?_nationality,
        KycFields.firstName: _firstName.text,
        KycFields.lastName: _lastName.text,
        KycFields.birthDate: ?_apiDate(_birthDate),
        KycFields.issueDate: ?_apiDate(_issueDate),
        KycFields.expiryDate: ?_apiDate(_expiryDate),
        KycFields.issuingAuthority: _authority.text,
      };

  @override
  Map<String, String> validate(Map<String, String> fields, {required DateTime today}) =>
      validateIdentityFields(fields, today: today);

  static String? _apiDate(DateTime? date) => date == null ? null : formatApiDate(date);

  @override
  void dispose() {
    for (final controller in [_number, _firstName, _lastName, _authority]) {
      controller.dispose();
    }
    super.dispose();
  }

  void _set(VoidCallback change) {
    setState(change);
    persist();
  }

  @override
  Widget build(BuildContext context) {
    final upload = ref.watch(kycUploadProvider);
    final kind = IdentityDocumentKind.fromApi(_initial[KycFields.kind]);
    final now = today;
    return FormScreen(
      title: kind?.label ?? KycDocumentType.identity.label,
      content: [
        const StepHeading(
          title: 'Informations de la pièce',
          subtitle: 'Recopiez-les exactement comme elles sont imprimées sur votre document.',
        ),
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (errors[KycFields.kind] case final error?) ...[Text(error), AppSpacing.gap16],
            AppTextField(
              label: 'Numéro du document',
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
              label: 'Date de naissance',
              value: _birthDate,
              firstDate: DateTime(1900),
              lastDate: now,
              errorText: errors[KycFields.birthDate],
              onChanged: (date) => _set(() => _birthDate = date),
            ),
            AppSpacing.gap16,
            KycCountryField(
              label: 'Nationalité (facultatif)',
              value: _nationality,
              optional: true,
              onChanged: (value) => _set(() => _nationality = value),
            ),
            AppSpacing.gap16,
            KycDateField(
              label: 'Date de délivrance (facultatif)',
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
            AppTextField(
              label: 'Autorité de délivrance (facultatif)',
              controller: _authority,
              errorText: errors[KycFields.issuingAuthority],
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
