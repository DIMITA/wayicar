import 'package:flutter/material.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_typography.dart';
import '../../../../shared/widgets/feedback.dart';

/// Banners of the Explorer screen (Figma 05, 120:1648). There is no offer
/// behind them yet (D-087): tapping one says so.
class PromoCarousel extends StatefulWidget {
  const PromoCarousel({super.key});

  @override
  State<PromoCarousel> createState() => _PromoCarouselState();
}

class _PromoCarouselState extends State<PromoCarousel> {
  /// Drawn on the second card.
  static const _initialPage = 1;

  static const _cards = [
    _PromoCard(image: AppImages.promoAssurance, label: 'Assurance de la première réservation', child: _InsuranceOffer()),
    _PromoCard(image: AppImages.promoNounous, label: 'Les Nounous, saison 3'),
    _PromoCard(image: AppImages.promoDrapeau, label: 'Hisse ton drapeau', alignment: Alignment.bottomCenter),
    _PromoCard(image: AppImages.promoMtn, label: 'Tes pass event à portée de main'),
  ];

  PageController? _pages;
  double? _width;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final width = MediaQuery.sizeOf(context).width;
    if (width == _width) return;
    _width = width;
    _pages?.dispose();
    _pages = PageController(initialPage: _initialPage, viewportFraction: AppSizes.promoPitch / width);
  }

  @override
  void dispose() {
    _pages?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox(
        height: AppSizes.promoCardHeight,
        child: PageView(controller: _pages, children: _cards),
      );
}

class _PromoCard extends StatelessWidget {
  const _PromoCard({required this.image, required this.label, this.alignment = Alignment.center, this.child});

  final String image;
  final String label;
  final Alignment alignment;
  final Widget? child;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(left: AppSizes.promoInsetLeft, right: AppSizes.promoInsetRight),
        child: Semantics(
          button: true,
          label: label,
          excludeSemantics: true,
          child: GestureDetector(
            onTap: () => showComingSoon(context),
            child: ClipRRect(
              borderRadius: AppRadii.borderL,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.asset(image, fit: BoxFit.cover, alignment: alignment, filterQuality: FilterQuality.medium),
                  if (child != null) const ColoredBox(color: AppColors.vertBanniere),
                  const Positioned(left: 231, top: -32, child: _Disc(size: 128)),
                  const Positioned(left: 263, top: 48, child: _Disc(size: 80)),
                  ?child,
                ],
              ),
            ),
          ),
        ),
      );
}

/// Decorative « Container » discs of the cards (60:2338, 60:2339).
class _Disc extends StatelessWidget {
  const _Disc({required this.size});

  final double size;

  @override
  Widget build(BuildContext context) => Container(
        width: size,
        height: size,
        decoration: const BoxDecoration(color: AppColors.blanc10, shape: BoxShape.circle),
      );
}

class _InsuranceOffer extends StatelessWidget {
  const _InsuranceOffer();

  @override
  Widget build(BuildContext context) => Positioned(
        left: AppSizes.promoContentInset,
        top: AppSizes.promoContentInset,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SizedBox(
              height: AppSizes.promoTitleHeight,
              child: Text('Profitez-en', style: AppTypography.banniereTitre),
            ),
            AppSpacing.gap12,
            const SizedBox(
              height: AppSizes.promoTextHeight,
              width: AppSizes.promoTextWidth,
              child: Text(
                'L’assurance de votre première réservation est offerte',
                style: AppTypography.banniereTexte,
              ),
            ),
            AppSpacing.gap12,
            Container(
              padding: const EdgeInsets.all(AppSpacing.s12),
              decoration: const BoxDecoration(color: AppColors.neutre0, borderRadius: AppRadii.borderS),
              child: const Text('Découvrir →', style: AppTypography.banniereBouton),
            ),
          ],
        ),
      );
}
