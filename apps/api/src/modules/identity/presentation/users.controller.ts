import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { AuthUserDto, Role, ROLES } from '@dawood/contracts';
import { CurrentUser } from '../../../common/current-user.decorator';
import { Roles } from '../../../common/roles.decorator';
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
  @Roles('SUPER_ADMIN')
  list(@CurrentUser() user: AuthUserDto) {
    return this.auth.listUsers(user);
  }

  @Post()
  @Roles('SUPER_ADMIN')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateUserDto) {
    return this.auth.createUser(user, body);
  }

  @Patch(':id')
  @Roles('SUPER_ADMIN')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateUserDto) {
    return this.auth.updateUser(user, id, body);
  }
}
