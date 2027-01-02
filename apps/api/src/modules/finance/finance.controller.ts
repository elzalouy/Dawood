import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequirePermissions } from '../../common/permissions.decorator';
import { FinanceService } from './finance.service';

class PostTxnDto {
  @IsString()
  kind!: string;

  @IsString()
  amount!: string;

  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsOptional()
  @IsUUID()
  contractId?: string;

  @IsOptional()
  @IsUUID()
  workerId?: string;

  @IsOptional()
  @IsString()
  memo?: string;
}

@Controller('finance/transactions')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get()
  @RequirePermissions('finance.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.finance.list(user);
  }

  @Post()
  @RequirePermissions('finance.create')
  post(@CurrentUser() user: AuthUserDto, @Body() body: PostTxnDto) {
    return this.finance.post(user, body);
  }

  @Post(':id/submit')
  @RequirePermissions('finance.submit')
  submit(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.finance.submit(user, id);
  }

  @Post(':id/approve')
  @RequirePermissions('finance.approve')
  approve(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.finance.approve(user, id);
  }

  @Post(':id/reverse')
  @RequirePermissions('finance.reverse')
  reverse(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.finance.reverse(user, id);
  }

  @Patch(':id')
  @RequirePermissions('finance.update')
  editPosted() {
    return this.finance.editPosted();
  }
}
