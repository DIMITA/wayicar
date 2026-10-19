import { Global, Module } from '@nestjs/common';
import { FileStorage, LocalFileStorage } from './file-storage';

@Global()
@Module({
  providers: [LocalFileStorage, { provide: FileStorage, useExisting: LocalFileStorage }],
  exports: [FileStorage, LocalFileStorage],
})
export class StorageModule {}
