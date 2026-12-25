import { Controller, Get } from '@nestjs/common';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';

@Controller('documents')
export class DocumentsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Roles(
    'SUPER_ADMIN',
    'MANAGEMENT',
    'INTERIOR_DESIGN_ENGINEER',
    'QUALITY_PROCUREMENT_ENGINEER',
    'FINANCE_ACCOUNTANT',
    'CLIENT',
  )
  list(@CurrentUser() user: AuthUserDto) {
    if (user.role === 'CLIENT') {
      return this.prisma.document.findMany({ where: { clientId: user.clientId ?? '' } });
    }
    return this.prisma.document.findMany({ orderBy: { createdAt: 'desc' } });
  }
}
