import 'package:flutter/foundation.dart';

import '../../core/network/app_failure.dart';

/// State of a form that submits once: idle, submitting, or failed.
@immutable
class SubmissionState {
  const SubmissionState({this.isSubmitting = false, this.failure});

  static const idle = SubmissionState();
  static const submitting = SubmissionState(isSubmitting: true);

  final bool isSubmitting;
  final AppFailure? failure;
}
