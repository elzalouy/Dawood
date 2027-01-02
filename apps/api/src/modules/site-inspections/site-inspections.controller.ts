import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequirePermissions } from '../../common/permissions.decorator';
import { SiteInspectionsService } from './site-inspections.service';

class CreateInspectionDto {
  @IsUUID()
  propertyId!: string;

  @IsOptional()
  @IsString()
  scheduledAt?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

class CompleteInspectionDto {
  @IsOptional()
  @IsString()
  measurements?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

class CancelInspectionDto {
  @IsString()
  reason!: string;
}

@Controller('site-inspections')
export class SiteInspectionsController {
  constructor(private readonly inspections: SiteInspectionsService) {}

  @Get()
  @RequirePermissions('inspections.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.inspections.list(user);
  }

  @Post()
  @RequirePermissions('inspections.create')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateInspectionDto) {
    return this.inspections.create(user, body);
  }

  @Patch(':id')
  @RequirePermissions('inspections.update')
  update(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: CompleteInspectionDto,
  ) {
    return this.inspections.update(user, id, body);
  }

  @Post(':id/complete')
  @RequirePermissions('inspections.complete')
  complete(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: CompleteInspectionDto,
  ) {
    return this.inspections.complete(user, id, body);
  }

  @Post(':id/cancel')
  @RequirePermissions('inspections.cancel')
  cancel(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: CancelInspectionDto,
  ) {
    return this.inspections.cancel(user, id, body.reason);
  }
}
