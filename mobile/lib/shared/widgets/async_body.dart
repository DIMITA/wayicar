import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/app_failure.dart';
import '../../core/network/result.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import 'app_buttons.dart';
import 'async_states.dart';
import 'feedback.dart';

/// Body of a screen read online only: loading, error with « Réessayer », or
/// a padded list with pull to refresh.
class AsyncBody<T> extends StatelessWidget {
  const AsyncBody({super.key, required this.value, required this.onRefresh, required this.builder});

  final AsyncValue<T> value;
  final Future<void> Function() onRefresh;
  final List<Widget> Function(T value) builder;

  @override
  Widget build(BuildContext context) => switch (value) {
        AsyncValue(:final value?) => RefreshIndicator(
            onRefresh: onRefresh,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.screenMargin,
                AppSpacing.s16,
                AppSpacing.screenMargin,
                AppSpacing.s32,
              ),
              physics: const AlwaysScrollableScrollPhysics(),
              children: builder(value),
            ),
          ),
        AsyncValue(:final error?) => ErrorView(
            message: error is AppFailure ? error.message : AppFailure.unknownMessage,
            onRetry: onRefresh,
          ),
        _ => const LoadingView(),
      };
}

/// Centred text of an empty list.
class EmptyText extends StatelessWidget {
  const EmptyText(this.message, {super.key});

  final String message;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: AppSpacing.s32),
        child: Text(message, textAlign: TextAlign.center, style: context.textStyles.bodyLarge),
      );
}

/// Bottom sheet with a title, fields and one button. [onSubmit] returns the
/// message of the refusal, or null: the sheet then closes with true.
Future<bool> showFormSheet(
  BuildContext context, {
  required String title,
  required String confirmLabel,
  required List<Widget> Function(StateSetter setState) fields,
  required Future<String?> Function() onSubmit,
}) async {
  final done = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    useSafeArea: true,
    builder: (_) => _FormSheet(title: title, confirmLabel: confirmLabel, fields: fields, onSubmit: onSubmit),
  );
  return done ?? false;
}

class _FormSheet extends StatefulWidget {
  const _FormSheet({required this.title, required this.confirmLabel, required this.fields, required this.onSubmit});

  final String title;
  final String confirmLabel;
  final List<Widget> Function(StateSetter setState) fields;
  final Future<String?> Function() onSubmit;

  @override
  State<_FormSheet> createState() => _FormSheetState();
}

class _FormSheetState extends State<_FormSheet> {
  String? _error;
  bool _sending = false;

  Future<void> _submit() async {
    setState(() {
      _sending = true;
      _error = null;
    });
    final error = await widget.onSubmit();
    if (!mounted) return;
    if (error == null) return Navigator.of(context).pop(true);
    setState(() {
      _sending = false;
      _error = error;
    });
  }

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(
          AppSpacing.screenMargin,
          0,
          AppSpacing.screenMargin,
          AppSpacing.s24 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(widget.title, style: context.textStyles.titleMedium),
            for (final field in widget.fields(setState)) ...[AppSpacing.gap16, field],
            if (_error case final error?) ...[AppSpacing.gap16, FailureMessage(error)],
            AppSpacing.gap24,
            PrimaryButton(label: widget.confirmLabel, isLoading: _sending, onPressed: _submit),
          ],
        ),
      );
}

/// Button that runs a call, then says what happened.
class ActionButton extends StatefulWidget {
  const ActionButton({super.key, required this.label, required this.onRun, this.primary = false});

  final String label;
  final bool primary;

  /// The message to show, or null for none.
  final Future<String?> Function() onRun;

  @override
  State<ActionButton> createState() => _ActionButtonState();
}

class _ActionButtonState extends State<ActionButton> {
  bool _running = false;

  Future<void> _run() async {
    setState(() => _running = true);
    final message = await widget.onRun();
    if (!mounted) return;
    setState(() => _running = false);
    if (message != null) showMessage(context, message);
  }

  @override
  Widget build(BuildContext context) => widget.primary
      ? PrimaryButton(label: widget.label, isLoading: _running, onPressed: _run)
      : SecondaryButton(label: widget.label, isLoading: _running, onPressed: _run);
}

/// The message of a failure, or null when the call succeeded.
String? failureOf(Result<Object?> result) => result is Failure<Object?> ? result.failure.message : null;
