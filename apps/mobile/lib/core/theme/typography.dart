import 'package:flutter/material.dart';

class CpTypography {
  // System sans-serif for now (Bricolage Grotesque to be added via fonts/ later if needed)
  static const fontFamily = 'sans-serif';
  static const fontFamilyMono = 'monospace';

  static const display1 = TextStyle(fontSize: 40, fontWeight: FontWeight.w700, height: 1.05, letterSpacing: -0.8);
  static const display2 = TextStyle(fontSize: 32, fontWeight: FontWeight.w600, height: 1.1, letterSpacing: -0.6);
  static const h1       = TextStyle(fontSize: 24, fontWeight: FontWeight.w600);
  static const h2       = TextStyle(fontSize: 20, fontWeight: FontWeight.w600);
  static const body     = TextStyle(fontSize: 15, fontWeight: FontWeight.w400, height: 1.5);
  static const small    = TextStyle(fontSize: 13, fontWeight: FontWeight.w400, height: 1.45);
  static const mono     = TextStyle(fontSize: 13, fontFamily: 'monospace');
}
