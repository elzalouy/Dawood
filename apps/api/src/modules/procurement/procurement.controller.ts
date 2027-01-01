import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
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

class ReceivePurchaseDto {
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

@Controller()
export class ProcurementController {
  constructor(private readonly procurement: ProcurementService) {}

  @Get('procurement')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  list() {
    return this.procurement.list();
  }

  @Post('procurement')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreatePurchaseDto) {
    return this.procurement.create(user, body);
  }

  @Patch('procurement/:id')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  updatePurchase(@Param('id') id: string, @Body() body: UpdatePurchaseDto) {
    return this.procurement.update(id, body);
  }

  @Post('procurement/:id/submit')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  submit(@Param('id') id: string) {
    return this.procurement.submit(id);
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
  receive(@Param('id') id: string, @Body() body: ReceivePurchaseDto) {
    const stock =
      body.sku && body.name && body.quantity && body.unit
        ? { sku: body.sku, name: body.name, quantity: body.quantity, unit: body.unit }
        : undefined;
    return this.procurement.receive(id, stock);
  }

  @Get('expenses')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  expenses() {
    return this.procurement.listExpenses();
  }

  @Post('expenses')
  @Roles('QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  createExpense(@CurrentUser() user: AuthUserDto, @Body() body: CreateExpenseDto) {
    return this.procurement.createExpense(user, body);
  }

  @Patch('expenses/:id')
  @Roles('QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  updateExpense(@Param('id') id: string, @Body() body: UpdateExpenseDto) {
    return this.procurement.updateExpense(id, body);
  }

  @Post('expenses/:id/submit')
  @Roles('QUALITY_PROCUREMENT_ENGINEER', 'FINANCE_ACCOUNTANT')
  submitExpense(@Param('id') id: string) {
    return this.procurement.submitExpense(id);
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
  stock() {
    return this.procurement.listStock();
  }

  @Post('stock')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  createStock(@Body() body: CreateStockDto) {
    return this.procurement.createStock(body);
  }

  @Patch('stock/:id')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  updateStock(@Param('id') id: string, @Body() body: UpdateStockDto) {
    return this.procurement.updateStock(id, body);
  }

  @Post('stock/:id/move')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  moveStock(@Param('id') id: string, @Body() body: MoveStockDto) {
    return this.procurement.moveStock(id, body.direction, body.quantity);
  }
}
