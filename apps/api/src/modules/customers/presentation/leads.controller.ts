import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsEmail, IsIn, IsOptional, IsString } from 'class-validator';
import { AuthUserDto, LEAD_STATUSES, LeadStatus } from '@dawood/contracts';
import { CurrentUser } from '../../../common/current-user.decorator';
import { RequirePermissions } from '../../../common/permissions.decorator';
import { CustomersService } from '../application/customers.service';

class CreateLeadDto {
  @IsString()
  fullName!: string;

  @IsString()
  phone!: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  source?: string;

  @IsOptional()
  @IsString()
  siteAddress?: string;
}

class UpdateLeadDto {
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
  source?: string;

  @IsOptional()
  @IsString()
  siteAddress?: string;
}

class LeadStatusDto {
  @IsIn(LEAD_STATUSES)
  status!: LeadStatus;

  @IsOptional()
  @IsString()
  reason?: string;
}

@Controller('leads')
export class LeadsController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  @RequirePermissions('leads.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.customers.listLeads(user);
  }

  @Post()
  @RequirePermissions('leads.create')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateLeadDto) {
    return this.customers.createLead(user, body);
  }

  @Get(':id')
  @RequirePermissions('leads.read')
  get(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.customers.getLead(user, id);
  }

  @Patch(':id')
  @RequirePermissions('leads.update')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateLeadDto) {
    return this.customers.updateLead(user, id, body);
  }

  @Patch(':id/status')
  @RequirePermissions('leads.change_status')
  status(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: LeadStatusDto) {
    return this.customers.changeLeadStatus(user, id, body.status, body.reason);
  }

  @Post(':id/convert')
  @RequirePermissions('leads.convert')
  convert(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.customers.convertLead(user, id);
  }
}
