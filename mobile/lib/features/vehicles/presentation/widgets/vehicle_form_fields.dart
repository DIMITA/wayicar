import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../../core/theme/app_spacing.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../domain/vehicle_form.dart';

/// Shared inputs of the section forms: the form value is the single source
/// of truth, the text controller follows it (e.g. coordinates filled by the
/// location button).
class VehicleTextField extends StatefulWidget {
  const VehicleTextField({
    super.key,
    required this.field,
    required this.label,
    required this.form,
    required this.errors,
    required this.onChanged,
    this.hint,
    this.helperText,
    this.keyboardType,
    this.inputFormatters,
    this.textCapitalization = TextCapitalization.sentences,
    this.maxLines = 1,
    this.minLines,
    this.maxLength,
    this.suffix,
  });

  /// Whole numbers only: prices, counts, kilometres.
  const VehicleTextField.number({
    super.key,
    required this.field,
    required this.label,
    required this.form,
    required this.errors,
    required this.onChanged,
    this.hint,
    this.helperText,
    this.suffix,
  })  : keyboardType = TextInputType.number,
        inputFormatters = const [_digitsOnly],
        textCapitalization = TextCapitalization.none,
        maxLines = 1,
        minLines = null,
        maxLength = null;

  static const _digitsOnly = _DigitsFormatter();

  final String field;
  final String label;
  final VehicleForm form;
  final Map<String, String> errors;
  final ValueChanged<VehicleForm> onChanged;
  final String? hint;
  final String? helperText;
  final TextInputType? keyboardType;
  final List<TextInputFormatter>? inputFormatters;
  final TextCapitalization textCapitalization;
  final int? maxLines;
  final int? minLines;
  final int? maxLength;
  final Widget? suffix;

  @override
  State<VehicleTextField> createState() => _VehicleTextFieldState();
}

class _VehicleTextFieldState extends State<VehicleTextField> {
  late final _controller = TextEditingController(text: widget.form[widget.field]);

  @override
  void didUpdateWidget(VehicleTextField oldWidget) {
    super.didUpdateWidget(oldWidget);
    final value = widget.form[widget.field];
    if (value != _controller.text) _controller.text = value;
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AppTextField(
        label: widget.label,
        controller: _controller,
        hint: widget.hint,
        helperText: widget.helperText,
        errorText: widget.errors[widget.field],
        keyboardType: widget.keyboardType,
        inputFormatters: widget.inputFormatters,
        textCapitalization: widget.textCapitalization,
        maxLines: widget.maxLines,
        minLines: widget.minLines,
        maxLength: widget.maxLength,
        suffix: widget.suffix,
        textInputAction: widget.maxLines == 1 ? TextInputAction.next : TextInputAction.newline,
        onChanged: (value) => widget.onChanged(widget.form.withValue(widget.field, value)),
      );
}

class _DigitsFormatter extends TextInputFormatter {
  const _DigitsFormatter();

  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) =>
      RegExp(r'^\d*$').hasMatch(newValue.text) ? newValue : oldValue;
}

/// Small unit shown at the end of a number field (« FCFA », « km », « % »).
class FieldUnit extends StatelessWidget {
  const FieldUnit(this.unit, {super.key});

  final String unit;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsetsDirectional.only(end: AppSpacing.s16),
        child: Align(widthFactor: 1, child: Text(unit)),
      );
}
