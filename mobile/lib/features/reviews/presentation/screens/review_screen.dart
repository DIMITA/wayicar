import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../../core/network/app_failure.dart';
import '../../../../core/network/result.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/date_formats.dart';
import '../../../../core/network/connectivity.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/section_card.dart';
import '../../domain/review_models.dart';
import '../../domain/review_rules.dart';
import '../review_controllers.dart';
import '../widgets/review_widgets.dart';

/// Rating of a finished rental (MFC-10A): one's own review, the other party's once published, the
/// answer and the report (MFC-10C, 10D). [initialRating]: the star tapped on the return screen.
class ReviewScreen extends ConsumerWidget {
  const ReviewScreen({super.key, required this.bookingId, this.initialRating});

  final String bookingId;
  final int? initialRating;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final reviews = ref.watch(bookingReviewsProvider(bookingId));
    return Scaffold(
      appBar: const AppHeader(title: 'Votre avis'),
      body: switch (reviews) {
        AsyncValue(:final value?) => _ReviewBody(bookingId: bookingId, reviews: value, initialRating: initialRating),
        AsyncValue(:final error?) => ErrorView(
          message: error is AppFailure ? error.message : AppFailure.unknownMessage,
          onRetry: () => ref.invalidate(bookingReviewsProvider(bookingId)),
        ),
        _ => const LoadingView(),
      },
    );
  }
}

class _ReviewBody extends ConsumerStatefulWidget {
  const _ReviewBody({required this.bookingId, required this.reviews, this.initialRating});

  final String bookingId;
  final BookingReviews reviews;
  final int? initialRating;

  @override
  ConsumerState<_ReviewBody> createState() => _ReviewBodyState();
}

class _ReviewBodyState extends ConsumerState<_ReviewBody> {
  late final _comment = TextEditingController(text: widget.reviews.mine?.comment ?? '');
  late int? _rating = widget.reviews.mine?.rating ?? widget.initialRating;
  late final Map<ReviewCriterion, int> _criteria = {...?widget.reviews.mine?.criteria};
  bool _editing = false;
  bool _busy = false;
  String? _ratingError;
  String? _commentError;

  BookingReviewsController get _controller => ref.read(bookingReviewsProvider(widget.bookingId).notifier);

  BookingReviews get _reviews => widget.reviews;

  String get _otherName => _reviews.mine?.subjectName ?? _reviews.theirs?.authorName ?? 'l’autre partie';

  bool get _showForm => (_reviews.canWrite && !_reviews.submitted) || _editing;

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  ReviewDraft get _draft => ReviewDraft(rating: _rating, criteria: _criteria, comment: _comment.text);

  Future<void> _run(Future<AppFailure?> Function() action, String success) async {
    setState(() => _busy = true);
    final failure = await action();
    if (!mounted) return;
    setState(() => _busy = false);
    if (failure == null) setState(() => _editing = false);
    showMessage(context, failure?.message ?? success);
  }

  Future<void> _publish() async {
    final ratingError = _rating == null ? 'Choisissez une note.' : null;
    final textError = commentError(_comment.text);
    setState(() {
      _ratingError = ratingError;
      _commentError = textError;
    });
    if (ratingError != null || textError != null) return;
    final mine = _reviews.mine;
    if (_editing && mine != null) {
      await _run(() => _controller.edit(mine.id, _draft), 'Votre avis est modifié.');
    } else {
      await _run(
        () => _controller.submit(_draft),
        _reviews.theirsWaiting ? 'Merci ! Les deux avis sont publiés.' : 'Merci ! Votre avis est envoyé.',
      );
    }
  }

  Future<void> _saveDraft() => _run(() => _controller.saveDraft(_draft), 'Brouillon enregistré.');

  Future<void> _respond(Review review) async {
    final text = await showResponseSheet(context, authorName: review.authorName);
    if (text == null || !mounted) return;
    await _run(() => _controller.respond(review.id, text), 'Votre réponse est publiée.');
  }

  Future<void> _report(Review review) async {
    final choice = await showReportSheet(context);
    if (choice == null || !mounted) return;
    final result = await _controller.report(review.id, ReportTarget.review, choice.reason, choice.details);
    if (!mounted) return;
    showMessage(context, switch (result) {
      Success(:final value) => 'Signalement envoyé (dossier $value). L’équipe Wayicar va l’examiner.',
      Failure(:final failure) => failure.message,
    });
  }

