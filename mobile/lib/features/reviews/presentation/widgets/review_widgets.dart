import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../domain/review_models.dart';
import '../../domain/review_rules.dart';

/// Five stars. Tappable when [onChanged] is set; each star is a 40 px target, as drawn.
class StarRating extends StatelessWidget {
  const StarRating({super.key, required this.value, this.onChanged, this.size = AppSizes.reviewStarLarge, this.label});

  final int? value;
  final ValueChanged<int>? onChanged;
  final double size;

  /// Read by screen readers before the value (« Note globale »).
  final String? label;

  @override
  Widget build(BuildContext context) {
    final current = value ?? 0;
    final stars = [
      for (var star = 1; star <= 5; star++)
        Semantics(
          button: onChanged != null,
          selected: star == current,
          label: '${label == null ? '' : '$label : '}$star sur 5${star == current ? ', sélectionné' : ''}',
          excludeSemantics: true,
          child: InkResponse(
            onTap: onChanged == null ? null : () => onChanged!(star),
            radius: size / 2 + AppSpacing.s4,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                minWidth: onChanged == null ? 0 : math.max(size, AppSizes.starTouchTarget),
                minHeight: onChanged == null ? 0 : math.max(size, AppSizes.starTouchTarget),
              ),
              child: Center(
                widthFactor: 1,
                child: AppIcon(
                  AppIcons.star,
                  size: size,
                  color: star <= current ? context.tokens.star : context.tokens.divider,
                ),
              ),
            ),
          ),
        ),
    ];
    return Wrap(spacing: onChanged == null ? 0 : AppSpacing.s4, children: stars);
  }
}

/// A criterion and its stars; the label wraps above the stars on narrow screens.
class CriterionRating extends StatelessWidget {
  const CriterionRating({super.key, required this.criterion, required this.value, required this.onChanged});

  final ReviewCriterion criterion;
  final int? value;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.spaceBetween,
    crossAxisAlignment: WrapCrossAlignment.center,
    runSpacing: AppSpacing.s4,
    children: [
      Text(criterion.label, style: context.textStyles.bodyMedium),
      StarRating(value: value, onChanged: onChanged, size: AppSizes.reviewStarSmall, label: criterion.label),
    ],
  );
}

/// A published review: author, stars, comment and the answer.
class ReviewCard extends StatelessWidget {
  const ReviewCard({super.key, required this.review, this.trailing, this.actions = const []});

  final Review review;
  final Widget? trailing;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    final styles = context.textStyles;
    final published = review.publishedAt;
    return Container(
      width: double.infinity,
      padding: AppSpacing.screenPadding,
      decoration: BoxDecoration(
        color: context.colors.surface,
        borderRadius: AppRadii.borderL,
        border: Border.all(color: context.tokens.divider),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(review.authorName, style: styles.titleSmall, overflow: TextOverflow.ellipsis),
              ),
              ?trailing,
            ],
          ),
          AppSpacing.gap4,
          Wrap(
            spacing: AppSpacing.s8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              StarRating(value: review.rating, size: AppSizes.iconM),
              if (published != null)
                Text(
                  '${formatShortDate(published.toLocal())}${review.edited ? ' · modifié' : ''}',
                  style: styles.bodySmall?.copyWith(color: context.tokens.textMuted),
                ),
            ],
          ),
          if (review.comment case final comment? when comment.isNotEmpty) ...[
            AppSpacing.gap8,
            Text(comment, style: styles.bodyMedium),
          ],
          if (review.response case final response?) ...[
            AppSpacing.gap12,
            Container(
              padding: const EdgeInsets.all(AppSpacing.s12),
              decoration: BoxDecoration(color: context.tokens.surfaceMuted, borderRadius: AppRadii.borderM),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('Réponse', style: styles.labelMedium),
                  AppSpacing.gap4,
                  Text(response.text, style: styles.bodySmall),
                ],
              ),
            ),
          ],
          if (actions.isNotEmpty) ...[AppSpacing.gap8, Wrap(spacing: AppSpacing.s8, children: actions)],
        ],
      ),
    );
  }
}

/// Average, count, distribution and badges (MFC-10B, ECR-15).
class ReputationSummary extends StatelessWidget {
  const ReputationSummary({super.key, required this.reputation, this.title});

  final Reputation reputation;
  final String? title;

  @override
  Widget build(BuildContext context) {
    final styles = context.textStyles;
    final total = reputation.count;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (title != null) ...[Text(title!, style: styles.titleMedium), AppSpacing.gap8],
        Wrap(
          spacing: AppSpacing.s12,
          runSpacing: AppSpacing.s4,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(averageLabel(reputation.average), style: styles.headlineMedium),
            StarRating(value: reputation.average?.round(), size: AppSizes.iconL),
            Text(countLabel(total), style: styles.bodySmall?.copyWith(color: context.tokens.textMuted)),
          ],
        ),
        if (total > 0) ...[
          AppSpacing.gap12,
          for (var stars = 5; stars >= 1; stars--)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.s2),
              child: _DistributionBar(stars: stars, count: reputation.distribution[stars] ?? 0, total: total),
            ),
        ],
        if (reputation.badges.isNotEmpty) ...[AppSpacing.gap12, BadgeChips(badges: reputation.badges)],
      ],
    );
  }
}

class _DistributionBar extends StatelessWidget {
  const _DistributionBar({required this.stars, required this.count, required this.total});

  final int stars;
  final int count;
  final int total;

