import { Controller, Get, Param, Post } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequirePermissions } from '../../common/permissions.decorator';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  @RequirePermissions('notifications.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.notifications.list(user);
  }

  @Post(':id/read')
  @RequirePermissions('notifications.read')
  markRead(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.notifications.markRead(user, id);
  }
}
