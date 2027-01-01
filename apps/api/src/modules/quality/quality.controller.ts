import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsArray, IsBoolean, IsIn, IsOptional, IsString, IsUUID, ValidateNested } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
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
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'CLIENT')
  list(@CurrentUser() user: AuthUserDto) {
    return this.quality.list(user);
  }

  @Post()
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateQualityDto) {
    return this.quality.create(user, body);
  }

  @Patch(':id')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateQualityDto) {
    return this.quality.update(user, id, body);
  }

  @Post(':id/checklist')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  updateChecklist(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: UpdateChecklistDto,
  ) {
    return this.quality.updateChecklist(user, id, body.items);
  }

  @Post(':id/decide')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  decide(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: DecideQualityDto) {
    return this.quality.decide(user, id, body);
  }
}
