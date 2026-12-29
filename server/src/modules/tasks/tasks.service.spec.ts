import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { PrismaService } from '../../database';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

describe('TasksService', () => {
  let service: TasksService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      task: { findFirst: jest.fn(), create: jest.fn() },
      project: { findFirst: jest.fn(), findUnique: jest.fn() },
      employee: { findFirst: jest.fn(), findUnique: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: PrismaService, useValue: prisma },
        { provide: ActivityLogsService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
  });

  it('should create a task when project and employee belong to caller tenant', async () => {
    prisma.task.findFirst.mockResolvedValue(null);
    prisma.project.findFirst.mockResolvedValue({ id: 'prj-1' });
    prisma.employee.findFirst.mockResolvedValue({ id: 'emp-1' });
    prisma.task.create.mockResolvedValue({ id: 't-1', taskCode: 'TSK-1', title: 'Setup DB' });

    const task = await service.create(
      { taskCode: 'TSK-1', title: 'Setup DB', projectId: 'prj-1', employeeId: 'emp-1' } as any,
      'tenant-1',
    );

    expect(task.taskCode).toBe('TSK-1');
  });

  it('should throw ConflictException on duplicate taskCode in tenant', async () => {
    prisma.task.findFirst.mockResolvedValue({ id: 'dup' });

    await expect(
      service.create({ taskCode: 'TSK-1', title: 'Dup', projectId: 'prj-1' } as any, 'tenant-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('should throw ForbiddenException when project belongs to a different tenant', async () => {
    prisma.task.findFirst.mockResolvedValue(null);
    prisma.project.findFirst.mockResolvedValue(null);
    prisma.project.findUnique.mockResolvedValue({ id: 'prj-foreign' });

    await expect(
      service.create({ taskCode: 'TSK-2', title: 'Foreign', projectId: 'prj-foreign' } as any, 'tenant-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should throw NotFoundException when project does not exist', async () => {
    prisma.task.findFirst.mockResolvedValue(null);
    prisma.project.findFirst.mockResolvedValue(null);
    prisma.project.findUnique.mockResolvedValue(null);

    await expect(
      service.create({ taskCode: 'TSK-3', title: 'Missing', projectId: 'none' } as any, 'tenant-1'),
    ).rejects.toThrow(NotFoundException);
  });
});
