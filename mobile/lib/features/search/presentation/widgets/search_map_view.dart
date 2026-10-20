import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart';

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_map.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/network_photo.dart';
import '../../domain/map_clusters.dart';
import '../../domain/search_criteria.dart';
import '../../domain/search_results.dart';
import '../catalog_vehicle_controller.dart';
import '../search_map_controller.dart';
import '../search_results_controller.dart';

LatLng toLatLng(GeoPoint point) => LatLng(point.latitude, point.longitude);

GeoBounds toGeoBounds(LatLngBounds bounds) => GeoBounds(
      minLatitude: bounds.south,
      minLongitude: bounds.west,
      maxLatitude: bounds.north,
      maxLongitude: bounds.east,
    );

const _closeZoom = 13.0;
const _maxFitZoom = 15.0;
const _clusterZoomStep = 2.0;

/// Where the map opens: the map area of the search, the results, or the
/// renter's position. Null when nothing can be placed.
CameraFit? initialCameraFit(SearchCriteria? criteria, List<VehicleResult> results) {
  const padding = EdgeInsets.all(AppSpacing.s48);
  if (criteria?.bounds case final area?) {
    return CameraFit.bounds(
      bounds: LatLngBounds(LatLng(area.minLatitude, area.minLongitude), LatLng(area.maxLatitude, area.maxLongitude)),
    );
  }
  final points = {for (final result in results) ?result.approximate};
  if (points.length > 1) {
    return CameraFit.coordinates(coordinates: points.map(toLatLng).toList(), padding: padding, maxZoom: _maxFitZoom);
  }
  final center = points.firstOrNull ?? criteria?.position;
  if (center == null) return null;
  return CameraFit.coordinates(coordinates: [toLatLng(center)], maxZoom: _closeZoom);
}

/// Figma 06b · Résultats carte (MFC-04D): price markers grouped when they
/// overlap, reloaded after each move; a card opens the sheet.
class SearchMapView extends ConsumerStatefulWidget {
  const SearchMapView({super.key});

  @override
  ConsumerState<SearchMapView> createState() => _SearchMapViewState();
}

class _SearchMapViewState extends ConsumerState<SearchMapView> {
  final _map = MapController();
  Timer? _debounce;
  double _zoom = _closeZoom;
  bool _gesture = false;
  late final CameraFit? _fit;

  @override
  void initState() {
    super.initState();
    final search = ref.read(searchResultsProvider);
    _fit = initialCameraFit(search.criteria, search.results);
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _map.dispose();
    super.dispose();
  }

  void _load({required bool byUser}) =>
      ref.read(searchMapProvider.notifier).showArea(toGeoBounds(_map.camera.visibleBounds), byUser: byUser);

  void _onMoved(MapCamera camera, bool hasGesture) {
    _gesture |= hasGesture;
    if (camera.zoom != _zoom) setState(() => _zoom = camera.zoom);
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      if (!mounted) return;
      _load(byUser: _gesture);
      _gesture = false;
    });
  }

  void _openCluster(PriceCluster cluster) {
    if (cluster.isSingle) {
      ref.read(searchMapProvider.notifier).select(cluster.points.single.id);
      return;
    }
    _map.move(toLatLng(cluster.center), _zoom + _clusterZoomStep);
  }

  @override
  Widget build(BuildContext context) {
    final fit = _fit;
    if (fit == null) {
      return const Center(
        child: Padding(
          padding: AppSpacing.screenPadding,
          child: InfoNote('Aucun véhicule à situer sur la carte. Modifiez votre recherche ou utilisez votre position.'),
        ),
      );
    }
    final state = ref.watch(searchMapProvider);
    final clusters = clusterPoints(state.points, zoom: _zoom);
    return Stack(
      children: [
        FlutterMap(
          mapController: _map,
          options: MapOptions(
            initialCameraFit: fit,
            minZoom: 5,
            maxZoom: 18,
            onMapReady: () => _load(byUser: false),
            onPositionChanged: _onMoved,
            onTap: (_, _) => ref.read(searchMapProvider.notifier).select(null),
            interactionOptions: const InteractionOptions(flags: InteractiveFlag.all & ~InteractiveFlag.rotate),
          ),
          children: [
            ref.watch(mapTileLayerProvider),
            MarkerLayer(
              markers: [
                for (final cluster in clusters)
                  Marker(
                    point: toLatLng(cluster.center),
                    width: AppSizes.mapMarkerWidth,
                    height: AppSizes.mapMarkerHeight,
                    child: Center(
                      child: _PriceMarker(
                        cluster: cluster,
                        selected: cluster.isSingle && cluster.points.single.id == state.selectedId,
                        onTap: () => _openCluster(cluster),
                      ),
                    ),
                  ),
              ],
            ),
            const MapAttribution(),
          ],
        ),
        Positioned(
          top: AppSpacing.s8,
          left: AppSpacing.screenMargin,
          right: AppSpacing.screenMargin,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (state.loading) const LinearProgressIndicator(),
              if (state.tooLarge)
                const InfoNote('La zone affichée est trop étendue. Zoomez sur la carte pour voir les véhicules.')
              else if (state.truncated)
                InfoNote(
                  'Seuls les ${state.points.length} véhicules les moins chers sont affichés '
                  'sur ${state.total}. Zoomez pour voir les autres.',
                )
              else if (state.failure case final failure?)
                FailureMessage(failure.message)
              else if (!state.loading && state.bounds != null && state.points.isEmpty)
                const InfoNote('Aucun véhicule dans cette zone. Déplacez la carte ou modifiez vos filtres.'),
            ],
          ),
        ),
        if (state.selectedId case final id?)
          Positioned(
            left: AppSpacing.screenMargin,
            right: AppSpacing.screenMargin,
            bottom: AppSpacing.s24,
            child: MapVehicleCard(vehicleId: id),
          ),
      ],
    );
  }
}

