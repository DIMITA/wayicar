import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Brand typography — mirrors the CSS tokens in carPool/styles.css
///
/// cp-display → Bricolage Grotesque (letter-spacing -0.02em)
/// cp-sans    → Inter (Geist is not in google_fonts 6.x; Inter is the closest
///              clean geometric sans-serif available on the package)
/// cp-mono    → JetBrains Mono
class CpTypography {
  // ── Display / headings (Bricolage Grotesque) ─────────────
  static TextStyle display1() => GoogleFonts.bricolageGrotesque(
        fontSize: 40,
        fontWeight: FontWeight.w700,
        height: 1.05,
        letterSpacing: 40 * -0.02, // -0.02em
      );

  static TextStyle display2() => GoogleFonts.bricolageGrotesque(
        fontSize: 32,
        fontWeight: FontWeight.w600,
        height: 1.1,
        letterSpacing: 32 * -0.02,
      );

  /// Large section heading (26px weight 600)
  static TextStyle h1() => GoogleFonts.bricolageGrotesque(
        fontSize: 26,
        fontWeight: FontWeight.w600,
        height: 1.15,
        letterSpacing: 26 * -0.02,
      );

  /// Dashboard / card title level (24px weight 600 — CpHeader)
  static TextStyle h2() => GoogleFonts.bricolageGrotesque(
        fontSize: 24,
        fontWeight: FontWeight.w600,
        height: 1.2,
        letterSpacing: 24 * -0.02,
      );

  /// Card / list title (17px weight 600)
  static TextStyle title() => GoogleFonts.bricolageGrotesque(
        fontSize: 17,
        fontWeight: FontWeight.w600,
        height: 1.25,
        letterSpacing: 17 * -0.02,
      );

  // ── Body / labels (Inter — closest to Geist in google_fonts) ─
  static TextStyle body() => GoogleFonts.inter(
        fontSize: 15,
        fontWeight: FontWeight.w400,
        height: 1.5,
      );

  static TextStyle small() => GoogleFonts.inter(
        fontSize: 13,
        fontWeight: FontWeight.w400,
        height: 1.45,
      );

  /// Sub-line in cards (12.5px)
  static TextStyle caption() => GoogleFonts.inter(
        fontSize: 12.5,
        fontWeight: FontWeight.w400,
        height: 1.4,
      );

  /// 13px subtitle used inside CpHeader
  static TextStyle subtitle() => GoogleFonts.inter(
        fontSize: 13,
        fontWeight: FontWeight.w400,
        height: 1.4,
      );

  /// Label above spec cells — uppercase, letter-spacing 0.06em
  static TextStyle specLabel() => GoogleFonts.inter(
        fontSize: 11.5,
        fontWeight: FontWeight.w500,
        height: 1.3,
        letterSpacing: 11.5 * 0.06,
      );

  // ── Mono / prices / codes (JetBrains Mono) ───────────────
  static TextStyle mono() => GoogleFonts.jetBrainsMono(
        fontSize: 13,
        fontWeight: FontWeight.w400,
      );

  static TextStyle monoPrice() => GoogleFonts.jetBrainsMono(
        fontSize: 14,
        fontWeight: FontWeight.w600,
      );

  static TextStyle monoSmall() => GoogleFonts.jetBrainsMono(
        fontSize: 11,
        fontWeight: FontWeight.w400,
      );
}
