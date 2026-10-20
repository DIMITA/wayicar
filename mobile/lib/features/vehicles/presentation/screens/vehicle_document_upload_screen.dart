import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../../core/utils/clock.dart';
import '../../../../shared/media/photo_capture.dart';
import '../../../../shared/models/app_user.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../kyc/domain/kyc_document.dart' show DocumentSide, parseApiDate;
import '../../../kyc/presentation/widgets/kyc_form_fields.dart';
import '../../../kyc/presentation/widgets/kyc_upload_widgets.dart';
import '../../domain/vehicle_codes.dart';
import '../../domain/vehicle_document_form.dart';
import '../vehicle_catalog_controller.dart';
import '../vehicle_documents_controller.dart';

/// Adds or replaces one vehicle document. Reuses the KYC capture slots,
/// date fields and upload status.
class VehicleDocumentUploadScreen extends ConsumerStatefulWidget {
  const VehicleDocumentUploadScreen({super.key, required this.vehicleId, required this.type});

  final String vehicleId;
  final VehicleDocumentType type;

  @override
  ConsumerState<VehicleDocumentUploadScreen> createState() => _VehicleDocumentUploadScreenState();
}

class _VehicleDocumentUploadScreenState extends ConsumerState<VehicleDocumentUploadScreen> {
  late final Map<String, String> _fields = {
    ...ref.read(vehicleDocumentsProvider(widget.vehicleId)).draftOf(widget.type).fields,
  };
  late final _number = TextEditingController(text: _fields[DocumentFields.documentNumber]);
  late final _holder = TextEditingController(text: _fields[DocumentFields.holderName]);
  late final _authority = TextEditingController(text: _fields[DocumentFields.issuingAuthority]);

  VehicleDocumentsController get _controller => ref.read(vehicleDocumentsProvider(widget.vehicleId).notifier);

  @override
  void dispose() {
    _number.dispose();
    _holder.dispose();
    _authority.dispose();
    super.dispose();
  }

  void _set(String key, String value) {
    setState(() => _fields[key] = value);
    _controller.saveFields(widget.type, Map.of(_fields));
  }

  Future<void> _capture(DocumentSide side, CaptureSource source) async {
    final failure = await _controller.capture(widget.type, side, source);
    if (failure != null && mounted) showMessage(context, failure.message);
  }

  Future<void> _send() async {
    final sent = await _controller.upload(widget.type);
    if (!sent || !mounted) return;
    showMessage(context, 'Document envoyé. L’équipe Wayicar le vérifie.');
    if (context.canPop()) context.pop();
  }

  @override
  Widget build(BuildContext context) {
    final state = ref.watch(vehicleDocumentsProvider(widget.vehicleId));
    final draft = state.draftOf(widget.type);
    final today = dateOnly(ref.watch(clockProvider)());
    final needsExpiry = ref.watch(catalogOrFallbackProvider).requiresExpiry(widget.type);
    final busy = state.upload.isBusy;
    return FormScreen(
      title: widget.type.label,
      content: [
        const StepHeading(
          title: 'Photographiez le document',
          subtitle: 'À plat, les quatre coins visibles, sans reflet : un document lisible est validé plus vite.',
        ),
        KycPhotoSlot(
          label: 'Recto',
          path: draft.images[DocumentSide.front],
          enabled: !busy,
          onCamera: () => _capture(DocumentSide.front, CaptureSource.camera),
          onGallery: () => _capture(DocumentSide.front, CaptureSource.gallery),
        ),
        KycPhotoSlot(
          label: 'Verso (facultatif)',
          path: draft.images[DocumentSide.back],
          enabled: !busy,
          onCamera: () => _capture(DocumentSide.back, CaptureSource.camera),
          onGallery: () => _capture(DocumentSide.back, CaptureSource.gallery),
        ),
        if (widget.type.needsHolder)
          AppTextField(
            label: 'Nom du titulaire',
            controller: _holder,
            hint: 'Tel qu’inscrit sur la carte grise',
            textCapitalization: TextCapitalization.words,
            onChanged: (value) => _set(DocumentFields.holderName, value),
          ),
        AppTextField(
          label: 'Numéro du document (facultatif)',
          controller: _number,
          textCapitalization: TextCapitalization.characters,
          onChanged: (value) => _set(DocumentFields.documentNumber, value),
        ),
        KycDateField(
          label: 'Date de délivrance (facultatif)',
          value: parseApiDate(_fields[DocumentFields.issueDate]),
          firstDate: DateTime(1970),
          lastDate: today,
          onChanged: (date) => _set(DocumentFields.issueDate, formatApiDate(date)),
        ),
        if (needsExpiry)
          KycDateField(
            label: 'Date d’expiration',
            value: parseApiDate(_fields[DocumentFields.expiryDate]),
            firstDate: today,
            lastDate: DateTime(today.year + 20),
            onChanged: (date) => _set(DocumentFields.expiryDate, formatApiDate(date)),
          ),
        AppTextField(
          label: 'Autorité ou assureur (facultatif)',
          controller: _authority,
          onChanged: (value) => _set(DocumentFields.issuingAuthority, value),
        ),
        const InfoNote('Formats acceptés : photo JPEG, PNG ou WebP. Vos photos sont compressées avant l’envoi '
            'pour économiser vos données.'),
        KycUploadStatus(state: state.upload),
      ],
      actions: [PrimaryButton(label: 'Envoyer le document', isLoading: busy, onPressed: _send)],
    );
  }
}
