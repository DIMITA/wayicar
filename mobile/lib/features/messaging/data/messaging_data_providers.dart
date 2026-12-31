import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/network/api_client.dart';
import '../../../shared/data/offline_copy_store.dart';
import '../../../shared/media/image_upload_processor.dart';
import '../../../shared/media/photo_capture.dart';
import '../domain/messaging_repository.dart';
import 'api_messaging_repository.dart';

final messagingRepositoryProvider = Provider<MessagingRepository>(
  (ref) => ApiMessagingRepository(dio: ref.watch(dioProvider)),
);

/// Hive box of the conversations read offline and of the messages waiting for
/// the network.
const messagingBoxName = 'messaging';

/// Overridden in `main` once the Hive box is open.
final messagingLocalStoreProvider = Provider<OfflineCopyStore>(
  (ref) => throw UnimplementedError('messagingLocalStoreProvider must be overridden'),
);

final chatPhotoProcessorProvider = Provider<ImageUploadProcessor>(
  (ref) => const CompressingImageProcessor(maxBytes: 1024 * 1024, maxDimension: 1600),
);

final chatPhotoCaptureProvider = Provider<PhotoCapture>(
  (ref) => ImagePickerPhotoCapture(folder: 'message_drafts', prefix: 'message'),
);

/// How often an open conversation asks for new messages. Null: never (tests).
final chatPollIntervalProvider = Provider<Duration?>((ref) => const Duration(seconds: 8));

/// Opens the phone or WhatsApp; false when the device has neither.
final externalLauncherProvider = Provider<Future<bool> Function(Uri uri)>(
  (ref) => (uri) => launchUrl(uri, mode: LaunchMode.externalApplication),
);
