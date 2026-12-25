import { Body, Controller, Get, Post } from '@nestjs/common';
import { IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { ProjectsService } from './projects.service';

class CreateProjectDto {
  @IsUUID()
  contractId!: string;

  @IsString()
  name!: string;
}

@Controller()
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get('projects')
  @Roles('MANAGEMENT', 'EXECUTION_TEAM_WORKER', 'QUALITY_PROCUREMENT_ENGINEER', 'CLIENT', 'FINANCE_ACCOUNTANT')
  list(@CurrentUser() user: AuthUserDto) {
    return this.projects.list(user);
  }

  @Post('projects')
  @Roles('MANAGEMENT')
  create(@Body() body: CreateProjectDto) {
    return this.projects.create(body.contractId, body.name);
  }

  @Get('work-items')
  @Roles('MANAGEMENT', 'EXECUTION_TEAM_WORKER', 'QUALITY_PROCUREMENT_ENGINEER', 'CLIENT')
  workItems(@CurrentUser() user: AuthUserDto) {
    return this.projects.listWorkItems(user);
  }

  @Get('handover')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'CLIENT')
  handover(@CurrentUser() user: AuthUserDto) {
    return this.projects.listHandovers(user);
  }
}
