import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/result.dart';
import '../../../../shared/data/file_download.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../data/settings_providers.dart';

/// MFC-12M: a copy of the personal data, protected by the password.
class DataExportScreen extends ConsumerStatefulWidget {
  const DataExportScreen({super.key});

  @override
  ConsumerState<DataExportScreen> createState() => _DataExportScreenState();
}

class _DataExportScreenState extends ConsumerState<DataExportScreen> {
  final _password = TextEditingController();
  bool _loading = false;
  String? _error;
  String? _done;

  @override
  void dispose() {
    _password.dispose();
    super.dispose();
  }

  Future<void> _export() async {
    setState(() {
      _loading = true;
      _error = null;
      _done = null;
    });
    final result = await ref.read(settingsRepositoryProvider).exportData(_password.text);
    final message = await savedFileMessage(result, ref.read(fileSaverProvider));
    if (!mounted) return;
    setState(() {
      _loading = false;
      result is Success && message != fileSaveFailure ? _done = message : _error = message;
    });
  }

  @override
  Widget build(BuildContext context) => FormScreen(
        title: 'Mes données',
        content: [
          const StepHeading(
            title: 'Télécharger mes données',
            subtitle: 'Un fichier avec votre profil, vos réservations, vos paiements et vos messages. '
                'Gardez-le pour vous : il contient des informations personnelles.',
          ),
          AppTextField(
            label: 'Mot de passe',
            controller: _password,
            isPassword: true,
            autofillHints: const [AutofillHints.password],
            helperText: 'Confirmez avec votre mot de passe.',
            onChanged: (_) => setState(() {}),
          ),
          if (_error case final error?) FailureMessage(error),
          if (_done case final done?) InfoNote(done),
        ],
        actions: [
          PrimaryButton(
            label: 'Télécharger',
            isLoading: _loading,
            onPressed: _password.text.isEmpty ? null : _export,
          ),
        ],
      );
}
