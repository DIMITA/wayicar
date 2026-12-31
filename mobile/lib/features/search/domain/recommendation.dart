import 'package:flutter/foundation.dart';

import 'search_criteria.dart';
import 'search_results.dart';

/// A vehicle proposed to the user, and why.
@immutable
class Recommendation {
  const Recommendation({required this.explanation, required this.vehicle});

  factory Recommendation.fromJson(Map<String, dynamic> json) => Recommendation(
        explanation: json['explanation'] as String? ?? '',
        vehicle: VehicleResult.fromJson(json['vehicle'] as Map<String, dynamic>),
      );

  final String explanation;
  final VehicleResult vehicle;
}

/// A sentence turned into criteria.
@immutable
class InterpretedSearch {
  const InterpretedSearch({required this.criteria, required this.ignored});

  factory InterpretedSearch.fromJson(Map<String, dynamic> json) => InterpretedSearch(
        criteria: SearchCriteria.fromJson(json['criteria'] as Map<String, dynamic>),
        ignored: ((json['ignored'] as List?) ?? const []).cast<String>(),
      );

  final SearchCriteria criteria;

  /// Words the API did not understand: shown, never silently dropped.
  final List<String> ignored;
}
