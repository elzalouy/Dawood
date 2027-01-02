import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequireAnyPermissions, RequirePermissions } from '../../common/permissions.decorator';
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

  @Get('lookup')
  @RequireAnyPermissions('workforce.lookup', 'workforce.read')
  lookup(@CurrentUser() user: AuthUserDto) {
    return this.workforce.lookup(user);
  }

  @Get()
  @RequirePermissions('workforce.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.workforce.list(user);
  }

  @Post('workers')
  @RequirePermissions('workforce.create')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateWorkerDto) {
    return this.workforce.create(user, body);
  }

  @Patch('workers/:id')
  @RequirePermissions('workforce.update')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateWorkerDto) {
    return this.workforce.update(user, id, body);
  }

  @Post('assign')
  @RequirePermissions('workforce.assign')
  assign(@CurrentUser() user: AuthUserDto, @Body() body: AssignWorkerDto) {
    return this.workforce.assign(user, body.workerId, body.projectId);
  }
}
