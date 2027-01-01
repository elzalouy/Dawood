import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { IsEmail, IsOptional, IsString } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../../common/current-user.decorator';
import { Roles } from '../../../common/roles.decorator';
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

  @Get()
  @Roles('MANAGEMENT', 'CLIENT', 'FINANCE_ACCOUNTANT')
  list(@CurrentUser() user: AuthUserDto) {
    return this.customers.listCustomers(user);
  }

  @Get(':id')
  @Roles('MANAGEMENT', 'CLIENT', 'FINANCE_ACCOUNTANT')
  get(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.customers.getCustomer(user, id);
  }

  @Patch(':id')
  @Roles('MANAGEMENT')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateCustomerDto) {
    return this.customers.updateCustomer(user, id, body);
  }
}
