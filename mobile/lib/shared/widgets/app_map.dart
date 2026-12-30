import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/config/app_config.dart';
import '../../core/theme/app_radii.dart';
import '../../core/theme/app_spacing.dart';
import '../../core/theme/app_theme.dart';

/// Base layer of every map: free tiles (OpenStreetMap by default, see
/// [AppConfig.mapTileUrl]). Tests replace it, they have no network.
final mapTileLayerProvider = Provider<Widget>(
  (ref) => TileLayer(
    urlTemplate: AppConfig.mapTileUrl,
    userAgentPackageName: AppConfig.mapUserAgentPackage,
    maxNativeZoom: 19,
  ),
);

/// The credit the tile licence requires, always visible on the map.
class MapAttribution extends StatelessWidget {
  const MapAttribution({super.key, this.compact = false});

  /// One bare line, for the strip left under a card.
  final bool compact;

  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.bottomRight,
        child: Container(
          margin: compact ? EdgeInsets.zero : const EdgeInsets.all(AppSpacing.s4),
          padding: EdgeInsets.symmetric(horizontal: AppSpacing.s4, vertical: compact ? 0 : AppSpacing.s2),
          decoration: BoxDecoration(color: context.tokens.photoButton, borderRadius: AppRadii.borderS),
          child: Text(AppConfig.mapAttribution, style: context.textStyles.labelSmall),
        ),
      );
}
