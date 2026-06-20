import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Tokens typographiques — source : test.html (fontFamily/fontSize).
/// Headlines = Bricolage Grotesque · corps = Hanken Grotesk · labels = JetBrains Mono.
class CpTypography {
  // ── Headlines (Bricolage Grotesque) ──────────────────────
  static TextStyle headlineXl() => GoogleFonts.bricolageGrotesque(
        fontSize: 40,
        height: 48 / 40,
        fontWeight: FontWeight.w800,
        letterSpacing: 40 * -0.02,
      );

  static TextStyle headlineLg() => GoogleFonts.bricolageGrotesque(
        fontSize: 32,
        height: 38 / 32,
        fontWeight: FontWeight.w700,
        letterSpacing: 32 * -0.01,
      );

  static TextStyle headlineLgMobile() => GoogleFonts.bricolageGrotesque(
        fontSize: 26,
        height: 32 / 26,
        fontWeight: FontWeight.w700,
      );

  static TextStyle headlineMd() => GoogleFonts.bricolageGrotesque(
        fontSize: 24,
        height: 30 / 24,
        fontWeight: FontWeight.w600,
      );

  // ── Body (Hanken Grotesk) ────────────────────────────────
  static TextStyle bodyLg() => GoogleFonts.hankenGrotesk(
        fontSize: 18,
        height: 28 / 18,
        fontWeight: FontWeight.w400,
      );

  static TextStyle bodyMd() => GoogleFonts.hankenGrotesk(
        fontSize: 16,
        height: 24 / 16,
        fontWeight: FontWeight.w400,
      );

  static TextStyle bodySm() => GoogleFonts.hankenGrotesk(
        fontSize: 14,
        height: 20 / 14,
        fontWeight: FontWeight.w400,
      );

  // ── Labels / prix (JetBrains Mono) ───────────────────────
  static TextStyle labelMd() => GoogleFonts.jetBrainsMono(
        fontSize: 12,
        height: 16 / 12,
        fontWeight: FontWeight.w500,
        letterSpacing: 12 * 0.05,
      );

  static TextStyle labelSm() => GoogleFonts.jetBrainsMono(
        fontSize: 10,
        height: 14 / 10,
        fontWeight: FontWeight.w500,
      );

  // ── Alias hérités (compat des call-sites existants) ──────
  static TextStyle display1() => headlineXl();
  static TextStyle display2() => headlineLg();
  static TextStyle h1() => headlineLgMobile();
  static TextStyle h2() => headlineMd();
  static TextStyle title() => headlineMd().copyWith(fontSize: 17);
  static TextStyle body() => bodyMd();
  static TextStyle small() => bodySm();
  static TextStyle caption() => bodySm().copyWith(fontSize: 12.5);
  static TextStyle subtitle() => bodySm();
  static TextStyle specLabel() => labelMd();
  static TextStyle mono() => labelMd().copyWith(fontSize: 13);
  static TextStyle monoPrice() =>
      labelMd().copyWith(fontSize: 14, fontWeight: FontWeight.w600);
  static TextStyle monoSmall() => labelSm();
}
