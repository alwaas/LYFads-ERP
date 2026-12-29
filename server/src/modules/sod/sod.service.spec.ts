import { Test, TestingModule } from '@nestjs/testing';
import { SoDService } from './sod.service';
import { PrismaService } from '../../database';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('SoDService (Segregation of Duties)', () => {
  let service: SoDService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      userPermission: { findMany: jest.fn().mockResolvedValue([]) },
      userRoleAssignment: { findMany: jest.fn().mockResolvedValue([]) },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SoDService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<SoDService>(SoDService);
    service.setRules([
      {
        name: 'PO_CREATE_VS_APPROVE',
        description: 'Creator cannot approve purchase orders',
        conflictingPermissions: ['purchase_orders.create', 'purchase_orders.approve'],
      },
      {
        name: 'PAYROLL_PREPARE_VS_APPROVE',
        description: 'Payroll preparer cannot approve disbursement',
        conflictingPermissions: ['payroll.create', 'payroll.approve'],
      },
    ] as any);
  });

  it('should detect intra-candidate SoD conflict when conflicting permissions are assigned together', () => {
    const result = service.validateCandidatePermissions([
      'purchase_orders.create',
      'purchase_orders.approve',
    ]);

    expect(result.allowed).toBe(false);
    expect(result.conflictRule).toBe('PO_CREATE_VS_APPROVE');
  });

  it('should detect cross-assignment conflict against existing user permissions', async () => {
    prisma.userPermission.findMany.mockResolvedValue([
      { permission: 'payroll.create' },
    ]);

    const result = await service.validateUserPermissions('u-1', 'payroll.approve');

    expect(result.allowed).toBe(false);
    expect(result.conflictRule).toBe('PAYROLL_PREPARE_VS_APPROVE');
    expect(result.conflictingWith).toBe('payroll.create');
  });

  it('should allow non-conflicting permissions across direct and role assignments', async () => {
    prisma.userPermission.findMany.mockResolvedValue([
      { permission: 'purchase_orders.create' },
    ]);
    prisma.userRoleAssignment.findMany.mockResolvedValue([
      { role: { permissions: ['projects.read'] } },
    ]);

    const result = await service.validateUserPermissions('u-1', 'invoices.read');
    expect(result.allowed).toBe(true);
  });
});
