import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AiDesk } from './ai-desk';
import { AiUsage } from './ai-usage.entity';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([AiUsage])],
  providers: [AiDesk],
  exports: [AiDesk],
})
export class AiDeskModule {}
