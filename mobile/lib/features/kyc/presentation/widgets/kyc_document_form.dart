import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/utils/clock.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../domain/kyc_document.dart';
import '../../domain/kyc_draft.dart';
import '../../domain/kyc_fields.dart';
import '../kyc_draft_controller.dart';
import '../kyc_upload_controller.dart';

/// Shared behaviour of the identity and licence forms: every change goes to
/// the draft, sending validates, uploads, confirms and returns to the hub.
mixin KycDocumentForm<T extends ConsumerStatefulWidget> on ConsumerState<T> {
  KycDocumentType get documentType;

  String get sentMessage;

  Map<String, String> collectFields();

  Map<String, String> validate(Map<String, String> fields, {required DateTime today});

  Map<String, String> errors = const {};

  DocumentDraft get draft => ref.read(kycDraftProvider).of(documentType);

  DateTime get today => dateOnly(ref.read(clockProvider)());

  void persist() => ref.read(kycDraftProvider.notifier).saveFields(documentType, collectFields());

  Future<void> submit() async {
    final fields = collectFields();
    final found = validate(normalizeFields(fields), today: today);
    setState(() => errors = found);
    await ref.read(kycDraftProvider.notifier).saveFields(documentType, fields);
    if (found.isNotEmpty) return;
    final sent = await ref.read(kycUploadProvider.notifier).upload(documentType);
    if (!sent || !mounted) return;
    showMessage(context, sentMessage);
    if (context.canPop()) context.pop(true);
  }
}
