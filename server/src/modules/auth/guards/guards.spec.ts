import { ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { TenantStatusGuard } from './tenant-status.guard';
import { RolesGuard } from './roles.guard';

const createMockContext = (user?: any): ExecutionContext =>
  ({
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  }) as unknown as ExecutionContext;

describe('Auth Guards (TenantStatusGuard & RolesGuard)', () => {
  describe('TenantStatusGuard', () => {
    let guard: TenantStatusGuard;
    let reflector: Reflector;
    let prisma: any;

    beforeEach(() => {
      reflector = new Reflector();
      prisma = {
        tenant: {
          findUnique: jest.fn(),
        },
      };
      guard = new TenantStatusGuard(reflector, prisma);
    });

    it('should allow @Public routes without querying DB', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
      const allowed = await guard.canActivate(createMockContext());
      expect(allowed).toBe(true);
      expect(prisma.tenant.findUnique).not.toHaveBeenCalled();
    });

    it('should allow ACTIVE tenants', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant.findUnique.mockResolvedValue({ id: 't1', status: 'ACTIVE' });

      const allowed = await guard.canActivate(
        createMockContext({ id: 'u1', tenantId: 't1' }),
      );
      expect(allowed).toBe(true);
    });

    it('should block SUSPENDED tenants with ForbiddenException', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant.findUnique.mockResolvedValue({ id: 't1', status: 'SUSPENDED' });

      await expect(
        guard.canActivate(createMockContext({ id: 'u1', tenantId: 't1' })),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException if tenant no longer exists', async () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(false);
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(
        guard.canActivate(createMockContext({ id: 'u1', tenantId: 't1' })),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('RolesGuard', () => {
    let guard: RolesGuard;
    let reflector: Reflector;

    beforeEach(() => {
      reflector = new Reflector();
      guard = new RolesGuard(reflector);
    });

    it('should allow route when no @Roles metadata is set', () => {
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);
      expect(guard.canActivate(createMockContext({ role: UserRole.EMPLOYEE }))).toBe(true);
    });

    it('should allow user with required role', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.ADMIN, UserRole.MANAGER]);

      expect(guard.canActivate(createMockContext({ role: UserRole.ADMIN }))).toBe(true);
    });

    it('should throw ForbiddenException when user lacks required role', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.SUPER_ADMIN]);

      expect(() =>
        guard.canActivate(createMockContext({ role: UserRole.EMPLOYEE })),
      ).toThrow(ForbiddenException);
    });

    it('should return false when request has no user', () => {
      jest
        .spyOn(reflector, 'getAllAndOverride')
        .mockReturnValue([UserRole.ADMIN]);

      expect(guard.canActivate(createMockContext(undefined))).toBe(false);
    });
  });
});
