import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_radii.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_theme.dart';
import '../../core/utils/phone_number_validator.dart';

/// Flag of the dial code. Figma draws Bénin only (« Drapeau Bénin »,
/// 45:257); the other countries use the system emoji until they are drawn.
class CountryFlag extends StatelessWidget {
  const CountryFlag(this.country, {super.key});

  final UemoaCountry country;

  @override
  Widget build(BuildContext context) => country == UemoaCountry.bj
      ? const _BeninFlag()
      : Text(country.flag, style: context.textStyles.bodyLarge);
}

class _BeninFlag extends StatelessWidget {
  const _BeninFlag();

  @override
  Widget build(BuildContext context) => const ClipRRect(
        borderRadius: AppRadii.borderDrapeau,
        child: SizedBox(
          width: AppSizes.flagWidth,
          height: AppSizes.flagHeight,
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ColoredBox(color: AppColors.beninVert, child: SizedBox(width: AppSizes.flagBand)),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(child: ColoredBox(color: AppColors.beninJaune)),
                    Expanded(child: ColoredBox(color: AppColors.beninRouge)),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
}
