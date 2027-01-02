import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsOptional, IsString, IsUUID, ValidateNested } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequireAnyPermissions, RequirePermissions } from '../../common/permissions.decorator';
import { QualityService } from './quality.service';

class CreateQualityDto {
  @IsUUID()
  workItemId!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

class UpdateQualityDto {
  @IsOptional()
  @IsString()
  notes?: string;
}

class DecideQualityDto {
  @IsIn(['PASSED', 'FAILED', 'REQUIRES_REWORK'])
  status!: 'PASSED' | 'FAILED' | 'REQUIRES_REWORK';

  @IsOptional()
  @IsBoolean()
  clientVisible?: boolean;

  @IsOptional()
  @IsString()
  notes?: string;
}

class ChecklistItemDto {
  @IsUUID()
  id!: string;

  @IsBoolean()
  passed!: boolean;

  @IsOptional()
  @IsString()
  notes?: string;
}

class UpdateChecklistDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChecklistItemDto)
  items!: ChecklistItemDto[];
}

@Controller('quality-checks')
export class QualityController {
  constructor(private readonly quality: QualityService) {}

  @Get()
  @RequirePermissions('quality.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.quality.list(user);
  }

  @Post()
  @RequirePermissions('quality.create')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateQualityDto) {
    return this.quality.create(user, body);
  }

  @Patch(':id')
  @RequirePermissions('quality.update')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateQualityDto) {
    return this.quality.update(user, id, body);
  }

  @Post(':id/checklist')
  @RequirePermissions('quality.checklist_update')
  updateChecklist(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: UpdateChecklistDto,
  ) {
    return this.quality.updateChecklist(user, id, body.items);
  }

  @Post(':id/decide')
  @RequireAnyPermissions('quality.approve', 'quality.rework')
  decide(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: DecideQualityDto) {
    return this.quality.decide(user, id, body);
  }
}
