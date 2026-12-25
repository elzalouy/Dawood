import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { DomainError } from '@dawood/shared-kernel';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';

class CreateQualityDto {
  @IsUUID()
  workItemId!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

@Controller('quality-checks')
export class QualityController {
  constructor(private readonly prisma: PrismaService) {}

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
  async create(@CurrentUser() user: AuthUserDto, @Body() body: CreateQualityDto) {
    const workItem = await this.prisma.workItem.findUnique({ where: { id: body.workItemId } });
    if (!workItem) throw new DomainError('WORK_ITEM_NOT_FOUND', 'Work item not found');
    return this.prisma.qualityCheck.create({
      data: {
        workItemId: workItem.id,
        clientId: workItem.clientId,
        notes: body.notes,
        createdById: user.id,
        status: 'PENDING',
      },
    });
  }
}
