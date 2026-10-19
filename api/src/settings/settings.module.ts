import { Global, Module } from '@nestjs/common';
import { DefaultSettingsService, SettingsService } from './settings.service';

@Global()
@Module({
  providers: [{ provide: SettingsService, useClass: DefaultSettingsService }],
  exports: [SettingsService],
})
export class SettingsModule {}
