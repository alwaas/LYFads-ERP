import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CrmService } from './crm.service';
import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('CrmService', () => {
  let service: CrmService;
  let prisma: any;
  let activityLogs: any;

  beforeEach(async () => {
    prisma = {
      lead: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      employee: {
        findUnique: jest.fn(),
      },
      client: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    activityLogs = {
      log: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CrmService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: activityLogs },
      ],
    }).compile();

    service = module.get<CrmService>(CrmService);
  });

  describe('Tenant isolation & lead creation', () => {
    it('should reject cross-tenant creation attempts with ForbiddenException', async () => {
      await expect(
        service.create(
          { companyName: 'Evil Corp', contactPerson: 'Eve', tenantId: 'other-tenant' } as any,
          'tenant-1',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject assigning a lead to an employee from a different tenant', async () => {
      prisma.lead.findFirst.mockResolvedValue(null);
      prisma.employee.findUnique.mockResolvedValue({ id: 'emp-x', tenantId: 'other-tenant' });

      await expect(
        service.create(
          {
            companyName: 'Test Co',
            contactPerson: 'Sam',
            assignedToId: 'emp-x',
          } as any,
          'tenant-1',
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should reject duplicate lead email within the same tenant', async () => {
      prisma.lead.findFirst.mockResolvedValue({ id: 'lead-dup' });

      await expect(
        service.create(
          {
            companyName: 'Dup Co',
            contactPerson: 'Joe',
            email: 'dup@co.test',
          } as any,
          'tenant-1',
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('should block cross-tenant findOne access', async () => {
      prisma.lead.findUnique.mockResolvedValue({ id: 'l1', tenantId: 'other-tenant' });

      await expect(service.findOne('l1', 'tenant-1')).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getPipeline (Sales Forecasting & Win Rate)', () => {
    it('should aggregate deal values by stage, compute weighted forecast, and winRate', async () => {
      prisma.lead.findMany.mockResolvedValue([
        { id: '1', companyName: 'A', status: 'NEW', estimatedValue: 10000 }, // 10% = 1000
        { id: '2', companyName: 'B', status: 'NEGOTIATION', estimatedValue: 50000 }, // 80% = 40000
        { id: '3', companyName: 'C', status: 'WON', estimatedValue: 40000 }, // 100% = 40000
        { id: '4', companyName: 'D', status: 'LOST', estimatedValue: 20000 }, // 0% = 0
      ]);

      const pipeline = await service.getPipeline('tenant-1');

      expect(pipeline.totalLeads).toBe(4);
      expect(pipeline.totalPipelineValue).toBe(120000);
      expect(pipeline.weightedForecastValue).toBe(81000);
      expect(pipeline.winRate).toBe(50); // 1 WON / (1 WON + 1 LOST)
      expect(pipeline.stages.NEGOTIATION.count).toBe(1);
    });
  });

  describe('convertLeadToClient (1-Click Conversion)', () => {
    it('should create a Client from lead and mark lead as WON', async () => {
      prisma.lead.findUnique.mockResolvedValue({
        id: 'lead-1',
        companyName: 'StarTech LLC',
        contactPerson: 'Jane Doe',
        email: 'jane@startech.io',
        phone: '555-0100',
        tenantId: 'tenant-1',
        status: 'NEGOTIATION',
      });
      prisma.client.findFirst.mockResolvedValue(null);
      prisma.client.create.mockResolvedValue({
        id: 'client-1',
        companyName: 'StarTech LLC',
        email: 'jane@startech.io',
      });
      prisma.lead.update.mockResolvedValue({ id: 'lead-1', status: 'WON' });

      const result = await service.convertLeadToClient('lead-1', 'tenant-1', 'user-1');

      expect(result.success).toBe(true);
      expect(result.client.id).toBe('client-1');
      expect(result.lead.status).toBe('WON');
      expect(prisma.client.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            companyName: 'StarTech LLC',
            tenantId: 'tenant-1',
          }),
        }),
      );
    });

    it('should throw NotFoundException if lead does not exist', async () => {
      prisma.lead.findUnique.mockResolvedValue(null);
      await expect(service.convertLeadToClient('missing', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
