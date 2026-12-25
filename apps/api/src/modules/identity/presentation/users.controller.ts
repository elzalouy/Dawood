import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsEmail, IsIn, IsOptional, IsString, IsUUID, MinLength } from 'class-validator';
import { Role, ROLES } from '@dawood/contracts';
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

@Controller('users')
export class UsersController {
  constructor(private readonly auth: AuthService) {}

  @Get()
  @Roles('SUPER_ADMIN')
  list() {
    return this.auth.listUsers();
  }

  @Post()
  @Roles('SUPER_ADMIN')
  create(@Body() body: CreateUserDto) {
    return this.auth.createUser(body);
  }
}
