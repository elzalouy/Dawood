import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto, WORK_ITEM_STATUSES } from '@dawood/contracts';
import { WorkItemStatus } from '@prisma/client';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequireAnyPermissions, RequirePermissions } from '../../common/permissions.decorator';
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

  @Get('projects/lookup')
  @RequireAnyPermissions('projects.lookup', 'projects.read')
  lookupProjects(@CurrentUser() user: AuthUserDto) {
    return this.projects.lookup(user);
  }

  @Get('projects')
  @RequirePermissions('projects.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.projects.list(user);
  }

  @Post('projects')
  @RequirePermissions('projects.create')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateProjectDto) {
    return this.projects.create(user, body.contractId, body.name);
  }

  @Patch('projects/:id')
  @RequirePermissions('projects.update')
  updateProject(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateProjectDto) {
    return this.projects.update(user, id, body);
  }

  @Get('projects/:id')
  @RequirePermissions('projects.read')
  get(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.projects.get(user, id);
  }

  @Get('work-items/lookup')
  @RequireAnyPermissions('work_items.lookup', 'work_items.read')
  lookupWorkItems(@CurrentUser() user: AuthUserDto) {
    return this.projects.lookupWorkItems(user);
  }

  @Get('work-items')
  @RequirePermissions('work_items.read')
  workItems(@CurrentUser() user: AuthUserDto) {
    return this.projects.listWorkItems(user);
  }

  @Post('work-items')
  @RequirePermissions('work_items.create')
  createWorkItem(@CurrentUser() user: AuthUserDto, @Body() body: CreateWorkItemDto) {
    return this.projects.createWorkItem(user, body);
  }

  @Get('defects')
  @RequirePermissions('defects.read')
  defects(@CurrentUser() user: AuthUserDto) {
    return this.projects.listDefects(user);
  }

  @Get('corrective-tasks')
  @RequirePermissions('corrective_tasks.read')
  correctiveTasks(@CurrentUser() user: AuthUserDto) {
    return this.projects.listCorrectiveTasks(user);
  }

  @Post('corrective-tasks/:id/complete')
  @RequirePermissions('corrective_tasks.complete')
  completeCorrectiveTask(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.projects.completeCorrectiveTask(user, id);
  }

  @Get('warranties')
  @RequirePermissions('warranties.read')
  warranties(@CurrentUser() user: AuthUserDto) {
    return this.projects.listWarranties(user);
  }

  @Post('warranties/:id/maintenance')
  @RequirePermissions('maintenance.create')
  createMaintenance(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: CreateMaintenanceDto,
  ) {
    return this.projects.createMaintenance(user, id, body);
  }

  @Post('maintenance/:id/complete')
  @RequirePermissions('maintenance.complete')
  completeMaintenance(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.projects.completeMaintenance(user, id);
  }

  @Patch('work-items/:id')
  @RequirePermissions('work_items.update')
  updateWorkItem(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateWorkItemDto) {
    return this.projects.updateWorkItem(user, id, body);
  }

  @Post('work-items/:id/assign')
  @RequirePermissions('work_items.assign')
  assign(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: AssignWorkItemDto) {
    return this.projects.assignWorkItem(user, id, body.userId);
  }

  @Post('work-items/:id/status')
  @RequirePermissions('work_items.change_status')
  status(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: WorkItemStatusDto) {
    return this.projects.updateWorkItemStatus(user, id, body.status);
  }

  @Get('daily-reports')
  @RequirePermissions('daily_reports.read')
  dailyReports(@CurrentUser() user: AuthUserDto) {
    return this.projects.listDailyReports(user);
  }

  @Patch('daily-reports/:id')
  @RequirePermissions('daily_reports.update')
  updateDailyReport(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: UpdateDailyReportDto,
  ) {
    return this.projects.updateDailyReport(user, id, body);
  }

  @Post('daily-reports')
  @RequirePermissions('daily_reports.create')
  createDailyReport(@CurrentUser() user: AuthUserDto, @Body() body: DailyReportDto) {
    return this.projects.createDailyReport(user, body);
  }

  @Get('handover')
  @RequirePermissions('handover.read')
  handover(@CurrentUser() user: AuthUserDto) {
    return this.projects.listHandovers(user);
  }

  @Post('handover')
  @RequirePermissions('handover.create')
  startHandover(@CurrentUser() user: AuthUserDto, @Body() body: StartHandoverDto) {
    return this.projects.startHandover(user, body.projectId);
  }

  @Patch('handover/:id')
  @RequirePermissions('handover.update')
  updateHandover(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateHandoverDto) {
    return this.projects.updateHandover(user, id, body);
  }

  @Post('handover/:id/internal-pass')
  @RequirePermissions('handover.internal_pass')
  internalPass(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.projects.passInternalReview(user, id);
  }

  @Post('handover/:id/client-decision')
  @RequirePermissions('handover.client_decide')
  clientDecision(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: HandoverDecisionDto,
  ) {
    return this.projects.clientHandoverDecision(user, id, body.decision);
  }

  @Post('handover/:id/complete')
  @RequirePermissions('handover.complete')
  complete(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.projects.markHandedOver(user, id);
  }
}
