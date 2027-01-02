import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequirePermissions } from '../../common/permissions.decorator';
import { ContractsService } from './contracts.service';

class CreateContractDto {
  @IsUUID()
  quotationId!: string;
}

class PrepareContractDto {
  @IsString()
  scopeSummary!: string;

  @IsOptional()
  @IsString()
  paymentSchedule?: string;
}

class InitialPaymentDto {
  @IsString()
  amount!: string;

  @IsOptional()
  @IsUUID()
  installmentId?: string;
}

class CreateChangeOrderDto {
  @IsUUID()
  contractId!: string;

  @IsString()
  title!: string;

  @IsString()
  amountDelta!: string;

  @IsOptional()
  @IsBoolean()
  clientFacing?: boolean;
}

class UpdateContractDto {
  @IsOptional()
  @IsString()
  scopeSummary?: string;

  @IsOptional()
  @IsString()
  paymentSchedule?: string;
}

class UpdateChangeOrderDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  amountDelta?: string;
}

class ChangeOrderDecisionDto {
  @IsIn(['APPROVED', 'REJECTED'])
  decision!: 'APPROVED' | 'REJECTED';
}

@Controller()
export class ContractsController {
  constructor(private readonly contracts: ContractsService) {}

  @Get('contracts')
  @RequirePermissions('contracts.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.contracts.list(user);
  }

  @Post('contracts')
  @RequirePermissions('contracts.create')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateContractDto) {
    return this.contracts.create(user, body.quotationId);
  }

  @Get('contracts/:id')
  @RequirePermissions('contracts.read')
  get(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.contracts.get(user, id);
  }

  @Patch('contracts/:id')
  @RequirePermissions('contracts.update')
  updateContract(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateContractDto) {
    return this.contracts.update(user, id, body);
  }

  @Post('contracts/:id/prepare')
  @RequirePermissions('contracts.prepare')
  prepare(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: PrepareContractDto) {
    return this.contracts.prepare(user, id, body);
  }

  @Post('contracts/:id/submit')
  @RequirePermissions('contracts.submit')
  submit(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.contracts.submit(user, id);
  }

  @Post('contracts/:id/approve')
  @RequirePermissions('contracts.approve')
  approve(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.contracts.approve(user, id);
  }

  @Post('contracts/:id/sign')
  @RequirePermissions('contracts.sign')
  sign(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.contracts.sign(user, id);
  }

  @Post('contracts/:id/initial-payment')
  @RequirePermissions('contracts.record_payment')
  initialPayment(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: InitialPaymentDto) {
    return this.contracts.recordPayment(user, id, body);
  }

  @Post('contracts/:id/payments')
  @RequirePermissions('contracts.record_payment')
  recordPayment(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: InitialPaymentDto) {
    return this.contracts.recordPayment(user, id, body);
  }

  @Post('contracts/:id/payments/:paymentId/approve')
  @RequirePermissions('contracts.approve_payment')
  approvePayment(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Param('paymentId') paymentId: string,
  ) {
    return this.contracts.approvePayment(user, id, paymentId);
  }

  @Get('change-orders')
  @RequirePermissions('change_orders.read')
  changeOrders(@CurrentUser() user: AuthUserDto) {
    return this.contracts.listChangeOrders(user);
  }

  @Post('change-orders')
  @RequirePermissions('change_orders.create')
  createChangeOrder(@CurrentUser() user: AuthUserDto, @Body() body: CreateChangeOrderDto) {
    return this.contracts.createChangeOrder(user, body);
  }

  @Get('change-orders/:id')
  @RequirePermissions('change_orders.read')
  getChangeOrder(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.contracts.getChangeOrder(user, id);
  }

  @Patch('change-orders/:id')
  @RequirePermissions('change_orders.update')
  updateChangeOrder(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: UpdateChangeOrderDto,
  ) {
    return this.contracts.updateChangeOrder(user, id, body);
  }

  @Post('change-orders/:id/send')
  @RequirePermissions('change_orders.send')
  sendChangeOrder(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.contracts.sendChangeOrder(user, id);
  }

  @Post('change-orders/:id/approve')
  @RequirePermissions('change_orders.approve')
  approveChangeOrder(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.contracts.approveInternalChangeOrder(user, id);
  }

  @Post('change-orders/:id/client-response')
  @RequirePermissions('change_orders.client_respond')
  clientRespond(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: ChangeOrderDecisionDto,
  ) {
    return this.contracts.clientRespondChangeOrder(user, id, body.decision);
  }
}