  @override
  Widget build(BuildContext context) => Semantics(
    label: '$stars étoiles : $count avis',
    excludeSemantics: true,
    child: Row(
      children: [
        SizedBox(
          width: AppSizes.ratingBarLabel,
          child: Text('$stars', style: context.textStyles.bodySmall),
        ),
        AppSpacing.gap8,
        Expanded(
          child: ClipRRect(
            borderRadius: AppRadii.borderPlein,
            child: LinearProgressIndicator(
              value: total == 0 ? 0 : count / total,
              minHeight: AppSizes.progressBarHeight,
              color: context.tokens.star,
              backgroundColor: context.tokens.divider,
            ),
          ),
        ),
        AppSpacing.gap8,
        Text('$count', style: context.textStyles.bodySmall),
      ],
    ),
  );
}

class BadgeChips extends StatelessWidget {
  const BadgeChips({super.key, required this.badges});

  final List<ReputationBadge> badges;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: AppSpacing.s8,
    runSpacing: AppSpacing.s8,
    children: [
      for (final badge in badges)
        Container(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s4),
          decoration: BoxDecoration(color: context.tokens.brandSoft, borderRadius: AppRadii.borderPlein),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.verified_outlined, size: AppSizes.iconS, color: context.colors.primary),
              AppSpacing.gap4,
              Flexible(child: Text(badge.label, style: context.textStyles.labelMedium)),
            ],
          ),
        ),
    ],
  );
}

/// What was reported and why, or null when closed.
typedef ReportChoice = ({ReportReason reason, String? details});

Future<ReportChoice?> showReportSheet(BuildContext context) => showModalBottomSheet<ReportChoice>(
  context: context,
  isScrollControlled: true,
  showDragHandle: true,
  builder: (context) => const _ReportSheet(),
);

class _ReportSheet extends StatefulWidget {
  const _ReportSheet();

  @override
  State<_ReportSheet> createState() => _ReportSheetState();
}

class _ReportSheetState extends State<_ReportSheet> {
  final _details = TextEditingController();
  ReportReason? _reason;
  String? _error;

  @override
  void dispose() {
    _details.dispose();
    super.dispose();
  }

  void _send() {
    final reason = _reason;
    if (reason == null) {
      setState(() => _error = 'Choisissez un motif.');
      return;
    }
    Navigator.of(context).pop((reason: reason, details: _details.text.trim().isEmpty ? null : _details.text.trim()));
  }

  @override
  Widget build(BuildContext context) => _SheetFrame(
    children: [
      Text('Signaler ce contenu', style: context.textStyles.titleMedium),
      AppSpacing.gap8,
      Text(
        'Il reste visible pendant son examen par l’équipe Wayicar. Une critique, même sévère, n’est pas un abus.',
        style: context.textStyles.bodySmall,
      ),
      AppSpacing.gap16,
      Wrap(
        spacing: AppSpacing.s8,
        runSpacing: AppSpacing.s8,
        children: [
          for (final reason in ReportReason.values)
            SelectableChip(
              label: reason.label,
              selected: reason == _reason,
              onTap: () => setState(() {
                _reason = reason;
                _error = null;
              }),
            ),
        ],
      ),
      AppSpacing.gap16,
      AppTextField(controller: _details, label: 'Précisions (facultatif)', maxLines: 3, maxLength: 1000),
      if (_error case final error?) ...[
        AppSpacing.gap8,
        Text(error, style: context.textStyles.bodySmall?.copyWith(color: context.colors.error)),
      ],
      AppSpacing.gap16,
      PrimaryButton(label: 'Envoyer le signalement', onPressed: _send),
    ],
  );
}

/// The answer typed by the reviewed person, or null when closed.
Future<String?> showResponseSheet(BuildContext context, {required String authorName}) => showModalBottomSheet<String>(
  context: context,
  isScrollControlled: true,
  showDragHandle: true,
  builder: (context) => _ResponseSheet(authorName: authorName),
);

class _ResponseSheet extends StatefulWidget {
  const _ResponseSheet({required this.authorName});

  final String authorName;

  @override
  State<_ResponseSheet> createState() => _ResponseSheetState();
}

class _ResponseSheetState extends State<_ResponseSheet> {
  final _text = TextEditingController();
  String? _error;

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  void _send() {
    final text = _text.text.trim();
    if (text.isEmpty) {
      setState(() => _error = 'Écrivez votre réponse.');
      return;
    }
    Navigator.of(context).pop(text);
  }

  @override
  Widget build(BuildContext context) => _SheetFrame(
    children: [
      Text('Répondre à ${widget.authorName}', style: context.textStyles.titleMedium),
      AppSpacing.gap8,
      Text(
        'Votre réponse est publique, une seule fois. Vous pourrez la corriger pendant 48 h.',
        style: context.textStyles.bodySmall,
      ),
      AppSpacing.gap16,
      AppTextField(
        controller: _text,
        label: 'Votre réponse',
        maxLines: 4,
        maxLength: reviewResponseMaxLength,
        errorText: _error,
      ),
      AppSpacing.gap16,
      PrimaryButton(label: 'Publier la réponse', onPressed: _send),
    ],
  );
}

class _SheetFrame extends StatelessWidget {
  const _SheetFrame({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) => SafeArea(
    child: Padding(
      padding: EdgeInsets.fromLTRB(
        AppSpacing.screenMargin,
        0,
        AppSpacing.screenMargin,
        AppSpacing.s16 + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: children,
        ),
      ),
    ),
  );
}
