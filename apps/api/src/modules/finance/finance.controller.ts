import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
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
  @Roles('FINANCE_ACCOUNTANT', 'MANAGEMENT', 'CLIENT')
  list(@CurrentUser() user: AuthUserDto) {
    return this.finance.list(user);
  }

  @Post()
  @Roles('FINANCE_ACCOUNTANT')
  post(@CurrentUser() user: AuthUserDto, @Body() body: PostTxnDto) {
    return this.finance.post(user, body);
  }

  @Post(':id/submit')
  @Roles('FINANCE_ACCOUNTANT')
  submit(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.finance.submit(user, id);
  }

  @Post(':id/approve')
  @Roles('MANAGEMENT')
  approve(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.finance.approve(user, id);
  }

  @Post(':id/reverse')
  @Roles('FINANCE_ACCOUNTANT')
  reverse(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.finance.reverse(user, id);
  }

  @Patch(':id')
  @Roles('FINANCE_ACCOUNTANT', 'MANAGEMENT', 'SUPER_ADMIN')
  editPosted() {
    return this.finance.editPosted();
  }
}
