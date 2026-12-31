import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminSettingsController, PublicConfigController } from './admin-settings.controller';
import { AdministrableSettingsService } from './administrable-settings.service';
import { ScheduledSetting } from './entities/scheduled-setting.entity';
import { SettingChange } from './entities/setting-change.entity';
import { SettingsService } from './settings.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([SettingChange, ScheduledSetting])],
  controllers: [AdminSettingsController, PublicConfigController],
  providers: [
    AdministrableSettingsService,
    { provide: SettingsService, useExisting: AdministrableSettingsService },
  ],
  exports: [SettingsService],
})
export class SettingsModule {}
