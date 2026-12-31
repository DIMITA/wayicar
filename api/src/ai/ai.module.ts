import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiGateway, DisabledAiGateway } from './ai-gateway';
import { DifyGateway } from './dify-gateway';

@Global()
@Module({
  providers: [
    {
      provide: AiGateway,
      inject: [ConfigService],
      useFactory: (config: ConfigService): AiGateway => {
        const baseUrl = config.get<string>('DIFY_BASE_URL');
        if (!baseUrl) return new DisabledAiGateway();
        return new DifyGateway({
          baseUrl: baseUrl.replace(/\/+$/, ''),
          chatKey: config.getOrThrow('DIFY_CHAT_KEY'),
          workflowKey: config.getOrThrow('DIFY_WORKFLOW_KEY'),
        });
      },
    },
  ],
  exports: [AiGateway],
})
export class AiModule {}