  @override
  Widget build(BuildContext context) {
    final offline = ref.watch(isOfflineProvider);
    final reviews = _reviews;
    final mine = reviews.mine;
    final theirs = reviews.theirs;
    final deadline = reviews.deadline;
    final sections = <Widget>[
      if (mine == null && !reviews.canWrite)
        const InfoNote('Vous pourrez donner votre avis une fois le véhicule restitué.')
      else if (!reviews.canWrite && !reviews.submitted)
        const InfoNote('Le délai pour donner votre avis sur cette location est dépassé.'),
      if (reviews.theirsWaiting && theirs == null)
        InfoNote('$_otherName a déjà donné son avis. Il sera visible dès que vous aurez publié le vôtre.'),
      if (_showForm) ..._form(context, deadline),
      if (reviews.submitted && !_editing && mine != null)
        SectionCard(
          title: 'Votre avis',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                ownStatusLabel(mine, otherName: _otherName),
                style: context.textStyles.labelMedium?.copyWith(color: context.colors.primary),
              ),
              AppSpacing.gap8,
              ReviewCard(review: mine),
              if (mine.canEdit) ...[
                AppSpacing.gap8,
                GhostButton(
                  label: 'Modifier mon avis (une fois)',
                  onPressed: offline || _busy ? null : () => setState(() => _editing = true),
                ),
              ],
            ],
          ),
        ),
      if (theirs != null)
        SectionCard(
          title: 'L’avis de ${theirs.authorName}',
          child: ReviewCard(
            review: theirs,
            actions: [
              if (theirs.canRespond)
                TextButton(onPressed: offline || _busy ? null : () => _respond(theirs), child: const Text('Répondre')),
              TextButton(onPressed: offline || _busy ? null : () => _report(theirs), child: const Text('Signaler')),
            ],
          ),
        ),
    ];
    return SafeArea(
      top: false,
      child: Column(
        children: [
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(
                AppSpacing.screenMargin,
                AppSpacing.s16,
                AppSpacing.screenMargin,
                AppSpacing.s24,
              ),
              children: [
                for (var i = 0; i < sections.length; i++) ...[if (i > 0) AppSpacing.gap16, sections[i]],
              ],
            ),
          ),
          if (_showForm)
            ActionBar(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                spacing: AppSpacing.s8,
                children: [
                PrimaryButton(
                  label: _editing ? 'Enregistrer la modification' : 'Publier mon avis',
                  isLoading: _busy,
                  onPressed: offline || _busy ? null : _publish,
                ),
                if (!_editing)
                  SecondaryButton(label: 'Enregistrer le brouillon', onPressed: offline || _busy ? null : _saveDraft),
                if (_editing)
                  GhostButton(label: 'Annuler', onPressed: _busy ? null : () => setState(() => _editing = false)),
                ],
              ),
            ),
        ],
      ),
    );
  }

  List<Widget> _form(BuildContext context, DateTime? deadline) {
    final styles = context.textStyles;
    return [
      Text(reviewPrompt(_reviews.role, _otherName), style: styles.titleLarge),
      if (deadline != null && !_editing)
        Text(
          'Votre avis restera masqué jusqu’à celui de $_otherName, au plus tard jusqu’au '
          '${formatShortDate(deadline.toLocal())}.',
          style: styles.bodySmall?.copyWith(color: context.tokens.textMuted),
        ),
      SectionCard(
        title: 'Comment s’est passée la location ?',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            StarRating(
              value: _rating,
              label: 'Note globale',
              onChanged: (value) => setState(() {
                _rating = value;
                _ratingError = null;
              }),
            ),
            if (_rating case final rating?) Text(ratingWord(rating), style: styles.labelLarge),
            if (_ratingError case final error?)
              Text(error, style: styles.bodySmall?.copyWith(color: context.colors.error)),
          ],
        ),
      ),
      SectionCard(
        title: 'En détail (facultatif)',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            for (final criterion in _reviews.criteria)
              CriterionRating(
                criterion: criterion,
                value: _criteria[criterion],
                onChanged: (value) => setState(() => _criteria[criterion] = value),
              ),
          ],
        ),
      ),
      AppTextField(
        controller: _comment,
        label: 'Votre commentaire',
        hint: 'Ponctualité, état du véhicule, échanges…',
        maxLines: 5,
        maxLength: reviewCommentMaxLength,
        errorText: _commentError,
        onChanged: (_) {
          if (_commentError != null) setState(() => _commentError = null);
        },
      ),
      Text(
        'Pas d’injures, de numéro de téléphone, d’adresse e-mail ni de lien : ils empêchent la publication.',
        style: styles.bodySmall?.copyWith(color: context.tokens.textMuted),
      ),
    ];
  }
}
