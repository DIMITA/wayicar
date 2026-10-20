import '../../../core/network/app_failure.dart';

/// Client-side validation: field name → French message. The first message
/// doubles as the failure message.
class FieldErrors extends AppFailure {
  FieldErrors(this.fields) : super(code: validationCode, message: fields.values.first);

  static const validationCode = 'VALIDATION_FAILED';

  final Map<String, String> fields;
}

/// A single client-side refusal shown as is.
AppFailure validationFailure(String message) =>
    AppFailure(code: FieldErrors.validationCode, message: message);
