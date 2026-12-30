import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:latlong2/latlong.dart' hide Path;

import '../../../../core/router/app_routes.dart';
import '../../../../core/theme/app_icons.dart';
import '../../../../core/theme/app_radii.dart';
import '../../../../core/theme/app_sizes.dart';
import '../../../../core/theme/app_spacing.dart';
import '../../../../core/theme/app_theme.dart';
import '../../../../core/utils/fcfa_formatter.dart';
import '../../../../shared/widgets/app_icon.dart';
import '../../../../shared/widgets/app_map.dart';
import '../../../../shared/widgets/async_states.dart';
import '../../../../shared/widgets/network_photo.dart';
import '../../../../shared/widgets/round_icon_button.dart';
import '../../domain/map_clusters.dart';
import '../../domain/search_criteria.dart';
import '../../domain/search_results.dart';
import '../catalog_vehicle_controller.dart';
import '../search_map_controller.dart';
import '../search_results_controller.dart';
import 'search_widgets.dart';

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

  /// The list follows the area shown on the map.
  Future<void> _searchHere() async {
    _debounce?.cancel();
    _load(byUser: true);
    await ref.read(searchMapProvider.notifier).syncList();
  }

  /// Back to the renter when their position is known, else to the results.
  void _recenter() {
    final position = ref.read(searchResultsProvider).criteria?.position;
    if (position != null) {
      _map.move(toLatLng(position), _closeZoom);
    } else if (_fit case final fit?) {
      _map.fitCamera(fit);
    }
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
    final position = ref.watch(searchResultsProvider.select((state) => state.criteria?.position));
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
            if (position != null)
              MarkerLayer(
                markers: [
                  Marker(
                    point: toLatLng(position),
                    width: AppSizes.mapPositionHalo,
                    height: AppSizes.mapPositionHalo,
                    child: const _MyPosition(),
                  ),
                ],
              ),
            MarkerLayer(
              markers: [
                for (final cluster in clusters)
                  if (!_isSelected(cluster, state.selectedId)) _marker(cluster, selected: false),
                // Last, so on top.
                for (final cluster in clusters)
                  if (_isSelected(cluster, state.selectedId)) _marker(cluster, selected: true),
              ],
            ),
          ],
        ),
        Positioned(
          top: AppSpacing.s12,
          left: AppSpacing.screenMargin,
          right: AppSpacing.screenMargin,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: AppSpacing.s8,
            children: [
              Center(child: _SearchHere(onTap: _searchHere)),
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
        Positioned(
          left: AppSpacing.screenMargin,
          right: AppSpacing.screenMargin,
          bottom: AppSpacing.s16,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            spacing: AppSpacing.s12,
            children: [
              RoundIconButton(label: 'Recentrer', icon: AppIcons.localiser, floating: true, onPressed: _recenter),
              if (state.selectedId case final id?) MapVehicleCard(vehicleId: id),
            ],
          ),
        ),
        // Required by the licence of the tiles, so never under the card.
        const MapAttribution(compact: true),
      ],
    );
  }

  static bool _isSelected(PriceCluster cluster, String? id) => cluster.isSingle && cluster.points.single.id == id;

  Marker _marker(PriceCluster cluster, {required bool selected}) => Marker(
        point: toLatLng(cluster.center),
        width: AppSizes.mapMarkerWidth,
        height: AppSizes.mapMarkerHeight,
        // The pointer of the selected marker touches the place.
        alignment: selected ? Alignment.topCenter : Alignment.center,
        child: _PriceMarker(cluster: cluster, selected: selected, onTap: () => _openCluster(cluster)),
      );
}

/// « Rechercher dans cette zone » (66:969).
class _SearchHere extends StatelessWidget {
  const _SearchHere({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
        button: true,
        child: GestureDetector(
          onTap: onTap,
          child: Container(
            height: AppSizes.chipHeight,
            padding: AppSpacing.screenHorizontal,
            decoration: BoxDecoration(
              color: context.colors.surface,
              borderRadius: AppRadii.borderPlein,
              boxShadow: context.tokens.floatingShadow,
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                AppIcon(AppIcons.search, size: AppSizes.iconS, color: context.colors.primary),
                AppSpacing.gap8,
                Flexible(
                  child: Text(
                    'Rechercher dans cette zone',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: context.textStyles.labelMedium,
                  ),
                ),
              ],
            ),
          ),
        ),
      );
}

/// « Ma position » and its halo (66:943).
class _MyPosition extends StatelessWidget {
  const _MyPosition();

  @override
  Widget build(BuildContext context) {
    final color = context.colors.secondary;
    return Semantics(
      label: 'Votre position',
      child: Container(
        alignment: Alignment.center,
        decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        child: Container(
          width: AppSizes.mapPositionDot + 2 * AppSizes.mapPositionRing,
          height: AppSizes.mapPositionDot + 2 * AppSizes.mapPositionRing,
          decoration: BoxDecoration(
            color: color,
            shape: BoxShape.circle,
            border: Border.all(color: context.colors.surface, width: AppSizes.mapPositionRing),
          ),
        ),
      ),
    );
  }
}

/// « Marqueur prix » (65:867), or « Groupe de véhicules » (66:967) when
/// several overlap.
class _PriceMarker extends StatelessWidget {
  const _PriceMarker({required this.cluster, required this.selected, required this.onTap});

