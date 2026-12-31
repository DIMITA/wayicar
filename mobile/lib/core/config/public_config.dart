import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../network/api_client.dart';

/// What the administration opens or closes without an update (MFC-16).
@immutable
class PublicConfig {
  const PublicConfig({this.features = const {}});

  factory PublicConfig.fromJson(Map<String, dynamic> json) =>
      PublicConfig(features: ((json['features'] as Map?) ?? const {}).cast<String, bool>());

  final Map<String, bool> features;

  /// An unknown feature stays visible: the API has the last word.
  bool isOpen(String feature, {bool byDefault = true}) => features[feature] ?? byDefault;
}

final _remoteConfigProvider = FutureProvider<PublicConfig>((ref) async {
  final response = await ref.watch(dioProvider).get<Map<String, dynamic>>('/config');
  return PublicConfig.fromJson(response.data!);
}, retry: (_, _) => null);

/// Never blocks a screen: everything is open until the answer comes.
final publicConfigProvider = Provider<PublicConfig>(
  (ref) => ref.watch(_remoteConfigProvider).value ?? const PublicConfig(),
);
