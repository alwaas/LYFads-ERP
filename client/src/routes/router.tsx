import PageLoader from "../components/common/PageLoader";
import { createBrowserRouter } from "react-router-dom";
import { lazy, Suspense } from "react";

const LoginPage = lazy(
  () => import("../pages/auth/LoginPage")
);

const DashboardPage = lazy(
  () => import("../pages/dashboard/DashboardPage")
);

const EmployeesPage = lazy(
  () => import("../pages/employees/EmployeesPage")
);

const AddEmployeePage = lazy(
  () => import("../pages/employees/AddEmployeePage")
);

const EditEmployeePage = lazy(
  () => import("../pages/employees/EditEmployeePage")
);

const ViewEmployeePage = lazy(
  () => import("../pages/employees/ViewEmployeePage")
);

const ProjectsPage = lazy(
  () => import("../pages/projects/ProjectsPage")
);

const AddProjectPage = lazy(
  () => import("../pages/projects/AddProjectPage")
);

const ViewProjectPage = lazy(
  () => import("../pages/projects/ViewProjectPage")
);

const EditProjectPage = lazy(
  () => import("../pages/projects/EditProjectPage")
);

const MilestonesPage = lazy(
  () => import("../pages/milestones/MilestonesPage")
);

const AddMilestonePage = lazy(
  () => import("../pages/milestones/AddMilestonePage")
);

const EditMilestonePage = lazy(
  () => import("../pages/milestones/EditMilestonePage")
);

const ViewMilestonePage = lazy(
  () => import("../pages/milestones/ViewMilestonePage")
);

const TasksPage = lazy(
  () => import("../pages/tasks/TasksPage")
);

const AddTaskPage = lazy(
  () => import("../pages/tasks/AddTaskPage")
);

const ViewTaskPage = lazy(
  () => import("../pages/tasks/ViewTaskPage")
);

const EditTaskPage = lazy(
  () => import("../pages/tasks/EditTaskPage")
);

const ClientsPage = lazy(
  () => import("../pages/clients/ClientsPage")
);

const AddClientPage = lazy(
  () => import("../pages/clients/AddClientPage")
);

const EditClientPage = lazy(
  () => import("../pages/clients/EditClientPage")
);

const ViewClientPage = lazy(
  () => import("../pages/clients/ViewClientPage")
);

const CheckInPage = lazy(
  () => import("../pages/attendance/CheckInPage")
);

const AddAttendancePage = lazy(
  () => import("../pages/attendance/AddAttendancePage")
);

const AttendancePage = lazy(
  () => import("../pages/attendance/AttendancePage")
);

const AttendanceHistoryPage = lazy(
  () => import("../pages/attendance/AttendanceHistoryPage")
);

const LeavesPage = lazy(
  () => import("../pages/leaves/LeavesPage")
);

const AddLeavePage = lazy(
  () => import("../pages/leaves/AddLeavePage")
);

const EditLeavePage = lazy(
  () => import("../pages/leaves/EditLeavePage")
);

const ViewLeavePage = lazy(
  () => import("../pages/leaves/ViewLeavePage")
);

const DailyWorkReportsPage = lazy(
  () => import("../pages/daily-work-reports/DailyWorkReportsPage")
);

const AddDailyWorkReportPage = lazy(
  () => import("../pages/daily-work-reports/AddDailyWorkReportPage")
);

const EditDailyWorkReportPage = lazy(
  () => import("../pages/daily-work-reports/EditDailyWorkReportPage")
);

const ViewDailyWorkReportPage = lazy(
  () => import("../pages/daily-work-reports/ViewDailyWorkReportPage")
);

const LeadsPage = lazy(
  () => import("../pages/crm/LeadsPage")
);

const AddLeadPage = lazy(
  () => import("../pages/crm/AddLeadPage")
);

const EditLeadPage = lazy(
  () => import("../pages/crm/EditLeadPage")
);

const ViewLeadPage = lazy(
  () => import("../pages/crm/ViewLeadPage")
);

const ReportsPage = lazy(
  () => import("../pages/reports/ReportsPage")
);

const NotificationsPage = lazy(
  () => import("../pages/notifications/NotificationsPage")
);

const TenantsPage = lazy(
  () => import("../pages/tenants/TenantsPage")
);

const PayrollPage = lazy(
  () => import("../pages/payroll/PayrollPage")
);

const ManufacturingPage = lazy(
  () => import("../pages/manufacturing/ManufacturingPage")
);

const CommercePage = lazy(
  () => import("../pages/commerce/CommercePage")
);

