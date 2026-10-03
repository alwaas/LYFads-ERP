import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe, VersioningType } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { handleApiVersioning } from '../src/common/versioning/api-versioning.middleware';
import { PrismaService } from '../src/database';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';
import bcrypt from 'bcrypt';

describe('POST Requests Across All Deep Layers (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let tenantId: string;
  let userId: string;
  let token: string;
  let clientId: string;
  let productId: string;
  let vendorId: string;
  let employeeId: string;
  let invoiceId: string;
  let projectId: string;
  let taskId: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    
    // Production setup from main.ts:
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.setGlobalPrefix('api', { exclude: ['health', 'metrics'] });
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    app.use(handleApiVersioning);

    await app.init();

    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);

    const secret =
      process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production';

    const tenant = await prisma.tenant.create({
      data: {
        name: 'Post Deep Layer Tenant',
        slug: `post-deep-${Date.now()}`,
      },
    });
    tenantId = tenant.id;

    const hashedPassword = await bcrypt.hash('password123', 10);
    const user = await prisma.user.create({
      data: {
        fullName: 'Deep Layer User',
        email: `deeplayer-${Date.now()}@example.com`,
        password: hashedPassword,
        role: UserRole.ADMIN,
        tenantId,
      },
    });
    userId = user.id;

    token = jwtService.sign(
      { sub: user.id, email: user.email, role: user.role, tenantId },
      { secret },
    );
  });

  afterAll(async () => {
    await prisma.dailyWorkReport.deleteMany({ where: { tenantId } });
    await prisma.timesheet.deleteMany({ where: { tenantId } });
    await prisma.comment.deleteMany({ where: { tenantId } });
    await prisma.attachment.deleteMany({ where: { tenantId } });
    await prisma.milestone.deleteMany({ where: { tenantId } });
    await prisma.task.deleteMany({ where: { tenantId } });
    await prisma.salesOrderItem.deleteMany({ where: { salesOrder: { tenantId } } });
    await prisma.salesOrder.deleteMany({ where: { tenantId } });
    await prisma.purchaseOrderItem.deleteMany({ where: { purchaseOrder: { tenantId } } });
    await prisma.purchaseOrder.deleteMany({ where: { tenantId } });
    await prisma.payroll.deleteMany({ where: { tenantId } });
    await prisma.fixedAsset.deleteMany({ where: { tenantId } });
    await prisma.journalEntryLine.deleteMany({ where: { journalEntry: { tenantId } } });
    await prisma.journalEntry.deleteMany({ where: { tenantId } });
    await prisma.leave.deleteMany({ where: { tenantId } });
    await prisma.invoiceItem.deleteMany({ where: { tenantId } });
    await prisma.payment.deleteMany({ where: { tenantId } });
    await prisma.invoice.deleteMany({ where: { tenantId } });
    await prisma.project.deleteMany({ where: { tenantId } });
    await prisma.expense.deleteMany({ where: { tenantId } });
    await prisma.product.deleteMany({ where: { tenantId } });
    await prisma.vendor.deleteMany({ where: { tenantId } });
    await prisma.lead.deleteMany({ where: { tenantId } });
    await prisma.employee.deleteMany({ where: { tenantId } });
    await prisma.client.deleteMany({ where: { tenantId } });
    await prisma.user.deleteMany({ where: { tenantId } });
    await prisma.tenant.deleteMany({ where: { id: tenantId } });
    await app.close();
  });

  it('POST /auth/login - should authenticate successfully (200/201)', async () => {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: user!.email, password: 'password123' })
      .expect(200);

    expect(
      res.body.accessToken ||
        res.body.data?.accessToken ||
        res.body.data?.token ||
        res.body.token,
    ).toBeDefined();
  });

  it('POST /clients - should create client without requiring tenantId in body (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Enterprise Client Corp',
        contactPerson: 'Jane Doe',
        email: `client-${Date.now()}@example.com`,
        phone: '1234567890',
      })
      .expect(201);

    const client = res.body.data || res.body;
    expect(client.id).toBeDefined();
    clientId = client.id;
  });

  it('POST /products - should create product without requiring tenantId (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        sku: `SKU-${Date.now()}`,
        name: 'ERP Software License',
        purchasePrice: 100,
        sellingPrice: 250,
      })
      .expect(201);

    const product = res.body.data || res.body;
    expect(product.id).toBeDefined();
    productId = product.id;
  });

  it('POST /vendors - should create vendor without requiring tenantId (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/vendors')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Global Cloud Services',
        email: `vendor-${Date.now()}@example.com`,
      })
      .expect(201);

    const vendor = res.body.data || res.body;
    expect(vendor.id).toBeDefined();
    vendorId = vendor.id;
  });

  it('POST /crm/leads - should create lead without requiring tenantId (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/crm/leads')
      .set('Authorization', `Bearer ${token}`)
      .send({
        companyName: 'Prospective Client LLC',
        contactPerson: 'Alex Smith',
        email: `lead-${Date.now()}@example.com`,
      })
      .expect(201);

    const lead = res.body.data || res.body;
    expect(lead.id).toBeDefined();
  });

  it('POST /employees - should create employee without requiring tenantId (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/employees')
      .set('Authorization', `Bearer ${token}`)
      .send({
        fullName: 'Dev Engineer',
        email: `dev-${Date.now()}@example.com`,
        password: 'password123',
        role: 'EMPLOYEE',
        employeeCode: `EMP-${Date.now()}`,
      })
      .expect(201);

    const employee = res.body.data || res.body;
    expect(employee.id).toBeDefined();
    employeeId = employee.id;
  });

  it('POST /invoices - should create invoice with items array (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/invoices')
      .set('Authorization', `Bearer ${token}`)
      .send({
        clientId,
        issueDate: new Date().toISOString().split('T')[0],
        dueDate: new Date(Date.now() + 86400000 * 15).toISOString().split('T')[0],
        status: 'DRAFT',
        items: [
          {
            description: 'Custom ERP Implementation',
            quantity: 1,
            unitPrice: 1500,
          },
        ],
      })
      .expect(201);

    const invoice = res.body.data || res.body;
    expect(invoice.id).toBeDefined();
    invoiceId = invoice.id;
  });

  it('POST /payments - should create payment accepting number amount & method/paymentMethod (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        invoiceId,
        amount: 500,
        paymentDate: new Date().toISOString().split('T')[0],
        method: 'BANK_TRANSFER',
      })
      .expect(201);

    const payment = res.body.data || res.body;
    expect(payment.id).toBeDefined();
    expect(Number(payment.amount)).toBe(500);
  });

  it('POST /expenses - should create expense with number amount and empty string fallbacks (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        description: 'Server Infrastructure Cost',
        amount: 150,
        expenseDate: new Date().toISOString().split('T')[0],
        category: 'UTILITIES',
        paymentMethod: 'CARD',
        vendor: 'AWS Cloud',
        vendorId: '',
        receiptUrl: '',
      })
      .expect(201);

    const expense = res.body.data || res.body;
    expect(expense.id).toBeDefined();
  });

  it('POST /projects - should create project with numeric budget and optional code (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({
        clientId,
        name: 'Q4 Digital Marketing Campaign',
        budget: 15000,
        managerId: '',
      })
      .expect(201);

    const project = res.body.data || res.body;
    expect(project.id).toBeDefined();
    projectId = project.id;
  });

  it('POST /tasks - should create task with estimatedHours and optional code (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/tasks')
      .set('Authorization', `Bearer ${token}`)
      .send({
        projectId,
        title: 'Build Landing Page',
        estimatedHours: 12,
        employeeId: '',
        dueDate: '',
      })
      .expect(201);

    const task = res.body.data || res.body;
    expect(task.id).toBeDefined();
    taskId = task.id;
  });

  it('POST /purchase-orders - should create purchase order with items array (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/purchase-orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        vendorId,
        title: 'Cloud Infrastructure Purchase',
        orderDate: new Date().toISOString().split('T')[0],
        expectedDeliveryDate: '',
        items: [
          {
            description: 'Compute Instances',
            quantity: 5,
            unitPrice: 100,
          },
        ],
      })
      .expect(201);

    const po = res.body.data || res.body;
    expect(po.id).toBeDefined();
  });

  it('POST /sales-orders - should create sales order with items array (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/sales-orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        clientId,
        orderDate: new Date().toISOString().split('T')[0],
        expectedDeliveryDate: '',
        items: [
          {
            productId,
            description: 'Software License',
            quantity: 2,
            unitPrice: 250,
          },
        ],
      })
      .expect(201);

    const so = res.body.data || res.body;
    expect(so.id).toBeDefined();
  });

  it('POST /payroll - should create payroll accepting numeric amounts (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/payroll')
      .set('Authorization', `Bearer ${token}`)
      .send({
        employeeId,
        month: 10,
        year: 2026,
        basicSalary: 45000,
        netSalary: 40000,
        hra: 5000,
        pf: 2000,
      })
      .expect(201);

    const payroll = res.body.data || res.body;
    expect(payroll.id).toBeDefined();
  });

  it('POST /fixed-assets - should create fixed asset with auto-generated code (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/fixed-assets')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Core Router & Switch',
        acquisitionDate: new Date().toISOString().split('T')[0],
        cost: 12000,
        usefulLifeMonths: 48,
        salvageValue: 500,
      })
      .expect(201);

    const asset = res.body.data || res.body;
    expect(asset.id).toBeDefined();
  });

  it('POST /comments - should create comment with fallback userId (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/comments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        message: 'Task requirements reviewed and approved.',
        projectId,
        taskId: '',
      })
      .expect(201);

    const comment = res.body.data || res.body;
    expect(comment.id).toBeDefined();
  });

  it('POST /daily-work-reports - should create daily work report with empty string fallbacks (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/daily-work-reports')
      .set('Authorization', `Bearer ${token}`)
      .send({
        employeeId,
        reportDate: new Date().toISOString().split('T')[0],
        todayWork: 'API optimization and bug fixes',
        hoursWorked: 8,
        projectId: '',
        taskId: '',
      })
      .expect(201);

    const report = res.body.data || res.body;
    expect(report.id).toBeDefined();
  });

  it('POST /milestones - should create milestone with numeric progress (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/milestones')
      .set('Authorization', `Bearer ${token}`)
      .send({
        projectId,
        title: 'Beta Testing Phase',
        startDate: new Date().toISOString().split('T')[0],
        deadline: new Date(Date.now() + 86400000 * 30).toISOString().split('T')[0],
        progress: 50,
      })
      .expect(201);

    const milestone = res.body.data || res.body;
    expect(milestone.id).toBeDefined();
  });

  it('POST /leaves - should create leave request with remarks fallback (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/leaves')
      .set('Authorization', `Bearer ${token}`)
      .send({
        employeeId,
        leaveType: 'CASUAL',
        startDate: '2026-11-01',
        endDate: '2026-11-02',
        reason: 'Personal errands',
        remarks: '',
      })
      .expect(201);

    const leave = res.body.data || res.body;
    expect(leave.id).toBeDefined();
  });

  it('POST /gl/journal-entries - should create balanced journal entry (200/201)', async () => {
    const res = await request(app.getHttpServer())
      .post('/gl/journal-entries')
      .set('Authorization', `Bearer ${token}`)
      .send({
        description: 'Monthly Retainer Revenue',
        lines: [
          {
            accountCode: '1010',
            accountName: 'Operating Cash',
            debit: 5000,
            credit: 0,
          },
          {
            accountCode: '4010',
            accountName: 'Retainer Revenue',
            debit: 0,
            credit: 5000,
          },
        ],
      })
      .expect(201);

    const entry = res.body.data || res.body;
    expect(entry.id).toBeDefined();
  });
});
