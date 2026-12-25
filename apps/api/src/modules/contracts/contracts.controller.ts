import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { ContractsService } from './contracts.service';

class CreateContractDto {
  @IsUUID()
  quotationId!: string;
}

@Controller()
export class ContractsController {
  constructor(private readonly contracts: ContractsService) {}

  @Get('contracts')
  @Roles('MANAGEMENT', 'FINANCE_ACCOUNTANT', 'CLIENT')
  list(@CurrentUser() user: AuthUserDto) {
    return this.contracts.list(user);
  }

  @Post('contracts')
  @Roles('MANAGEMENT')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateContractDto) {
    return this.contracts.create(user, body.quotationId);
  }

  @Get('change-orders')
  @Roles('MANAGEMENT', 'FINANCE_ACCOUNTANT', 'CLIENT')
  changeOrders(@CurrentUser() user: AuthUserDto) {
    return this.contracts.listChangeOrders(user);
  }
}
