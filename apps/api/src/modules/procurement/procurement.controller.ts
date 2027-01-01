import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { ProcurementService } from './procurement.service';

class PurchaseLineDto {
  @IsString()
  sku!: string;

  @IsString()
  name!: string;

  @IsString()
  unit!: string;

  @IsString()
  quantity!: string;

  @IsString()
  unitPrice!: string;
}

class CreatePurchaseDto {
  @IsOptional()
  @IsString()
  totalAmount?: string;

  @IsOptional()
  @IsUUID()
  supplierId?: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseLineDto)
  lines?: PurchaseLineDto[];
}

class ReceiveLineDto {
  @IsUUID()
  purchaseLineId!: string;

  @IsString()
  quantity!: string;
}

class ReceivePurchaseDto {
  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ReceiveLineDto)
  lines?: ReceiveLineDto[];

  @IsOptional()
  @IsString()
  sku?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  quantity?: string;

  @IsOptional()
  @IsString()
  unit?: string;
}

class InspectLineDto {
  @IsUUID()
  receiptLineId!: string;

  @IsString()
  acceptedQty!: string;

  @IsString()
  rejectedQty!: string;
}

class InspectReceiptDto {
  @IsOptional()
  @IsString()
  notes?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InspectLineDto)
  lines!: InspectLineDto[];
}

class AmendmentLineDto {
  @IsUUID()
  purchaseLineId!: string;

  @IsString()
  extraQuantity!: string;
}

class CreateAmendmentDto {
  @IsString()
  reason!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AmendmentLineDto)
  lines!: AmendmentLineDto[];
}

class CreateExpenseDto {
  @IsString()
  amount!: string;

  @IsString()
  description!: string;

  @IsOptional()
  @IsUUID()
  projectId?: string;
}

class CreateStockDto {
  @IsString()
  sku!: string;

  @IsString()
  name!: string;

  @IsString()
  quantity!: string;

  @IsString()
  unit!: string;
}

class UpdatePurchaseDto {
  @IsOptional()
  @IsString()
  totalAmount?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PurchaseLineDto)
  lines?: PurchaseLineDto[];
}

class UpdateExpenseDto {
  @IsOptional()
  @IsString()
  amount?: string;

  @IsOptional()
  @IsString()
  description?: string;
}

class UpdateStockDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  unit?: string;
}

class MoveStockDto {
  @IsIn(['IN', 'OUT'])
  direction!: 'IN' | 'OUT';

  @IsString()
  quantity!: string;
}

class UsageDto {
  @IsUUID()
  projectId!: string;

  @IsUUID()
  stockItemId!: string;

  @IsString()
  quantity!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

class SubstitutionDto {
  @IsUUID()
  projectId!: string;

  @IsUUID()
  fromStockItemId!: string;

  @IsUUID()
  toStockItemId!: string;

  @IsString()
  quantity!: string;

  @IsString()
  reason!: string;
}

class SubstitutionDecisionDto {
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';
}

@Controller()
export class ProcurementController {
  constructor(private readonly procurement: ProcurementService) {}

  @Get('procurement')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  list(@CurrentUser() user: AuthUserDto) {
    return this.procurement.list(user);
  }

  @Post('procurement')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreatePurchaseDto) {
    return this.procurement.create(user, body);
  }

  @Patch('procurement/:id')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  updatePurchase(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdatePurchaseDto) {
    return this.procurement.update(user, id, body);
  }

  @Post('procurement/:id/submit')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  submit(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.submit(user, id);
  }

  @Post('procurement/:id/approve')
  @Roles('MANAGEMENT', 'FINANCE_ACCOUNTANT')
  approve(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.approve(user, id);
  }

  @Post('procurement/:id/pay')
  @Roles('FINANCE_ACCOUNTANT')
  pay(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.pay(user, id);
  }

  @Post('procurement/:id/receive')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  receive(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: ReceivePurchaseDto) {
    return this.procurement.receive(user, id, body);
  }

  @Post('procurement/:id/amendments')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  createAmendment(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: CreateAmendmentDto,
  ) {
    return this.procurement.createAmendment(user, id, body);
  }

  @Post('amendments/:id/approve')
  @Roles('MANAGEMENT')
  approveAmendment(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.approveAmendment(user, id);
  }

  @Get('receipts')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  receipts(@CurrentUser() user: AuthUserDto) {
    return this.procurement.listReceipts(user);
  }

  @Post('receipts/:id/inspect')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  inspect(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: InspectReceiptDto,
  ) {
    return this.procurement.inspectReceipt(user, id, body);
  }

  @Get('expenses')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  expenses(@CurrentUser() user: AuthUserDto) {
    return this.procurement.listExpenses(user);
  }

  @Post('expenses')
  @Roles('QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  createExpense(@CurrentUser() user: AuthUserDto, @Body() body: CreateExpenseDto) {
    return this.procurement.createExpense(user, body);
  }

  @Patch('expenses/:id')
  @Roles('QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  updateExpense(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateExpenseDto) {
    return this.procurement.updateExpense(user, id, body);
  }

  @Post('expenses/:id/submit')
  @Roles('QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  submitExpense(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.submitExpense(user, id);
  }

  @Post('expenses/:id/approve')
  @Roles('MANAGEMENT', 'FINANCE_ACCOUNTANT')
  approveExpense(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.approveExpense(user, id);
  }

  @Post('expenses/:id/pay')
  @Roles('FINANCE_ACCOUNTANT')
  payExpense(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.payExpense(user, id);
  }

  @Get('stock')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  stock(@CurrentUser() user: AuthUserDto) {
    return this.procurement.listStock(user);
  }

  @Post('stock')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  createStock(@CurrentUser() user: AuthUserDto, @Body() body: CreateStockDto) {
    return this.procurement.createStock(user, body);
  }

  @Patch('stock/:id')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  updateStock(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateStockDto) {
    return this.procurement.updateStock(user, id, body);
  }

  @Post('stock/:id/move')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  moveStock(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: MoveStockDto) {
    return this.procurement.moveStock(user, id, body.direction, body.quantity);
  }

  @Get('material-usage')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  usage(@CurrentUser() user: AuthUserDto) {
    return this.procurement.listUsage(user);
  }

  @Post('material-usage')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  recordUsage(@CurrentUser() user: AuthUserDto, @Body() body: UsageDto) {
    return this.procurement.recordUsage(user, body);
  }

  @Get('substitutions')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  substitutions(@CurrentUser() user: AuthUserDto) {
    return this.procurement.listSubstitutions(user);
  }

  @Post('substitutions')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  requestSubstitution(@CurrentUser() user: AuthUserDto, @Body() body: SubstitutionDto) {
    return this.procurement.requestSubstitution(user, body);
  }

  @Post('substitutions/:id/decision')
  @Roles('MANAGEMENT')
  decideSubstitution(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: SubstitutionDecisionDto,
  ) {
    return this.procurement.decideSubstitution(user, id, body.decision);
  }
}
