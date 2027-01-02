import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { IsEmail, IsOptional, IsString } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../../common/current-user.decorator';
import { RequireAnyPermissions, RequirePermissions } from '../../../common/permissions.decorator';
import { CustomersService } from '../application/customers.service';

class UpdateCustomerDto {
  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get('lookup')
  @RequireAnyPermissions('customers.lookup', 'customers.read')
  lookup(@CurrentUser() user: AuthUserDto) {
    return this.customers.lookupCustomers(user);
  }

  @Get()
  @RequirePermissions('customers.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.customers.listCustomers(user);
  }

  @Get(':id')
  @RequirePermissions('customers.read')
  get(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.customers.getCustomer(user, id);
  }

  @Patch(':id')
  @RequirePermissions('customers.update')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateCustomerDto) {
    return this.customers.updateCustomer(user, id, body);
  }
}
