import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { UserRole } from '@prisma/client';
import { AuthService } from './auth.service';
import { PrismaService } from '../../database';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

jest.mock('bcrypt', () => ({
  hash: jest.fn().mockResolvedValue('hashed-pw'),
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let jwtService: any;
  let activityLogsService: any;

  beforeEach(async () => {
    prisma = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      tenant: {
        findUnique: jest.fn(),
      },
      employee: {
        findUnique: jest.fn(),
      },
    };
    jwtService = {
      signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
    };
    activityLogsService = {
      log: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prisma },
        { provide: JwtService, useValue: jwtService },
        { provide: ActivityLogsService, useValue: activityLogsService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('register', () => {
    it('should prevent non-SUPER_ADMIN from elevating role to SUPER_ADMIN or spoofing tenantId', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.tenant.findUnique.mockResolvedValue({ id: 'tenant-other', status: 'ACTIVE' });
      prisma.user.create.mockResolvedValue({
        id: 'u-1',
        fullName: 'Bob',
        email: 'bob@co.test',
        role: UserRole.EMPLOYEE,
        tenantId: 'tenant-caller',
      });

      const res = await service.register(
        {
          fullName: 'Bob',
          email: 'BOB@co.test',
          password: 'Password123!',
          role: UserRole.SUPER_ADMIN,
          tenantId: 'tenant-other',
        } as any,
        'tenant-caller',
        UserRole.ADMIN,
      );

      expect(prisma.user.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            email: 'bob@co.test',
            role: UserRole.EMPLOYEE,
            tenantId: 'tenant-caller',
          }),
        }),
      );
      expect(res.success).toBe(true);
      expect(res.data.role).toBe(UserRole.EMPLOYEE);
    });

    it('should throw ConflictException when email already exists', async () => {
      prisma.user.findUnique.mockResolvedValue({ id: 'existing' });

      await expect(
        service.register(
          { email: 'dup@co.test', password: 'pw', fullName: 'Dup', role: UserRole.EMPLOYEE } as any,
          't1',
          UserRole.ADMIN,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ForbiddenException when target tenant is suspended/inactive', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.tenant.findUnique.mockResolvedValue({ id: 't1', status: 'SUSPENDED' });

      await expect(
        service.register(
          { email: 'a@co.test', password: 'pw', fullName: 'A', role: UserRole.EMPLOYEE } as any,
          't1',
          UserRole.ADMIN,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should throw NotFoundException when tenant does not exist', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.tenant.findUnique.mockResolvedValue(null);

      await expect(
        service.register(
          { email: 'a@co.test', password: 'pw', fullName: 'A', role: UserRole.EMPLOYEE } as any,
          'missing-t',
          UserRole.ADMIN,
        ),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('login', () => {
    it('should authenticate valid user, attach employee profile, and return JWT token', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'u-1',
        fullName: 'Alice',
        email: 'alice@acme.test',
        password: 'hashed-password',
        role: UserRole.MANAGER,
        tenantId: 'tenant-1',
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      prisma.employee.findUnique.mockResolvedValue({
        id: 'emp-1',
        department: 'Engineering',
        designation: 'Engineering Manager',
        employeeCode: 'EMP-001',
      });

      const result = await service.login({
        email: 'ALICE@acme.test',
        password: 'correct-password',
      });

      expect(jwtService.signAsync).toHaveBeenCalledWith({
        sub: 'u-1',
        email: 'alice@acme.test',
        role: UserRole.MANAGER,
        tenantId: 'tenant-1',
      });
      expect(result.accessToken).toBe('signed-jwt-token');
      expect(result.user.employeeId).toBe('emp-1');
      expect(result.user.tenantId).toBe('tenant-1');
    });

    it('should throw UnauthorizedException when user not found', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      await expect(
        service.login({ email: 'nobody@test.com', password: 'pw' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when password mismatch', async () => {
      prisma.user.findUnique.mockResolvedValue({
        id: 'u-1',
        email: 'alice@acme.test',
        password: 'hash',
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ email: 'alice@acme.test', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
