import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { DEFAULT_SOD_RULES, SoDRule } from './config/sod-rules.config';

export interface SoDValidationResult {
  allowed: boolean;
  conflictRule?: string;
  attemptedPermission?: string;
  conflictingWith?: string;
}

@Injectable()
export class SoDService {
  private readonly logger = new Logger(SoDService.name);
  private rules: SoDRule[] = [...DEFAULT_SOD_RULES];

  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  getRules(): SoDRule[] {
    return this.rules;
  }

  setRules(customRules: SoDRule[]): void {
    this.rules = customRules;
  }

  async getUserPermissions(userId: string): Promise<string[]> {
    const [directPermissions, roleAssignments] = await Promise.all([
      this.prisma.userPermission.findMany({
        where: { userId },
        select: { permission: true },
      }),
      this.prisma.userRoleAssignment.findMany({
        where: { userId },
        include: {
          role: {
            select: { permissions: true },
          },
        },
      }),
    ]);

    const permsSet = new Set<string>();

    for (const dp of directPermissions) {
      permsSet.add(dp.permission);
    }

    for (const ra of roleAssignments) {
      if (ra.role?.permissions) {
        for (const p of ra.role.permissions) {
          permsSet.add(p);
        }
      }
    }

    return Array.from(permsSet);
  }

  async validateUserPermissions(
    userId: string,
    newPermission: string | string[],
    _tenantId?: string,
  ): Promise<SoDValidationResult> {
    const candidatePerms = Array.isArray(newPermission)
      ? newPermission
      : [newPermission];

    const intraCheck = this.validateCandidatePermissions(candidatePerms);
    if (!intraCheck.allowed) {
      return intraCheck;
    }

    const existingPermsList = await this.getUserPermissions(userId);
    const existingPerms = new Set(existingPermsList);

    for (const perm of candidatePerms) {
      if (existingPerms.has(perm)) {
        continue;
      }

      for (const rule of this.rules) {
        if (rule.conflictingPermissions.includes(perm)) {
          for (const conflicting of rule.conflictingPermissions) {
            if (conflicting !== perm && existingPerms.has(conflicting)) {
              this.logger.warn(
                `SoD conflict detected for user ${userId}: rule ${rule.name}, attempted: ${perm}, conflicting with: ${conflicting}`,
              );
              return {
                allowed: false,
                conflictRule: rule.name,
                attemptedPermission: perm,
                conflictingWith: conflicting,
              };
            }
          }
        }
      }
    }

    return { allowed: true };
  }

  validateCandidatePermissions(candidatePerms: string[]): SoDValidationResult {
    const permSet = new Set(candidatePerms);
    for (const rule of this.rules) {
      const intersection = rule.conflictingPermissions.filter((p) =>
        permSet.has(p),
      );
      if (intersection.length > 1) {
        return {
          allowed: false,
          conflictRule: rule.name,
          attemptedPermission: intersection[1],
          conflictingWith: intersection[0],
        };
      }
    }
    return { allowed: true };
  }

  async logConflict(
    tenantId: string,
    userId: string,
    attemptedPermission: string,
    conflictRule: string,
    details?: string,
  ): Promise<void> {
    try {
      await (this.prisma as any).soDConflictLog.create({
        data: {
          tenantId,
          userId,
          attemptedPermission,
          conflictRule,
          details,
        },
      });
    } catch (err: any) {
      this.logger.error(`Failed to write SoDConflictLog: ${err.message}`);
    }

    try {
      await this.activityLogsService.create({
        action: 'SOD_CONFLICT_PREVENTED',
        module: 'AUTH_SOD',
        description: `Segregation of Duties conflict prevented by rule '${conflictRule}' when attempting permission '${attemptedPermission}'`,
        userId,
        tenantId,
      });
    } catch (err: any) {
      this.logger.error(`Failed to write ActivityLog for SoD: ${err.message}`);
    }
  }
}

