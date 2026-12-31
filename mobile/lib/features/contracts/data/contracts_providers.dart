import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../shared/data/file_download.dart';
import '../../../shared/data/offline_copy_store.dart';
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
final contractsLocalStoreProvider = Provider<OfflineCopyStore>(
  (ref) => throw UnimplementedError('contractsLocalStoreProvider must be overridden'),
);

/// Writes a downloaded PDF where the user can find it again.
final contractPdfSaverProvider = Provider<FileSaver>(
  (ref) => (pdf) => saveToDocuments(
        DownloadedFile(bytes: pdf.bytes, filename: safePdfFilename(pdf.filename, fallback: 'contrat')),
      ),
);
