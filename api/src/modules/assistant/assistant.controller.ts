import { Body, Controller, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { AuthUser, CurrentUser, Roles } from '../../common/auth/auth-user';
import { Feature } from '../../settings/feature.guard';
import { UserRole } from '../users/entities/user.entity';
import { AssistantQuestionDto } from './assistant.dto';
import { AssistantService } from './assistant.service';

@Controller('me/assistant')
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Post('messages')
  @HttpCode(HttpStatus.OK)
  @Feature('features.assistant')
  ask(@CurrentUser() user: AuthUser, @Body() dto: AssistantQuestionDto) {
    return this.assistant.ask(user.id, dto);
  }
}

@Controller('admin/disputes')
@Roles(UserRole.Admin, UserRole.Support)
export class AdminAssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Post(':id/brief')
  @HttpCode(HttpStatus.OK)
  @Feature('features.assistant')
  brief(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.assistant.briefDispute(user, id);
  }
}
