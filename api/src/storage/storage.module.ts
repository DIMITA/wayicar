import { Global, Module } from '@nestjs/common';
import { FileStorage, LocalFileStorage } from './file-storage';
import { LocalEncryptedFileStorage, PrivateFileStorage } from './private-file-storage';

@Global()
@Module({
  providers: [
    LocalFileStorage,
    { provide: FileStorage, useExisting: LocalFileStorage },
    { provide: PrivateFileStorage, useClass: LocalEncryptedFileStorage },
  ],
  exports: [FileStorage, LocalFileStorage, PrivateFileStorage],
})
export class StorageModule {}
