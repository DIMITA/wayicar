import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import '../../domain/photo_slot.dart';

class PhotoSlotOverlay extends StatelessWidget {
  final PhotoSlot slot;
  const PhotoSlotOverlay({super.key, required this.slot});

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 30, vertical: 60),
        child: Center(
          child: SvgPicture.asset(
            slot.assetPath,
            width: 300,
            height: 300,
            colorFilter: const ColorFilter.mode(Colors.white70, BlendMode.srcIn),
          ),
        ),
      ),
    );
  }
}
