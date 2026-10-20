import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:wayicar/core/network/result.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_drafts.dart';
import 'package:wayicar/features/vehicles/presentation/vehicle_wizard_controller.dart';

import '../../../helpers/test_container.dart';
import '../vehicle_fakes.dart';
import '../vehicle_fixtures.dart';

const _identity = {'brand': 'Toyota', 'model': 'Corolla', 'year': '2019', 'plateNumber': 'AB 1234 RB'};
const _characteristics = {
  'category': 'SEDAN',
  'energy': 'PETROL',
  'transmission': 'MANUAL',
  'seats': '5',
  'doors': '4',
  'color': 'Gris',
  'mileageKm': '85000',
  'description': 'Berline confortable, entretenue chez le concessionnaire.',
};

void main() {
  setUpAll(registerVehicleFallbacks);

  late MockVehicleRepository repository;
  late InMemoryVehicleLocalStore store;
  late ProviderContainer container;

  setUp(() {
    repository = MockVehicleRepository();
    store = InMemoryVehicleLocalStore()..catalog = VehicleCatalog.fromJson(catalogJson());
    when(() => repository.fetchCatalog()).thenAnswer((_) async => Success(VehicleCatalog.fromJson(catalogJson())));
    when(() => repository.create(any(), idempotencyKey: any(named: 'idempotencyKey'))).thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson())));
    when(() => repository.update(any(), any())).thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson())));
    container = makeContainer(signedIn: true, overrides: vehicleOverrides(repository: repository, store: store));
  });

  VehicleWizardController wizard() => container.read(vehicleWizardProvider.notifier);
  WizardState state() => container.read(vehicleWizardProvider);

  void type(Map<String, String> values) => wizard().edit(state().draft.form.withValues(values));

  test('starts on the identity step and saves every change on the phone', () {
    expect(state().draft.step, WizardStep.identity);

    type({'brand': 'Toyota'});

    expect(store.wizards[vehicleUserId]!.form['brand'], 'Toyota');
    expect(state().draft.unsynced, {VehicleSection.identity});
  });

  test('resumes a draft left earlier', () {
    store.wizards[vehicleUserId] = const VehicleWizardDraft(vehicleId: 'v1', step: WizardStep.pricing);
    final fresh = makeContainer(signedIn: true, overrides: vehicleOverrides(repository: repository, store: store));

    expect(fresh.read(vehicleWizardProvider).draft.step, WizardStep.pricing);
  });

  test('stays on the step and shows the field errors', () async {
    type({'brand': 'Toyota'});

    expect(await wizard().next(), isFalse);

    expect(state().errors.keys, containsAll(['model', 'year', 'plateNumber']));
    verifyNever(() => repository.create(any(), idempotencyKey: any(named: 'idempotencyKey')));
  });

  test('creates the listing after the identity step', () async {
    type(_identity);

    expect(await wizard().next(), isTrue);

    verify(() => repository.create({
          'brand': 'Toyota',
          'model': 'Corolla',
          'year': 2019,
          'plateNumber': 'AB 1234 RB',
          'version': null,
          'vin': null,
        }, idempotencyKey: any(named: 'idempotencyKey'))).called(1);
    expect(state().draft.vehicleId, 'v1');
    expect(state().draft.step, WizardStep.characteristics);
    expect(state().draft.unsynced, isEmpty);
  });

  test('a refused plate keeps the owner on the step with the API message', () async {
    when(() => repository.create(any(), idempotencyKey: any(named: 'idempotencyKey'))).thenAnswer(
      (_) async => Failure(apiFailure('PLATE_ALREADY_USED', 'Cette immatriculation est déjà enregistrée sur Wayicar.')),
    );
    when(() => repository.fetchMine()).thenAnswer((_) async => const Success([]));
    type(_identity);

    expect(await wizard().next(), isFalse);

    expect(state().failure!.message, 'Cette immatriculation est déjà enregistrée sur Wayicar.');
    expect(state().draft.step, WizardStep.identity);
  });

  test('a lost answer to the creation adopts the draft already on the server', () async {
    when(() => repository.create(any(), idempotencyKey: any(named: 'idempotencyKey'))).thenAnswer(
      (_) async => Failure(apiFailure('PLATE_ALREADY_USED', 'Déjà enregistrée.')),
    );
    when(() => repository.fetchMine()).thenAnswer((_) async => Success([VehicleSummary.fromJson(summaryJson(id: 'v9'))]));
    type(_identity);

    expect(await wizard().next(), isTrue);

    expect(state().draft.vehicleId, 'v9');
    verify(() => repository.update('v9', any())).called(1);
  });

  test('offline, moves on and keeps the sections to send', () async {
    when(() => repository.create(any(), idempotencyKey: any(named: 'idempotencyKey'))).thenAnswer((_) async => const Failure(offlineFailure));
    type(_identity);

    expect(await wizard().next(), isTrue);
    type(_characteristics);
    expect(await wizard().next(), isTrue);

    expect(state().draft.vehicleId, isNull);
    expect(state().draft.unsynced, {VehicleSection.identity, VehicleSection.characteristics});
    expect(state().notice, VehicleWizardController.savedOffline);

    when(() => repository.create(any(), idempotencyKey: any(named: 'idempotencyKey'))).thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson())));
    expect(await wizard().sync(), isNull);

    expect(state().draft.vehicleId, 'v1');
    expect(state().draft.unsynced, isEmpty);
    verify(() => repository.update('v1', any(that: containsPair('category', 'SEDAN')))).called(1);
  });

  test('goes back without losing anything', () async {
    type(_identity);
    await wizard().next();

    wizard().back();

    expect(state().draft.step, WizardStep.identity);
    expect(state().draft.form['brand'], 'Toyota');
  });

  test('submits, then forgets the draft', () async {
    store.wizards[vehicleUserId] = const VehicleWizardDraft(vehicleId: 'v1', step: WizardStep.review);
    when(() => repository.submit('v1'))
        .thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson(status: 'PENDING_REVIEW'))));

    expect(await wizard().submit(), isNull);

    expect(store.wizards[vehicleUserId]!.isEmpty, isTrue);
    expect(state().draft.isEmpty, isTrue);
  });

  test('a refused submission keeps the draft', () async {
    store.wizards[vehicleUserId] = const VehicleWizardDraft(vehicleId: 'v1', step: WizardStep.review);
    when(() => repository.submit('v1')).thenAnswer((_) async => Failure(apiFailure('VEHICLE_INCOMPLETE', 'Incomplète.')));
    when(() => repository.fetch('v1')).thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson())));

    expect((await wizard().submit())!.code, 'VEHICLE_INCOMPLETE');

    expect(store.wizards[vehicleUserId]!.vehicleId, 'v1');
  });

  test('discard forgets the draft', () async {
    type(_identity);

    await wizard().discard();

    expect(state().draft.isEmpty, isTrue);
  });

  test('the creation resent after a network failure keeps its Idempotency-Key', () async {
    when(() => repository.create(any(), idempotencyKey: any(named: 'idempotencyKey')))
        .thenAnswer((_) async => const Failure(offlineFailure));
    type(_identity);
    await wizard().next();
    when(() => repository.create(any(), idempotencyKey: any(named: 'idempotencyKey')))
        .thenAnswer((_) async => Success(Vehicle.fromJson(vehicleJson())));

    await wizard().sync();

    final keys = verify(() => repository.create(any(), idempotencyKey: captureAny(named: 'idempotencyKey'))).captured;
    expect(keys, hasLength(2));
    expect(keys.first, isA<String>());
    expect(keys.last, keys.first);
  });
}
