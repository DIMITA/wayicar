import { Controller, Global, MessageEvent, Module, Sse } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { map, Observable } from 'rxjs';
import { AuthUser, CurrentUser } from '../common/auth/auth-user';
import { RealtimeHub } from './realtime-hub';
import { UserPresence } from './user-presence.entity';

@Controller('me/live')
export class RealtimeController {
  constructor(private readonly hub: RealtimeHub) {}

  /** Server-Sent Events : l'application relit ce que l'évènement désigne. */
  @Sse()
  live(@CurrentUser() user: AuthUser): Observable<MessageEvent> {
    return this.hub.connect(user.id).pipe(map((data) => ({ data })));
  }
}

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([UserPresence])],
  controllers: [RealtimeController],
  providers: [RealtimeHub],
  exports: [RealtimeHub],
})
export class RealtimeModule {}
