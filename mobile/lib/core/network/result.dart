import 'package:dio/dio.dart';

import 'app_failure.dart';

sealed class Result<T> {
  const Result();
}

final class Success<T> extends Result<T> {
  const Success(this.value);

  final T value;
}

final class Failure<T> extends Result<T> {
  const Failure(this.failure);

  final AppFailure failure;
}

/// Runs an API call and turns transport/HTTP errors into a [Failure].
/// Parsing errors are not swallowed: they are bugs.
Future<Result<T>> guardApi<T>(Future<T> Function() call) async {
  try {
    return Success(await call());
  } on DioException catch (error) {
    return Failure(AppFailure.fromDioException(error));
  }
}
