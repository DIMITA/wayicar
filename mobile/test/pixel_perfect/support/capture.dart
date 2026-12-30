import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:wayicar/core/theme/app_colors.dart';
import 'package:wayicar/core/theme/app_theme.dart';
import 'package:wayicar/core/theme/app_typography.dart';
import 'package:wayicar/features/home/presentation/home_shell.dart';
import 'package:wayicar/features/home/presentation/home_tab.dart';
import 'package:wayicar/features/reviews/domain/reviews_repository.dart';

import '../../helpers/pump_app.dart';
import 'photos.dart';

const _scale = 2.0;
const _statusBarHeight = 54.0;
const _homeIndicatorHeight = 34.0;

/// The home indicator sits 8 above the edge, 4 on the frames with the tab bar:
/// there it is part of a component taller than its box.
const _homeIndicatorBottom = 8.0;
const tabBarIndicatorBottom = 4.0;
const _boundary = Key('pixel-perfect-frame');

/// [screen] above the tab bar, as the signed-in shell lays it.
Widget inTabBar(Widget screen, HomeTab current) => Scaffold(
      body: screen,
      bottomNavigationBar: AppTabBar(
        tabs: HomeTab.visibleTo(isOwner: false),
        current: current,
        onSelected: (_) {},
      ),
    );

/// Pumps [screen] on the Figma frame (393 × 852, iPhone safe areas) and writes
/// `build/pixel_perfect/capture/<name>.png` at 2x.
///
/// [prepare] brings the screen to the drawn state (typed text, focus).
Future<void> captureScreen(
  WidgetTester tester, {
  required String name,
  required Widget screen,
  List<Override> overrides = const [],
  bool signedIn = false,
  bool canPop = true,
  bool homeIndicator = true,
  double homeIndicatorBottom = _homeIndicatorBottom,
  Color statusBarColor = AppColors.nuit900,
  Widget mapTiles = const SizedBox.shrink(),
  ReviewsRepository? reviews,
  Future<void> Function()? prepare,
}) async {
  await _loadFonts();
  await tester.runAsync(loadPhotos);
  // A load left pending by the previous test would never end.
  svg.cache.clear();
  rootBundle.clear();
  _useFigmaFrame(tester);

  final router = GoRouter(
    initialLocation: canPop ? '/previous/screen' : '/screen',
    routes: [
      GoRoute(path: '/screen', builder: (_, _) => screen),
      GoRoute(
        path: '/previous',
        builder: (_, _) => const SizedBox.shrink(),
        routes: [GoRoute(path: 'screen', builder: (_, _) => screen)],
      ),
    ],
  );
  addTearDown(router.dispose);

  // Tests replace shadows with solid outlines by default.
  debugDisableShadows = false;
  try {
    await tester.pumpWidget(RepaintBoundary(
      key: _boundary,
      child: ProviderScope(
        retry: (_, _) => null,
        overrides: [
          ...baseOverrides(signedIn: signedIn, images: photoFromFile, mapTiles: mapTiles, reviews: reviews),
          ...overrides,
        ],
        child: MaterialApp.router(
          debugShowCheckedModeBanner: false,
          theme: AppTheme.light().copyWith(platform: TargetPlatform.iOS),
          locale: const Locale('fr', 'FR'),
          supportedLocales: const [Locale('fr', 'FR')],
          localizationsDelegates: GlobalMaterialLocalizations.delegates,
          routerConfig: router,
          builder: (_, child) => Stack(
            children: [
              child!,
              _SystemChrome(
                color: statusBarColor,
                homeIndicatorBottom: homeIndicator ? homeIndicatorBottom : null,
              ),
            ],
          ),
        ),
      ),
    ));
    await _settle(tester);
    await prepare?.call();
    await _settle(tester);
    await _write(tester, name);
    await tester.pumpWidget(const SizedBox.shrink());
  } finally {
    debugDisableShadows = true;
  }
}

/// Bounded: a blinking caret or a countdown never settles.
Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 4; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
  // Asset images and icons load outside the fake clock.
  await tester.runAsync(() async {
    for (final element in find.byType(Image).evaluate()) {
      await precacheImage((element.widget as Image).image, element).timeout(const Duration(seconds: 5));
    }
  });
  // Reading an icon then drawing it takes several turns of both clocks.
  for (var i = 0; i < 4; i++) {
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 20)));
    await tester.pump();
  }
}

void _useFigmaFrame(WidgetTester tester) {
  const padding = FakeViewPadding(top: _statusBarHeight * _scale, bottom: _homeIndicatorHeight * _scale);
  tester.view
    ..physicalSize = const Size(393, 852) * _scale
    ..devicePixelRatio = _scale
    ..padding = padding
    ..viewPadding = padding;
  addTearDown(tester.view.reset);
}

Future<void> _write(WidgetTester tester, String name) async {
  final boundary = tester.renderObject<RenderRepaintBoundary>(find.byKey(_boundary));
  await tester.runAsync(() async {
    final image = await boundary.toImage(pixelRatio: _scale);
    final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
    image.dispose();
    final file = File('build/pixel_perfect/capture/$name.png');
    await file.create(recursive: true);
    await file.writeAsBytes(bytes!.buffer.asUint8List());
  });
}

var _fontsLoaded = false;

Future<void> _loadFonts() async {
  if (_fontsLoaded) return;
  _fontsLoaded = true;
  const weights = ['Regular', 'Medium', 'SemiBold', 'Bold'];
  for (final (family, extension) in [(AppTypography.poppins, 'ttf'), (AppTypography.inter, 'otf')]) {
    final loader = FontLoader(family);
    for (final weight in weights) {
      loader.addFont(rootBundle.load('assets/fonts/$family-$weight.$extension'));
    }
    await loader.load();
  }
  final workSans = FontLoader(AppTypography.workSans);
  for (final weight in ['Medium', 'Bold']) {
    workSans.addFont(rootBundle.load('assets/fonts/WorkSans-$weight.ttf'));
  }
  await workSans.load();
}

/// iOS status bar and home indicator drawn on every Figma frame. The system
/// paints them on a real phone, so they exist only in the captures.
class _SystemChrome extends StatelessWidget {
  const _SystemChrome({required this.color, required this.homeIndicatorBottom});

  final Color color;

  /// Null: not drawn.
  final double? homeIndicatorBottom;

  @override
  Widget build(BuildContext context) => IgnorePointer(
        child: ExcludeSemantics(
          child: Stack(
            children: [
              Positioned(
                left: 51,
                top: 16,
                child: Text(
                  '9:41',
                  style: AppTypography.labelL.copyWith(
                    fontSize: 17,
                    height: 24 / 17,
                    color: color,
                    decoration: TextDecoration.none,
                  ),
                ),
              ),
              Positioned(
                right: 26,
                top: 21,
                child: SvgPicture.string(
                  File('test/pixel_perfect/chrome/status_bar_indicators.svg').readAsStringSync(),
                  width: 78,
                  height: 13,
                  colorFilter: ColorFilter.mode(color, BlendMode.srcIn),
                ),
              ),
              if (homeIndicatorBottom case final bottom?)
                Positioned(
                  left: (393 - 134) / 2,
                  bottom: bottom,
                  child: Container(
                    width: 134,
                    height: 5,
                    decoration: BoxDecoration(color: color, borderRadius: BorderRadius.circular(3)),
                  ),
                ),
            ],
          ),
        ),
      );
}
