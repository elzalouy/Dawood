import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { SalesService } from './sales.service';

class CreateQuotationDto {
  @IsUUID()
  designId!: string;

  @IsString()
  sellTotal!: string;

  @IsString()
  internalCost!: string;

  @IsOptional()
  @IsString()
  currency?: string;
}

class ClientQuotationDto {
  @IsIn(['ACCEPTED', 'REJECTED'])
  decision!: 'ACCEPTED' | 'REJECTED';
}

@Controller('quotations')
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Get()
  @Roles('MANAGEMENT', 'FINANCE_ACCOUNTANT', 'CLIENT')
  list(@CurrentUser() user: AuthUserDto) {
    return this.sales.list(user);
  }

  @Post()
  @Roles('MANAGEMENT')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateQuotationDto) {
    return this.sales.create(user, body);
  }

  @Post(':id/send')
  @Roles('MANAGEMENT')
  send(@Param('id') id: string) {
    return this.sales.send(id);
  }

  @Post(':id/client-response')
  @Roles('CLIENT')
  respond(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: ClientQuotationDto) {
    return this.sales.clientRespond(user, id, body.decision);
  }
}