  final PriceCluster cluster;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final price = formatFcfa(cluster.minPrice);
    return Semantics(
      button: true,
      label: cluster.isSingle ? 'Véhicule à $price par jour' : '${cluster.count} véhicules, dès $price',
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        // Shrinks rather than overflows when the phone uses large text.
        child: FittedBox(
          fit: BoxFit.scaleDown,
          alignment: selected ? Alignment.bottomCenter : Alignment.center,
          child: switch ((cluster.isSingle, selected)) {
            (false, _) => _Group(count: cluster.count),
            (true, false) => _pill(context),
            (true, true) => _selectedPill(context),
          },
        ),
      ),
    );
  }

  Widget _pill(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s10, vertical: AppSpacing.s4),
        decoration: BoxDecoration(
          color: context.colors.surface,
          borderRadius: AppRadii.borderPlein,
          border: Border.all(color: context.tokens.divider),
          boxShadow: context.tokens.cardShadow,
        ),
        child: Text(
          formatShortFcfa(cluster.minPrice),
          style: context.textStyles.labelSmall?.copyWith(color: context.colors.onSurface, fontWeight: FontWeight.w600),
        ),
      );

  Widget _selectedPill(BuildContext context) => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.s12, vertical: AppSpacing.s6),
            decoration: BoxDecoration(
              color: context.colors.inverseSurface,
              borderRadius: AppRadii.borderPlein,
              boxShadow: context.tokens.floatingShadow,
            ),
            child: Text(
              formatShortFcfa(cluster.minPrice),
              style: context.textStyles.labelMedium?.copyWith(color: context.colors.onInverseSurface),
            ),
          ),
          SizedBox(
            height: AppSizes.mapMarkerPointerBox,
            child: Align(
              alignment: Alignment.bottomCenter,
              child: CustomPaint(
                size: const Size(AppSizes.mapMarkerPointerWidth, AppSizes.mapMarkerPointerHeight),
                painter: _Pointer(context.colors.inverseSurface),
              ),
            ),
          ),
        ],
      );
}

class _Group extends StatelessWidget {
  const _Group({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) => Container(
        width: AppSizes.mapCluster,
        height: AppSizes.mapCluster,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: context.colors.surface,
          shape: BoxShape.circle,
          border: Border.all(color: context.colors.primary, width: AppSizes.focusBorderWidth),
          boxShadow: context.tokens.cardShadow,
        ),
        child: Text(
          '+$count',
          style: context.textStyles.labelMedium?.copyWith(color: context.colors.onPrimaryContainer),
        ),
      );
}

/// Triangle pointing down (« Pointe », 65:866).
class _Pointer extends CustomPainter {
  const _Pointer(this.color);

  final Color color;

  @override
  void paint(Canvas canvas, Size size) => canvas.drawPath(
        Path()
          ..lineTo(size.width, 0)
          ..lineTo(size.width / 2, size.height)
          ..close(),
        Paint()..color = color,
      );

  @override
  bool shouldRepaint(_Pointer oldDelegate) => oldDelegate.color != color;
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
    final (rating, reviews) = result == null
        ? (sheet?.ratingAverage, sheet?.ratingCount ?? 0)
        : (result.ratingAverage, result.ratingCount);
    final place = [
      ?(result == null ? sheet?.location.shortLabel : result.locationLabel ?? result.city),
      if (result?.distanceKm case final km?) formatDistanceKm(km),
    ].where((part) => part.isNotEmpty).join(' · ');
    final seats = result?.seats ?? sheet?.seats;
    final specs = [
      ?(result?.transmission ?? sheet?.transmission)?.label,
      if (seats != null) '$seats places',
      if (result?.airConditioned ?? sheet?.equipment.contains('AIR_CONDITIONING') ?? false) 'Climatisée',
    ].join(' · ');
    return DecoratedBox(
      decoration: BoxDecoration(borderRadius: AppRadii.borderL, boxShadow: context.tokens.floatingShadow),
      child: Material(
        color: context.colors.surface,
        borderRadius: AppRadii.borderL,
        child: InkWell(
          borderRadius: AppRadii.borderL,
          onTap: () => context.push(AppRoutes.catalogVehicle(vehicleId)),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(AppSpacing.s8, AppSpacing.s8, AppSpacing.s12, AppSpacing.s8),
            child: Row(
              children: [
                ClipRRect(
                  borderRadius: AppRadii.borderM,
                  child: NetworkPhoto(url: photo, height: AppSizes.mapCardPhoto, width: AppSizes.mapCardPhoto),
                ),
                AppSpacing.gap12,
                Expanded(
                  child: title == null
                      ? const LinearProgressIndicator()
                      : Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          spacing: AppSpacing.s4,
                          children: [
                            Text(title, style: context.textStyles.labelLarge, maxLines: 1, overflow: TextOverflow.ellipsis),
                            Row(
                              spacing: AppSpacing.s4,
                              children: [
                                if (rating != null)
                                  RatingLabel(average: rating, count: reviews, starSize: AppSizes.iconXs),
                                Expanded(
                                  child: Text(
                                    rating == null ? place : '· $place',
                                    style: context.textStyles.bodySmall,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              ],
                            ),
                            if (specs.isNotEmpty)
                              Text(specs, style: context.textStyles.bodySmall, maxLines: 1, overflow: TextOverflow.ellipsis),
                            if (price != null)
                              Padding(
                                padding: const EdgeInsets.only(top: AppSpacing.s4),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.baseline,
                                  textBaseline: TextBaseline.alphabetic,
                                  spacing: AppSpacing.s4,
                                  children: [
                                    Flexible(flex: 3, child: Text(formatFcfa(price), style: context.tokens.price)),
                                    Flexible(child: Text('/ jour', style: context.textStyles.bodySmall)),
                                  ],
                                ),
                              ),
                          ],
                        ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
