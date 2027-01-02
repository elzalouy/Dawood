import { Body, Controller, Delete, Get, Param, Patch, Post } from "@nestjs/common";
import { IsArray, IsOptional, IsString } from "class-validator";
import { AuthUserDto } from "@dawood/contracts";
import { CurrentUser } from "../../../common/current-user.decorator";
import {
  RequireAnyPermissions,
  RequirePermissions,
} from "../../../common/permissions.decorator";
import { RolesService } from "../application/roles.service";

class UpdateRoleDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: string[];
}

class CreateRoleDto {
  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  copyFromCode?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  permissions?: string[];
}

@Controller("roles")
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @RequirePermissions("roles.read")
  list(@CurrentUser() user: AuthUserDto) {
    return this.roles.list(user);
  }

  @Get("catalog")
  @RequirePermissions("roles.read")
  catalog() {
    return this.roles.catalog();
  }

  @Post()
  @RequirePermissions("roles.create")
  create(@CurrentUser() user: AuthUserDto, @Body() body: CreateRoleDto) {
    return this.roles.create(user, body);
  }

  @Patch(":code")
  @RequireAnyPermissions("roles.update", "roles.assign_permissions")
  update(
    @CurrentUser() user: AuthUserDto,
    @Param("code") code: string,
    @Body() body: UpdateRoleDto,
  ) {
    return this.roles.update(user, code, body);
  }

  @Delete(":code")
  @RequirePermissions("roles.delete")
  remove(@CurrentUser() user: AuthUserDto, @Param("code") code: string) {
    return this.roles.remove(user, code);
  }
}
