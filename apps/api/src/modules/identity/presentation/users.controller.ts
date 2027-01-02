import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { AuthUserDto, Role, ROLES } from '@dawood/contracts';
import { CurrentUser } from '../../../common/current-user.decorator';
import { RequirePermissions } from '../../../common/permissions.decorator';
import { AuthService } from '../application/auth.service';

class CreateUserDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  fullName!: string;

  @IsIn(ROLES)
  role!: Role;

  @IsOptional()
  @IsUUID()
  clientId?: string;
}

class UpdateUserDto {
  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsIn(ROLES)
  role?: Role;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

@Controller('users')
export class UsersController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  @RequirePermissions('users.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.auth.listUsers(user);
  }

  @Post()
  @RequirePermissions('users.create')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateUserDto) {
    return this.auth.createUser(user, body);
  }

  @Patch(':id')
  @RequirePermissions('users.update')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateUserDto) {
    return this.auth.updateUser(user, id, body);
  }
}
