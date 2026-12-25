import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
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

class ClientDecisionDto {
  @IsIn(['APPROVED', 'REJECTED', 'REVISION_REQUESTED'])
  decision!: 'APPROVED' | 'REJECTED' | 'REVISION_REQUESTED';
}

@Controller('designs')
export class DesignController {
  constructor(private readonly designs: DesignService) {}

  @Get()
  @Roles('MANAGEMENT', 'INTERIOR_DESIGN_ENGINEER', 'CLIENT')
  list(@CurrentUser() user: AuthUserDto) {
    return this.designs.list(user);
  }

  @Post()
  @Roles('INTERIOR_DESIGN_ENGINEER')
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateDesignDto) {
    return this.designs.create(user, body);
  }

  @Post(':id/submit-review')
  @Roles('INTERIOR_DESIGN_ENGINEER', 'MANAGEMENT')
  submitReview(@Param('id') id: string) {
    return this.designs.submitReview(id);
  }

  @Post(':id/submit-client')
  @Roles('INTERIOR_DESIGN_ENGINEER', 'MANAGEMENT')
  submitClient(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    return this.designs.submitClient(user, id);
  }

  @Post(':id/client-decision')
  @Roles('CLIENT')
  clientDecision(
    @CurrentUser() user: AuthUserDto,
    @Param('id') id: string,
    @Body() body: ClientDecisionDto,
  ) {
    return this.designs.clientDecision(user, id, body.decision);
  }
}
