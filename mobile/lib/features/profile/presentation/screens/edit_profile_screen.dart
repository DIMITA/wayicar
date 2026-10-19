import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/utils/identifier.dart';
import '../../../../core/utils/phone_number_validator.dart';
import '../../../../shared/models/app_user.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/phone_field.dart';
import '../../domain/profile_update.dart';
import '../current_user_controller.dart';

/// MFC-01B: personal information.
class EditProfileScreen extends ConsumerWidget {
  const EditProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final user = ref.watch(currentUserProvider);
    return switch (user) {
      AsyncValue(:final value?) => _EditProfileForm(user: value),
      AsyncValue(:final error?) => Scaffold(
          appBar: const AppHeader(title: 'Informations personnelles'),
          body: ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: () => ref.invalidate(currentUserProvider),
          ),
        ),
      _ => const Scaffold(appBar: AppHeader(title: 'Informations personnelles'), body: LoadingView()),
    };
  }
}

class _EditProfileForm extends ConsumerStatefulWidget {
  const _EditProfileForm({required this.user});

  final AppUser user;

  @override
  ConsumerState<_EditProfileForm> createState() => _EditProfileFormState();
}

class _EditProfileFormState extends ConsumerState<_EditProfileForm> {
  static const _phoneValidator = PhoneNumberValidator();

  late final _firstName = TextEditingController(text: widget.user.firstName);
  late final _lastName = TextEditingController(text: widget.user.lastName);
  late final _address = TextEditingController(text: widget.user.address ?? '');
  late final _city = TextEditingController(text: widget.user.city ?? '');
  late final _secondaryPhone = TextEditingController(text: widget.user.secondaryPhone ?? '');
  late final _birthDateText = TextEditingController(text: _formatBirthDate(widget.user.birthDate));
  late DateTime? _birthDate = widget.user.birthDate;
  late UemoaCountry _phoneCountry =
      UemoaCountry.fromE164(widget.user.secondaryPhone ?? '') ?? defaultCountry;

  String? _phoneError;
  AppFailure? _failure;
  bool _saving = false;

  @override
  void dispose() {
    for (final controller in [_firstName, _lastName, _address, _city, _secondaryPhone, _birthDateText]) {
      controller.dispose();
    }
    super.dispose();
  }

  static String _formatBirthDate(DateTime? date) => date == null ? '' : formatShortDate(date);

  Future<void> _pickBirthDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _birthDate ?? DateTime(now.year - 25),
      firstDate: DateTime(1900),
      lastDate: now,
      locale: const Locale('fr', 'FR'),
      helpText: 'Date de naissance',
      cancelText: 'Annuler',
      confirmText: 'Valider',
    );
    if (picked == null) return;
    setState(() {
      _birthDate = picked;
      _birthDateText.text = _formatBirthDate(picked);
    });
  }

  String? _changed(String value, String? original) {
    final trimmed = value.trim();
    return trimmed.isEmpty || trimmed == (original ?? '') ? null : trimmed;
  }

  ProfileUpdate? _buildUpdate() {
    final user = widget.user;
    String? secondaryPhone;
    final rawPhone = _secondaryPhone.text.trim();
    if (rawPhone.isNotEmpty) {
      secondaryPhone = _phoneValidator.normalize(rawPhone, country: _phoneCountry);
      if (secondaryPhone == null) {
        setState(() => _phoneError = PhoneNumberValidator.invalidMessage);
        return null;
      }
      if (secondaryPhone == user.secondaryPhone) secondaryPhone = null;
    }
    final birthDate = _birthDate;
    return ProfileUpdate(
      firstName: _changed(_firstName.text, user.firstName),
      lastName: _changed(_lastName.text, user.lastName),
      birthDate: birthDate == null || birthDate == user.birthDate ? null : birthDate,
      address: _changed(_address.text, user.address),
      city: _changed(_city.text, user.city),
      secondaryPhone: secondaryPhone,
    );
  }

  Future<void> _save() async {
    setState(() {
      _phoneError = null;
      _failure = null;
    });
    final update = _buildUpdate();
    if (update == null) return;
    if (update.toJson().isEmpty) return _close('Aucune modification à enregistrer.');
    setState(() => _saving = true);
    final failure = await ref.read(currentUserProvider.notifier).updateProfile(update);
    if (!mounted) return;
    setState(() {
      _saving = false;
      _failure = failure;
    });
    if (failure == null) _close('Profil mis à jour.');
  }

  void _close(String message) {
    showMessage(context, message);
    if (context.canPop()) context.pop();
  }

  @override
  Widget build(BuildContext context) {
    final failure = _failure;
    return FormScreen(
      title: 'Informations personnelles',
      content: [
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AppTextField(
              label: 'Prénom',
              controller: _firstName,
              autofillHints: const [AutofillHints.givenName],
              textCapitalization: TextCapitalization.words,
            ),
            AppSpacing.gap16,
            AppTextField(
              label: 'Nom',
              controller: _lastName,
              autofillHints: const [AutofillHints.familyName],
              textCapitalization: TextCapitalization.words,
            ),
            AppSpacing.gap16,
            AppTextField(
              label: 'Date de naissance',
              controller: _birthDateText,
              hint: 'JJ/MM/AAAA',
              readOnly: true,
              onTap: _pickBirthDate,
              suffix: const Icon(Icons.calendar_today_outlined),
            ),
            AppSpacing.gap16,
            AppTextField(
              label: 'Adresse',
              controller: _address,
              autofillHints: const [AutofillHints.streetAddressLine1],
            ),
            AppSpacing.gap16,
            AppTextField(
              label: 'Ville',
              controller: _city,
              autofillHints: const [AutofillHints.addressCity],
              textCapitalization: TextCapitalization.words,
            ),
            AppSpacing.gap16,
            PhoneField(
              label: 'Téléphone secondaire (facultatif)',
              controller: _secondaryPhone,
              country: _phoneCountry,
              onCountryChanged: (country) => setState(() => _phoneCountry = country),
              errorText: _phoneError,
            ),
          ],
        ),
        if (failure != null) FailureMessage(failure.message),
      ],
      actions: [PrimaryButton(label: 'Enregistrer', isLoading: _saving, onPressed: _save)],
    );
  }
}
