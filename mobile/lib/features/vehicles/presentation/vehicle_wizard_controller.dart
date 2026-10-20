import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/app_failure.dart';
import '../../../core/network/idempotency.dart';
import '../../../core/network/result.dart';
import '../../../core/utils/clock.dart';
import '../../../shared/state/current_user_id.dart';
import '../data/vehicle_local_store.dart';
import '../data/vehicle_providers.dart';
import '../domain/vehicle.dart';
import '../domain/vehicle_codes.dart';
import '../domain/vehicle_drafts.dart';
import '../domain/vehicle_form.dart';
import '../domain/vehicle_repository.dart';
import '../domain/vehicle_sync.dart';
import 'my_vehicles_controller.dart';
import 'vehicle_catalog_controller.dart';
import 'vehicle_controller.dart';

@immutable
class WizardState {
  const WizardState({
    this.draft = VehicleWizardDraft.empty,
    this.errors = const {},
    this.busy = false,
    this.failure,
    this.notice,
  });

  final VehicleWizardDraft draft;
  final Map<String, String> errors;
  final bool busy;
  final AppFailure? failure;

  /// Reassurance shown when the work was kept on the phone.
  final String? notice;

  WizardState copyWith({
    VehicleWizardDraft? draft,
    Map<String, String>? errors,
    bool? busy,
    AppFailure? Function()? failure,
    String? Function()? notice,
  }) =>
      WizardState(
        draft: draft ?? this.draft,
        errors: errors ?? this.errors,
        busy: busy ?? this.busy,
        failure: failure == null ? this.failure : failure(),
        notice: notice == null ? this.notice : notice(),
      );
}

/// The multi-step creation (MFC-03A). The draft lives in Hive; each step is
/// sent to the API when the owner continues. Offline, the owner keeps going
/// and the pending sections are sent at the next step or on « Envoyer ».
class VehicleWizardController extends Notifier<WizardState> {
  static const savedOffline = 'Enregistré sur ce téléphone. Vos informations seront envoyées dès le retour du réseau.';

  VehicleRepository get _repository => ref.read(vehicleRepositoryProvider);

  /// Kept while the same identity is resent (offline, then [sync]).
  final _creation = IdempotentAction();

  @override
  WizardState build() {
    final userId = ref.watch(currentUserIdProvider);
    final draft = userId == null ? VehicleWizardDraft.empty : ref.read(vehicleLocalStoreProvider).readWizard(userId);
    return WizardState(draft: draft);
  }

  VehicleWizardDraft get _draft => state.draft;

  void edit(VehicleForm form) {
    final section = _draft.step.section;
    final unsynced = section == null || !_draft.step.hasForm ? _draft.unsynced : {..._draft.unsynced, section};
    _save(_draft.copyWith(form: form, unsynced: unsynced));
    if (state.errors.isNotEmpty || state.failure != null) {
      state = state.copyWith(errors: const {}, failure: () => null);
    }
  }

  /// Validates and sends the current step, then moves on. False when the
  /// owner must fix something.
  Future<bool> next() async {
    if (state.busy) return false;
    final step = _draft.step;
    final section = step.section;
    if (step.hasForm && section != null) {
      final errors = _validate(section);
      if (errors.isNotEmpty) {
        state = state.copyWith(errors: errors);
        return false;
      }
    }
    state = state.copyWith(busy: true, errors: const {}, failure: () => null, notice: () => null);
    final failure = await sync();
    if (!ref.mounted) return false;
    if (failure != null && !failure.isNetwork) {
      state = state.copyWith(busy: false, failure: () => failure);
      return false;
    }
    _save(_draft.copyWith(step: WizardStep.fromIndex(step.index + 1)));
    state = state.copyWith(busy: false, notice: () => failure == null ? null : savedOffline);
    return true;
  }

  void back() {
    if (_draft.step.index == 0) return;
    goTo(WizardStep.fromIndex(_draft.step.index - 1));
  }

  void goTo(WizardStep step) {
    _save(_draft.copyWith(step: step));
    state = state.copyWith(errors: const {}, failure: () => null);
  }

