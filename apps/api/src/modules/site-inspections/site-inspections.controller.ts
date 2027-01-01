import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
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
  @Roles('MANAGEMENT', 'INTERIOR_DESIGN_ENGINEER', 'QUALITY_PROCUREMENT_ENGINEER', 'CLIENT')
  list(@CurrentUser() user: AuthUserDto) {
    return this.inspections.list(user);
  }

  @Post()
  @Roles('MANAGEMENT', 'INTERIOR_DESIGN_ENGINEER', 'QUALITY_PROCUREMENT_ENGINEER')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateInspectionDto) {
    return this.inspections.create(user, body);
  }

  @Patch(':id')
  @Roles('MANAGEMENT', 'INTERIOR_DESIGN_ENGINEER', 'QUALITY_PROCUREMENT_ENGINEER')
  update(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: CompleteInspectionDto,
  ) {
    return this.inspections.update(user, id, body);
  }

  @Post(':id/complete')
  @Roles('MANAGEMENT', 'INTERIOR_DESIGN_ENGINEER', 'QUALITY_PROCUREMENT_ENGINEER')
  complete(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: CompleteInspectionDto,
  ) {
    return this.inspections.complete(user, id, body);
  }

  @Post(':id/cancel')
  @Roles('MANAGEMENT', 'INTERIOR_DESIGN_ENGINEER', 'QUALITY_PROCUREMENT_ENGINEER')
  cancel(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: CancelInspectionDto,
  ) {
    return this.inspections.cancel(user, id, body.reason);
  }
}
