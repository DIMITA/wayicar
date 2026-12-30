import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// Six-box code entry (Figma 04 « Code »). Verification starts as soon as the
/// last digit is typed; SMS autofill fills every box at once.
class OtpInput extends StatefulWidget {
  const OtpInput({
    super.key,
    required this.onCompleted,
    this.length = 6,
    this.enabled = true,
    this.errorText,
    this.controller,
  });

  final ValueChanged<String> onCompleted;
  final int length;
  final bool enabled;
  final String? errorText;
  final TextEditingController? controller;

  @override
  State<OtpInput> createState() => _OtpInputState();
}

class _OtpInputState extends State<OtpInput> {
  late final TextEditingController _controller = widget.controller ?? TextEditingController();
  final _focus = FocusNode();
  String _lastSubmitted = '';

  @override
  void initState() {
    super.initState();
    _controller.addListener(_onChanged);
    _focus.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _controller.removeListener(_onChanged);
    if (widget.controller == null) _controller.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _onChanged() {
    setState(() {});
    final code = _controller.text;
    if (code.length == widget.length && code != _lastSubmitted) {
      _lastSubmitted = code;
      widget.onCompleted(code);
    } else if (code.length < widget.length) {
      _lastSubmitted = '';
    }
  }

  @override
  Widget build(BuildContext context) {
    final code = _controller.text;
    final hasError = widget.errorText != null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Stack(
          children: [
            Row(
              children: [
                for (var i = 0; i < widget.length; i++) ...[
                  if (i > 0) AppSpacing.gap8,
                  Expanded(
                    child: _Cell(
                      digit: i < code.length ? code[i] : null,
                      isActive: _focus.hasFocus && i == code.length,
                      hasError: hasError,
                    ),
                  ),
                ],
              ],
            ),
            Positioned.fill(
              child: Opacity(
                opacity: 0,
                child: TextField(
                  controller: _controller,
                  focusNode: _focus,
                  enabled: widget.enabled,
                  autofocus: true,
                  keyboardType: TextInputType.number,
                  autofillHints: const [AutofillHints.oneTimeCode],
                  showCursor: false,
                  enableInteractiveSelection: false,
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(widget.length),
                  ],
                  decoration: const InputDecoration(
                    counterText: '',
                    border: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                  ),
                ),
              ),
            ),
          ],
        ),
        if (hasError) ...[
          AppSpacing.gap8,
          Text(
            widget.errorText!,
            style: context.textStyles.bodySmall?.copyWith(color: context.colors.error),
          ),
        ],
      ],
    );
  }
}

class _Cell extends StatelessWidget {
  const _Cell({required this.digit, required this.isActive, required this.hasError});

  final String? digit;
  final bool isActive;
  final bool hasError;

  @override
  Widget build(BuildContext context) {
    final colors = context.colors;
    final borderColor = hasError
        ? colors.error
        : (isActive ? colors.primary : colors.outline);
    return Container(
      height: AppSizes.otpCellHeight,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: colors.surface,
        borderRadius: AppRadii.borderM,
        border: Border.all(
          color: borderColor,
          width: isActive ? AppSizes.focusBorderWidth : AppSizes.borderWidth,
        ),
      ),
      child: digit != null
          ? Text(digit!, style: context.textStyles.headlineSmall)
          : (isActive
              ? Container(
                  width: AppSizes.otpCursorWidth,
                  height: AppSizes.otpCursorHeight,
                  decoration: BoxDecoration(color: colors.primary, borderRadius: AppRadii.borderCurseur),
                )
              : null),
    );
  }
}
