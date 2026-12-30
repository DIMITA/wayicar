import 'package:flutter/widgets.dart';
import 'package:go_router/go_router.dart';

extension OpenLocation on BuildContext {
  /// Opens [location] from anywhere, a notification or a link.
  Future<void> openLocation(String location) => GoRouter.of(this).openLocation(location);
}

extension RouterOpenLocation on GoRouter {
  /// A page of the tab shell is reached with `go`: pushed above a page
  /// outside the shell, GoRouter would stack a second shell with the same
  /// page keys. Other pages are pushed, so back returns to the caller.
  Future<void> openLocation(String location) async {
    final match = configuration.findMatch(Uri.parse(location));
    if (match.matches.any((route) => route is ShellRouteMatch)) return go(location);
    await push(location);
  }
}
