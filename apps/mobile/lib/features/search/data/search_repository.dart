import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../../core/network/dio_client.dart';
import '../../../core/network/providers.dart';
import '../domain/search_filters.dart';
import '../domain/search_result.dart';

class SearchRepository {
  final DioClient _dio;

  SearchRepository(this._dio);

  Future<SearchResponse> search(SearchFilters filters) async {
    final res = await _dio.raw.get<Map<String, dynamic>>(
      '/vehicles/search',
      queryParameters: filters.toQueryParams(),
    );
    return SearchResponse.fromJson(res.data!);
  }
}

final searchRepositoryProvider = Provider<SearchRepository>(
  (ref) => SearchRepository(ref.watch(dioClientProvider)),
);
