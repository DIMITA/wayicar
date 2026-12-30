import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConsoleMessageSender, MessageSender } from './message-sender';
import { PushSender } from './push-sender';
import { pushSenderFor } from './push-sender-factory';

@Global()
@Module({
  providers: [
    { provide: MessageSender, useClass: ConsoleMessageSender },
    { provide: PushSender, useFactory: pushSenderFor, inject: [ConfigService] },
  ],
  exports: [MessageSender, PushSender],
})
export class MessagingModule {}
