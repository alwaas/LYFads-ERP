import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== CHECKING TABLE COUNTS ===');
  const counts: Record<string, number> = {
    Tenant: await prisma.tenant.count(),
    User: await prisma.user.count(),
    TenantMembership: await prisma.tenantMembership.count(),
    Employee: await prisma.employee.count(),
    Role: await prisma.role.count(),
    UserRoleAssignment: await prisma.userRoleAssignment.count(),
    UserPermission: await prisma.userPermission.count(),
    Client: await prisma.client.count(),
    Vendor: await prisma.vendor.count(),
    Product: await prisma.product.count(),
    Inventory: await prisma.inventory.count(),
    StockMovement: await prisma.stockMovement.count(),
    Project: await prisma.project.count(),
    Milestone: await prisma.milestone.count(),
    Task: await prisma.task.count(),
    Comment: await prisma.comment.count(),
    Attachment: await prisma.attachment.count(),
    Timesheet: await prisma.timesheet.count(),
    DailyWorkReport: await prisma.dailyWorkReport.count(),
    Attendance: await prisma.attendance.count(),
    Leave: await prisma.leave.count(),
    Lead: await prisma.lead.count(),
    FollowUp: await prisma.followUp.count(),
    Payroll: await prisma.payroll.count(),
    SalesOrder: await prisma.salesOrder.count(),
    SalesOrderItem: await prisma.salesOrderItem.count(),
    PurchaseOrder: await prisma.purchaseOrder.count(),
    PurchaseOrderItem: await prisma.purchaseOrderItem.count(),
    Invoice: await prisma.invoice.count(),
    InvoiceItem: await prisma.invoiceItem.count(),
    Payment: await prisma.payment.count(),
    PaymentAllocation: await prisma.paymentAllocation.count(),
    Expense: await prisma.expense.count(),
    JournalEntry: await prisma.journalEntry.count(),
    JournalEntryLine: await prisma.journalEntryLine.count(),
    FixedAsset: await prisma.fixedAsset.count(),
    DepreciationSchedule: await prisma.depreciationSchedule.count(),
    AssetDisposal: await prisma.assetDisposal.count(),
    Notification: await prisma.notification.count(),
    ActivityLog: await prisma.activityLog.count(),
    Subscription: await prisma.subscription.count(),
    TenantConfig: await prisma.tenantConfig.count(),
    IdempotencyKey: await prisma.idempotencyKey.count(),
    ProcessedWebhookEvent: await prisma.processedWebhookEvent.count(),
    FailedWebhook: await prisma.failedWebhook.count(),
    ExportJob: await prisma.exportJob.count(),
    SoDConflictLog: await prisma.soDConflictLog.count(),
  };

  console.table(counts);

  const tenants = await prisma.tenant.findMany({ select: { id: true, name: true, slug: true } });
  console.log('Existing Tenants:', tenants);

  const users = await prisma.user.findMany({ select: { id: true, email: true, role: true, tenantId: true } });
  console.log('Existing Users:', users);

  await prisma.$disconnect();
}

main().catch(async (e) => {
  console.error(e);
  await prisma.$disconnect();
  process.exit(1);
});

