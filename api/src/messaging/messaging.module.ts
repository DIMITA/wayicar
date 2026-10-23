import { Global, Module } from '@nestjs/common';
import { ConsoleMessageSender, MessageSender } from './message-sender';
import { ConsolePushSender, PushSender } from './push-sender';

@Global()
@Module({
  providers: [
    { provide: MessageSender, useClass: ConsoleMessageSender },
    { provide: PushSender, useClass: ConsolePushSender },
  ],
  exports: [MessageSender, PushSender],
})
export class MessagingModule {}
