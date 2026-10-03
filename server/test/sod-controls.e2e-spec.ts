import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@prisma/client';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/database';
import { SoDService } from '../src/modules/sod/sod.service';

describe('Segregation of Duties (SoD) Controls (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let sodService: SoDService;

  let tenantAId: string;
  let adminAId: string;
  let adminAToken: string;
  let user1Id: string;
  let user2Id: string;

  let tenantBId: string;
  let adminBId: string;
  let adminBToken: string;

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
    sodService = app.get(SoDService);

    const secret =
      process.env.JWT_SECRET || 'super-secret-jwt-key-change-in-production';

    // 1. Create Tenant A
    const tenantA = await prisma.tenant.create({
      data: {
        name: 'SoD Test Tenant A',
        slug: `sod-tenant-a-${Date.now()}`,
      },
    });
    tenantAId = tenantA.id;

    // Admin in Tenant A
    const adminA = await prisma.user.create({
      data: {
        fullName: 'SoD Admin A',
        email: `sod-admin-a-${Date.now()}@example.com`,
        password: 'password123',
        role: UserRole.ADMIN,
        tenantId: tenantAId,
      },
    });
    adminAId = adminA.id;
    adminAToken = jwtService.sign(
      { sub: adminA.id, email: adminA.email, role: adminA.role, tenantId: tenantAId },
      { secret },
    );

    // Normal User 1 in Tenant A
    const user1 = await prisma.user.create({
      data: {
        fullName: 'Finance Operator 1',
        email: `operator1-${Date.now()}@example.com`,
        password: 'password123',
        role: UserRole.EMPLOYEE,
        tenantId: tenantAId,
      },
    });
    user1Id = user1.id;

    // Normal User 2 in Tenant A
    const user2 = await prisma.user.create({
      data: {
        fullName: 'Accountant 2',
        email: `accountant2-${Date.now()}@example.com`,
        password: 'password123',
        role: UserRole.EMPLOYEE,
        tenantId: tenantAId,
      },
    });
    user2Id = user2.id;

    // 2. Create Tenant B for isolation checks
    const tenantB = await prisma.tenant.create({
      data: {
        name: 'SoD Test Tenant B',
        slug: `sod-tenant-b-${Date.now()}`,
      },
    });
    tenantBId = tenantB.id;

    const adminB = await prisma.user.create({
      data: {
        fullName: 'SoD Admin B',
        email: `sod-admin-b-${Date.now()}@example.com`,
        password: 'password123',
        role: UserRole.ADMIN,
        tenantId: tenantBId,
      },
    });
    adminBId = adminB.id;
    adminBToken = jwtService.sign(
      { sub: adminB.id, email: adminB.email, role: adminB.role, tenantId: tenantBId },
      { secret },
    );
  });

  afterAll(async () => {
    // Cleanup
    await (prisma as any).soDConflictLog?.deleteMany({
      where: { tenantId: { in: [tenantAId, tenantBId] } },
    });
    await prisma.userRoleAssignment.deleteMany({
      where: { tenantId: { in: [tenantAId, tenantBId] } },
    });
    await prisma.role.deleteMany({
      where: { tenantId: { in: [tenantAId, tenantBId] } },
    });
    await prisma.activityLog.deleteMany({
      where: { tenantId: { in: [tenantAId, tenantBId] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [adminAId, user1Id, user2Id, adminBId] } },
    });
    await prisma.tenant.deleteMany({
      where: { id: { in: [tenantAId, tenantBId] } },
    });
    await app.close();
  });

  describe('GET /roles/sod/rules', () => {
    it('should return configured SoD conflict rules', async () => {
      const res = await request(app.getHttpServer())
        .get('/roles/sod/rules')
        .set('Authorization', `Bearer ${adminAToken}`)
        .expect(200);

      const rules = res.body.data || res.body;
      expect(Array.isArray(rules)).toBe(true);
      const ruleNames = rules.map((r: any) => r.name);
      expect(ruleNames).toContain('vendor_payment_conflict');
      expect(ruleNames).toContain('journal_entry_conflict');
    });
  });

  describe('POST /roles - Role Creation & Validation', () => {
    it('should reject role creation when permissions within the role conflict', async () => {
      const res = await request(app.getHttpServer())
        .post('/roles')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          name: 'Super Controller',
          description: 'Has conflicting permissions internally',
          permissions: ['create_journal_entry', 'approve_journal_entry'],
        })
        .expect(400);

      const body = res.body;
      const message = body.message || body;
      expect(JSON.stringify(message)).toContain('journal_entry_conflict');
    });

    it('should create valid non-conflicting roles successfully', async () => {
      // Role 1: Vendor Creator
      const resVendor = await request(app.getHttpServer())
        .post('/roles')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          name: 'Vendor Specialist',
          description: 'Can onboard and edit vendors',
          permissions: ['create_vendor', 'view_vendors'],
        })
        .expect(201);
      expect(resVendor.body.data?.name || resVendor.body.name).toBe('Vendor Specialist');

      // Role 2: Payment Approver
      const resPayment = await request(app.getHttpServer())
        .post('/roles')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          name: 'Disbursement Approver',
          description: 'Can approve outgoing vendor payments',
          permissions: ['approve_payment', 'view_payments'],
        })
        .expect(201);
      expect(resPayment.body.data?.name || resPayment.body.name).toBe('Disbursement Approver');

      // Role 3: Auditor (Neutral)
      const resAuditor = await request(app.getHttpServer())
        .post('/roles')
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({
          name: 'Internal Auditor',
          description: 'Can view reports and logs',
          permissions: ['view_reports', 'view_audit_logs'],
        })
        .expect(201);
      expect(resAuditor.body.data?.name || resAuditor.body.name).toBe('Internal Auditor');
    });
  });

  describe('POST /roles/:id/assign-user - SoD Enforcement', () => {
    let vendorRoleId: string;
    let paymentRoleId: string;
    let auditorRoleId: string;

    beforeAll(async () => {
      const roles = await prisma.role.findMany({ where: { tenantId: tenantAId } });
      vendorRoleId = roles.find((r) => r.name === 'Vendor Specialist')!.id;
      paymentRoleId = roles.find((r) => r.name === 'Disbursement Approver')!.id;
      auditorRoleId = roles.find((r) => r.name === 'Internal Auditor')!.id;
    });

    it('should allow assigning initial role to user (200/201)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/roles/${vendorRoleId}/assign-user`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({ userId: user1Id })
        .expect(201);

      const assignment = res.body.data || res.body;
      expect(assignment.userId).toBe(user1Id);
      expect(assignment.roleId).toBe(vendorRoleId);
    });

    it('should allow assigning non-conflicting second role to user (200/201)', async () => {
      const res = await request(app.getHttpServer())
        .post(`/roles/${auditorRoleId}/assign-user`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({ userId: user1Id })
        .expect(201);

      const assignment = res.body.data || res.body;
      expect(assignment.userId).toBe(user1Id);
      expect(assignment.roleId).toBe(auditorRoleId);
    });

    it('should REJECT assigning conflicting role with 403 Forbidden and conflict details', async () => {
      // User 1 already has 'create_vendor'. Attempting to assign 'Disbursement Approver' ('approve_payment')
      const res = await request(app.getHttpServer())
        .post(`/roles/${paymentRoleId}/assign-user`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({ userId: user1Id })
        .expect(403);

      const body = res.body;
      const responseStr = JSON.stringify(body);
      expect(responseStr).toContain('vendor_payment_conflict');
      expect(responseStr).toContain('approve_payment');
    });

    it('should record prevented conflict in SoD conflict log and audit log', async () => {
      // Verify SoDConflictLog table
      const conflictLog = await (prisma as any).soDConflictLog.findFirst({
        where: {
          tenantId: tenantAId,
          userId: user1Id,
          conflictRule: 'vendor_payment_conflict',
        },
      });

      expect(conflictLog).toBeDefined();
      expect(conflictLog!.attemptedPermission).toBe('approve_payment');

      // Verify ActivityLog table
      const activityLog = await prisma.activityLog.findFirst({
        where: {
          tenantId: tenantAId,
          action: 'SOD_CONFLICT_PREVENTED',
          userId: user1Id,
        },
      });

      expect(activityLog).toBeDefined();
      expect(activityLog!.description).toContain('vendor_payment_conflict');
    });

    it('should allow assignment after conflicting role is unassigned', async () => {
      // Unassign User 1 from 'Vendor Specialist'
      await request(app.getHttpServer())
        .post(`/roles/${vendorRoleId}/unassign-user`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({ userId: user1Id })
        .expect(201);

      // Now assigning 'Disbursement Approver' should succeed with 201
      const res = await request(app.getHttpServer())
        .post(`/roles/${paymentRoleId}/assign-user`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({ userId: user1Id })
        .expect(201);

      const assignment = res.body.data || res.body;
      expect(assignment.userId).toBe(user1Id);
      expect(assignment.roleId).toBe(paymentRoleId);
    });

    it('should enforce journal entry SoD conflict for separate user', async () => {
      // Create GL roles
      const roleGLCreate = await prisma.role.create({
        data: {
          tenantId: tenantAId,
          name: 'GL Bookkeeper',
          permissions: ['create_journal_entry'],
        },
      });

      const roleGLApprove = await prisma.role.create({
        data: {
          tenantId: tenantAId,
          name: 'GL Approver',
          permissions: ['approve_journal_entry'],
        },
      });

      // Assign GL Bookkeeper to User 2 -> Success
      await request(app.getHttpServer())
        .post(`/roles/${roleGLCreate.id}/assign-user`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({ userId: user2Id })
        .expect(201);

      // Assign GL Approver to User 2 -> 403 Forbidden
      const res = await request(app.getHttpServer())
        .post(`/roles/${roleGLApprove.id}/assign-user`)
        .set('Authorization', `Bearer ${adminAToken}`)
        .send({ userId: user2Id })
        .expect(403);

      expect(JSON.stringify(res.body)).toContain('journal_entry_conflict');
    });
  });

  describe('Multi-tenant Isolation', () => {
    it('should prevent cross-tenant role assignment', async () => {
      const roleInA = await prisma.role.findFirst({ where: { tenantId: tenantAId } });

      // Admin B tries to assign Role from Tenant A
      await request(app.getHttpServer())
        .post(`/roles/${roleInA!.id}/assign-user`)
        .set('Authorization', `Bearer ${adminBToken}`)
        .send({ userId: adminBId })
        .expect(404);
    });
  });
});

