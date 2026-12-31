import 'package:dio/dio.dart';

import '../../core/network/result.dart';

typedef Json = Map<String, dynamic>;

int intOf(Object? value) => (value as num?)?.toInt() ?? 0;

int? intOrNull(Object? value) => (value as num?)?.toInt();

double? doubleOrNull(Object? value) => (value as num?)?.toDouble();

DateTime? dateOrNull(Object? value) => value == null ? null : DateTime.parse(value as String);

List<Json> jsonList(Object? value) => ((value as List?) ?? const []).cast<Json>();

/// One JSON call of a repository, its transport errors turned into a failure.
Future<Result<T>> callJson<T>(Future<Response<dynamic>> Function() call, T Function(Object? data) parse) =>
    guardApi(() async => parse((await call()).data));

/// A call whose answer does not matter.
Future<Result<void>> callVoid(Future<Response<dynamic>> Function() call) => guardApi(() async {
      await call();
    });

/// For a [Future] provider: the value, or the failure thrown.
T unwrap<T>(Result<T> result) => switch (result) {
      Success(:final value) => value,
      Failure(:final failure) => throw failure,
    };

/// « 2026-11-30 »: a day without time, as the API takes it.
String apiDay(DateTime day) =>
    '${day.year}-${day.month.toString().padLeft(2, '0')}-${day.day.toString().padLeft(2, '0')}';
