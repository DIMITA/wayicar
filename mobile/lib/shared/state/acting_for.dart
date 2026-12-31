import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The fleet a manager works on (WF-36), null for one's own account.
@immutable
class ActingFor {
  const ActingFor({required this.ownerId, required this.ownerName});

  final String ownerId;
  final String ownerName;
}

class ActingForController extends Notifier<ActingFor?> {
  @override
  ActingFor? build() => null;

  void start(ActingFor owner) => state = owner;

  void stop() => state = null;
}

final actingForProvider = NotifierProvider<ActingForController, ActingFor?>(ActingForController.new);

/// Adds `X-Acting-For` to the routes the API opens to managers, and only to
/// them: everything else keeps speaking for the signed-in user.
class ActingForInterceptor extends Interceptor {
  ActingForInterceptor(this._current);

  static const header = 'X-Acting-For';

  static final _delegated = [
    RegExp(r'^/me/(vehicles|owner|promo-codes|bookings)(/|$)'),
    RegExp(r'^/me/fleet/(vehicles|pricing|blocks)(/|$)'),
    RegExp(r'^/bookings/(?!quote$)[^/]+(/(events|accept|refuse|delivery/arrived|changes/[^/]+/(accept|refuse)))?$'),
  ];

  final ActingFor? Function() _current;

  @override
  void onRequest(RequestOptions options, RequestInterceptorHandler handler) {
    final owner = _current();
    if (owner != null && _delegated.any((route) => route.hasMatch(options.path))) {
      options.headers[header] = owner.ownerId;
    }
    handler.next(options);
  }
}
