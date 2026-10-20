import 'package:flutter/foundation.dart';

/// A copy kept for offline reading, with the time it was fetched.
@immutable
class Cached<T> {
  const Cached(this.value, this.savedAt);

  final T value;
  final DateTime savedAt;
}
