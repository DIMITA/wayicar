import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'dio_client.dart';
import '../storage/secure_storage.dart';

final secureStorageProvider = Provider((ref) => SecureStorage());
final dioClientProvider = Provider((ref) => DioClient(ref.watch(secureStorageProvider)));
