import 'package:flutter/material.dart';
import '../../core/theme/colors.dart';
import '../../core/theme/spacing.dart';

class CpStepper extends StatelessWidget {
  const CpStepper({
    super.key,
    required this.currentStep,
    required this.totalSteps,
    this.labels,
  });

  final int currentStep;
  final int totalSteps;
  final List<String>? labels;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        for (var i = 1; i <= totalSteps; i++) ...[
          Expanded(
            child: Container(
              height: 6,
              decoration: BoxDecoration(
                color: i <= currentStep
                    ? CpColors.primary
                    : CpColors.secondaryContainer,
                borderRadius: BorderRadius.circular(CpRadius.full),
              ),
            ),
          ),
          if (i < totalSteps) const SizedBox(width: CpSpacing.base),
        ],
      ],
    );
  }
}
