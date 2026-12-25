import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsEmail, IsString, MinLength } from 'class-validator';
import { CurrentUser } from '../../../common/current-user.decorator';
import { Public } from '../../../common/public.decorator';
import { Roles } from '../../../common/roles.decorator';
import { AuthUserDto, ROLES } from '@dawood/contracts';
import { AuthService } from '../application/auth.service';

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post('login')
  login(@Body() body: LoginDto) {
    return this.auth.login(body.email, body.password);
  }

  @Get('me')
  @Roles(...ROLES)
  me(@CurrentUser() user: AuthUserDto) {
    return user;
  }
}
