import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { ProcurementService } from './procurement.service';

class CreatePurchaseDto {
  @IsString()
  totalAmount!: string;

  @IsOptional()
  @IsUUID()
  supplierId?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;
}

@Controller('procurement')
export class ProcurementController {
  constructor(private readonly procurement: ProcurementService) {}

  @Get()
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  list() {
    return this.procurement.list();
  }

  @Post()
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreatePurchaseDto) {
    return this.procurement.create(user, body);
  }

  @Post(':id/submit')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  submit(@Param('id') id: string) {
    return this.procurement.submit(id);
  }

  @Post(':id/approve')
  @Roles('MANAGEMENT', 'FINANCE_ACCOUNTANT')
  approve(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.approve(user, id);
  }

  @Post(':id/pay')
  @Roles('FINANCE_ACCOUNTANT')
  pay(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.pay(user, id);
  }

  @Post(':id/receive')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  receive(@Param('id') id: string) {
    return this.procurement.receive(id);
  }
}
