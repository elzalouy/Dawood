import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequireAnyPermissions, RequirePermissions } from '../../common/permissions.decorator';
import { PropertiesService } from './properties.service';

class CreatePropertyDto {
  @IsUUID()
  customerId!: string;

  @IsString()
  name!: string;

  @IsString()
  address!: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  unitLabel?: string;
}

class UpdatePropertyDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsOptional()
  @IsString()
  city?: string;

  @IsOptional()
  @IsString()
  unitLabel?: string;
}

@Controller('properties')
export class PropertiesController {
  constructor(private readonly properties: PropertiesService) {}

  @Get('lookup')
  @RequireAnyPermissions('properties.lookup', 'properties.read')
  lookup(@CurrentUser() user: AuthUserDto) {
    return this.properties.lookup(user);
  }

  @Get()
  @RequirePermissions('properties.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.properties.list(user);
  }

  @Get(':id')
  @RequirePermissions('properties.read')
  get(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.properties.get(user, id);
  }

  @Post()
  @RequirePermissions('properties.create')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreatePropertyDto) {
    return this.properties.create(user, body);
  }

  @Patch(':id')
  @RequirePermissions('properties.update')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdatePropertyDto) {
    return this.properties.update(user, id, body);
  }
}
