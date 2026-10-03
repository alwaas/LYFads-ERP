import {
  PrismaClient,
  UserRole,
  ProjectStatus,
  ProjectPriority,
  TaskStatus,
  TaskPriority,
  MilestoneStatus,
  MilestonePriority,
  LeaveStatus,
  LeaveType,
  WorkStatus,
  PayrollStatus,
  LeadStatus,
  LeadSource,
  ProductStatus,
  StockMovementType,
  SalesOrderStatus,
  PurchaseOrderStatus,
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
  ExpenseCategory,
  ExpenseStatus,
  VendorStatus,
  JournalEntryStatus,
  SubscriptionStatus,
  SubscriptionTier,
  DepreciationMethod,
  AssetStatus,
  ExportJobStatus,
  FailedWebhookStatus,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function seed() {
  console.log('🚀 Starting Comprehensive Dummy Data Seeding...');

  // 1. TENANTS (Target: >= 5)
  console.log('--> Seeding Tenants...');
  const tenantConfigs = [
    { id: 'cmsrvs3mh0000uc0syv0c2qyk', name: 'LYFads', slug: 'lyfads' },
    { id: 'cm_tenant_acme_corp_001', name: 'Acme Enterprise SaaS', slug: 'acme-saas' },
    { id: 'cm_tenant_nexus_ret_002', name: 'Nexus Global Retail', slug: 'nexus-retail' },
    { id: 'cm_tenant_cloud_wave_003', name: 'CloudWave Digital Systems', slug: 'cloudwave-digital' },
    { id: 'cm_tenant_apex_log_004', name: 'Apex Logistics Solutions', slug: 'apex-logistics' },
  ];

  for (const t of tenantConfigs) {
    await prisma.tenant.upsert({
      where: { slug: t.slug },
      update: { name: t.name },
      create: {
        id: t.id,
        name: t.name,
        slug: t.slug,
        status: 'ACTIVE',
        maxUsers: 50,
        maxStorage: 10240,
      },
    });
  }

  const primaryTenantId = 'cmsrvs3mh0000uc0syv0c2qyk';
  const hashedPassword = await bcrypt.hash('Password123!', 10);

  // 2. USERS (Target: >= 10 in primary tenant)
  console.log('--> Seeding Users...');
  const userDefs = [
    {
      email: 'admin@lyfads.com',
      fullName: 'Super Administrator',
      role: UserRole.SUPER_ADMIN,
    },
    {
      email: 'jasir@lyfads.com',
      fullName: 'Jasir Developer',
      role: UserRole.EMPLOYEE,
    },
    {
      email: 'janani@lyfads.com',
      fullName: 'Janani Frontend Lead',
      role: UserRole.EMPLOYEE,
    },
    {
      email: 'varshani@lyfads.com',
      fullName: 'Varshani QA Specialist',
      role: UserRole.EMPLOYEE,
    },
    {
      email: 'jafar@lyfads.com',
      fullName: 'Jafar Fullstack Engineer',
      role: UserRole.EMPLOYEE,
    },
    {
      email: 'priya.sharma@lyfads.com',
      fullName: 'Priya Sharma',
      role: UserRole.MANAGER,
    },
    {
      email: 'rahul.verma@lyfads.com',
      fullName: 'Rahul Verma',
      role: UserRole.MANAGER,
    },
    {
      email: 'ananya.roy@lyfads.com',
      fullName: 'Ananya Roy',
      role: UserRole.EMPLOYEE,
    },
    {
      email: 'vikram.patel@lyfads.com',
      fullName: 'Vikram Patel',
      role: UserRole.EMPLOYEE,
    },
    {
      email: 'sneha.kulkarni@lyfads.com',
      fullName: 'Sneha Kulkarni',
      role: UserRole.EMPLOYEE,
    },
    {
      email: 'arjun.nair@lyfads.com',
      fullName: 'Arjun Nair',
      role: UserRole.EMPLOYEE,
    },
    {
      email: 'operations.admin@lyfads.com',
      fullName: 'Operations Admin',
      role: UserRole.ADMIN,
    },
  ];

  const users: Record<string, any> = {};
  for (const u of userDefs) {
    users[u.email] = await prisma.user.upsert({
      where: { email: u.email },
      update: { fullName: u.fullName, role: u.role },
      create: {
        fullName: u.fullName,
        email: u.email,
        password: hashedPassword,
        role: u.role,
        isActive: true,
        tenantId: primaryTenantId,
      },
    });

    // Tenant Membership
    await prisma.tenantMembership.upsert({
      where: {
        tenantId_userId: {
          tenantId: primaryTenantId,
          userId: users[u.email].id,
        },
      },
      update: { role: u.role },
      create: {
        tenantId: primaryTenantId,
        userId: users[u.email].id,
        role: u.role,
        status: 'ACTIVE',
      },
    });
  }

  // 3. EMPLOYEES (Target: >= 10)
  console.log('--> Seeding Employees...');
  const employeeDefs = [
    {
      userEmail: 'jasir@lyfads.com',
      code: 'EMP-001',
      dept: 'Engineering',
      desig: 'Senior Fullstack Engineer',
      salary: 95000,
    },
    {
      userEmail: 'janani@lyfads.com',
      code: 'EMP-002',
      dept: 'Engineering',
      desig: 'Frontend Architect',
      salary: 90000,
    },
    {
      userEmail: 'varshani@lyfads.com',
      code: 'EMP-003',
      dept: 'Quality Assurance',
      desig: 'Lead QA Automation Engineer',
      salary: 82000,
    },
    {
      userEmail: 'jafar@lyfads.com',
      code: 'EMP-004',
      dept: 'Engineering',
      desig: 'Backend Systems Engineer',
      salary: 88000,
    },
    {
      userEmail: 'priya.sharma@lyfads.com',
      code: 'EMP-005',
      dept: 'Finance',
      desig: 'Finance & Accounts Manager',
      salary: 110000,
    },
    {
      userEmail: 'rahul.verma@lyfads.com',
      code: 'EMP-006',
      dept: 'Human Resources',
      desig: 'HR & People Operations Manager',
      salary: 105000,
    },
    {
      userEmail: 'ananya.roy@lyfads.com',
      code: 'EMP-007',
      dept: 'Engineering',
      desig: 'DevOps & Cloud Engineer',
      salary: 92000,
    },
    {
      userEmail: 'vikram.patel@lyfads.com',
      code: 'EMP-008',
      dept: 'Design',
      desig: 'Senior UI/UX Product Designer',
      salary: 86000,
    },
    {
      userEmail: 'sneha.kulkarni@lyfads.com',
      code: 'EMP-009',
      dept: 'Sales & Marketing',
      desig: 'Enterprise Sales Executive',
      salary: 85000,
    },
    {
      userEmail: 'arjun.nair@lyfads.com',
      code: 'EMP-010',
      dept: 'Supply Chain',
      desig: 'Inventory & Procurement Lead',
      salary: 80000,
    },
  ];

  const employees: Record<string, any> = {};
  for (const ed of employeeDefs) {
    const usr = users[ed.userEmail];
    employees[ed.code] = await prisma.employee.upsert({
      where: { userId: usr.id },
      update: {
        employeeCode: ed.code,
        department: ed.dept,
        designation: ed.desig,
        salary: ed.salary,
      },
      create: {
        employeeCode: ed.code,
        userId: usr.id,
        tenantId: primaryTenantId,
        department: ed.dept,
        designation: ed.desig,
        salary: ed.salary,
        joiningDate: new Date('2024-01-15'),
        phone: '+91 98765 43210',
        address: 'MG Road Silicon Hub',
        city: 'Bengaluru',
        state: 'Karnataka',
        country: 'India',
        pincode: '560001',
      },
    });
  }

  // 4. ROLES, USER ROLE ASSIGNMENTS & DIRECT PERMISSIONS (Target: >= 7)
  console.log('--> Seeding Roles & Permissions...');
  const roleDefs = [
    {
      name: 'Finance Administrator',
      description: 'Full accounting, invoices, and payments access',
      permissions: ['invoices:create', 'invoices:view', 'payments:create', 'gl:create', 'expenses:approve'],
    },
    {
      name: 'HR & People Manager',
      description: 'Manages employees, leaves, and payroll',
      permissions: ['employees:create', 'employees:edit', 'leaves:approve', 'payroll:create', 'payroll:approve'],
    },
    {
      name: 'Project Director',
      description: 'Manages projects, milestones, tasks, and deliverables',
      permissions: ['projects:create', 'projects:edit', 'tasks:create', 'tasks:edit', 'milestones:create'],
    },
    {
      name: 'Supply Chain Controller',
      description: 'Controls inventory, products, and stock movements',
      permissions: ['products:create', 'inventory:edit', 'stock_movements:create', 'purchase_orders:create'],
    },
    {
      name: 'Procurement Specialist',
      description: 'Manages vendors and purchase requisitions',
      permissions: ['vendors:create', 'vendors:edit', 'purchase_orders:create', 'purchase_orders:approve'],
    },
    {
      name: 'Sales Account Executive',
      description: 'Handles leads, clients, and sales orders',
      permissions: ['leads:create', 'clients:create', 'sales_orders:create', 'invoices:create'],
    },
    {
      name: 'General Contributor',
      description: 'Standard employee tasks, attendance, and reports',
      permissions: ['tasks:view', 'attendance:create', 'leaves:create', 'daily_reports:create'],
    },
  ];

  const roles: Record<string, any> = {};
  for (const r of roleDefs) {
    roles[r.name] = await prisma.role.upsert({
      where: {
        tenantId_name: {
          tenantId: primaryTenantId,
          name: r.name,
        },
      },
      update: { permissions: r.permissions },
      create: {
        name: r.name,
        description: r.description,
        permissions: r.permissions,
        tenantId: primaryTenantId,
      },
    });
  }

  // Role Assignments (Target: >= 8)
  const roleAssignments = [
    { userEmail: 'priya.sharma@lyfads.com', roleName: 'Finance Administrator' },
    { userEmail: 'rahul.verma@lyfads.com', roleName: 'HR & People Manager' },
    { userEmail: 'operations.admin@lyfads.com', roleName: 'Project Director' },
    { userEmail: 'arjun.nair@lyfads.com', roleName: 'Supply Chain Controller' },
    { userEmail: 'arjun.nair@lyfads.com', roleName: 'Procurement Specialist' },
    { userEmail: 'sneha.kulkarni@lyfads.com', roleName: 'Sales Account Executive' },
    { userEmail: 'jasir@lyfads.com', roleName: 'General Contributor' },
    { userEmail: 'janani@lyfads.com', roleName: 'General Contributor' },
    { userEmail: 'jafar@lyfads.com', roleName: 'General Contributor' },
    { userEmail: 'ananya.roy@lyfads.com', roleName: 'General Contributor' },
  ];

  for (const ra of roleAssignments) {
    const usr = users[ra.userEmail];
    const rol = roles[ra.roleName];
    if (usr && rol) {
      await prisma.userRoleAssignment.upsert({
        where: {
          userId_roleId: {
            userId: usr.id,
            roleId: rol.id,
          },
        },
        update: {},
        create: {
          userId: usr.id,
          roleId: rol.id,
          tenantId: primaryTenantId,
        },
      });
    }
  }

  // Direct User Permissions (Target: >= 10)
  const directPermissions = [
    { userEmail: 'jasir@lyfads.com', perm: 'code:commit' },
    { userEmail: 'jasir@lyfads.com', perm: 'deploy:staging' },
    { userEmail: 'janani@lyfads.com', perm: 'ui:review' },
    { userEmail: 'varshani@lyfads.com', perm: 'qa:signoff' },
    { userEmail: 'jafar@lyfads.com', perm: 'db:migrate' },
    { userEmail: 'priya.sharma@lyfads.com', perm: 'audit:export' },
    { userEmail: 'rahul.verma@lyfads.com', perm: 'attendance:override' },
    { userEmail: 'ananya.roy@lyfads.com', perm: 'infra:scale' },
    { userEmail: 'vikram.patel@lyfads.com', perm: 'assets:upload' },
    { userEmail: 'sneha.kulkarni@lyfads.com', perm: 'discount:override' },
  ];

  for (const dp of directPermissions) {
    const usr = users[dp.userEmail];
    if (usr) {
      await prisma.userPermission.upsert({
        where: {
          userId_permission: {
            userId: usr.id,
            permission: dp.perm,
          },
        },
        update: {},
        create: {
          userId: usr.id,
          tenantId: primaryTenantId,
          permission: dp.perm,
        },
      });
    }
  }

  // SoD Conflict Logs (Target: >= 6)
  const sodConflicts = [
    {
      userEmail: 'arjun.nair@lyfads.com',
      attempted: 'approve_payment',
      rule: 'vendor_payment_conflict',
      details: 'User already holds vendor creation permissions',
    },
    {
      userEmail: 'priya.sharma@lyfads.com',
      attempted: 'approve_journal_entry',
      rule: 'journal_entry_conflict',
      details: 'Creator cannot approve own journal entries',
    },
    {
      userEmail: 'sneha.kulkarni@lyfads.com',
      attempted: 'void_invoice',
      rule: 'sales_void_conflict',
      details: 'Sales creator cannot unilaterally void posted client invoices',
    },
    {
      userEmail: 'rahul.verma@lyfads.com',
      attempted: 'approve_self_payroll',
      rule: 'payroll_self_approval_conflict',
      details: 'HR manager cannot approve own payroll record',
    },
    {
      userEmail: 'arjun.nair@lyfads.com',
      attempted: 'adjust_inventory_unauthorized',
      rule: 'inventory_discrepancy_conflict',
      details: 'Large adjustments require secondary controller approval',
    },
    {
      userEmail: 'operations.admin@lyfads.com',
      attempted: 'bypass_sod_enforcement',
      rule: 'admin_bypass_conflict',
      details: 'Audit logging required when superceding SoD separation',
    },
  ];

  for (const sc of sodConflicts) {
    const usr = users[sc.userEmail];
    if (usr) {
      await prisma.soDConflictLog.create({
        data: {
          tenantId: primaryTenantId,
          userId: usr.id,
          attemptedPermission: sc.attempted,
          conflictRule: sc.rule,
          details: sc.details,
          createdAt: new Date(Date.now() - Math.floor(Math.random() * 864000000)),
        },
      });
    }
  }

  // 5. CLIENTS (Target: >= 10)
  console.log('--> Seeding Clients...');
  const clientDefs = [
    { name: 'Tata Consultancy Enterprise', email: 'corp@tcs-partner.com', person: 'Rajesh Gopinathan', gst: '27AAACT2727Q1ZB' },
    { name: 'Reliance Retail Innovations', email: 'partnerships@relianceretail.com', person: 'Isha Ambani', gst: '24AAACR1234F1ZQ' },
    { name: 'Infosys Cloud Labs', email: 'procurement@infosyslabs.com', person: 'Salil Parekh', gst: '29AAACI4321K1ZW' },
    { name: 'Zomato Commercial Media', email: 'marketing@zomato-ads.com', person: 'Deepinder Goyal', gst: '07AAACZ9876P1ZX' },
    { name: 'Swiggy Logistics Network', email: 'merchant-ops@swiggy.in', person: 'Sriharsha Majety', gst: '29AAACS5678M1ZU' },
    { name: 'Flipkart Supply Chain Corp', email: 'vendors@flipkart-enterprise.com', person: 'Kalyan Krishnamurthy', gst: '29AAACF3456L1ZV' },
    { name: 'Paytm Corporate Solutions', email: 'business@paytm-corp.com', person: 'Vijay Shekhar', gst: '09AAACP6789N1ZT' },
    { name: 'HDFC Digital Banking Group', email: 'enterprise@hdfcbank-corp.com', person: 'Sashidhar Jagdishan', gst: '27AAACH1122J1ZS' },
    { name: 'Airtel Enterprise Telecom', email: 'telecom-contracts@airtel.in', person: 'Gopal Vittal', gst: '07AAACA3344H1ZR' },
    { name: 'Wipro Digital Transformation', email: 'alliance@wipro-solutions.com', person: 'Thierry Delaporte', gst: '29AAACW5566G1ZP' },
  ];

  const clients: Record<string, any> = {};
  for (const c of clientDefs) {
    clients[c.email] = await prisma.client.upsert({
      where: { email: c.email },
      update: { companyName: c.name },
      create: {
        companyName: c.name,
        contactPerson: c.person,
        email: c.email,
        phone: '+91 80 4000 1234',
        gstNumber: c.gst,
        website: `https://${c.email.split('@')[1]}`,
        address: 'Tower B, Outer Ring Road IT Park',
        city: 'Bengaluru',
        state: 'Karnataka',
        country: 'India',
        pincode: '560103',
        isActive: true,
        accountManagerId: users['sneha.kulkarni@lyfads.com'].id,
        tenantId: primaryTenantId,
      },
    });
  }

  // 6. VENDORS (Target: >= 10)
  console.log('--> Seeding Vendors...');
  const vendorDefs = [
    { code: 'VEND-001', name: 'Dell Technologies India', email: 'enterprise@dell-india.com', terms: 'NET_30' },
    { code: 'VEND-002', name: 'Amazon Web Services India', email: 'billing@aws-in.com', terms: 'NET_15' },
    { code: 'VEND-003', name: 'Steelcase Ergonomics Hub', email: 'sales@steelcase-furniture.com', terms: 'NET_45' },
    { code: 'VEND-004', name: 'Airtel Corporate Leased Lines', email: 'leasedlines@airtel.com', terms: 'NET_30' },
    { code: 'VEND-005', name: 'Canon Enterprise Imaging', email: 'solutions@canon-printers.com', terms: 'NET_30' },
    { code: 'VEND-006', name: 'Godrej Workspace Solutions', email: 'orders@godrej-workspaces.com', terms: 'NET_60' },
    { code: 'VEND-007', name: 'BlueDart Express Air Cargo', email: 'corporate@bluedart.com', terms: 'NET_15' },
    { code: 'VEND-008', name: 'Microsoft Cloud India Pvt Ltd', email: 'licensing@microsoft-in.com', terms: 'NET_30' },
    { code: 'VEND-009', name: 'Logitech Business Solutions', email: 'b2b@logitech-asia.com', terms: 'NET_30' },
    { code: 'VEND-010', name: 'APC Schneider Electric India', email: 'power-systems@schneider.in', terms: 'NET_45' },
  ];

  const vendors: Record<string, any> = {};
  for (const v of vendorDefs) {
    vendors[v.code] = await prisma.vendor.upsert({
      where: {
        vendorCode_tenantId: {
          vendorCode: v.code,
          tenantId: primaryTenantId,
        },
      },
      update: { name: v.name },
      create: {
        name: v.name,
        vendorCode: v.code,
        contactPerson: 'Corporate Account Desk',
        email: v.email,
        phone: '+91 80 6700 9000',
        address: 'Electronics City Phase 1',
        city: 'Bengaluru',
        state: 'Karnataka',
        country: 'India',
        postalCode: '560100',
        taxNumber: '29AABBV8899K1Z4',
        paymentTerms: v.terms,
        status: VendorStatus.ACTIVE,
        createdById: users['arjun.nair@lyfads.com'].id,
        tenantId: primaryTenantId,
      },
    });
  }

  // 7. PRODUCTS (Target: >= 10)
  console.log('--> Seeding Products...');
  const productDefs = [
    { sku: 'PROD-MBP16', name: 'Apple MacBook Pro 16" M3 Max', cat: 'Hardware', pPrice: 220000, sPrice: 260000, qty: 25 },
    { sku: 'PROD-DELL27', name: 'Dell UltraSharp 27" 4K USB-C Monitor', cat: 'Displays', pPrice: 38000, sPrice: 48000, qty: 40 },
    { sku: 'PROD-LOGI-MX', name: 'Logitech MX Master 3S Bluetooth Mouse', cat: 'Accessories', pPrice: 6500, sPrice: 9500, qty: 80 },
    { sku: 'PROD-KEY-MECH', name: 'Keychron Q1 Pro Wireless Mechanical Keyboard', cat: 'Accessories', pPrice: 12000, sPrice: 17500, qty: 60 },
    { sku: 'PROD-CHAIR-ERGO', name: 'Steelcase Gesture Ergonomic Office Chair', cat: 'Furniture', pPrice: 65000, sPrice: 85000, qty: 30 },
    { sku: 'PROD-DESK-STAND', name: 'Motorized Dual-Motor Height Adjustable Desk', cat: 'Furniture', pPrice: 28000, sPrice: 39000, qty: 35 },
    { sku: 'PROD-PRINTER-LASER', name: 'HP Color LaserJet Enterprise MFP M480f', cat: 'Office Equipment', pPrice: 45000, sPrice: 62000, qty: 15 },
    { sku: 'PROD-SERVER-RACK', name: 'Dell PowerEdge R750 2U Rackmount Server', cat: 'Data Center', pPrice: 350000, sPrice: 440000, qty: 10 },
    { sku: 'PROD-UPS-3KVA', name: 'APC Smart-UPS On-Line 3000VA 230V', cat: 'Power & Backup', pPrice: 55000, sPrice: 75000, qty: 20 },
    { sku: 'PROD-WIFI-AP', name: 'Ubiquiti UniFi U6-Enterprise WiFi 6E Access Point', cat: 'Networking', pPrice: 24000, sPrice: 32000, qty: 50 },
  ];

  const products: Record<string, any> = {};
  for (const p of productDefs) {
    products[p.sku] = await prisma.product.upsert({
      where: {
        sku_tenantId: {
          sku: p.sku,
          tenantId: primaryTenantId,
        },
      },
      update: { name: p.name, purchasePrice: p.pPrice, sellingPrice: p.sPrice },
      create: {
        sku: p.sku,
        name: p.name,
        description: `High performance corporate asset - ${p.name}`,
        category: p.cat,
        unit: 'PCS',
        purchasePrice: p.pPrice,
        sellingPrice: p.sPrice,
        taxRate: 18,
        reorderLevel: 5,
        status: ProductStatus.ACTIVE,
        tenantId: primaryTenantId,
      },
    });

    // 8. INVENTORY (Target: >= 10 matching products)
    await prisma.inventory.upsert({
      where: { productId: products[p.sku].id },
      update: { quantity: p.qty },
      create: {
        tenantId: primaryTenantId,
        productId: products[p.sku].id,
        quantity: p.qty,
        reservedQuantity: 2,
      },
    });

    // 9. STOCK MOVEMENTS (Target: >= 10)
    await prisma.stockMovement.create({
      data: {
        tenantId: primaryTenantId,
        productId: products[p.sku].id,
        type: StockMovementType.PURCHASE_RECEIPT,
        quantity: p.qty,
        referenceType: 'PO_INITIAL_RECEIPT',
        referenceId: `REF-${p.sku}-INIT`,
        note: `Initial opening inventory stock for ${p.name}`,
        createdById: users['arjun.nair@lyfads.com'].id,
        createdAt: new Date(Date.now() - 30 * 86400000),
      },
    });
  }

  // 10. PROJECTS (Target: >= 10)
  console.log('--> Seeding Projects...');
  const clientList = Object.values(clients);
  const projectDefs = [
    { code: 'PROJ-ERP-NEXT', name: 'Enterprise NextGen Cloud ERP', budget: 1500000, prog: 75, status: ProjectStatus.ACTIVE, prio: ProjectPriority.URGENT },
    { code: 'PROJ-MOBILE-V2', name: 'Omnichannel Mobile App Suite v2', budget: 850000, prog: 60, status: ProjectStatus.ACTIVE, prio: ProjectPriority.HIGH },
    { code: 'PROJ-BRAND-2026', name: 'Global Brand Identity & Design System', budget: 450000, prog: 90, status: ProjectStatus.ACTIVE, prio: ProjectPriority.MEDIUM },
    { code: 'PROJ-CLOUD-MIG', name: 'AWS to Dedicated Private Cloud Migration', budget: 620000, prog: 40, status: ProjectStatus.ACTIVE, prio: ProjectPriority.HIGH },
    { code: 'PROJ-SEO-GROWTH', name: 'Enterprise Organic Growth & Marketing Engine', budget: 300000, prog: 85, status: ProjectStatus.ACTIVE, prio: ProjectPriority.LOW },
    { code: 'PROJ-PAY-GATE', name: 'Unified Multi-Bank Payment Gateway Hub', budget: 520000, prog: 100, status: ProjectStatus.COMPLETED, prio: ProjectPriority.URGENT },
    { code: 'PROJ-SEC-AUDIT', name: 'ISO27001 & SOC2 Compliance Security Hardening', budget: 400000, prog: 30, status: ProjectStatus.ACTIVE, prio: ProjectPriority.HIGH },
    { code: 'PROJ-AI-COPILOT', name: 'Automated Financial Forecasting Copilot', budget: 780000, prog: 20, status: ProjectStatus.PLANNING, prio: ProjectPriority.MEDIUM },
    { code: 'PROJ-SUPPLY-OPT', name: 'Warehouse & Inventory Optimization Algorithm', budget: 490000, prog: 15, status: ProjectStatus.PLANNING, prio: ProjectPriority.LOW },
    { code: 'PROJ-LEGACY-RET', name: 'Legacy Monolith Decommissioning', budget: 250000, prog: 50, status: ProjectStatus.ON_HOLD, prio: ProjectPriority.LOW },
  ];

  const projects: Record<string, any> = {};
  let cIdx = 0;
  for (const pr of projectDefs) {
    const cl = clientList[cIdx % clientList.length];
    projects[pr.code] = await prisma.project.upsert({
      where: {
        projectCode_tenantId: {
          projectCode: pr.code,
          tenantId: primaryTenantId,
        },
      },
      update: { name: pr.name, progress: pr.prog, status: pr.status },
      create: {
        projectCode: pr.code,
        name: pr.name,
        description: `Major initiative for ${cl.companyName} - ${pr.name}`,
        status: pr.status,
        priority: pr.prio,
        startDate: new Date('2026-01-10'),
        endDate: new Date('2026-12-31'),
        budget: pr.budget,
        progress: pr.prog,
        clientId: cl.id,
        managerId: users['priya.sharma@lyfads.com'].id,
        tenantId: primaryTenantId,
      },
    });
    cIdx++;
  }

  // 11. MILESTONES (Target: >= 10)
  console.log('--> Seeding Milestones...');
  const projList = Object.values(projects);
  for (let i = 0; i < 10; i++) {
    const prj = projList[i % projList.length];
    await prisma.milestone.create({
      data: {
        title: `Phase ${i + 1} Deliverables for ${prj.name.slice(0, 20)}`,
        description: `Key architectural checkpoint and deployment for Milestone #${i + 1}`,
        status: i % 2 === 0 ? MilestoneStatus.COMPLETED : MilestoneStatus.IN_PROGRESS,
        priority: MilestonePriority.HIGH,
        progress: i % 2 === 0 ? 100 : 50,
        startDate: new Date('2026-02-01'),
        deadline: new Date('2026-08-30'),
        completedAt: i % 2 === 0 ? new Date('2026-05-15') : null,
        projectId: prj.id,
        tenantId: primaryTenantId,
      },
    });
  }

  // 12. TASKS (Target: >= 12)
  console.log('--> Seeding Tasks...');
  const employeeList = Object.values(employees);
  const taskTitles = [
    'Design PostgreSQL Database Schema Architecture',
    'Implement Enterprise RBAC Authorization Middleware',
    'Develop Stripe & Razorpay Webhook Ingestion Service',
    'Setup Redis Distributed Token Bucket Rate Limiter',
    'Build Fixed Assets SLM and WDV Depreciation Engine',
    'Create Multi-Tenant Automated S3 Backup Pipeline',
    'Implement Prometheus Observability and Metrics Service',
    'Develop Segregation of Duties Conflict Interceptor',
    'Create Interactive Timesheet & Attendance Tracking UI',
    'Build Automated Monthly Payroll Payslip Generator',
    'Implement REST API Idempotency Key Caching Filter',
    'Configure Cloudflare WAF and DDoS Protection Rules',
  ];

  const tasks: any[] = [];
  for (let i = 0; i < taskTitles.length; i++) {
    const code = `TSK-${String(i + 1).padStart(3, '0')}`;
    const prj = projList[i % projList.length];
    const emp = employeeList[i % employeeList.length];

    const tsk = await prisma.task.upsert({
      where: {
        taskCode_tenantId: {
          taskCode: code,
          tenantId: primaryTenantId,
        },
      },
      update: { title: taskTitles[i] },
      create: {
        taskCode: code,
        title: taskTitles[i],
        description: `Detailed technical specification for ${taskTitles[i]}`,
        status: i % 3 === 0 ? TaskStatus.COMPLETED : i % 3 === 1 ? TaskStatus.IN_PROGRESS : TaskStatus.TODO,
        priority: i % 2 === 0 ? TaskPriority.HIGH : TaskPriority.MEDIUM,
        dueDate: new Date('2026-11-30'),
        estimatedHours: 40,
        actualHours: 32,
        projectId: prj.id,
        employeeId: emp.id,
        tenantId: primaryTenantId,
      },
    });
    tasks.push(tsk);
  }

  // 13. COMMENTS & ATTACHMENTS (Target: >= 10 each)
  console.log('--> Seeding Comments & Attachments...');
  for (let i = 0; i < 10; i++) {
    const tsk = tasks[i % tasks.length];
    const prj = projList[i % projList.length];
    const usr = Object.values(users)[i % Object.values(users).length];

    const com = await prisma.comment.create({
      data: {
        message: `Status update #${i + 1}: Implementation tested and verified against requirements.`,
        projectId: prj.id,
        taskId: tsk.id,
        userId: usr.id,
        tenantId: primaryTenantId,
      },
    });

    await prisma.attachment.create({
      data: {
        fileName: `spec_document_v${i + 1}.pdf`,
        originalName: `Architecture_Specification_${i + 1}.pdf`,
        mimeType: 'application/pdf',
        fileSize: 1024000 + i * 50000,
        fileUrl: `https://storage.lyfads.com/attachments/spec_${i + 1}.pdf`,
        projectId: prj.id,
        taskId: tsk.id,
        commentId: com.id,
        uploadedBy: usr.id,
        tenantId: primaryTenantId,
      },
    });
  }

  // 14. TIMESHEETS (Target: >= 10)
  console.log('--> Seeding Timesheets...');
  for (let i = 0; i < 10; i++) {
    const emp = employeeList[i % employeeList.length];
    const prj = projList[i % projList.length];
    const tsk = tasks[i % tasks.length];

    await prisma.timesheet.create({
      data: {
        employeeId: emp.id,
        projectId: prj.id,
        taskId: tsk.id,
        workDate: new Date(Date.now() - i * 86400000),
        hours: 8.0,
        description: `Worked 8 hours on sprint sprint deliverables for ${tsk.title}`,
        tenantId: primaryTenantId,
      },
    });
  }

  // 15. DAILY WORK REPORTS (Target: >= 10)
  console.log('--> Seeding Daily Work Reports...');
  for (let i = 0; i < 10; i++) {
    const emp = employeeList[i % employeeList.length];
    const prj = projList[i % projList.length];
    const tsk = tasks[i % tasks.length];

    await prisma.dailyWorkReport.create({
      data: {
        reportDate: new Date(Date.now() - (i + 1) * 86400000),
        yesterdayWork: `Completed unit tests and code review for ticket #${100 + i}`,
        todayWork: `Refactored service methods and optimized database queries for ${tsk.title}`,
        tomorrowPlan: `Complete end-to-end integration and run load tests`,
        hoursWorked: 8.5,
        status: WorkStatus.COMPLETED,
        managerRemarks: 'Excellent progress, approved on schedule.',
        employeeId: emp.id,
        projectId: prj.id,
        taskId: tsk.id,
        tenantId: primaryTenantId,
      },
    });
  }

  // 16. ATTENDANCE (Target: >= 10)
  console.log('--> Seeding Attendance Records...');
  for (let i = 0; i < 10; i++) {
    const emp = employeeList[i % employeeList.length];
    const d = new Date(Date.now() - i * 86400000);
    const checkIn = new Date(d);
    checkIn.setHours(9, 30, 0, 0);
    const checkOut = new Date(d);
    checkOut.setHours(18, 30, 0, 0);

    await prisma.attendance.create({
      data: {
        date: d,
        checkIn: checkIn,
        checkOut: checkOut,
        status: 'PRESENT',
        remarks: 'Biometric verified check-in & check-out',
        employeeId: emp.id,
        tenantId: primaryTenantId,
      },
    });
  }

  // 17. LEAVES (Target: >= 10)
  console.log('--> Seeding Leaves...');
  const leaveTypes = [LeaveType.CASUAL, LeaveType.SICK, LeaveType.EARNED, LeaveType.UNPAID];
  const leaveStatuses = [LeaveStatus.APPROVED, LeaveStatus.PENDING, LeaveStatus.REJECTED, LeaveStatus.CANCELLED];
  for (let i = 0; i < 10; i++) {
    const emp = employeeList[i % employeeList.length];
    const start = new Date(Date.now() + (i + 1) * 86400000);
    const end = new Date(start.getTime() + 2 * 86400000);

    await prisma.leave.create({
      data: {
        reason: `Annual planned leave request for personal / health commitment #${i + 1}`,
        startDate: start,
        endDate: end,
        status: leaveStatuses[i % leaveStatuses.length],
        remarks: i % 2 === 0 ? 'Approved by HR manager' : 'Pending manager review',
        leaveType: leaveTypes[i % leaveTypes.length],
        employeeId: emp.id,
        tenantId: primaryTenantId,
      },
    });
  }

  // 18. LEADS & FOLLOW-UPS (Target: >= 10 each)
  console.log('--> Seeding Leads & Follow-ups...');
  const leadDefs = [
    { name: 'Adani Logistics Hub', person: 'Karan Adani', val: 500000, stat: LeadStatus.QUALIFIED, src: LeadSource.REFERRAL },
    { name: 'Mahindra Auto Components', person: 'Anand Mahindra', val: 1200000, stat: LeadStatus.PROPOSAL_SENT, src: LeadSource.WEBSITE },
    { name: 'Bajaj Finance Systems', person: 'Sanjiv Bajaj', val: 800000, stat: LeadStatus.NEGOTIATION, src: LeadSource.GOOGLE },
    { name: 'Larsen & Toubro Heavy Tech', person: 'S. N. Subrahmanyan', val: 2500000, stat: LeadStatus.WON, src: LeadSource.REFERRAL },
    { name: 'Godrej Consumer Brands', person: 'Nisaba Godrej', val: 650000, stat: LeadStatus.CONTACTED, src: LeadSource.FACEBOOK },
    { name: 'Hero MotoCorp Digital', person: 'Pawan Munjal', val: 450000, stat: LeadStatus.NEW, src: LeadSource.INSTAGRAM },
    { name: 'Asian Paints Retail Solutions', person: 'Amit Syngle', val: 950000, stat: LeadStatus.QUALIFIED, src: LeadSource.WEBSITE },
    { name: 'Titan Luxury Watches', person: 'C. K. Venkataraman', val: 350000, stat: LeadStatus.WON, src: LeadSource.OTHER },
    { name: 'Wipro Consumer Care', person: 'Vineet Agrawal', val: 400000, stat: LeadStatus.LOST, src: LeadSource.GOOGLE },
    { name: 'Maruti Suzuki Fleet Tech', person: 'Hisashi Takeuchi', val: 1800000, stat: LeadStatus.PROPOSAL_SENT, src: LeadSource.REFERRAL },
  ];

  for (let i = 0; i < leadDefs.length; i++) {
    const ld = leadDefs[i];
    const lead = await prisma.lead.create({
      data: {
        companyName: ld.name,
        contactPerson: ld.person,
        email: `contact@${ld.name.toLowerCase().replace(/[^a-z]/g, '')}.com`,
        phone: `+91 99887 766${i}${i}`,
        status: ld.stat,
        source: ld.src,
        estimatedValue: ld.val,
        remarks: `High priority enterprise prospective client #${i + 1}`,
        assignedToId: users['sneha.kulkarni@lyfads.com'].id,
        tenantId: primaryTenantId,
      },
    });

    await prisma.followUp.create({
      data: {
        leadId: lead.id,
        nextFollowUp: new Date(Date.now() + (i + 2) * 86400000),
        remarks: `Follow up call scheduled with CFO regarding contract terms for ${ld.name}`,
        isCompleted: i % 2 === 0,
        tenantId: primaryTenantId,
      },
    });
  }

  // 19. PAYROLL (Target: >= 10)
  console.log('--> Seeding Payroll...');
  for (let i = 0; i < employeeList.length; i++) {
    const emp = employeeList[i];
    const basic = Number(emp.salary) || 80000;
    const hra = basic * 0.4;
    const allowances = 15000;
    const gross = basic + hra + allowances;
    const pf = basic * 0.12;
    const tds = gross * 0.1;
    const totalDeduction = pf + tds;
    const net = gross - totalDeduction;

    await prisma.payroll.upsert({
      where: {
        employeeId_month_year_tenantId: {
          employeeId: emp.id,
          month: 9,
          year: 2026,
          tenantId: primaryTenantId,
        },
      },
      update: {},
      create: {
        employeeId: emp.id,
        month: 9,
        year: 2026,
        basicSalary: basic,
        totalHours: 176,
        overtimeHours: 8,
        overtimeAmount: 5000,
        deductions: totalDeduction,
        bonus: 10000,
        grossSalary: gross,
        hra: hra,
        allowances: allowances,
        pf: pf,
        tds: tds,
        totalDeduction: totalDeduction,
        netSalary: net,
        status: PayrollStatus.PAID,
        payslipNo: `PAY-202609-${emp.employeeCode}`,
        paidAt: new Date('2026-09-30'),
        generatedAt: new Date('2026-09-28'),
        tenantId: primaryTenantId,
      },
    });
  }

  // 20. SALES ORDERS & SALES ORDER ITEMS (Target: >= 8 orders, >= 12 items)
  console.log('--> Seeding Sales Orders & Items...');
  const productList = Object.values(products);
  for (let i = 0; i < 8; i++) {
    const orderNo = `SO-2026-${String(i + 1).padStart(4, '0')}`;
    const cl = clientList[i % clientList.length];
    const p1 = productList[i % productList.length];
    const p2 = productList[(i + 1) % productList.length];

    const item1Qty = 2;
    const item1Price = Number(p1.sellingPrice) || 50000;
    const item1Total = item1Qty * item1Price;

    const item2Qty = 3;
    const item2Price = Number(p2.sellingPrice) || 20000;
    const item2Total = item2Qty * item2Price;

    const subtotal = item1Total + item2Total;
    const tax = subtotal * 0.18;
    const total = subtotal + tax;

    const so = await prisma.salesOrder.upsert({
      where: {
        orderNumber_tenantId: {
          orderNumber: orderNo,
          tenantId: primaryTenantId,
        },
      },
      update: {},
      create: {
        tenantId: primaryTenantId,
        clientId: cl.id,
        orderNumber: orderNo,
        orderDate: new Date(Date.now() - (i + 1) * 3 * 86400000),
        expectedDeliveryDate: new Date(Date.now() + 15 * 86400000),
        status: i % 2 === 0 ? SalesOrderStatus.FULFILLED : SalesOrderStatus.APPROVED,
        subtotal: subtotal,
        taxAmount: tax,
        discountAmount: 0,
        totalAmount: total,
        notes: `Enterprise equipment supply contract for ${cl.companyName}`,
        createdById: users['sneha.kulkarni@lyfads.com'].id,
        approvedById: users['priya.sharma@lyfads.com'].id,
        approvedAt: new Date(),
      },
    });

    await prisma.salesOrderItem.createMany({
      data: [
        {
          salesOrderId: so.id,
          productId: p1.id,
          description: p1.name,
          quantity: item1Qty,
          unit: 'PCS',
          unitPrice: item1Price,
          taxRate: 18,
          taxAmount: item1Total * 0.18,
          discount: 0,
          lineTotal: item1Total * 1.18,
          fulfilledQuantity: item1Qty,
        },
        {
          salesOrderId: so.id,
          productId: p2.id,
          description: p2.name,
          quantity: item2Qty,
          unit: 'PCS',
          unitPrice: item2Price,
          taxRate: 18,
          taxAmount: item2Total * 0.18,
          discount: 0,
          lineTotal: item2Total * 1.18,
          fulfilledQuantity: item2Qty,
        },
      ],
    });
  }

  // 21. PURCHASE ORDERS & PURCHASE ORDER ITEMS (Target: >= 8 orders, >= 12 items)
  console.log('--> Seeding Purchase Orders & Items...');
  const vendorList = Object.values(vendors);
  for (let i = 0; i < 8; i++) {
    const poNo = `PO-2026-${String(i + 1).padStart(4, '0')}`;
    const ven = vendorList[i % vendorList.length];
    const prod = productList[i % productList.length];

    const qty = 5;
    const price = Number(prod.purchasePrice) || 30000;
    const subtotal = qty * price;
    const tax = subtotal * 0.18;
    const total = subtotal + tax;

    const po = await prisma.purchaseOrder.upsert({
      where: {
        poNumber_tenantId: {
          poNumber: poNo,
          tenantId: primaryTenantId,
        },
      },
      update: {},
      create: {
        poNumber: poNo,
        title: `Procurement of ${prod.name}`,
        description: `Bulk IT asset replenishment from ${ven.name}`,
        orderDate: new Date(Date.now() - (i + 1) * 5 * 86400000),
        expectedDeliveryDate: new Date(Date.now() + 10 * 86400000),
        status: i % 2 === 0 ? PurchaseOrderStatus.RECEIVED : PurchaseOrderStatus.APPROVED,
        subtotal: subtotal,
        taxAmount: tax,
        discountAmount: 0,
        totalAmount: total,
        vendorId: ven.id,
        createdById: users['arjun.nair@lyfads.com'].id,
        approvedById: users['priya.sharma@lyfads.com'].id,
        approvedAt: new Date(),
        tenantId: primaryTenantId,
      },
    });

    await prisma.purchaseOrderItem.createMany({
      data: [
        {
          purchaseOrderId: po.id,
          productId: prod.id,
          description: prod.name,
          quantity: qty,
          unit: 'PCS',
          unitPrice: price,
          taxRate: 18,
          discount: 0,
          lineTotal: total,
          receivedQuantity: qty,
        },
        {
          purchaseOrderId: po.id,
          productId: productList[(i + 1) % productList.length].id,
          description: `Supplementary unit - ${productList[(i + 1) % productList.length].name}`,
          quantity: 2,
          unit: 'PCS',
          unitPrice: Number(productList[(i + 1) % productList.length].purchasePrice) || 20000,
          taxRate: 18,
          discount: 0,
          lineTotal: (Number(productList[(i + 1) % productList.length].purchasePrice) || 20000) * 2 * 1.18,
          receivedQuantity: 2,
        },
      ],
    });
  }

  // 22. INVOICES, INVOICE ITEMS, PAYMENTS & ALLOCATIONS (Target: >= 10 invoices, >= 8 payments)
  console.log('--> Seeding Invoices, Payments & Allocations...');
  const invoiceStatuses = [
    InvoiceStatus.PAID,
    InvoiceStatus.PARTIALLY_PAID,
    InvoiceStatus.ISSUED,
    InvoiceStatus.OVERDUE,
    InvoiceStatus.DRAFT,
  ];

  for (let i = 0; i < 10; i++) {
    const invNo = `INV-2026-${String(i + 1).padStart(4, '0')}`;
    const cl = clientList[i % clientList.length];
    const prj = projList[i % projList.length];
    const prod = productList[i % productList.length];
    const st = invoiceStatuses[i % invoiceStatuses.length];

    const sub = 100000 + i * 25000;
    const tax = sub * 0.18;
    const total = sub + tax;
    const paid = st === InvoiceStatus.PAID ? total : st === InvoiceStatus.PARTIALLY_PAID ? total / 2 : 0;
    const balance = total - paid;

    const inv = await prisma.invoice.upsert({
      where: {
        invoiceNumber_tenantId: {
          invoiceNumber: invNo,
          tenantId: primaryTenantId,
        },
      },
      update: {},
      create: {
        tenantId: primaryTenantId,
        clientId: cl.id,
        projectId: prj.id,
        invoiceNumber: invNo,
        issueDate: new Date('2026-08-01'),
        dueDate: new Date('2026-08-31'),
        status: st,
        subtotal: sub,
        tax: tax,
        discount: 0,
        total: total,
        paidAmount: paid,
        balanceAmount: balance,
        notes: `Tax invoice for services & deliverables rendered under ${prj.name}`,
        createdById: users['priya.sharma@lyfads.com'].id,
        issuedAt: new Date('2026-08-02'),
      },
    });

    await prisma.invoiceItem.create({
      data: {
        invoiceId: inv.id,
        productId: prod.id,
        description: `Professional consulting and equipment supply - ${prod.name}`,
        quantity: 1,
        unitPrice: sub,
        taxRate: 18,
        taxAmount: tax,
        lineTotal: total,
        tenantId: primaryTenantId,
      },
    });

    // Payment & Allocation (Target: >= 10 records)
    const payAmount = paid > 0 ? paid : 30000 + i * 2500;
    const pMethods = [PaymentMethod.BANK_TRANSFER, PaymentMethod.UPI, PaymentMethod.CARD, PaymentMethod.CHEQUE, PaymentMethod.CASH];
    const pay = await prisma.payment.create({
      data: {
        invoiceId: inv.id,
        clientId: cl.id,
        amount: payAmount,
        paymentDate: new Date('2026-08-25'),
        method: pMethods[i % pMethods.length],
        referenceNo: `UTR-TXN-2026-${10000 + i}`,
        remarks: `Verified payment settlement received against invoice ${invNo}`,
        status: PaymentStatus.ACTIVE,
        createdById: users['priya.sharma@lyfads.com'].id,
        tenantId: primaryTenantId,
      },
    });

    await prisma.paymentAllocation.create({
      data: {
        paymentId: pay.id,
        invoiceId: inv.id,
        amount: payAmount,
        tenantId: primaryTenantId,
      },
    });
  }

  // 23. EXPENSES (Target: >= 10)
  console.log('--> Seeding Expenses...');
  const expenseDefs = [
    { desc: 'Main Campus Office Lease Rent (Q3)', amt: 250000, cat: ExpenseCategory.RENT, meth: PaymentMethod.BANK_TRANSFER, ven: 'Embassy Tech Parks' },
    { desc: 'Commercial Broadband Fiber Internet', amt: 28000, cat: ExpenseCategory.UTILITIES, meth: PaymentMethod.BANK_TRANSFER, ven: 'Airtel Enterprise' },
    { desc: 'Cloud Infrastructure Hosting AWS Bill', amt: 145000, cat: ExpenseCategory.UTILITIES, meth: PaymentMethod.CARD, ven: 'Amazon Web Services' },
    { desc: 'Corporate Google Workspace Licenses', amt: 35000, cat: ExpenseCategory.OFFICE_SUPPLIES, meth: PaymentMethod.CARD, ven: 'Google Cloud India' },
    { desc: 'Brand Promotion & Tech Conference Sponsor', amt: 95000, cat: ExpenseCategory.MARKETING, meth: PaymentMethod.BANK_TRANSFER, ven: 'TechSparks Media' },
    { desc: 'Executive Client Travel & Lodging', amt: 42000, cat: ExpenseCategory.TRAVEL, meth: PaymentMethod.CARD, ven: 'MakeMyTrip Corporate' },
    { desc: 'HVAC Air Conditioning Maintenance', amt: 18500, cat: ExpenseCategory.MAINTENANCE, meth: PaymentMethod.UPI, ven: 'CoolCare Facilities' },
    { desc: 'Pantry Supplies & Refreshments', amt: 15200, cat: ExpenseCategory.OFFICE_SUPPLIES, meth: PaymentMethod.UPI, ven: 'Metro Cash & Carry' },
    { desc: 'Advance Quarterly Corporate Income Tax', amt: 380000, cat: ExpenseCategory.TAXES, meth: PaymentMethod.BANK_TRANSFER, ven: 'Reserve Bank of India' },
    { desc: 'Ergonomic Standing Desk Additions', amt: 78000, cat: ExpenseCategory.OFFICE_SUPPLIES, meth: PaymentMethod.BANK_TRANSFER, ven: 'Featherlite Products' },
  ];

  for (const exp of expenseDefs) {
    await prisma.expense.create({
      data: {
        description: exp.desc,
        amount: exp.amt,
        expenseDate: new Date(Date.now() - Math.floor(Math.random() * 30 * 86400000)),
        category: exp.cat,
        paymentMethod: exp.meth,
        vendor: exp.ven,
        status: ExpenseStatus.APPROVED,
        userId: users['priya.sharma@lyfads.com'].id,
        tenantId: primaryTenantId,
      },
    });
  }

  // 24. GENERAL LEDGER JOURNAL ENTRIES & LINES (Target: >= 8 entries, >= 16 lines)
  console.log('--> Seeding Journal Entries & Lines...');
  const glEntries = [
    { no: 'JE-2026-0001', desc: 'Opening Equity and Cash Reserves Inflow', debitAcc: '1000 - Bank Account', creditAcc: '3000 - Retained Earnings', amt: 5000000 },
    { no: 'JE-2026-0002', desc: 'Monthly Office Rent Accrual Entry', debitAcc: '5100 - Rent Expense', creditAcc: '2100 - Accounts Payable', amt: 250000 },
    { no: 'JE-2026-0003', desc: 'Client Accounts Receivable Billing', debitAcc: '1200 - Accounts Receivable', creditAcc: '4000 - Consulting Revenue', amt: 450000 },
    { no: 'JE-2026-0004', desc: 'Hardware Inventory Acquisition', debitAcc: '1300 - Hardware Inventory', creditAcc: '2100 - Accounts Payable', amt: 320000 },
    { no: 'JE-2026-0005', desc: 'Payroll Salaries Disbursement', debitAcc: '5000 - Salary Expense', creditAcc: '1000 - Bank Account', amt: 850000 },
    { no: 'JE-2026-0006', desc: 'Fixed Assets Depreciation Posting', debitAcc: '5200 - Depreciation Expense', creditAcc: '1600 - Accum Depreciation', amt: 75000 },
    { no: 'JE-2026-0007', desc: 'Customer Cash Receipts Reconciliation', debitAcc: '1000 - Bank Account', creditAcc: '1200 - Accounts Receivable', amt: 400000 },
    { no: 'JE-2026-0008', desc: 'Vendor Settlement Outflow', debitAcc: '2100 - Accounts Payable', creditAcc: '1000 - Bank Account', amt: 320000 },
  ];

  for (const je of glEntries) {
    const entry = await prisma.journalEntry.upsert({
      where: {
        entryNumber_tenantId: {
          entryNumber: je.no,
          tenantId: primaryTenantId,
        },
      },
      update: {},
      create: {
        entryNumber: je.no,
        tenantId: primaryTenantId,
        date: new Date('2026-09-01'),
        description: je.desc,
        status: JournalEntryStatus.POSTED,
        createdById: users['priya.sharma@lyfads.com'].id,
      },
    });

    await prisma.journalEntryLine.createMany({
      data: [
        {
          journalEntryId: entry.id,
          accountCode: je.debitAcc.split(' - ')[0],
          accountName: je.debitAcc.split(' - ')[1],
          debit: je.amt,
          credit: 0,
          description: `Debit: ${je.desc}`,
        },
        {
          journalEntryId: entry.id,
          accountCode: je.creditAcc.split(' - ')[0],
          accountName: je.creditAcc.split(' - ')[1],
          debit: 0,
          credit: je.amt,
          description: `Credit: ${je.desc}`,
        },
      ],
    });
  }

  // 25. FIXED ASSETS, DEPRECIATION SCHEDULES & DISPOSALS (Target: >= 8 assets, >= 10 schedules, >= 5 disposals)
  console.log('--> Seeding Fixed Assets & Depreciation...');
  const assetDefs = [
    { code: 'AST-MAC-001', name: 'MacBook Pro Fleet Batch A', cost: 1200000, life: 36, method: DepreciationMethod.SLM, status: AssetStatus.ACTIVE },
    { code: 'AST-MAC-002', name: 'MacBook Pro Fleet Batch B', cost: 850000, life: 36, method: DepreciationMethod.SLM, status: AssetStatus.ACTIVE },
    { code: 'AST-SRV-001', name: 'Dell PowerEdge Compute Cluster', cost: 1800000, life: 48, method: DepreciationMethod.WDV, status: AssetStatus.ACTIVE },
    { code: 'AST-UPS-001', name: 'APC Centralized 10kVA UPS System', cost: 350000, life: 60, method: DepreciationMethod.SLM, status: AssetStatus.ACTIVE },
    { code: 'AST-FRN-001', name: 'Ergonomic Workstations & Chairs', cost: 650000, life: 60, method: DepreciationMethod.SLM, status: AssetStatus.ACTIVE },
    { code: 'AST-PRN-001', name: 'High-Speed Commercial Laser Printers', cost: 180000, life: 36, method: DepreciationMethod.SLM, status: AssetStatus.DISPOSED },
    { code: 'AST-VEH-001', name: 'Logistics Courier Electric Van', cost: 950000, life: 60, method: DepreciationMethod.WDV, status: AssetStatus.DISPOSED },
    { code: 'AST-AV-001', name: 'Conference Room 4K AV Telepresence', cost: 280000, life: 48, method: DepreciationMethod.SLM, status: AssetStatus.DISPOSED },
  ];

  for (const ad of assetDefs) {
    const monthlyDep = ad.cost / ad.life;
    const accum = monthlyDep * 6;
    const bookVal = ad.cost - accum;

    const asset = await prisma.fixedAsset.upsert({
      where: {
        assetCode_tenantId: {
          assetCode: ad.code,
          tenantId: primaryTenantId,
        },
      },
      update: {},
      create: {
        assetCode: ad.code,
        name: ad.name,
        category: 'OFFICE_EQUIPMENT',
        acquisitionDate: new Date('2025-01-01'),
        cost: ad.cost,
        depreciationMethod: ad.method,
        usefulLifeMonths: ad.life,
        salvageValue: ad.cost * 0.05,
        accumulatedDepreciation: accum,
        bookValue: bookVal,
        status: ad.status,
        tenantId: primaryTenantId,
      },
    });

    // Depreciation Schedule
    for (let m = 1; m <= 2; m++) {
      const monthStr = `2026-0${m}`;
      await prisma.depreciationSchedule.upsert({
        where: {
          assetId_month: {
            assetId: asset.id,
            month: monthStr,
          },
        },
        update: {},
        create: {
          assetId: asset.id,
          tenantId: primaryTenantId,
          month: monthStr,
          depreciationAmount: monthlyDep,
          accumulatedDepreciation: monthlyDep * m,
          bookValue: ad.cost - monthlyDep * m,
          postedToGL: true,
          glEntryId: `JE-DEP-${asset.assetCode}-${monthStr}`,
        },
      });
    }

    // Asset Disposal if marked DISPOSED
    if (ad.status === AssetStatus.DISPOSED) {
      const sale = bookVal * 0.9;
      const gainLoss = sale - bookVal;
      await prisma.assetDisposal.create({
        data: {
          assetId: asset.id,
          tenantId: primaryTenantId,
          disposalDate: new Date('2026-06-30'),
          salePrice: sale,
          bookValue: bookVal,
          gainLoss: gainLoss,
          glEntryId: `JE-DISP-${asset.assetCode}`,
          notes: `Asset sold to approved recycling vendor upon lifecycle refresh`,
        },
      });
    }
  }

  // Add 2 more disposals to reach 5
  const disposedExtras = [
    { code: 'AST-OLD-PC-01', name: 'Legacy Core i5 Workstations' },
    { code: 'AST-OLD-SRV-02', name: 'Decommissioned Gen 9 Rack Server' },
  ];
  for (const de of disposedExtras) {
    const extraAsset = await prisma.fixedAsset.upsert({
      where: {
        assetCode_tenantId: {
          assetCode: de.code,
          tenantId: primaryTenantId,
        },
      },
      update: {},
      create: {
        assetCode: de.code,
        name: de.name,
        category: 'DECOMMISSIONED',
        acquisitionDate: new Date('2022-01-01'),
        cost: 200000,
        depreciationMethod: DepreciationMethod.SLM,
        usefulLifeMonths: 36,
        salvageValue: 10000,
        accumulatedDepreciation: 190000,
        bookValue: 10000,
        status: AssetStatus.DISPOSED,
        tenantId: primaryTenantId,
      },
    });

    await prisma.assetDisposal.create({
      data: {
        assetId: extraAsset.id,
        tenantId: primaryTenantId,
        disposalDate: new Date('2026-04-15'),
        salePrice: 15000,
        bookValue: 10000,
        gainLoss: 5000,
        glEntryId: `JE-DISP-${extraAsset.assetCode}`,
        notes: 'Salvage value realized above book value',
      },
    });
  }

  // 26. NOTIFICATIONS (Target: >= 10)
  console.log('--> Seeding Notifications...');
  for (let i = 0; i < 10; i++) {
    const usr = Object.values(users)[i % Object.values(users).length];
    await prisma.notification.create({
      data: {
        title: `System Alert: Update Notification #${i + 1}`,
        message: `Your monthly statement, project milestone, and timesheet have been approved for processing.`,
        isRead: i % 2 === 0,
        userId: usr.id,
        tenantId: primaryTenantId,
      },
    });
  }

  // 27. SUBSCRIPTIONS (Target: >= 5)
  console.log('--> Seeding Subscriptions...');
  const subTiers = [
    SubscriptionTier.ENTERPRISE,
    SubscriptionTier.BUSINESS,
    SubscriptionTier.BUSINESS,
    SubscriptionTier.STARTER,
    SubscriptionTier.STARTER,
  ];

  for (let i = 0; i < tenantConfigs.length; i++) {
    const tc = tenantConfigs[i];
    await prisma.subscription.upsert({
      where: { subscriptionId: `sub_stripe_${tc.slug}_2026` },
      update: {},
      create: {
        subscriptionId: `sub_stripe_${tc.slug}_2026`,
        tenantId: tc.id,
        tier: subTiers[i % subTiers.length],
        status: SubscriptionStatus.ACTIVE,
        currentPeriodStart: new Date('2026-01-01'),
        currentPeriodEnd: new Date('2027-01-01'),
        cancelAtPeriodEnd: false,
        maxUsers: 50,
        maxStorage: 10240,
      },
    });
  }

  // 28. TENANT CONFIGS (Target: >= 5)
  console.log('--> Seeding Tenant Configs...');
  for (const tc of tenantConfigs) {
    await prisma.tenantConfig.upsert({
      where: { tenantId: tc.id },
      update: {},
      create: {
        tenantId: tc.id,
        config: {
          enableFixedAssets: true,
          enableDailyReports: true,
          enableSegregationOfDuties: true,
          rateLimitTier: 'ENTERPRISE',
          backupRetentionDays: 30,
          currency: 'INR',
          fiscalYearStartMonth: 4,
          timezone: 'Asia/Kolkata',
        },
      },
    });
  }

  // 29. IDEMPOTENCY KEYS (Target: >= 6)
  console.log('--> Seeding Idempotency Keys...');
  for (let i = 0; i < 6; i++) {
    const key = `idem_key_live_mutation_${i + 1}_${Date.now()}`;
    await prisma.idempotencyKey.create({
      data: {
        tenantId: primaryTenantId,
        userId: users['admin@lyfads.com'].id,
        key: key,
        requestHash: `sha256_req_hash_${i + 1}`,
        responseStatus: 201,
        responseBody: { success: true, processedAt: new Date().toISOString() },
        createdAt: new Date(),
        expiresAt: new Date(Date.now() + 86400000),
      },
    });
  }

  // 30. PROCESSED WEBHOOK EVENTS (Target: >= 6)
  console.log('--> Seeding Processed Webhook Events...');
  for (let i = 0; i < 6; i++) {
    const evtId = `evt_payment_gateway_hook_${i + 1}_${Date.now()}`;
    await prisma.processedWebhookEvent.create({
      data: {
        eventId: evtId,
        eventType: i % 2 === 0 ? 'invoice.payment_succeeded' : 'customer.subscription.updated',
        source: 'payment-gateway',
        payload: { eventId: evtId, status: 'processed', timestamp: Date.now() },
      },
    });
  }

  // 31. FAILED WEBHOOKS (Target: >= 6)
  console.log('--> Seeding Failed Webhooks...');
  for (let i = 0; i < 6; i++) {
    await prisma.failedWebhook.create({
      data: {
        eventId: `evt_failed_test_${i + 1}_${Date.now()}`,
        eventType: 'invoice.payment_failed',
        source: 'payment-gateway',
        payload: { error: 'Card network declined payment authorization' },
        headers: { 'x-signature': 'mock_sha256_signature' },
        error: 'Insufficient funds on credit card account',
        retryCount: i,
        status: i > 3 ? FailedWebhookStatus.RESOLVED : FailedWebhookStatus.FAILED,
      },
    });
  }

  // 32. EXPORT JOBS (Target: >= 6)
  console.log('--> Seeding Export Jobs...');
  const exportStatuses = [
    ExportJobStatus.COMPLETED,
    ExportJobStatus.COMPLETED,
    ExportJobStatus.PROCESSING,
    ExportJobStatus.PENDING,
    ExportJobStatus.FAILED,
    ExportJobStatus.COMPLETED,
  ];

  for (let i = 0; i < 6; i++) {
    const st = exportStatuses[i];
    await prisma.exportJob.create({
      data: {
        tenantId: primaryTenantId,
        status: st,
        progressPercentage: st === ExportJobStatus.COMPLETED ? 100 : st === ExportJobStatus.PROCESSING ? 65 : 0,
        s3Url: st === ExportJobStatus.COMPLETED ? `https://s3.amazonaws.com/lyfads-exports/tenant_backup_${i + 1}.zip` : null,
        fileSizeBytes: st === ExportJobStatus.COMPLETED ? 4528190 + i * 200000 : null,
        entityCounts: { users: 12, invoices: 10, projects: 10, tasks: 12 },
        errorMessage: st === ExportJobStatus.FAILED ? 'Network socket timeout during tenant entity serialization' : null,
        completedAt: st === ExportJobStatus.COMPLETED ? new Date() : null,
      },
    });
  }

  console.log('✅ ALL TABLES SEEDED WITH COMPREHENSIVE DUMMY DATA!');
}

seed()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

