import { Test, TestingModule } from '@nestjs/testing';
import { ReportsService } from './reports.service';
import { PrismaService } from '../database/prisma.service';

describe('ReportsService (Project Profitability & Executive BI)', () => {
  let service: ReportsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      employee: { count: jest.fn(), findMany: jest.fn() },
      client: { count: jest.fn() },
      project: { count: jest.fn(), findMany: jest.fn() },
      task: { count: jest.fn() },
      lead: { count: jest.fn(), findMany: jest.fn() },
      attendance: { count: jest.fn(), findMany: jest.fn() },
      leave: { count: jest.fn() },
      timesheet: { findMany: jest.fn() },
      invoice: { findMany: jest.fn() },
      expense: { findMany: jest.fn() },
      purchaseOrder: { findMany: jest.fn() },
      inventory: { findMany: jest.fn() },
      payroll: { findMany: jest.fn() },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReportsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<ReportsService>(ReportsService);
  });

  it('should return tenant-scoped dashboard counts', async () => {
    prisma.employee.count.mockResolvedValue(12);
    prisma.client.count.mockResolvedValue(8);
    prisma.project.count.mockResolvedValue(5);
    prisma.task.count.mockResolvedValue(34);
    prisma.lead.count.mockResolvedValue(15);
    prisma.attendance.count.mockResolvedValue(90);
    prisma.leave.count.mockResolvedValue(3);

    const res = await service.dashboard('tenant-1');
    expect(res).toEqual({
      employees: 12,
      clients: 8,
      projects: 5,
      tasks: 34,
      leads: 15,
      attendance: 90,
      leaves: 3,
    });
  });

  it('should calculate project profitability, labor cost from timesheets, and health tiers', async () => {
    prisma.project.findMany.mockResolvedValue([
      {
        id: 'prj-1',
        projectCode: 'PRJ-001',
        name: 'Cloud Migration',
        status: 'ACTIVE',
        progress: 80,
        budget: 20000,
        client: { companyName: 'FinCorp' },
        tasks: [{ id: 't1', status: 'COMPLETED' }, { id: 't2', status: 'TODO' }],
      },
      {
        id: 'prj-2',
        projectCode: 'PRJ-002',
        name: 'Legacy Rescue',
        status: 'ACTIVE',
        progress: 40,
        budget: 1000,
        client: { companyName: 'OldBiz' },
        tasks: [],
      },
    ]);

    prisma.timesheet.findMany.mockResolvedValue([
      // salary = 16000 => hourlyRate = 100; 20 hrs => 2000 cost
      { projectId: 'prj-1', hours: 20, employee: { salary: 16000 } },
      // default rate = 45; 50 hrs => 2250 cost vs 1000 budget => LOSS_MAKING
      { projectId: 'prj-2', hours: 50, employee: null },
    ]);

    prisma.invoice.findMany.mockResolvedValue([
      { projectId: 'prj-1', total: 25000, paidAmount: 20000 },
    ]);

    const prof = await service.getProjectProfitability('tenant-1');

    expect(prof.summary.totalProjects).toBe(2);
    expect(prof.projects[0].health).toBe('HIGH_MARGIN'); // (25000-2000)/25000 = 92%
    expect(prof.projects[0].tasksSummary).toBe('1/2 completed');
    expect(prof.projects[1].health).toBe('LOSS_MAKING'); // (1000-2250)/1000 = -125%
    expect(prof.summary.totalLoggedHours).toBe(70);
  });

  it('should aggregate cross-functional Executive BI KPIs accurately', async () => {
    prisma.employee.findMany.mockResolvedValue([{ id: 'e1' }, { id: 'e2' }]);
    prisma.project.findMany.mockResolvedValue([
      { id: 'p1', status: 'ACTIVE' },
      { id: 'p2', status: 'COMPLETED' },
    ]);
    prisma.invoice.findMany.mockResolvedValue([
      { total: 50000, paidAmount: 35000, balanceAmount: 15000 },
    ]);
    prisma.expense.findMany.mockResolvedValue([{ amount: 5000 }]);
    prisma.lead.findMany.mockResolvedValue([
      { status: 'WON', estimatedValue: 30000 },
      { status: 'NEW', estimatedValue: 20000 },
    ]);
    prisma.purchaseOrder.findMany.mockResolvedValue([{ totalAmount: 8000 }]);
    prisma.inventory.findMany.mockResolvedValue([
      { quantity: 4, product: { purchasePrice: 100, reorderLevel: 10 } },
    ]);
    prisma.attendance.findMany.mockResolvedValue([
      { status: 'PRESENT' },
      { status: 'ABSENT' },
    ]);
    prisma.payroll.findMany.mockResolvedValue([{ netSalary: 10000 }]);

    const bi = await service.getExecutiveBiReport('tenant-1');

    expect(bi.financials.totalRevenue).toBe(50000);
    expect(bi.financials.cashCollected).toBe(35000);
    expect(bi.financials.accountsReceivable).toBe(15000);
    expect(bi.financials.accountsPayable).toBe(8000);
    expect(bi.financials.netOperatingMargin).toBe(35000); // 50000 - (5000 + 10000)
    expect(bi.sales.conversionRate).toBe(50);
    expect(bi.operations.deliveryRate).toBe(50);
    expect(bi.workforce.attendanceRate).toBe(50);
    expect(bi.supplyChain.inventoryValuation).toBe(400);
    expect(bi.supplyChain.lowStockItems).toBe(1);
    expect(bi.monthlyTrends).toHaveLength(6);
  });
});