  /// Creates the listing if needed, then sends every pending section.
  /// Null when everything is on the server.
  Future<AppFailure?> sync() async {
    if (_draft.vehicleId == null) {
      if (_validate(VehicleSection.identity).isNotEmpty) return null;
      final failure = await _create();
      if (failure != null) return failure;
    }
    final vehicleId = _draft.vehicleId!;
    for (final section in VehicleSection.values.where(_draft.unsynced.contains).toList()) {
      final result = await pushSection(_repository, vehicleId, section, _draft.form);
      if (!ref.mounted) return null;
      switch (result) {
        case Success(:final value):
          _remember(value);
          _save(_draft.copyWith(unsynced: {..._draft.unsynced}..remove(section)));
        case Failure(:final failure):
          return failure;
      }
    }
    if (state.notice != null) state = state.copyWith(notice: () => null);
    return null;
  }

  /// Sends the listing to Wayicar for validation. The draft is forgotten
  /// once the API accepts it.
  Future<AppFailure?> submit() async {
    if (state.busy) return null;
    state = state.copyWith(busy: true, failure: () => null);
    final failure = await sync() ?? await _submit();
    if (!ref.mounted) return failure;
    state = failure == null ? WizardState(draft: _draft) : state.copyWith(busy: false, failure: () => failure);
    return failure;
  }

  /// Forgets the local draft. A listing already created stays in « Mes
  /// véhicules » as a draft.
  Future<void> discard() async {
    _save(VehicleWizardDraft.empty);
    state = const WizardState();
  }

  Future<AppFailure?> _submit() async {
    final vehicleId = _draft.vehicleId;
    if (vehicleId == null) return const AppFailure(code: AppFailure.networkCode, message: AppFailure.networkMessage);
    final result = await _repository.submit(vehicleId);
    switch (result) {
      case Success(:final value):
        _remember(value);
        _save(VehicleWizardDraft.empty);
        return null;
      case Failure(:final failure):
        if (!failure.isNetwork) refreshVehicleIfShown(ref, vehicleId);
        return failure;
    }
  }

  Future<AppFailure?> _create() async {
    final payload = createPayload(_draft.form);
    final result = await _repository.create(payload, idempotencyKey: _creation.keyFor(jsonEncode(payload)));
    if (!ref.mounted) return null;
    if (result case Failure(:final failure)) _creation.failed(failure);
    switch (result) {
      case Success(:final value):
        _creation.succeeded();
        _remember(value);
        _save(_draft.copyWith(vehicleId: value.id, unsynced: {..._draft.unsynced}..remove(VehicleSection.identity)));
        return null;
      case Failure(:final failure):
        if (failure.code != 'PLATE_ALREADY_USED') return failure;
        return await _adoptExistingDraft() ? null : failure;
    }
  }

  /// The creation may have succeeded while its answer was lost on a weak
  /// network: the plate then belongs to one of the owner's own drafts.
  Future<bool> _adoptExistingDraft() async {
    final result = await _repository.fetchMine();
    if (result is! Success<List<VehicleSummary>>) return false;
    final plate = _normalizePlate(_draft.form[VehicleFields.plateNumber]);
    final match = result.value
        .where((vehicle) => vehicle.status == VehicleStatus.draft && _normalizePlate(vehicle.plateNumber) == plate)
        .firstOrNull;
    if (match == null) return false;
    _save(_draft.copyWith(vehicleId: match.id, unsynced: {..._draft.unsynced, VehicleSection.identity}));
    return true;
  }

  Map<String, String> _validate(VehicleSection section) => validateSection(
        section,
        _draft.form,
        catalog: ref.read(catalogOrFallbackProvider),
        currentYear: ref.read(clockProvider)().year,
      );

  void _remember(Vehicle vehicle) {
    final userId = ref.read(currentUserIdProvider);
    if (userId != null) unawaited(ref.read(vehicleLocalStoreProvider).writeVehicle(userId, vehicle));
    if (ref.exists(myVehiclesProvider)) ref.read(myVehiclesProvider.notifier).upsert(vehicle);
    if (ref.exists(vehicleProvider(vehicle.id))) ref.read(vehicleProvider(vehicle.id).notifier).replace(vehicle);
  }

  void _save(VehicleWizardDraft draft) {
    state = state.copyWith(draft: draft);
    final userId = ref.read(currentUserIdProvider);
    if (userId != null) unawaited(ref.read(vehicleLocalStoreProvider).writeWizard(userId, draft));
  }

  static String _normalizePlate(String plate) => plate.toUpperCase().replaceAll(RegExp('[^A-Z0-9]'), '');
}

final vehicleWizardProvider = NotifierProvider<VehicleWizardController, WizardState>(VehicleWizardController.new);
