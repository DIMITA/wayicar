import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/config/public_config.dart';
import '../../core/network/api_client.dart';
import '../../core/network/result.dart';

@immutable
class AssistantReply {
  const AssistantReply(this.answer, this.conversationId);

  final String answer;

  /// Sent back with the next question to carry on.
  final String conversationId;
}

/// docs/api/MFC-15.md « Assistant ».
class AssistantRepository {
  const AssistantRepository(this._dio);

  /// A language model takes longer than the other requests.
  static const _patience = Duration(seconds: 60);

  final Dio _dio;

  Future<Result<AssistantReply>> ask(String question, {String? conversationId}) => guardApi(() async {
        final response = await _dio.post<Map<String, dynamic>>(
          '/me/assistant/messages',
          data: {'question': question, 'conversationId': ?conversationId},
          options: Options(receiveTimeout: _patience),
        );
        final json = response.data!;
        return AssistantReply(json['answer'] as String, json['conversationId'] as String);
      });
}

final assistantRepositoryProvider =
    Provider<AssistantRepository>((ref) => AssistantRepository(ref.watch(dioProvider)));

/// Hidden until the API says it is there: no model server, no button.
final hasAssistantProvider =
    Provider<bool>((ref) => ref.watch(publicConfigProvider).isOpen('assistant', byDefault: false));
