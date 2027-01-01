import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { WorkforceService } from './workforce.service';

class CreateWorkerDto {
  @IsString()
  fullName!: string;

  @IsOptional()
  @IsString()
  trade?: string;

  @IsOptional()
  @IsUUID()
  userId?: string;

  @IsOptional()
  @IsString()
  salaryAmount?: string;
}

class UpdateWorkerDto {
  @IsOptional()
  @IsString()
  fullName?: string;

  @IsOptional()
  @IsString()
  trade?: string;

  @IsOptional()
  @IsString()
  salaryAmount?: string;
}

class AssignWorkerDto {
  @IsUUID()
  workerId!: string;

  @IsUUID()
  projectId!: string;
}

@Controller('workforce')
export class WorkforceController {
  constructor(private readonly workforce: WorkforceService) {}

  @Get()
  @Roles('MANAGEMENT', 'FINANCE_ACCOUNTANT', 'EXECUTION_TEAM_WORKER')
  list(@CurrentUser() user: AuthUserDto) {
    return this.workforce.list(user);
  }

  @Post('workers')
  @Roles('MANAGEMENT')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateWorkerDto) {
    return this.workforce.create(user, body);
  }

  @Patch('workers/:id')
  @Roles('MANAGEMENT')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateWorkerDto) {
    return this.workforce.update(user, id, body);
  }

  @Post('assign')
  @Roles('MANAGEMENT')
  assign(@CurrentUser() user: AuthUserDto, @Body() body: AssignWorkerDto) {
    return this.workforce.assign(user, body.workerId, body.projectId);
  }
}
