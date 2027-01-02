import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsArray, IsIn, IsInt, IsOptional, IsString, IsUUID, ValidateNested } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequirePermissions } from '../../common/permissions.decorator';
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
  @RequirePermissions('quotations.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.sales.list(user);
  }

  @Post()
  @RequirePermissions('quotations.create')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateQuotationDto) {
    return this.sales.create(user, body);
  }

  @Get(':id')
  @RequirePermissions('quotations.read')
  get(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.sales.get(user, id);
  }

  @Patch(':id')
  @RequirePermissions('quotations.update')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateQuotationDto) {
    return this.sales.update(user, id, body);
  }

  @Post(':id/items')
  @RequirePermissions('quotations.update')
  addItem(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: BoqItemDto) {
    return this.sales.addItem(user, id, body);
  }

  @Patch(':id/items/:itemId')
  @RequirePermissions('quotations.update')
  updateItem(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() body: BoqItemDto,
  ) {
    return this.sales.updateItem(user, id, itemId, body);
  }

  @Delete(':id/items/:itemId')
  @RequirePermissions('quotations.update')
  deleteItem(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Param('itemId') itemId: string) {
    return this.sales.deleteItem(user, id, itemId);
  }

  @Post(':id/payment-terms')
  @RequirePermissions('quotations.update')
  replacePaymentTerms(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: ReplacePaymentTermsDto,
  ) {
    return this.sales.replacePaymentTerms(user, id, body.terms);
  }

  @Post(':id/send')
  @RequirePermissions('quotations.send')
  send(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.sales.send(user, id);
  }

  @Post(':id/client-response')
  @RequirePermissions('quotations.client_respond')
  respond(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: ClientQuotationDto) {
    return this.sales.clientRespond(user, id, body.decision);
  }
}
