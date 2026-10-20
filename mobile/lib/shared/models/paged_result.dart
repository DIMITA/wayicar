import 'package:flutter/foundation.dart';

/// `{ items, total, page, pageSize }`.
@immutable
class PagedResult<T> {
  const PagedResult({required this.items, required this.total, required this.page, required this.pageSize});

  factory PagedResult.fromJson(Map<String, dynamic> json, T Function(Map<String, dynamic>) parse) => PagedResult(
    items: json['items'] is List
        ? (json['items'] as List).whereType<Map<String, dynamic>>().map(parse).toList()
        : const [],
    total: (json['total'] as num?)?.toInt() ?? 0,
    page: (json['page'] as num?)?.toInt() ?? 0,
    pageSize: (json['pageSize'] as num?)?.toInt() ?? 0,
  );

  final List<T> items;
  final int total;
  final int page;
  final int pageSize;

  bool get hasMore => page * pageSize < total;
}
