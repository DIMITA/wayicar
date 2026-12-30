import 'dart:math' as math;

import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_icons.dart';
import '../../core/theme/app_sizes.dart';
import '../../core/theme/app_theme.dart';
import 'app_icon.dart';

/// Image source of listing photos: kept on disk so a photo crosses the 3G
/// link once. Tests swap it for a plain network image.
final networkImageFactoryProvider = Provider<ImageProvider Function(String url)>(
  (ref) => CachedNetworkImageProvider.new,
);

/// A listing photo from the network, with a neutral placeholder shown until
/// it arrives and when it fails.
class NetworkPhoto extends ConsumerWidget {
  const NetworkPhoto({super.key, required this.url, this.height = AppSizes.vehiclePhotoHeight, this.width, this.semanticLabel});

  final String? url;
  final double height;
  final double? width;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final placeholder = Container(
      height: height,
      width: width,
      color: context.tokens.surfaceMuted,
      alignment: Alignment.center,
      child: AppIcon(AppIcons.car, size: AppSizes.iconL, color: context.tokens.iconMuted),
    );
    final source = url;
    if (source == null || source.isEmpty) return placeholder;
    // Decoded no larger than needed, yet tall enough to cover a wide box: the
    // photos are 4:3 or wider.
    final shownWidth = width ?? MediaQuery.sizeOf(context).width;
    final pixels = (math.max(height, shownWidth * 3 / 4) * MediaQuery.devicePixelRatioOf(context)).round();
    return Image(
      image: ResizeImage.resizeIfNeeded(null, pixels, ref.watch(networkImageFactoryProvider)(source)),
      height: height,
      width: width ?? double.infinity,
      fit: BoxFit.cover,
      semanticLabel: semanticLabel,
      excludeFromSemantics: semanticLabel == null,
      frameBuilder: (context, child, frame, wasSynchronouslyLoaded) =>
          wasSynchronouslyLoaded || frame != null ? child : placeholder,
      errorBuilder: (context, _, _) => placeholder,
    );
  }
}
