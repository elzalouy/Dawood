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
import { RequireAnyPermissions, RequirePermissions } from '../../common/permissions.decorator';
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

  @Get('suppliers/lookup')
  @RequireAnyPermissions('suppliers.lookup', 'procurement.read')
  lookupSuppliers(@CurrentUser() user: AuthUserDto) {
    return this.procurement.lookupSuppliers(user);
  }

  @Get('procurement')
  @RequirePermissions('procurement.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.procurement.list(user);
  }

  @Post('procurement')
  @RequirePermissions('procurement.create')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreatePurchaseDto) {
    return this.procurement.create(user, body);
  }

  @Patch('procurement/:id')
  @RequirePermissions('procurement.update')
  updatePurchase(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdatePurchaseDto) {
    return this.procurement.update(user, id, body);
  }

  @Post('procurement/:id/submit')
  @RequirePermissions('procurement.submit')
  submit(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.submit(user, id);
  }

  @Post('procurement/:id/approve')
  @RequirePermissions('procurement.approve')
  approve(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.approve(user, id);
  }

  @Post('procurement/:id/pay')
  @RequirePermissions('procurement.pay')
  pay(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.pay(user, id);
  }

  @Post('procurement/:id/receive')
  @RequirePermissions('procurement.receive')
  receive(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: ReceivePurchaseDto) {
    return this.procurement.receive(user, id, body);
  }

  @Post('procurement/:id/amendments')
  @RequirePermissions('procurement.amend')
  createAmendment(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: CreateAmendmentDto,
  ) {
    return this.procurement.createAmendment(user, id, body);
  }

  @Post('amendments/:id/approve')
  @RequirePermissions('procurement.approve_amendment')
  approveAmendment(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.approveAmendment(user, id);
  }

  @Get('receipts')
  @RequirePermissions('receipts.read')
  receipts(@CurrentUser() user: AuthUserDto) {
    return this.procurement.listReceipts(user);
  }

  @Post('receipts/:id/inspect')
  @RequirePermissions('receipts.inspect')
  inspect(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: InspectReceiptDto,
  ) {
    return this.procurement.inspectReceipt(user, id, body);
  }

  @Get('expenses')
  @RequirePermissions('expenses.read')
  expenses(@CurrentUser() user: AuthUserDto) {
    return this.procurement.listExpenses(user);
  }

  @Post('expenses')
  @RequirePermissions('expenses.create')
  createExpense(@CurrentUser() user: AuthUserDto, @Body() body: CreateExpenseDto) {
    return this.procurement.createExpense(user, body);
  }

  @Patch('expenses/:id')
  @RequirePermissions('expenses.update')
  updateExpense(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateExpenseDto) {
    return this.procurement.updateExpense(user, id, body);
  }

  @Post('expenses/:id/submit')
  @RequirePermissions('expenses.submit')
  submitExpense(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.submitExpense(user, id);
  }

  @Post('expenses/:id/approve')
  @RequirePermissions('expenses.approve')
  approveExpense(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.approveExpense(user, id);
  }

  @Post('expenses/:id/pay')
  @RequirePermissions('expenses.pay')
  payExpense(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.procurement.payExpense(user, id);
  }

  @Get('stock')
  @RequirePermissions('stock.read')
  stock(@CurrentUser() user: AuthUserDto) {
    return this.procurement.listStock(user);
  }

  @Post('stock')
  @RequirePermissions('stock.create')
  createStock(@CurrentUser() user: AuthUserDto, @Body() body: CreateStockDto) {
    return this.procurement.createStock(user, body);
  }

  @Patch('stock/:id')
  @RequirePermissions('stock.update')
  updateStock(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateStockDto) {
    return this.procurement.updateStock(user, id, body);
  }

  @Post('stock/:id/move')
  @RequirePermissions('stock.move')
  moveStock(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: MoveStockDto) {
    return this.procurement.moveStock(user, id, body.direction, body.quantity);
  }

  @Get('material-usage')
  @RequirePermissions('material_usage.read')
  usage(@CurrentUser() user: AuthUserDto) {
    return this.procurement.listUsage(user);
  }

  @Post('material-usage')
  @RequirePermissions('material_usage.create')
  recordUsage(@CurrentUser() user: AuthUserDto, @Body() body: UsageDto) {
    return this.procurement.recordUsage(user, body);
  }

  @Get('substitutions')
  @RequirePermissions('substitutions.read')
  substitutions(@CurrentUser() user: AuthUserDto) {
    return this.procurement.listSubstitutions(user);
  }

  @Post('substitutions')
  @RequirePermissions('substitutions.create')
  requestSubstitution(@CurrentUser() user: AuthUserDto, @Body() body: SubstitutionDto) {
    return this.procurement.requestSubstitution(user, body);
  }

  @Post('substitutions/:id/decision')
  @RequirePermissions('substitutions.decide')
  decideSubstitution(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: SubstitutionDecisionDto,
  ) {
    return this.procurement.decideSubstitution(user, id, body.decision);
  }
}
