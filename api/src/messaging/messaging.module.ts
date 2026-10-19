import { Global, Module } from '@nestjs/common';
import { ConsoleMessageSender, MessageSender } from './message-sender';

@Global()
@Module({
  providers: [{ provide: MessageSender, useClass: ConsoleMessageSender }],
  exports: [MessageSender],
})
export class MessagingModule {}
