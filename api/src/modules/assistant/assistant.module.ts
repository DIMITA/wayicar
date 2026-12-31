import { Module } from '@nestjs/common';
import { DisputesModule } from '../disputes/disputes.module';
import { AdminAssistantController, AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';

/** Assistant conversationnel et aide aux litiges (MFC-15, D-107). */
@Module({
  imports: [DisputesModule],
  controllers: [AssistantController, AdminAssistantController],
  providers: [AssistantService],
})
export class AssistantModule {}
