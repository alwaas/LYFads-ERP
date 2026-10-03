import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { SoDService } from '../sod/sod.service';
import { CreateRoleDto } from './dto/create-role.dto';

@Injectable()
export class RolesService {
  private readonly logger = new Logger(RolesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sodService: SoDService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  async createRole(tenantId: string, dto: CreateRoleDto) {
    const candidateCheck = this.sodService.validateCandidatePermissions(
      dto.permissions,
    );
    if (!candidateCheck.allowed) {
      throw new BadRequestException({
        message: `Role definition violates Segregation of Duties: ${candidateCheck.conflictRule}`,
        conflictRule: candidateCheck.conflictRule,
        attemptedPermission: candidateCheck.attemptedPermission,
      });
    }

    const existing = await this.prisma.role.findUnique({
      where: {
        tenantId_name: {
          tenantId,
          name: dto.name,
        },
      },
    });

    if (existing) {
      throw new ConflictException(
        `Role with name '${dto.name}' already exists in this tenant`,
      );
    }

    const role = await this.prisma.role.create({
      data: {
        tenantId,
        name: dto.name,
        description: dto.description,
        permissions: dto.permissions,
      },
    });

    await this.activityLogsService.create({
      action: 'ROLE_CREATED',
      module: 'AUTH_ROLES',
      description: `Created role '${role.name}' with permissions: ${role.permissions.join(', ')}`,
      tenantId,
    });

    return role;
  }

  async findRoles(tenantId: string) {
    return this.prisma.role.findMany({
      where: { tenantId },
      include: {
        assignments: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findRoleById(id: string, tenantId: string) {
    const role = await this.prisma.role.findFirst({
      where: { id, tenantId },
      include: {
        assignments: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
              },
            },
          },
        },
      },
    });

    if (!role) {
      throw new NotFoundException(`Role with id '${id}' not found`);
    }

    return role;
  }

  async assignUserToRole(roleId: string, userId: string, tenantId: string) {
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, tenantId },
    });
    if (!role) {
      throw new NotFoundException(`Role with id '${roleId}' not found`);
    }

    const user = await this.prisma.user.findFirst({
      where: { id: userId, tenantId },
    });
    if (!user) {
      throw new NotFoundException(`User with id '${userId}' not found`);
    }

    const validation = await this.sodService.validateUserPermissions(
      userId,
      role.permissions,
      tenantId,
    );

    if (!validation.allowed) {
      await this.sodService.logConflict(
        tenantId,
        userId,
        validation.attemptedPermission!,
        validation.conflictRule!,
        `User attempted assignment to role '${role.name}' (${role.id})`,
      );

      throw new ForbiddenException({
        message: `Segregation of Duties conflict: rule '${validation.conflictRule}' prevents assigning permission '${validation.attemptedPermission}'`,
        conflictRule: validation.conflictRule,
        attemptedPermission: validation.attemptedPermission,
        conflictingWith: validation.conflictingWith,
        userId,
        roleId,
      });
    }

    const assignment = await this.prisma.userRoleAssignment.upsert({
      where: {
        userId_roleId: {
          userId,
          roleId,
        },
      },
      update: {},
      create: {
        userId,
        roleId,
        tenantId,
      },
      include: {
        role: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
          },
        },
      },
    });

    await this.activityLogsService.create({
      action: 'ROLE_ASSIGNED',
      module: 'AUTH_ROLES',
      description: `Assigned role '${role.name}' to user '${user.fullName}' (${user.email})`,
      userId,
      tenantId,
    });

    return assignment;
  }

  async unassignUserFromRole(roleId: string, userId: string, tenantId: string) {
    const assignment = await this.prisma.userRoleAssignment.findFirst({
      where: {
        roleId,
        userId,
        tenantId,
      },
    });

    if (!assignment) {
      throw new NotFoundException(
        `Assignment between user '${userId}' and role '${roleId}' not found`,
      );
    }

    await this.prisma.userRoleAssignment.delete({
      where: {
        id: assignment.id,
      },
    });

    await this.activityLogsService.create({
      action: 'ROLE_UNASSIGNED',
      module: 'AUTH_ROLES',
      description: `Unassigned role '${roleId}' from user '${userId}'`,
      userId,
      tenantId,
    });

    return {
      success: true,
      message: 'User unassigned from role successfully',
    };
  }
}

