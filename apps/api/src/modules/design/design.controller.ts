import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { RequirePermissions } from '../../common/permissions.decorator';
import { DesignService } from './design.service';

class CreateDesignDto {
  @IsUUID()
  propertyId!: string;

  @IsString()
  title!: string;

  @IsOptional()
  @IsString()
  summary?: string;
}

class UpdateDesignDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  summary?: string;
}

class ClientDecisionDto {
  @IsIn(['APPROVED', 'REJECTED', 'REVISION_REQUESTED'])
  decision!: 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED';
}

@Controller('designs')
export class DesignController {
  constructor(private readonly designs: DesignService) {}

  @Get()
  @RequirePermissions('designs.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.designs.list(user);
  }

  @Post()
  @RequirePermissions('designs.create')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateDesignDto) {
    return this.designs.create(user, body);
  }

  @Patch(':id')
  @RequirePermissions('designs.update')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateDesignDto) {
    return this.designs.update(user, id, body);
  }

  @Post(':id/submit-review')
  @RequirePermissions('designs.submit_review')
  submitReview(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.designs.submitReview(user, id);
  }

  @Post(':id/submit-client')
  @RequirePermissions('designs.submit_client')
  submitClient(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.designs.submitClient(user, id);
  }

  @Post(':id/client-decision')
  @RequirePermissions('designs.client_decide')
  clientDecision(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: ClientDecisionDto,
  ) {
    return this.designs.clientDecision(user, id, body.decision);
  }
}
