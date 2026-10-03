import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../../common/decorators/tenant.decorator';
import type { AuthenticatedUser } from '../../common/types/auth-user.type';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AssignUserRoleDto } from './dto/assign-user-role.dto';
import { CreateRoleDto } from './dto/create-role.dto';
import { RolesService } from './roles.service';
import { SoDService } from '../sod/sod.service';

@Controller('roles')
@UseGuards(JwtAuthGuard)
@Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
export class RolesController {
  constructor(
    private readonly rolesService: RolesService,
    private readonly sodService: SoDService,
  ) {}

  @Get('sod/rules')
  getSoDRules() {
    return this.sodService.getRules();
  }

  @Post()
  createRole(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateRoleDto,
  ) {
    return this.rolesService.createRole(user.tenantId, dto);
  }

  @Get()
  findRoles(@CurrentUser() user: AuthenticatedUser) {
    return this.rolesService.findRoles(user.tenantId);
  }

  @Get(':id')
  findRoleById(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.rolesService.findRoleById(id, user.tenantId);
  }

  @Post(':id/assign-user')
  assignUser(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AssignUserRoleDto,
  ) {
    return this.rolesService.assignUserToRole(id, dto.userId, user.tenantId);
  }

  @Post(':id/unassign-user')
  unassignUser(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: AssignUserRoleDto,
  ) {
    return this.rolesService.unassignUserFromRole(id, dto.userId, user.tenantId);
  }
}