class _PriceMarker extends StatelessWidget {
  const _PriceMarker({required this.cluster, required this.selected, required this.onTap});

  final PriceCluster cluster;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final background = selected ? context.colors.inverseSurface : context.colors.surface;
    final foreground = selected ? context.colors.onInverseSurface : context.colors.onSurface;
    final label = cluster.isSingle ? formatFcfa(cluster.minPrice) : '${cluster.count} véhicules';
    return Semantics(
      button: true,
      label: cluster.isSingle ? 'Véhicule à $label par jour' : '$label, dès ${formatFcfa(cluster.minPrice)}',
      excludeSemantics: true,
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s8, vertical: AppSpacing.s4),
          decoration: BoxDecoration(
            color: background,
            borderRadius: AppRadii.borderPlein,
            border: Border.all(color: selected ? background : context.tokens.divider),
            boxShadow: context.tokens.floatingShadow,
          ),
          child: Text(label, style: context.textStyles.labelMedium?.copyWith(color: foreground)),
        ),
      ),
    );
  }
}

/// The vehicle of the tapped marker: from the list when loaded there,
/// otherwise its public sheet.
class MapVehicleCard extends ConsumerWidget {
  const MapVehicleCard({super.key, required this.vehicleId});

  final String vehicleId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final result = ref
        .watch(searchResultsProvider.select((state) => state.results))
        .where((result) => result.id == vehicleId)
        .firstOrNull;
    final sheet = result == null ? ref.watch(catalogVehicleProvider(vehicleId)).value : null;
    final title = result?.title ?? sheet?.title;
    final photo = result?.mainPhotoUrl ?? sheet?.photoUrls.firstOrNull;
    final price = result?.dailyPrice ?? sheet?.pricing.dailyPrice;
    final place = result?.placeLabel ?? sheet?.location.shortLabel;
    return Material(
      color: context.colors.surface,
      clipBehavior: Clip.antiAlias,
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: AppRadii.borderL, side: BorderSide(color: context.tokens.divider)),
      child: InkWell(
        onTap: () => context.push(AppRoutes.catalogVehicle(vehicleId)),
        child: Row(
          children: [
            NetworkPhoto(url: photo, height: AppSizes.mapCardPhoto, width: AppSizes.mapCardPhoto),
            AppSpacing.gap12,
            Expanded(
              child: title == null
                  ? const LinearProgressIndicator()
                  : Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(title, style: context.textStyles.titleMedium, maxLines: 1, overflow: TextOverflow.ellipsis),
                        if (place != null && place.isNotEmpty) Text(place, style: context.textStyles.bodySmall),
                        if (price != null)
                          Text.rich(TextSpan(children: [
                            TextSpan(text: formatFcfa(price), style: context.tokens.price),
                            TextSpan(text: ' / jour', style: context.textStyles.bodySmall),
                          ])),
                      ],
                    ),
            ),
            Icon(Icons.chevron_right, color: context.tokens.iconMuted),
            AppSpacing.gap8,
          ],
        ),
      ),
    );
  }
}
