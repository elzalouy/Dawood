import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsEmail, IsString, IsUUID, MinLength } from 'class-validator';
import { CurrentUser } from '../../../common/current-user.decorator';
import { Public } from '../../../common/public.decorator';
import { Authenticated } from '../../../common/authenticated.decorator';
import { AuthUserDto } from '@dawood/contracts';
import { AuthService } from '../application/auth.service';

class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;
}

class SwitchCompanyDto {
  @IsUUID()
  companyId!: string;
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
  @Authenticated()
  me(@CurrentUser() user: AuthUserDto) {
    return { ...user, activeCompanyId: user.companyId };
  }

  @Post('switch-company')
  @Authenticated()
  switchCompany(@CurrentUser() user: AuthUserDto, @Body() body: SwitchCompanyDto) {
    return this.auth.switchCompany(user, body.companyId);
  }
}
