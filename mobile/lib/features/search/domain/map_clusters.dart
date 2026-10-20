import 'dart:math' as math;

import 'package:flutter/foundation.dart';

import 'search_criteria.dart';
import 'search_results.dart';

/// Markers that overlap on screen, merged into one (MFC-04D §4). Vehicles of
/// the same neighbourhood share the public point, so they always merge.
@immutable
class PriceCluster {
  const PriceCluster({required this.center, required this.points});

  final GeoPoint center;
  final List<MapPoint> points;

  int get count => points.length;

  bool get isSingle => points.length == 1;

  int get minPrice => points.map((point) => point.dailyPrice).reduce(math.min);
}

/// Width of a cluster cell, in screen pixels at [zoom] (a 256 px tile spans
/// 360° / 2^zoom).
const clusterCellPixels = 64.0;

/// Grid clustering: cheap enough for the 500 points of the API on a modest
/// phone, and stable while panning.
List<PriceCluster> clusterPoints(List<MapPoint> points, {required double zoom}) {
  final cell = 360 / math.pow(2, zoom) * clusterCellPixels / 256;
  final groups = <(int, int), List<MapPoint>>{};
  for (final point in points) {
    final key = ((point.position.latitude / cell).floor(), (point.position.longitude / cell).floor());
    groups.putIfAbsent(key, () => []).add(point);
  }
  return [
    for (final group in groups.values)
      PriceCluster(
        center: GeoPoint(
          group.map((point) => point.position.latitude).reduce((a, b) => a + b) / group.length,
          group.map((point) => point.position.longitude).reduce((a, b) => a + b) / group.length,
        ),
        points: group,
      ),
  ];
}
