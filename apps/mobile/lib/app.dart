import 'package:flutter/material.dart';
import 'core/theme/app_theme.dart';
import 'core/theme/colors.dart';

class CarpoolApp extends StatelessWidget {
  const CarpoolApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'carPool',
      theme: buildAppTheme(),
      home: const Scaffold(
        body: Center(
          child: Text('carPool', style: TextStyle(fontSize: 36, color: CpColors.cocoa, fontWeight: FontWeight.w700)),
        ),
      ),
    );
  }
}
