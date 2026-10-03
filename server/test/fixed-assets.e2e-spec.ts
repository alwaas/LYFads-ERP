import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { JwtService } from '@nestjs/jwt';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database';

describe('Fixed Assets Module (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;

  let tenantId: string;
  let userId: string;
  let authToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    jwtService = app.get(JwtService);

    const tenant = await prisma.tenant.create({
      data: {
        name: 'Fixed Assets Test Tenant',
        slug: `fa-tenant-${Date.now()}`,
      },
    });
    tenantId = tenant.id;

    const user = await prisma.user.create({
      data: {
        fullName: 'FA Admin User',
        email: `fa-admin-${Date.now()}@example.com`,
        password: 'password123',
        role: 'ADMIN',
        tenantId,
      },
    });
    userId = user.id;

    authToken = jwtService.sign(
      { sub: userId, email: user.email, role: 'ADMIN', tenantId },
      { secret: process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production' },
    );
  });

  afterAll(async () => {
    try {
      await prisma.assetDisposal.deleteMany({ where: { tenantId } });
      await prisma.depreciationSchedule.deleteMany({ where: { tenantId } });
      await prisma.fixedAsset.deleteMany({ where: { tenantId } });
      await prisma.journalEntryLine.deleteMany({ where: { journalEntry: { tenantId } } });
      await prisma.journalEntry.deleteMany({ where: { tenantId } });
      await prisma.user.deleteMany({ where: { tenantId } });
      await prisma.tenant.deleteMany({ where: { id: tenantId } });
    } catch (_) {}
    await app.close();
  });

  describe('5.1 Asset Creation & Register', () => {
    it('should create a fixed asset and initialize with zero accumulated depreciation', async () => {
      const assetData = {
        assetCode: `AST-MCH-${Date.now()}`,
        name: 'CNC Milling Machine',
        category: 'MACHINERY',
        acquisitionDate: '2026-01-01T00:00:00.000Z',
        cost: 120000,
        depreciationMethod: 'SLM',
        usefulLifeMonths: 12,
        salvageValue: 0,
      };

      const res = await request(app.getHttpServer())
        .post('/fixed-assets')
        .set('Authorization', `Bearer ${authToken}`)
        .send(assetData)
        .expect(201);

      const data = res.body.data || res.body;
      expect(data.id).toBeDefined();
      expect(data.assetCode).toBe(assetData.assetCode);
      expect(Number(data.cost)).toBe(120000);
      expect(Number(data.bookValue)).toBe(120000);
      expect(Number(data.accumulatedDepreciation)).toBe(0);
      expect(data.status).toBe('ACTIVE');
    });

    it('should list all assets for the tenant via GET /fixed-assets', async () => {
      const res = await request(app.getHttpServer())
        .get('/fixed-assets')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      const data = res.body.data || res.body;
      expect(Array.isArray(data)).toBe(true);
      expect(data.length).toBeGreaterThanOrEqual(1);
    });
  });

  describe('5.2 Monthly Depreciation & GL Posting', () => {
    it('should calculate monthly depreciation, post GL entry, and update asset book value', async () => {
      // Create asset specifically for depreciation run
      const asset = await prisma.fixedAsset.create({
        data: {
          tenantId,
          assetCode: `AST-DEP-${Date.now()}`,
          name: 'Server Rack Cluster',
          category: 'IT_HARDWARE',
          acquisitionDate: new Date('2026-01-01'),
          cost: 60000,
          depreciationMethod: 'SLM',
          usefulLifeMonths: 12, // 60,000 / 12 = 5,000 per month
          salvageValue: 0,
          accumulatedDepreciation: 0,
          bookValue: 60000,
          status: 'ACTIVE',
        },
      });

      const res = await request(app.getHttpServer())
        .post('/fixed-assets/depreciation/run?month=2026-01')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(201);

      const data = res.body.data || res.body;
      expect(data.month).toBe('2026-01');
      expect(data.processed).toBeGreaterThanOrEqual(1);

      const assetResult = data.results.find((r: any) => r.assetId === asset.id);
      expect(assetResult).toBeDefined();
      expect(assetResult.skipped).toBe(false);
      expect(assetResult.depreciationAmount).toBe(5000);
      expect(assetResult.newBookValue).toBe(55000);
      expect(assetResult.glEntryId).toBeDefined();

      // Verify GL Journal Entry in database
      const glEntry = await prisma.journalEntry.findUnique({
        where: { id: assetResult.glEntryId },
        include: { lines: true },
      });

      expect(glEntry).toBeDefined();
      expect(glEntry!.status).toBe('POSTED');
      expect(glEntry!.lines.length).toBe(2);

      const debitLine = glEntry!.lines.find((l) => Number(l.debit) > 0);
      const creditLine = glEntry!.lines.find((l) => Number(l.credit) > 0);

      expect(debitLine?.accountCode).toBe('6010'); // Depreciation Expense
      expect(Number(debitLine?.debit)).toBe(5000);

      expect(creditLine?.accountCode).toBe('1590'); // Accumulated Depreciation
      expect(Number(creditLine?.credit)).toBe(5000);

      // Verify asset updated in database
      const updatedAsset = await prisma.fixedAsset.findUnique({ where: { id: asset.id } });
      expect(Number(updatedAsset?.accumulatedDepreciation)).toBe(5000);
      expect(Number(updatedAsset?.bookValue)).toBe(55000);
    });

    it('should be idempotent and skip assets already depreciated for the given month', async () => {
      const res = await request(app.getHttpServer())
        .post('/fixed-assets/depreciation/run?month=2026-01')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(201);

      const data = res.body.data || res.body;
      expect(data.month).toBe('2026-01');
      // Every asset that was already processed in 2026-01 must be skipped
      const skippedEntries = data.results.filter((r: any) => r.skipped === true);
      expect(skippedEntries.length).toBe(data.results.length);
      expect(skippedEntries[0].reason).toContain('already calculated');
    });
  });

  describe('5.3 Asset Disposal & Gain/Loss Calculation', () => {
    it('should dispose asset with a gain, post balanced GL entry, and set status to DISPOSED', async () => {
      // Asset with cost 100,000, 20,000 depreciation -> bookValue = 80,000
      const asset = await prisma.fixedAsset.create({
        data: {
          tenantId,
          assetCode: `AST-DISP-GAIN-${Date.now()}`,
          name: 'Delivery Van',
          category: 'VEHICLES',
          acquisitionDate: new Date('2025-01-01'),
          cost: 100000,
          usefulLifeMonths: 60,
          salvageValue: 0,
          accumulatedDepreciation: 20000,
          bookValue: 80000,
          status: 'ACTIVE',
        },
      });

      // Sell for 95,000 -> Gain = 95,000 - 80,000 = 15,000
      const disposalDto = {
        disposalDate: '2026-06-15T00:00:00.000Z',
        salePrice: 95000,
        notes: 'Sold to third-party buyer at profit',
      };

      const res = await request(app.getHttpServer())
        .post(`/fixed-assets/${asset.id}/dispose`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(disposalDto)
        .expect(201);

      const data = res.body.data || res.body;
      expect(data.asset.status).toBe('DISPOSED');
      expect(Number(data.asset.bookValue)).toBe(0);
      expect(data.gainLoss).toBe(15000);
      expect(data.glEntryId).toBeDefined();

      // Verify disposal GL entry:
      // Debit Cash 95,000
      // Debit Accum Dep 20,000
      // Credit Fixed Assets 100,000
      // Credit Gain on Disposal 15,000
      // Debits (115,000) == Credits (115,000)
      const glEntry = await prisma.journalEntry.findUnique({
        where: { id: data.glEntryId },
        include: { lines: true },
      });

      expect(glEntry).toBeDefined();
      const totalDebit = glEntry!.lines.reduce((s, l) => s + Number(l.debit), 0);
      const totalCredit = glEntry!.lines.reduce((s, l) => s + Number(l.credit), 0);
      expect(totalDebit).toBe(115000);
      expect(totalCredit).toBe(115000);

      const gainLine = glEntry!.lines.find((l) => l.accountCode === '4900');
      expect(gainLine).toBeDefined();
      expect(Number(gainLine?.credit)).toBe(15000);
    });

    it('should dispose asset with a loss and record loss on disposal in GL', async () => {
      // Asset with cost 50,000, 10,000 depreciation -> bookValue = 40,000
      const asset = await prisma.fixedAsset.create({
        data: {
          tenantId,
          assetCode: `AST-DISP-LOSS-${Date.now()}`,
          name: 'Office Projector',
          category: 'ELECTRONICS',
          acquisitionDate: new Date('2025-01-01'),
          cost: 50000,
          usefulLifeMonths: 24,
          salvageValue: 0,
          accumulatedDepreciation: 10000,
          bookValue: 40000,
          status: 'ACTIVE',
        },
      });

      // Sell for 30,000 -> Loss = 30,000 - 40,000 = -10,000
      const disposalDto = {
        disposalDate: '2026-06-20T00:00:00.000Z',
        salePrice: 30000,
        notes: 'Sold at discount due to damage',
      };

      const res = await request(app.getHttpServer())
        .post(`/fixed-assets/${asset.id}/dispose`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(disposalDto)
        .expect(201);

      const data = res.body.data || res.body;
      expect(data.gainLoss).toBe(-10000);

      // Verify disposal GL entry:
      // Debit Cash 30,000
      // Debit Accum Dep 10,000
      // Debit Loss 10,000
      // Credit Fixed Assets 50,000
      // Debits (50,000) == Credits (50,000)
      const glEntry = await prisma.journalEntry.findUnique({
        where: { id: data.glEntryId },
        include: { lines: true },
      });

      expect(glEntry).toBeDefined();
      const totalDebit = glEntry!.lines.reduce((s, l) => s + Number(l.debit), 0);
      const totalCredit = glEntry!.lines.reduce((s, l) => s + Number(l.credit), 0);
      expect(totalDebit).toBe(50000);
      expect(totalCredit).toBe(50000);

      const lossLine = glEntry!.lines.find((l) => l.accountCode === '6900');
      expect(lossLine).toBeDefined();
      expect(Number(lossLine?.debit)).toBe(10000);
    });
  });

  describe('5.4 Fixed Assets Reports', () => {
    it('should generate asset register report via GET /reports/fixed-assets/register', async () => {
      const res = await request(app.getHttpServer())
        .get('/reports/fixed-assets/register')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      const data = res.body.data || res.body;
      expect(data.tenantId).toBe(tenantId);
      expect(data.totalAssets).toBeGreaterThanOrEqual(1);
      expect(data.summary).toBeDefined();
      expect(data.summary.totalCost).toBeGreaterThan(0);
    });

    it('should generate monthly depreciation schedule report via GET /reports/fixed-assets/depreciation', async () => {
      const res = await request(app.getHttpServer())
        .get('/reports/fixed-assets/depreciation?month=2026-01')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      const data = res.body.data || res.body;
      expect(data.tenantId).toBe(tenantId);
      expect(data.month).toBe('2026-01');
      expect(data.totalEntries).toBeGreaterThanOrEqual(1);
      expect(data.totalDepreciation).toBeGreaterThan(0);
      expect(Array.isArray(data.schedules)).toBe(true);
    });
  });
});