const ActivityLogsPage = lazy(
  () => import("../pages/activity-logs/ActivityLogsPage")
);

const CommentsPage = lazy(
  () => import("../components/comments/CommentsPage")
);

const AddCommentPage = lazy(
  () => import("../pages/comments/AddCommentPage")
);

const EditCommentPage = lazy(
  () => import("../pages/comments/EditCommentPage")
);

const SettingsPage = lazy(
  () => import("../pages/settings/SettingsPage")
);

const ARDashboardPage = lazy(
  () => import("../pages/ar/ARDashboardPage")
);

const NotFoundPage = lazy(
  () => import("../pages/NotFoundPage")
);

const ProtectedRoute = lazy(
  () => import("./ProtectedRoute")
);

const TimelinePage = lazy(
  () => import("../pages/timeline/TimelinePage")
);

const TimesheetsPage = lazy(
  () => import("../pages/timesheets/TimesheetsPage")
);

const AddTimesheetPage = lazy(
  () => import("../pages/timesheets/AddTimesheetPage")
);

const EditTimesheetPage = lazy(
  () => import("../pages/timesheets/EditTimesheetPage")
);

const ViewTimesheetPage = lazy(
  () => import("../pages/timesheets/ViewTimesheetPage")
);

const ProjectTimelinePage = lazy(
  () => import("../pages/project-timeline/ProjectTimelinePage")
);

const PaymentsPage = lazy(
  () => import("../pages/payments/PaymentsPage")
);

const AddPaymentPage = lazy(
  () => import("../pages/payments/AddPaymentPage")
);

const EditPaymentPage = lazy(
  () => import("../pages/payments/EditPaymentPage")
);

const ViewPaymentPage = lazy(
  () => import("../pages/payments/ViewPaymentPage")
);

const VendorsPage = lazy(
  () => import("../pages/vendors/VendorsPage")
);

const AddVendorPage = lazy(
  () => import("../pages/vendors/AddVendorPage")
);

const EditVendorPage = lazy(
  () => import("../pages/vendors/EditVendorPage")
);

const ViewVendorPage = lazy(
  () => import("../pages/vendors/ViewVendorPage")
);

const PurchaseOrdersPage = lazy(
  () => import("../pages/purchase-orders/PurchaseOrdersPage")
);

const AddPurchaseOrderPage = lazy(
  () => import("../pages/purchase-orders/AddPurchaseOrderPage")
);

const EditPurchaseOrderPage = lazy(
  () => import("../pages/purchase-orders/EditPurchaseOrderPage")
);

const ViewPurchaseOrderPage = lazy(
  () => import("../pages/purchase-orders/ViewPurchaseOrderPage")
);

const ProductsPage = lazy(
  () => import("../pages/products/ProductsPage")
);

const AddProductPage = lazy(
  () => import("../pages/products/AddProductPage")
);

const EditProductPage = lazy(
  () => import("../pages/products/EditProductPage")
);

const ViewProductPage = lazy(
  () => import("../pages/products/ViewProductPage")
);

const InventoryPage = lazy(
  () => import("../pages/inventory/InventoryPage")
);

const ViewInventoryPage = lazy(
  () => import("../pages/inventory/ViewInventoryPage")
);

const SalesOrdersPage = lazy(
  () => import("../pages/sales-orders/SalesOrdersPage")
);

const AddSalesOrderPage = lazy(
  () => import("../pages/sales-orders/AddSalesOrderPage")
);

const EditSalesOrderPage = lazy(
  () => import("../pages/sales-orders/EditSalesOrderPage")
);

const ViewSalesOrderPage = lazy(
  () => import("../pages/sales-orders/ViewSalesOrderPage")
);

const ExpensesPage = lazy(
  () => import("../pages/expenses/ExpensesPage")
);

const AddExpensePage = lazy(
  () => import("../pages/expenses/AddExpensePage")
);

const EditExpensePage = lazy(
  () => import("../pages/expenses/EditExpensePage")
);

const ViewExpensePage = lazy(
  () => import("../pages/expenses/ViewExpensePage")
);

const AttachmentsPage = lazy(
  () => import("../pages/attachments/AttachmentsPage")
);

const InvoicesPage = lazy(
  () => import("../pages/invoices/InvoicesPage")
);

const AddInvoicePage = lazy(
  () => import("../pages/invoices/AddInvoicePage")
);

const EditInvoicePage = lazy(
  () => import("../pages/invoices/EditInvoicePage")
);

