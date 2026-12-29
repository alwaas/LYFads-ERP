import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ClientsService } from './clients.service';
import { PrismaService } from '../../database';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('ClientsService', () => {
  let service: ClientsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      client: { findUnique: jest.fn(), create: jest.fn(), findMany: jest.fn(), count: jest.fn() },
      $transaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClientsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<ClientsService>(ClientsService);
  });

  it('should create a tenant-scoped client with normalized lowercase email', async () => {
    prisma.client.findUnique.mockResolvedValue(null);
    prisma.client.create.mockResolvedValue({
      id: 'c-1',
      companyName: 'Apex Corp',
      email: 'billing@apex.test',
      tenantId: 'tenant-1',
    });

    const res = await service.create(
      { companyName: 'Apex Corp', email: 'BILLING@APEX.TEST' } as any,
      'tenant-1',
    );

    expect(res.email).toBe('billing@apex.test');
    expect(prisma.client.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ email: 'billing@apex.test', tenantId: 'tenant-1' }),
      }),
    );
  });

  it('should reject cross-tenant creation attempts with ForbiddenException', async () => {
    await expect(
      service.create({ email: 'a@b.com', tenantId: 'foreign-tenant' } as any, 'tenant-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should throw ConflictException on duplicate email', async () => {
    prisma.client.findUnique.mockResolvedValue({ id: 'c-existing' });

    await expect(
      service.create({ email: 'dup@apex.test' } as any, 'tenant-1'),
    ).rejects.toThrow(ConflictException);
  });
});
