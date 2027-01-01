import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto, WORK_ITEM_STATUSES } from '@dawood/contracts';
import { WorkItemStatus } from '@prisma/client';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { ProjectsService } from './projects.service';

class CreateProjectDto {
  @IsUUID()
  contractId!: string;

  @IsString()
  name!: string;
}

class CreateWorkItemDto {
  @IsUUID()
  projectId!: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsIn(['GENERAL', 'ELECTRICAL', 'PLUMBING', 'CONCEALMENT', 'FINISHING'])
  category?: 'GENERAL' | 'ELECTRICAL' | 'PLUMBING' | 'CONCEALMENT' | 'FINISHING';
}

class CreateMaintenanceDto {
  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

class AssignWorkItemDto {
  @IsUUID()
  userId!: string;
}

class WorkItemStatusDto {
  @IsIn(WORK_ITEM_STATUSES)
  status!: WorkItemStatus;
}

class DailyReportDto {
  @IsUUID()
  projectId!: string;

  @IsOptional()
  @IsUUID()
  workItemId?: string;

  @IsString()
  reportDate!: string;

  @IsString()
  summary!: string;

  @IsOptional()
  @IsString()
  progressNote?: string;
}

class StartHandoverDto {
  @IsUUID()
  projectId!: string;
}

class UpdateProjectDto {
  @IsOptional()
  @IsString()
  name?: string;
}

class UpdateWorkItemDto {
  @IsOptional()
  @IsString()
  title?: string;
}

class UpdateDailyReportDto {
  @IsOptional()
  @IsString()
  summary?: string;

  @IsOptional()
  @IsString()
  progressNote?: string;
}

class UpdateHandoverDto {
  @IsOptional()
  @IsString()
  notes?: string;
}

class HandoverDecisionDto {
  @IsIn(['ACCEPTED', 'REJECTED'])
  decision!: 'ACCEPTED' | 'REJECTED';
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
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateProjectDto) {
    return this.projects.create(user, body.contractId, body.name);
  }

  @Patch('projects/:id')
  @Roles('MANAGEMENT')
  updateProject(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateProjectDto) {
    return this.projects.update(user, id, body);
  }

  @Get('projects/:id')
  @Roles('MANAGEMENT', 'EXECUTION_TEAM_WORKER', 'QUALITY_PROCUREMENT_ENGINEER', 'CLIENT', 'FINANCE_ACCOUNTANT')
  get(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.projects.get(user, id);
  }

  @Get('work-items')
  @Roles('MANAGEMENT', 'EXECUTION_TEAM_WORKER', 'QUALITY_PROCUREMENT_ENGINEER', 'CLIENT')
  workItems(@CurrentUser() user: AuthUserDto) {
    return this.projects.listWorkItems(user);
  }

  @Post('work-items')
  @Roles('MANAGEMENT')
  createWorkItem(@CurrentUser() user: AuthUserDto, @Body() body: CreateWorkItemDto) {
    return this.projects.createWorkItem(user, body);
  }

  @Get('defects')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'EXECUTION_TEAM_WORKER', 'CLIENT')
  defects(@CurrentUser() user: AuthUserDto) {
    return this.projects.listDefects(user);
  }

  @Get('corrective-tasks')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'EXECUTION_TEAM_WORKER', 'CLIENT')
  correctiveTasks(@CurrentUser() user: AuthUserDto) {
    return this.projects.listCorrectiveTasks(user);
  }

  @Post('corrective-tasks/:id/complete')
  @Roles('MANAGEMENT', 'EXECUTION_TEAM_WORKER')
  completeCorrectiveTask(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.projects.completeCorrectiveTask(user, id);
  }

  @Get('warranties')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'CLIENT')
  warranties(@CurrentUser() user: AuthUserDto) {
    return this.projects.listWarranties(user);
  }

  @Post('warranties/:id/maintenance')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER')
  createMaintenance(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: CreateMaintenanceDto,
  ) {
    return this.projects.createMaintenance(user, id, body);
  }

  @Post('maintenance/:id/complete')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER')
  completeMaintenance(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.projects.completeMaintenance(user, id);
  }

  @Patch('work-items/:id')
  @Roles('MANAGEMENT')
  updateWorkItem(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateWorkItemDto) {
    return this.projects.updateWorkItem(user, id, body);
  }

  @Post('work-items/:id/assign')
  @Roles('MANAGEMENT')
  assign(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: AssignWorkItemDto) {
    return this.projects.assignWorkItem(user, id, body.userId);
  }

  @Post('work-items/:id/status')
  @Roles('MANAGEMENT', 'EXECUTION_TEAM_WORKER')
  status(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: WorkItemStatusDto) {
    return this.projects.updateWorkItemStatus(user, id, body.status);
  }

  @Get('daily-reports')
  @Roles('MANAGEMENT', 'EXECUTION_TEAM_WORKER', 'QUALITY_PROCUREMENT_ENGINEER', 'CLIENT')
  dailyReports(@CurrentUser() user: AuthUserDto) {
    return this.projects.listDailyReports(user);
  }

  @Patch('daily-reports/:id')
  @Roles('MANAGEMENT', 'EXECUTION_TEAM_WORKER')
  updateDailyReport(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: UpdateDailyReportDto,
  ) {
    return this.projects.updateDailyReport(user, id, body);
  }

  @Post('daily-reports')
  @Roles('MANAGEMENT', 'EXECUTION_TEAM_WORKER')
  createDailyReport(@CurrentUser() user: AuthUserDto, @Body() body: DailyReportDto) {
    return this.projects.createDailyReport(user, body);
  }

  @Get('handover')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER', 'CLIENT')
  handover(@CurrentUser() user: AuthUserDto) {
    return this.projects.listHandovers(user);
  }

  @Post('handover')
  @Roles('MANAGEMENT')
  startHandover(@CurrentUser() user: AuthUserDto, @Body() body: StartHandoverDto) {
    return this.projects.startHandover(user, body.projectId);
  }

  @Patch('handover/:id')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER')
  updateHandover(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateHandoverDto) {
    return this.projects.updateHandover(user, id, body);
  }

  @Post('handover/:id/internal-pass')
  @Roles('MANAGEMENT', 'QUALITY_PROCUREMENT_ENGINEER')
  internalPass(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.projects.passInternalReview(user, id);
  }

  @Post('handover/:id/client-decision')
  @Roles('CLIENT')
  clientDecision(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: HandoverDecisionDto,
  ) {
    return this.projects.clientHandoverDecision(user, id, body.decision);
  }

  @Post('handover/:id/complete')
  @Roles('MANAGEMENT')
  complete(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.projects.markHandedOver(user, id);
  }
}
