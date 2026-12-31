import 'package:flutter_test/flutter_test.dart';
import 'package:wayicar/core/utils/fcfa_formatter.dart';
import 'package:wayicar/features/vehicles/domain/vehicle.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_catalog.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_codes.dart';
import 'package:wayicar/features/vehicles/domain/vehicle_form.dart';

import '../vehicle_fixtures.dart';

void main() {
  final catalog = VehicleCatalog.fromJson(catalogJson());
  Map<String, String> errors(VehicleSection section, VehicleForm form) =>
      validateSection(section, form, catalog: catalog, currentYear: 2026);

  VehicleForm form(Map<String, String> values) => VehicleForm(values: values);

  group('identity', () {
    test('requires brand, model, year and plate', () {
      expect(errors(VehicleSection.identity, const VehicleForm()).keys,
          containsAll([VehicleFields.brand, VehicleFields.model, VehicleFields.year, VehicleFields.plateNumber]));
    });

    test('accepts a complete identity', () {
      expect(
        errors(VehicleSection.identity,
            form({'brand': 'Toyota', 'model': 'Corolla', 'year': '2019', 'plateNumber': 'AB 1234 RB'})),
        isEmpty,
      );
    });

    test('rejects a year in the future and an invalid VIN', () {
      final result = errors(
        VehicleSection.identity,
        form({'brand': 'T', 'model': 'C', 'year': '2028', 'plateNumber': 'AB12', 'vin': 'JTDBR32E72012345O'}),
      );
      expect(result[VehicleFields.year], 'Indiquez une année entre 1950 et 2027.');
      expect(result[VehicleFields.vin], 'Le numéro de châssis (VIN) doit comporter 17 caractères, sans les lettres I, O ni Q.');
    });

    test('rejects a plate with symbols', () {
      expect(errors(VehicleSection.identity, form({'plateNumber': 'AB#12'}))[VehicleFields.plateNumber],
          'L’immatriculation doit contenir de 2 à 20 lettres ou chiffres.');
    });
  });

  group('characteristics', () {
    final complete = {
      'category': 'SEDAN',
      'energy': 'PETROL',
      'transmission': 'MANUAL',
      'seats': '5',
      'doors': '4',
      'color': 'Gris',
      'mileageKm': '85000',
      'description': 'Berline confortable, entretenue chez le concessionnaire.',
    };

    test('accepts a complete thermal vehicle', () {
      expect(errors(VehicleSection.characteristics, form(complete)), isEmpty);
    });

    test('asks for a 30-character description', () {
      expect(errors(VehicleSection.characteristics, form({...complete, 'description': 'Trop court'}))['description'],
          'Décrivez le véhicule en 30 caractères au moins.');
    });

    test('refuses electric fields on a petrol vehicle', () {
      expect(errors(VehicleSection.characteristics, form({...complete, 'evRangeKm': '300'})), isEmpty,
          reason: 'EV fields of a thermal vehicle are dropped from the payload, not an error');
      expect(characteristicsPayload(form({...complete, 'evRangeKm': '300'}))['evRangeKm'], isNull);
      expect(characteristicsPayload(form({...complete, 'energy': 'ELECTRIC', 'evRangeKm': '300'}))['evRangeKm'], 300);
    });

    test('bounds seats and doors', () {
      final result = errors(VehicleSection.characteristics, form({...complete, 'seats': '0', 'doors': '9'}));
      expect(result['seats'], 'Indiquez un nombre de places entre 1 et 50.');
      expect(result['doors'], 'Indiquez un nombre de portes entre 1 et 6.');
    });

    test('warns about contact details in the description', () {
      expect(containsContactDetails('Appelez-moi au 97 12 34 56'), isTrue);
      expect(containsContactDetails('Écrivez à awa@example.com'), isTrue);
      expect(containsContactDetails('Voiture propre et climatisée'), isFalse);
    });
  });

  group('location', () {
    final complete = {
      'countryCode': 'BJ',
      'city': 'Cotonou',
      'locationLabel': 'Fidjrossè',
      'address': 'Rue 12.345, maison bleue',
      'latitude': '6.35',
      'longitude': '2.38',
    };

    test('accepts a complete location', () {
      expect(errors(VehicleSection.location, form(complete)), isEmpty);
    });

    test('requires the position and coherent handover hours', () {
      final result = errors(VehicleSection.location,
          form({...complete, 'latitude': '', 'longitude': '', 'handoverStartTime': '19:00', 'handoverEndTime': '08:00'}));
      expect(result['location'], 'Indiquez la position du lieu de remise.');
      expect(result['handoverEndTime'], 'L’heure de fin doit suivre l’heure de début.');
    });

    test('rejects coordinates out of range', () {
      expect(errors(VehicleSection.location, form({...complete, 'latitude': '120'}))['location'],
          'Coordonnées invalides : latitude entre -90 et 90, longitude entre -180 et 180.');
    });
  });

  group('pricing', () {
    test('bounds the daily price with the catalog limits', () {
      expect(errors(VehicleSection.pricing, form({'dailyPrice': '4000'}))['dailyPrice'],
          'Le prix journalier doit être compris entre ${formatFcfa(5000)} et ${formatFcfa(500000)}.');
      expect(errors(VehicleSection.pricing, form({'dailyPrice': '35000', 'depositAmount': '100000'})), isEmpty);
    });

    test('requires a deposit within the catalog limits', () {
      final message = 'La caution doit être comprise entre ${formatFcfa(5000)} et ${formatFcfa(1000000)}.';
      expect(errors(VehicleSection.pricing, form({'dailyPrice': '35000'}))['depositAmount'], message);
      expect(errors(VehicleSection.pricing, form({'dailyPrice': '35000', 'depositAmount': '100'}))['depositAmount'], message);
    });

    test('bounds discounts and durations', () {
      final result = errors(VehicleSection.pricing,
          form({'dailyPrice': '35000', 'weeklyDiscountPercent': '60', 'minRentalDays': '5', 'maxRentalDays': '3'}));
      expect(result['weeklyDiscountPercent'], 'La réduction doit être comprise entre 0 et 50 %.');
      expect(result['maxRentalDays'], 'La durée maximale doit être supérieure ou égale à la durée minimale.');
    });

    test('a limited mileage needs an extra km price', () {
      expect(errors(VehicleSection.pricing, form({'dailyPrice': '35000', 'includedKmPerDay': '200'}))['extraKmPrice'],
          'Indiquez le prix du kilomètre supplémentaire.');
    });

    test('a limited mileage needs the included km', () {
      expect(errors(VehicleSection.pricing, form({'dailyPrice': '35000', 'kmLimited': 'true'}))['includedKmPerDay'],
          'Indiquez le kilométrage inclus par jour.');
    });

    test('switching to unlimited drops the km values', () {
      expect(
        pricingPayload(form({'dailyPrice': '35000', 'kmLimited': 'false', 'includedKmPerDay': '', 'extraKmPrice': '150'}))['extraKmPrice'],
        isNull,
      );
    });

    test('the half day costs a day at most', () {
      final base = {'dailyPrice': '35000', 'depositAmount': '100000'};
      expect(errors(VehicleSection.pricing, form({...base, 'halfDayPrice': '36000'}))['halfDayPrice'],
          'Le prix de la demi-journée ne peut pas dépasser celui de la journée.');
      expect(errors(VehicleSection.pricing, form({...base, 'halfDayPrice': '20000'})), isEmpty);
    });

    test('a delivery needs a distance and a bounded fee (WF-35)', () {
      final base = {'dailyPrice': '35000', 'depositAmount': '100000', 'deliveryOffered': 'true'};
      expect(errors(VehicleSection.pricing, form(base))['deliveryRadiusKm'], 'Indiquez une distance entre 1 et 50 km.');
      final tooHigh = form({...base, 'deliveryRadiusKm': '50', 'deliveryBaseFee': '1000', 'deliveryFeePerKm': '1000'});
      expect(errors(VehicleSection.pricing, tooHigh)['deliveryBaseFee'],
          'La livraison la plus lointaine ne peut pas dépasser ${formatFcfa(50000)}.');
      expect(errors(VehicleSection.pricing, form({...base, 'deliveryRadiusKm': '15', 'deliveryBaseFee': '2000'})), isEmpty);
      expect(errors(VehicleSection.pricing, form({...base, 'deliveryOffered': 'false'})), isEmpty);
    });

    test('sends the delivery, and null once it is switched off', () {
      final offered = form({
        'dailyPrice': '35000',
        'halfDayPrice': '20 000',
        'deliveryOffered': 'true',
        'deliveryRadiusKm': '15',
        'deliveryBaseFee': '2000',
        'deliveryFeePerKm': '300',
      });
      expect(pricingPayload(offered)['halfDayPrice'], 20000);
      expect(pricingPayload(offered)['delivery'], {'radiusKm': 15, 'baseFee': 2000, 'feePerKm': 300});
      final off = pricingPayload(offered.withValue('deliveryOffered', 'false').withValue('halfDayPrice', ''));
      expect(off.containsKey('delivery') && off['delivery'] == null, isTrue);
      expect(off.containsKey('halfDayPrice') && off['halfDayPrice'] == null, isTrue);
    });

    test('builds the PUT /pricing body with defaults', () {
      expect(pricingPayload(form({'dailyPrice': '35 000', 'depositAmount': '100 000', 'weeklyDiscountPercent': '10'})), {
        'dailyPrice': 35000,
        'depositAmount': 100000,
        'weeklyDiscountPercent': 10,
        'monthlyDiscountPercent': 0,
        'minRentalDays': 1,
        'maxRentalDays': null,
        'includedKmPerDay': null,
        'extraKmPrice': null,
      });
    });
  });

  group('equipment and options', () {
    test('an option needs a price', () {
      final options = const VehicleForm().withOptions([const VehicleOption(code: 'CHILD_SEAT', price: -1, unit: OptionUnit.perDay)]);
      expect(errors(VehicleSection.equipment, options)['option:CHILD_SEAT'],
          'Indiquez le tarif de l’option (0 pour une option gratuite).');
    });

    test('builds the PUT /features body', () {
      final value = const VehicleForm()
          .withEquipment({'GPS', 'ABS'})
          .withOptions([const VehicleOption(code: 'FULL_TANK', price: 0, unit: OptionUnit.perRental)]);
      expect(featuresPayload(value), {
        'equipment': ['ABS', 'GPS'],
        'options': [
          {'code': 'FULL_TANK', 'price': 0, 'unit': 'PER_RENTAL'},
        ],
      });
    });
  });

  group('payloads', () {
    test('create sends the identity, normalised', () {
      expect(
        createPayload(form({'brand': ' Toyota ', 'model': 'Corolla', 'year': '2019', 'plateNumber': 'ab 1234 rb', 'vin': ''})),
        {'brand': 'Toyota', 'model': 'Corolla', 'year': 2019, 'plateNumber': 'AB 1234 RB', 'version': null, 'vin': null},
      );
    });

    test('location sends coordinates as numbers and clears empty fields', () {
      final payload = locationPayload(form({
        'countryCode': 'BJ',
        'city': 'Cotonou',
        'locationLabel': 'Fidjrossè',
        'address': 'Rue 1',
        'latitude': '6.35',
        'longitude': '2.38',
        'rentalRules': '',
      }));
      expect(payload['latitude'], 6.35);
      expect(payload['rentalRules'], isNull);
      expect(payload.containsKey('handoverStartTime'), isTrue);
    });

    test('a form is rebuilt from a vehicle and survives JSON', () {
      final value = VehicleForm.fromVehicle(Vehicle.fromJson(vehicleJson()));

      expect(value[VehicleFields.plateNumber], 'AB1234RB');
      expect(value[VehicleFields.latitude], '6.35');
      expect(value[VehicleFields.dailyPrice], '35000');
      expect(value.equipment, {'AIR_CONDITIONING'});
      expect(VehicleForm.fromJson(value.toJson()).toJson(), value.toJson());
    });
  });
}
