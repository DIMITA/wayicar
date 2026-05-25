import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:google_places_flutter/google_places_flutter.dart';
import 'package:google_places_flutter/model/prediction.dart';
import 'package:dio/dio.dart';
import 'geolocation_port.dart';

const _googleApiKey = String.fromEnvironment('GOOGLE_PLACES_API_KEY');
const _aofCountries = ['sn', 'ci', 'bj', 'tg', 'gh', 'bf', 'ml', 'ne'];

class CityPicker extends StatefulWidget {
  final ValueChanged<String> onCitySelected;
  final String? initialCity;
  final GeolocationPort? geolocation;

  const CityPicker({
    super.key,
    required this.onCitySelected,
    this.initialCity,
    this.geolocation,
  });

  @override
  State<CityPicker> createState() => _CityPickerState();
}

class _CityPickerState extends State<CityPicker> {
  String? _gpsDetectedCity;
  bool _checkingGps = true;
  String? _selectedCity;
  final _textController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _selectedCity = widget.initialCity;
    _textController.text = widget.initialCity ?? '';
    _tryGps();
  }

  @override
  void dispose() {
    _textController.dispose();
    super.dispose();
  }

  Future<void> _tryGps() async {
    final geo = widget.geolocation ?? const RealGeolocationPort();
    try {
      final perm = await geo.requestPermission()
          .timeout(const Duration(seconds: 5));
      if (perm == LocationPermission.denied ||
          perm == LocationPermission.deniedForever) {
        if (mounted) setState(() => _checkingGps = false);
        return;
      }
      final pos = await geo.getCurrentPosition()
          .timeout(const Duration(seconds: 5));
      final city = await _reverseGeocode(pos.latitude, pos.longitude);
      if (mounted) {
        setState(() {
          _gpsDetectedCity = city;
          _checkingGps = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _checkingGps = false);
    }
  }

  Future<String?> _reverseGeocode(double lat, double lng) async {
    if (_googleApiKey.isEmpty) return null;
    try {
      final res = await Dio().get<Map<String, dynamic>>(
        'https://maps.googleapis.com/maps/api/geocode/json',
        queryParameters: {
          'latlng': '$lat,$lng',
          'key': _googleApiKey,
          'result_type': 'locality',
        },
      );
      final results = res.data?['results'] as List?;
      if (results == null || results.isEmpty) return null;
      final comps = (results.first as Map)['address_components'] as List;
      final locality = comps.firstWhere(
        (c) => (c['types'] as List).contains('locality'),
        orElse: () => null,
      );
      return locality == null ? null : locality['long_name'] as String;
    } catch (_) {
      return null;
    }
  }

  void _select(String city) {
    setState(() {
      _selectedCity = city;
      _textController.text = city;
    });
    widget.onCitySelected(city);
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_checkingGps)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Row(
              children: [
                SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
                SizedBox(width: 12),
                Text('Détection de ta ville…'),
              ],
            ),
          )
        else if (_gpsDetectedCity != null)
          Card(
            child: ListTile(
              leading: const Icon(Icons.location_on),
              title: Text('Ville détectée : $_gpsDetectedCity'),
              trailing: _selectedCity == _gpsDetectedCity
                  ? const Icon(Icons.check_circle, color: Colors.green)
                  : null,
              onTap: () => _select(_gpsDetectedCity!),
            ),
          ),
        const SizedBox(height: 12),
        if (_googleApiKey.isEmpty)
          TextField(
            key: const Key('city-text-field'),
            controller: _textController,
            decoration: const InputDecoration(labelText: 'Ville'),
            onChanged: _select,
          )
        else
          GooglePlaceAutoCompleteTextField(
            textEditingController: _textController,
            googleAPIKey: _googleApiKey,
            inputDecoration: const InputDecoration(labelText: 'Ville'),
            countries: _aofCountries,
            itemClick: (Prediction p) => _select(p.description ?? ''),
          ),
      ],
    );
  }
}
