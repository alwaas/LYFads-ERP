import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TenantConfigService } from '../tenant-config.service';
import { FEATURE_FLAG_KEY } from '../decorators/feature-flag.decorator';

@Injectable()
export class FeatureFlagGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tenantConfigService: TenantConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const flagName = this.reflector.getAllAndOverride<string>(
      FEATURE_FLAG_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!flagName) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const tenantId = user?.tenantId;

    if (!tenantId) {
      return true;
    }

    const isEnabled = await this.tenantConfigService.isFeatureEnabled(
      tenantId,
      flagName,
    );

    if (!isEnabled) {
      throw new ForbiddenException({
        statusCode: 403,
        message: `Feature '${flagName}' not enabled for your plan/tenant`,
        error: 'Forbidden',
      });
    }

    return true;
  }
}
