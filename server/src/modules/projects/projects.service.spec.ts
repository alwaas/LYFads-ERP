import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { PrismaService } from '../../database';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      project: { findFirst: jest.fn(), create: jest.fn(), findMany: jest.fn(), count: jest.fn() },
      client: { findFirst: jest.fn() },
      user: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<ProjectsService>(ProjectsService);
  });

  it('should create project within tenant when client belongs to tenant', async () => {
    prisma.project.findFirst.mockResolvedValue(null);
    prisma.client.findFirst.mockResolvedValue({ id: 'c1', tenantId: 'tenant-1' });
    prisma.project.create.mockResolvedValue({
      id: 'prj-1',
      projectCode: 'PRJ-100',
      name: 'ERP Rollout',
      tenantId: 'tenant-1',
    });

    const project = await service.create(
      { projectCode: 'PRJ-100', name: 'ERP Rollout', clientId: 'c1' } as any,
      'tenant-1',
    );

    expect(project.projectCode).toBe('PRJ-100');
  });

  it('should reject duplicate projectCode within the same tenant', async () => {
    prisma.project.findFirst.mockResolvedValue({ id: 'existing' });

    await expect(
      service.create({ projectCode: 'PRJ-100', name: 'Dup', clientId: 'c1' } as any, 'tenant-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('should block creating project for client belonging to another tenant', async () => {
    prisma.project.findFirst.mockResolvedValue(null);
    prisma.client.findFirst.mockResolvedValue(null);

    await expect(
      service.create({ projectCode: 'PRJ-101', name: 'Cross', clientId: 'c-other' } as any, 'tenant-1'),
    ).rejects.toThrow(ForbiddenException);
  });
});