const ViewInvoicePage = lazy(
  () => import("../pages/invoices/ViewInvoicePage")
);

const router = createBrowserRouter([
  {
    path: "/",
    element: <LoginPage />,
  },

  {
    path: "/login",
    element: <LoginPage />,
  },

  {
    path: "/dashboard",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <DashboardPage />
        </Suspense>
      </ProtectedRoute>
    )
  },

  {
    path: "/employees",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EmployeesPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/employees/view/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewEmployeePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/employees/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddEmployeePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/employees/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditEmployeePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/clients/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditClientPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/clients",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ClientsPage />
        </Suspense> 
      </ProtectedRoute>
    ),
  },

  {
    path: "/clients/view/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewClientPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/clients/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddClientPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/projects",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ProjectsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/projects/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddProjectPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: "/projects/view/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewProjectPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: "/projects/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditProjectPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  
  {
    path: "/milestones",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <MilestonesPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/timeline",
    element: (
      <ProtectedRoute>
        <TimelinePage />
      </ProtectedRoute>
    ),
  },

  {
    path: "/milestones/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddMilestonePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/milestones/view/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewMilestonePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/milestones/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditMilestonePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/tasks",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <TasksPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/tasks/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddTaskPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/tasks/view/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewTaskPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/tasks/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditTaskPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/timesheets",
    element: (
      <ProtectedRoute>
        <TimesheetsPage />
      </ProtectedRoute>
    ),
  },

  {
    path: "/timesheets/add",
    element: (
      <ProtectedRoute>
        <AddTimesheetPage />
      </ProtectedRoute>
    ),
  },

  {
    path: "/timesheets/edit/:id",
    element: (
      <ProtectedRoute>
        <EditTimesheetPage />
      </ProtectedRoute>
    ),
  },

  {
    path: "/timesheets/:id",
    element: (
      <ProtectedRoute>
        <ViewTimesheetPage />
      </ProtectedRoute>
    ),
  },

  {
    path: "/project-timeline",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ProjectTimelinePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/invoices",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <InvoicesPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/invoices/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddInvoicePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/invoices/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditInvoicePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/invoices/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewInvoicePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/payments",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <PaymentsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/payments/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddPaymentPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/payments/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditPaymentPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/payments/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewPaymentPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/vendors",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <VendorsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/vendors/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddVendorPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/vendors/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditVendorPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/vendors/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewVendorPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/purchase-orders",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <PurchaseOrdersPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/purchase-orders/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddPurchaseOrderPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/purchase-orders/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditPurchaseOrderPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/purchase-orders/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewPurchaseOrderPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/products",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ProductsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/products/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddProductPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/products/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditProductPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/products/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewProductPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/inventory",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <InventoryPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/inventory/:productId",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewInventoryPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/sales-orders",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <SalesOrdersPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/sales-orders/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddSalesOrderPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/sales-orders/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditSalesOrderPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/sales-orders/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewSalesOrderPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/expenses",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ExpensesPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/expenses/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddExpensePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/expenses/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditExpensePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/expenses/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewExpensePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/attachments",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AttachmentsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/attendance",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AttendancePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: "/attendance/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddAttendancePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: "/attendance/check-in",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <CheckInPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: "/attendance/history",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AttendanceHistoryPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/leaves",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <LeavesPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: "/leaves/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddLeavePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: "/leaves/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditLeavePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },
  {
    path: "/leaves/view/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewLeavePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/daily-work-reports",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <DailyWorkReportsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/daily-work-reports/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddDailyWorkReportPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/daily-work-reports/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditDailyWorkReportPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/daily-work-reports/view/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewDailyWorkReportPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/notifications",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <NotificationsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/tenants",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <TenantsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/payroll",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <PayrollPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/manufacturing",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ManufacturingPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/commerce",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <CommercePage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/activity-logs",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ActivityLogsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/reports",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ReportsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/comments",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <CommentsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/comments/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddCommentPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/comments/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditCommentPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/crm",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <LeadsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/crm/add",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <AddLeadPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/crm/edit/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <EditLeadPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/crm/view/:id",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ViewLeadPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/settings",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <SettingsPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "/ar",
    element: (
      <ProtectedRoute>
        <Suspense fallback={<PageLoader />}>
          <ARDashboardPage />
        </Suspense>
      </ProtectedRoute>
    ),
  },

  {
    path: "*",
    element: <NotFoundPage />,
  },
]);

export default router;