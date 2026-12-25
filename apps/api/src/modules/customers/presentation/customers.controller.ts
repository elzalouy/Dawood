import { Controller, Get, Param } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../../common/current-user.decorator';
import { Roles } from '../../../common/roles.decorator';
import { CustomersService } from '../application/customers.service';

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
}
