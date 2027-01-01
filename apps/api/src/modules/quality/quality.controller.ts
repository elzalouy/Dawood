import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsBoolean, IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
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

@Controller('quality-checks')
export class QualityController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly quality: QualityService,
  ) {}

  @Get()
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'CLIENT')
  list(@CurrentUser() user: AuthUserDto) {
    if (user.role === 'CLIENT') {
      return this.prisma.qualityCheck.findMany({
        where: { clientId: user.clientId ?? '', clientVisible: true },
        select: { id: true, workItemId: true, status: true, createdAt: true },
      });
    }
    return this.prisma.qualityCheck.findMany({ orderBy: { createdAt: 'desc' } });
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

  @Post(':id/decide')
  @Roles('QUALITY_PROCUREMENT_ENGINEER')
  decide(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: DecideQualityDto) {
    return this.quality.decide(user, id, body);
  }
}
