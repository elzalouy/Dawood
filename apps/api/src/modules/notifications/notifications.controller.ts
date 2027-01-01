import { Controller, Get, Param, Post } from '@nestjs/common';
import { AuthUserDto, ROLES } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @Roles(...ROLES)
  list(@CurrentUser() user: AuthUserDto) {
    return this.notifications.list(user);
  }

  @Post(':id/read')
  @Roles(...ROLES)
  markRead(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.notifications.markRead(user, id);
  }
}
