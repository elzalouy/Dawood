import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { IsArray, IsOptional, IsString } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../../common/current-user.decorator';
import { Roles } from '../../../common/roles.decorator';
import { RolesService } from '../application/roles.service';

class UpdateRoleDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: string[];
}

@Controller('roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @Roles('SUPER_ADMIN', 'MANAGEMENT')
  list(@CurrentUser() user: AuthUserDto) {
    return this.roles.list(user);
  }

  @Patch(':code')
  @Roles('SUPER_ADMIN', 'MANAGEMENT')
  update(@CurrentUser() user: AuthUserDto, @Param('code') code: string, @Body() body: UpdateRoleDto) {
    return this.roles.update(user, code, body);
  }
}
