import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:latlong2/latlong.dart';

import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../shared/models/geo_point.dart';
import '../../../../shared/widgets/action_bar.dart';
import '../../../../shared/widgets/app_buttons.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/app_map.dart';
import '../../../../shared/widgets/app_text_field.dart';
import '../../../../shared/widgets/feedback.dart';
import '../../../../shared/widgets/form_screen.dart';
import '../../../../shared/widgets/selectable_chip.dart';
import '../../../search/data/search_providers.dart';
import '../../../vehicles/data/vehicle_location_service.dart';
import '../../../vehicles/domain/vehicle.dart';
import '../../domain/booking_delivery.dart';

typedef DeliveryPlacePicker = Future<DeliveryRequest?> Function(
  BuildContext context, {
  required DeliveryOffer offer,
  required GeoPoint vehicle,
  DeliveryRequest? initial,
});

/// Overridable in widget tests, which cannot move a map.
final deliveryPlacePickerProvider = Provider<DeliveryPlacePicker>(
  (ref) => (context, {required offer, required vehicle, initial}) => Navigator.of(context).push<DeliveryRequest>(
    MaterialPageRoute(builder: (_) => DeliveryPlaceScreen(offer: offer, vehicle: vehicle, initial: initial)),
  ),
);

/// WF-35 · Lieu de livraison: the kind of place, its address and the point
/// under the pin of the map, inside the zone of the owner. Not drawn in Figma.
class DeliveryPlaceScreen extends ConsumerStatefulWidget {
  const DeliveryPlaceScreen({super.key, required this.offer, required this.vehicle, this.initial});

  final DeliveryOffer offer;

  /// Public position of the vehicle: the centre of the zone.
  final GeoPoint vehicle;
  final DeliveryRequest? initial;

  @override
  ConsumerState<DeliveryPlaceScreen> createState() => _DeliveryPlaceScreenState();
}

class _DeliveryPlaceScreenState extends ConsumerState<DeliveryPlaceScreen> {
  static const _addressMaxLength = 255;
  static const _placeZoom = 15.0;
  static const _metresPerKm = 1000.0;

  final _map = MapController();
  late final _address = TextEditingController(text: widget.initial?.address ?? '');
  late DeliveryPlace _kind = widget.initial?.kind ?? DeliveryPlace.home;
  late GeoPoint _position = widget.initial?.position ?? widget.vehicle;
  bool _locating = false;
  String? _addressError;

  @override
  void dispose() {
    _map.dispose();
    _address.dispose();
    super.dispose();
  }

  int get _distanceKm => deliveryDistanceKm(widget.vehicle, _position);

  bool get _inZone => _distanceKm <= widget.offer.radiusKm;

  Future<void> _locate() async {
    setState(() => _locating = true);
    try {
      final (latitude, longitude) = await ref.read(searchPositionServiceProvider).currentPosition();
      if (!mounted) return;
      setState(() => _position = GeoPoint(latitude, longitude));
      _map.move(LatLng(latitude, longitude), _placeZoom);
    } on LocationUnavailable catch (error) {
      if (mounted) showMessage(context, error.message);
    }
    if (mounted) setState(() => _locating = false);
  }

  void _submit() {
    final address = _address.text.trim();
    if (address.isEmpty) {
      setState(() => _addressError = 'Indiquez l’adresse ou un repère.');
      return;
    }
    Navigator.of(context).pop(DeliveryRequest(kind: _kind, address: address, position: _position));
  }

  LatLng _latLng(GeoPoint point) => LatLng(point.latitude, point.longitude);

  @override
  Widget build(BuildContext context) => Scaffold(
        // The address stays visible above the keyboard, the map goes under it.
        resizeToAvoidBottomInset: false,
        appBar: const AppHeader(title: 'Lieu de livraison'),
        body: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(AppSpacing.screenMargin, AppSpacing.s8, AppSpacing.screenMargin, AppSpacing.s16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Wrap(
                    spacing: AppSpacing.s8,
                    runSpacing: AppSpacing.s8,
                    children: [
                      for (final kind in DeliveryPlace.values)
                        SelectableChip(
                          label: kind.label,
                          selected: _kind == kind,
                          onTap: () => setState(() => _kind = kind),
                        ),
                    ],
                  ),
                  AppSpacing.gap16,
                  AppTextField(
                    label: 'Adresse ou repère',
                    hint: 'Rue, repère, numéro de vol',
                    controller: _address,
                    errorText: _addressError,
                    maxLength: _addressMaxLength,
                    onChanged: (_) {
                      if (_addressError != null) setState(() => _addressError = null);
                    },
                  ),
                ],
              ),
            ),
            Expanded(child: _buildMap(context)),
            ActionBar(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    _inZone
                        ? 'Déplacez la carte pour placer le repère. Distance : $_distanceKm km.'
                        : 'Hors de la zone de livraison : ${widget.offer.radiusKm} km au maximum.',
                    style: context.textStyles.bodySmall?.copyWith(color: _inZone ? null : context.colors.error),
                  ),
                  AppSpacing.gap12,
                  PrimaryButton(label: 'Valider ce lieu', onPressed: _inZone ? _submit : null),
                  AppSpacing.gap8,
                  SecondaryButton(label: 'Utiliser ma position', isLoading: _locating, onPressed: _locate),
                ],
              ),
            ),
          ],
        ),
      );

  Widget _buildMap(BuildContext context) => Stack(
        children: [
          FlutterMap(
            mapController: _map,
            options: MapOptions(
              initialCenter: _latLng(_position),
              initialZoom: _placeZoom,
              interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
              onPositionChanged: (camera, byUser) {
                if (byUser) setState(() => _position = GeoPoint(camera.center.latitude, camera.center.longitude));
              },
            ),
            children: [
              ref.watch(mapTileLayerProvider),
              CircleLayer(circles: [
                CircleMarker(
                  point: _latLng(widget.vehicle),
                  radius: widget.offer.radiusKm * _metresPerKm,
                  useRadiusInMeter: true,
                  color: context.tokens.mapArea,
                  borderColor: context.colors.primary,
                  borderStrokeWidth: AppSizes.borderWidth,
                ),
              ]),
              const MapAttribution(),
            ],
          ),
          // The tip of the pin, not its middle, marks the centre of the map.
          IgnorePointer(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.only(bottom: AppSizes.iconL),
                child: AppIcon(AppIcons.mapPin, color: context.colors.error),
              ),
            ),
          ),
        ],
      );
}
