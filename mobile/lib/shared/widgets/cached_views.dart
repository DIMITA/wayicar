import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/network/app_failure.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';
import '../state/cached_resource.dart';
import 'app_buttons.dart';
import 'async_states.dart';
import 'feedback.dart';
import 'offline_copy_note.dart';

/// Runs [action] and shows its failure in a snack bar, if any.
Future<void> reportFailure(BuildContext context, Future<AppFailure?> action) async {
  final failure = await action;
  if (failure != null && context.mounted) showMessage(context, failure.message);
}

/// A paged list with its offline note, empty text and « Afficher plus ».
class PagedListBody<T> extends StatelessWidget {
  const PagedListBody({
    super.key,
    required this.state,
    required this.itemBuilder,
    required this.emptyMessage,
    required this.onRefresh,
    required this.onRetry,
    required this.onLoadMore,
    required this.loadMoreLabel,
    this.header = const [],
  });

  final PagedState<T> state;
  final Widget Function(T item) itemBuilder;
  final String emptyMessage;
  final Future<void> Function() onRefresh;
  final VoidCallback onRetry;
  final VoidCallback onLoadMore;
  final String loadMoreLabel;
  final List<Widget> header;

  @override
  Widget build(BuildContext context) => switch (state.items) {
    AsyncData(:final value) => RefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        padding: const EdgeInsets.all(AppSpacing.screenMargin),
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          ...header,
          if (state.savedAt case final savedAt?) ...[OfflineCopyNote(savedAt: savedAt), AppSpacing.gap12],
          if (value.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: AppSpacing.s32),
              child: Text(emptyMessage, textAlign: TextAlign.center, style: context.textStyles.bodyLarge),
            ),
          for (final item in value) ...[itemBuilder(item), AppSpacing.gap12],
          if (state.hasMore) SecondaryButton(label: loadMoreLabel, isLoading: state.loadingMore, onPressed: onLoadMore),
        ],
      ),
    ),
    AsyncError(:final error) => ErrorView(
      message: error is AppFailure ? error.message : AppFailure.unknownMessage,
      onRetry: onRetry,
    ),
    _ => const LoadingView(),
  };
}

/// A resource read with its offline copy: loading, error, or [builder]
/// under the « Données enregistrées le … » note, with pull to refresh.
class SnapshotBody<T> extends StatelessWidget {
  const SnapshotBody({
    super.key,
    required this.value,
    required this.onRefresh,
    required this.onRetry,
    required this.builder,
  });

  final AsyncValue<Snapshot<T>> value;
  final Future<AppFailure?> Function() onRefresh;
  final VoidCallback onRetry;
  final List<Widget> Function(T value) builder;

  @override
  Widget build(BuildContext context) => switch (value) {
    AsyncData(value: final snapshot) => RefreshIndicator(
      onRefresh: () => reportFailure(context, onRefresh()),
      child: ListView(
        padding: const EdgeInsets.fromLTRB(
          AppSpacing.screenMargin,
          AppSpacing.s16,
          AppSpacing.screenMargin,
          AppSpacing.s32,
        ),
        physics: const AlwaysScrollableScrollPhysics(),
        children: [
          if (snapshot.savedAt case final savedAt?) ...[OfflineCopyNote(savedAt: savedAt), AppSpacing.gap16],
          ...builder(snapshot.value),
        ],
      ),
    ),
    AsyncError(:final error) => ErrorView(
      message: error is AppFailure ? error.message : AppFailure.unknownMessage,
      onRetry: onRetry,
    ),
    _ => const LoadingView(),
  };
}
