import 'dart:io';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

import '../../../core/network/api_client.dart';
import '../../payments/data/payments_local_store.dart';
import '../domain/contract_models.dart';
import '../domain/contract_rules.dart';
import '../domain/contracts_repository.dart';
import 'api_contracts_repository.dart';

final contractsRepositoryProvider = Provider<ContractsRepository>(
  (ref) => ApiContractsRepository(dio: ref.watch(dioProvider)),
);

/// Hive box of the offline copies of the contracts: same format as the
/// payment copies (JSON of the API + time fetched, keyed by user).
const contractsBoxName = 'contracts';

/// Overridden in `main` once the Hive box is open.
final contractsLocalStoreProvider = Provider<PaymentsLocalStore>(
  (ref) => throw UnimplementedError('contractsLocalStoreProvider must be overridden'),
);

/// Writes a downloaded PDF where the user can find it again, and returns
/// its path.
typedef ContractPdfSaver = Future<String> Function(ContractPdf pdf);

/// The app's documents folder: visible in the « Fichiers » app on iOS
/// (`UIFileSharingEnabled`), private to the app on Android. No native
/// plugin beyond `path_provider` (Xcode 15.2).
Future<String> saveToDocuments(ContractPdf pdf) async {
  final folder = await getApplicationDocumentsDirectory();
  final file = File('${folder.path}/${safePdfFilename(pdf.filename, fallback: 'contrat')}');
  await file.writeAsBytes(pdf.bytes, flush: true);
  return file.path;
}

final contractPdfSaverProvider = Provider<ContractPdfSaver>((ref) => saveToDocuments);
