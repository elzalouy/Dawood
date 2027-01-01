import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, IsString, IsUUID, ValidateNested } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { SalesService } from './sales.service';

class CreateQuotationDto {
  @IsUUID()
  designId!: string;

  @IsOptional()
  @IsString()
  sellTotal?: string;

  @IsOptional()
  @IsString()
  internalCost?: string;

  @IsOptional()
  @IsString()
  currency?: string;
}

class BoqItemDto {
  @IsString()
  description!: string;

  @IsString()
  quantity!: string;

  @IsString()
  unit!: string;

  @IsString()
  unitSell!: string;

  @IsString()
  unitCost!: string;
}

class UpdateQuotationDto {
  @IsOptional()
  @IsString()
  validityDate?: string;
}

class ClientQuotationDto {
  @IsIn(['ACCEPTED', 'REJECTED'])
  decision!: 'ACCEPTED' | 'REJECTED';
}

class PaymentTermDto {
  @IsString()
  label!: string;

  @IsString()
  percent!: string;

  @IsIn(['ON_SIGN', 'ON_HANDOVER', 'DAYS_AFTER_SIGN'])
  dueRule!: 'ON_SIGN' | 'ON_HANDOVER' | 'DAYS_AFTER_SIGN';

  @IsOptional()
  @IsInt()
  dueDays?: number;
}

class ReplacePaymentTermsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PaymentTermDto)
  terms!: PaymentTermDto[];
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

  @Get(':id')
  @Roles('MANAGEMENT', 'FINANCE_ACCOUNTANT', 'CLIENT')
  get(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.sales.get(user, id);
  }

  @Patch(':id')
  @Roles('MANAGEMENT')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateQuotationDto) {
    return this.sales.update(user, id, body);
  }

  @Post(':id/items')
  @Roles('MANAGEMENT')
  addItem(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: BoqItemDto) {
    return this.sales.addItem(user, id, body);
  }

  @Patch(':id/items/:itemId')
  @Roles('MANAGEMENT')
  updateItem(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() body: BoqItemDto,
  ) {
    return this.sales.updateItem(user, id, itemId, body);
  }

  @Delete(':id/items/:itemId')
  @Roles('MANAGEMENT')
  deleteItem(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Param('itemId') itemId: string) {
    return this.sales.deleteItem(user, id, itemId);
  }

  @Post(':id/payment-terms')
  @Roles('MANAGEMENT')
  replacePaymentTerms(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: ReplacePaymentTermsDto,
  ) {
    return this.sales.replacePaymentTerms(user, id, body.terms);
  }

  @Post(':id/send')
  @Roles('MANAGEMENT')
  send(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.sales.send(user, id);
  }

  @Post(':id/client-response')
  @Roles('CLIENT')
  respond(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: ClientQuotationDto) {
    return this.sales.clientRespond(user, id, body.decision);
  }
}
