import 'package:flutter_test/flutter_test.dart';
import 'package:carpool_mobile/features/search/domain/public_vehicle_detail.dart';
import 'package:carpool_mobile/features/search/domain/search_result.dart';

Map<String, dynamic> _fullJson() => {
      'id': 'v42',
      'make': 'Toyota',
      'model': 'Camry',
      'year': 2021,
      'mileageKm': 35000,
      'fuelType': 'essence',
      'transmission': 'auto',
      'seats': 5,
      'acAvailable': true,
      'equipment': ['GPS', 'Bluetooth', 'USB'],
      'kmIncludedPerDay': 200,
      'extraKmPriceFcfa': 150,
      'smokingForbidden': true,
      'petsForbidden': false,
      'dailyPriceFcfa': 30000,
      'withDriverAvailable': true,
      'driverDailyPriceFcfa': 10000,
      'pickupAddress': 'Plateau, Dakar',
      'pickupLat': '14.693425',
      'pickupLng': '-17.447938',
      'deliveryRadiusKm': 20,
      'photos': [
        {'slot': 'front', 'url': 'https://cdn.example.com/v42_front.jpg', 'orderIdx': 0},
        {'slot': 'rear', 'url': 'https://cdn.example.com/v42_rear.jpg', 'orderIdx': 1},
      ],
      'host': {
        'id': 'u7',
        'firstName': 'Ousmane',
        'photoUrl': 'https://cdn.example.com/u7.jpg',
        'memberSinceYear': 2024,
      },
    };

void main() {
  group('PublicVehicleDetail.fromJson', () {
    test('parses full response', () {
      final detail = PublicVehicleDetail.fromJson(_fullJson());

      expect(detail.id, 'v42');
      expect(detail.make, 'Toyota');
      expect(detail.model, 'Camry');
      expect(detail.year, 2021);
      expect(detail.mileageKm, 35000);
      expect(detail.fuelType, 'essence');
      expect(detail.transmission, 'auto');
      expect(detail.seats, 5);
      expect(detail.acAvailable, isTrue);
      expect(detail.equipment, ['GPS', 'Bluetooth', 'USB']);
      expect(detail.kmIncludedPerDay, 200);
      expect(detail.extraKmPriceFcfa, 150);
      expect(detail.smokingForbidden, isTrue);
      expect(detail.petsForbidden, isFalse);
      expect(detail.dailyPriceFcfa, 30000);
      expect(detail.withDriverAvailable, isTrue);
      expect(detail.driverDailyPriceFcfa, 10000);
      expect(detail.pickupAddress, 'Plateau, Dakar');
      expect(detail.deliveryRadiusKm, 20);
      expect(detail.photos.length, 2);
      expect(detail.photos.first, isA<SearchPhoto>());
      expect(detail.host.id, 'u7');
      expect(detail.host.firstName, 'Ousmane');
      expect(detail.host.memberSinceYear, 2024);
    });

    test('equipment defaults to empty list when key is missing', () {
      final j = _fullJson()..remove('equipment');
      final detail = PublicVehicleDetail.fromJson(j);
      expect(detail.equipment, isEmpty);
    });

    test('equipment defaults to empty list when value is null', () {
      final j = Map<String, dynamic>.from(_fullJson());
      j['equipment'] = null;
      final detail = PublicVehicleDetail.fromJson(j);
      expect(detail.equipment, isEmpty);
    });

    test('pickupLat and pickupLng are parsed as double from string-form numeric', () {
      final detail = PublicVehicleDetail.fromJson(_fullJson());
      expect(detail.pickupLat, closeTo(14.693425, 0.000001));
      expect(detail.pickupLng, closeTo(-17.447938, 0.000001));
    });

    test('pickupLat and pickupLng tolerate null', () {
      final j = Map<String, dynamic>.from(_fullJson());
      j['pickupLat'] = null;
      j['pickupLng'] = null;
      final detail = PublicVehicleDetail.fromJson(j);
      expect(detail.pickupLat, isNull);
      expect(detail.pickupLng, isNull);
    });

    test('pickupLat and pickupLng also work when API returns a JSON number', () {
      final j = Map<String, dynamic>.from(_fullJson());
      j['pickupLat'] = 14.693425;
      j['pickupLng'] = -17.447938;
      final detail = PublicVehicleDetail.fromJson(j);
      expect(detail.pickupLat, closeTo(14.693425, 0.000001));
      expect(detail.pickupLng, closeTo(-17.447938, 0.000001));
    });

    test('thumbnailUrl returns the front photo URL', () {
      final detail = PublicVehicleDetail.fromJson(_fullJson());
      expect(detail.thumbnailUrl, 'https://cdn.example.com/v42_front.jpg');
    });

    test('thumbnailUrl is null when no front photo', () {
      final j = Map<String, dynamic>.from(_fullJson());
      j['photos'] = [
        {'slot': 'rear', 'url': 'https://cdn.example.com/v42_rear.jpg', 'orderIdx': 0},
      ];
      final detail = PublicVehicleDetail.fromJson(j);
      expect(detail.thumbnailUrl, isNull);
    });

    test('driverDailyPriceFcfa is null when not provided', () {
      final j = Map<String, dynamic>.from(_fullJson());
      j['driverDailyPriceFcfa'] = null;
      final detail = PublicVehicleDetail.fromJson(j);
      expect(detail.driverDailyPriceFcfa, isNull);
    });
  });

  group('PublicVehicleHost.fromJson', () {
    test('parses minimal host snapshot', () {
      final host = PublicVehicleHost.fromJson({
        'id': 'u7',
        'firstName': 'Ousmane',
        'photoUrl': null,
        'memberSinceYear': 2023,
      });

      expect(host.id, 'u7');
      expect(host.firstName, 'Ousmane');
      expect(host.photoUrl, isNull);
      expect(host.memberSinceYear, 2023);
    });

    test('parses host with photo URL', () {
      final host = PublicVehicleHost.fromJson({
        'id': 'u8',
        'firstName': 'Aminata',
        'photoUrl': 'https://cdn.example.com/u8.jpg',
        'memberSinceYear': 2025,
      });

      expect(host.photoUrl, 'https://cdn.example.com/u8.jpg');
    });
  });
}
