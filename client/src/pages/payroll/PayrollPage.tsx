import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  FileText,
  DollarSign,
  Calendar,
  CheckCircle,
  Clock,
  Plus,
  Trash2,
  Printer,
  ChevronLeft,
  LayoutDashboard,
  Search,
} from "lucide-react";
import { useAuthStore } from "../../stores/auth.store";
import {
  getPayrolls,
  createPayroll,
  approvePayroll,
  deletePayroll,
} from "../../services/payroll.service";
import type { Payroll, CreatePayrollDto } from "../../services/payroll.service";
import { getEmployees } from "../../services/employee.service";
import type { Employee } from "../../types/employee";
import ExportDropdown from "../../components/common/ExportDropdown";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

export const PayrollPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [payrolls, setPayrolls] = useState<Payroll[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>("");
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false);
  const [selectedPayslip, setSelectedPayslip] = useState<Payroll | null>(null);

  const payslipPrintRef = useRef<HTMLDivElement>(null);

  const isAdminOrHR = user?.role === "SUPER_ADMIN" || user?.role === "ADMIN" || user?.role === "HR" || user?.role === "MANAGER";

  // Form State for creating payroll
  const [formData, setFormData] = useState<CreatePayrollDto>({
    employeeId: "",
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    basicSalary: 30000,
    hra: 12000,
    allowances: 5000,
    overtimeHours: 0,
    overtimeAmount: 0,
    incentives: 0,
    deductions: 0,
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await getPayrolls(1, 100);
      setPayrolls(res.data || []);
      if (isAdminOrHR) {
        const empRes = await getEmployees();
        setEmployees(empRes || []);
      }
    } catch (err) {
      console.error("Failed to load payroll data", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filtered payrolls (role based: employees only see their own payslips)
  const filteredPayrolls = useMemo(() => {
    return payrolls.filter((p) => {
      // Role scoping
      if (!isAdminOrHR && user?.employeeId && p.employeeId !== user.employeeId) {
        return false;
      }
      // Month & Year filter
      if (selectedMonth && p.month !== selectedMonth) return false;
      if (selectedYear && p.year !== selectedYear) return false;
      // Search
      if (search) {
        const q = search.toLowerCase();
        const empName = p.employee?.user?.fullName?.toLowerCase() || "";
        const empCode = p.employee?.employeeCode?.toLowerCase() || "";
        const slip = p.payslipNo?.toLowerCase() || "";
        return empName.includes(q) || empCode.includes(q) || slip.includes(q);
      }
      return true;
    });
  }, [payrolls, isAdminOrHR, user, selectedMonth, selectedYear, search]);

  // Aggregate stats
  const stats = useMemo(() => {
    const totalGross = filteredPayrolls.reduce((sum, p) => sum + Number(p.grossSalary || 0), 0);
    const totalNet = filteredPayrolls.reduce((sum, p) => sum + Number(p.netSalary || 0), 0);
    const approvedCount = filteredPayrolls.filter((p) => p.status === "APPROVED" || p.status === "PAID").length;
    const pendingCount = filteredPayrolls.filter((p) => p.status === "PENDING").length;
    return { totalGross, totalNet, approvedCount, pendingCount };
  }, [filteredPayrolls]);

  // Preview calculations for create form
  const formCalculations = useMemo(() => {
    const basic = Number(formData.basicSalary || 0);
    const hra = Number(formData.hra || 0);
    const allowances = Number(formData.allowances || 0);
    const otAmt = Number(formData.overtimeAmount || 0);
    const inc = Number(formData.incentives || 0);
    const gross = basic + hra + allowances + otAmt + inc;

    const pf = Math.round(basic * 0.12);
    const esi = Math.round(gross * 0.0075);
    const tds = Math.round(gross * 0.10);
    const otherDed = Number(formData.deductions || 0);
    const totalDed = pf + esi + tds + otherDed;
    const net = gross - totalDed;

    return { gross, pf, esi, tds, totalDed, net };
  }, [formData]);

  const handleCreatePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.employeeId) {
      alert("Please select an employee");
      return;
    }
    try {
      await createPayroll(formData);
      setIsCreateModalOpen(false);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to create payroll");
    }
  };

  const handleApprove = async (id: string) => {
    if (!window.confirm("Approve this payroll and post financial journal entries to General Ledger?")) return;
    try {
      await approvePayroll(id);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to approve payroll");
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this pending payroll?")) return;
    try {
      await deletePayroll(id);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.message || "Failed to delete payroll");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar with Back & Dashboard buttons */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            className="p-2 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
            title="Go Back"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => navigate("/dashboard")}
            className="p-2 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors"
            title="Go to Dashboard"
          >
            <LayoutDashboard className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {isAdminOrHR ? "Enterprise HRMS & Payroll" : "My Payslips & Compensation"}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {isAdminOrHR
                ? "Salary calculation, statutory compliance (PF/ESI/TDS), and one-click GL posting"
                : "View and download monthly payslips and compensation breakdowns"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ExportDropdown
            title="Payroll Report"
            filename={"payroll-report-" + selectedMonth + "-" + selectedYear}
            headers={[
              "Payslip No",
              "Employee",
              "Emp Code",
              "Period",
              "Basic (₹)",
              "HRA (₹)",
              "Gross (₹)",
              "Deductions (₹)",
              "Net Salary (₹)",
              "Status",
            ]}
            rows={filteredPayrolls.map((p) => [
              p.payslipNo,
              p.employee?.user?.fullName || "N/A",
              p.employee?.employeeCode || "N/A",
              MONTH_NAMES[p.month - 1] + " " + p.year,
              Number(p.basicSalary),
              Number(p.hra),
              Number(p.grossSalary),
              Number(p.totalDeduction),
              Number(p.netSalary),
              p.status,
            ])}
          />

          {isAdminOrHR && (
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Run Payroll</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Net Disbursed</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                ₹{stats.totalNet.toLocaleString("en-IN")}
              </h3>
            </div>
            <div className="p-3 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 rounded-xl">
              <DollarSign className="w-6 h-6" />
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-2">Gross: ₹{stats.totalGross.toLocaleString("en-IN")}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Approved Payslips</p>
              <h3 className="text-2xl font-bold text-emerald-600 mt-1">{stats.approvedCount}</h3>
            </div>
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 rounded-xl">
              <CheckCircle className="w-6 h-6" />
            </div>
          </div>
          <p className="text-xs text-emerald-600 font-medium mt-2">Disbursed / Ready for payment</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Pending Approval</p>
              <h3 className="text-2xl font-bold text-amber-500 mt-1">{stats.pendingCount}</h3>
            </div>
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 text-amber-600 rounded-xl">
              <Clock className="w-6 h-6" />
            </div>
          </div>
          <p className="text-xs text-amber-600 font-medium mt-2">Awaiting HR/Finance Sign-off</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total Processed</p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {filteredPayrolls.length}
              </h3>
            </div>
            <div className="p-3 bg-blue-50 dark:bg-blue-950/40 text-blue-600 rounded-xl">
              <FileText className="w-6 h-6" />
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-2">In current filter period</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by employee, code, payslip..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-400" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none"
            >
              {MONTH_NAMES.map((name, idx) => (
                <option key={idx} value={idx + 1}>
                  {name}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-2 text-slate-900 dark:text-white focus:outline-none"
            >
              {[2024, 2025, 2026, 2027].map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Payrolls Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 uppercase font-semibold text-xs">
              <tr>
                <th className="py-3.5 px-4">Payslip No</th>
                <th className="py-3.5 px-4">Employee</th>
                <th className="py-3.5 px-4">Period</th>
                <th className="py-3.5 px-4 text-right">Gross Salary</th>
                <th className="py-3.5 px-4 text-right">Deductions</th>
                <th className="py-3.5 px-4 text-right font-bold">Net Salary</th>
                <th className="py-3.5 px-4 text-center">Status</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading payroll records...
                  </td>
                </tr>
              ) : filteredPayrolls.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No payroll records found for the selected period.
                  </td>
                </tr>
              ) : (
                filteredPayrolls.map((payroll) => (
                  <tr key={payroll.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-medium text-xs text-indigo-600 dark:text-indigo-400">
                      {payroll.payslipNo}
                    </td>
                    <td className="py-3.5 px-4">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {payroll.employee?.user?.fullName || "Employee"}
                        </p>
                        <p className="text-xs text-slate-400">
                          {payroll.employee?.employeeCode} • {payroll.employee?.designation || "Staff"}
                        </p>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-xs bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-md">
                        {MONTH_NAMES[payroll.month - 1]} {payroll.year}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium">
                      ₹{Number(payroll.grossSalary).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3.5 px-4 text-right text-rose-500 font-medium">
                      -₹{Number(payroll.totalDeduction).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-900 dark:text-white">
                      ₹{Number(payroll.netSalary).toLocaleString("en-IN")}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          payroll.status === "APPROVED" || payroll.status === "PAID"
                            ? "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                            : "bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800"
                        }`}
                      >
                        {payroll.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedPayslip(payroll)}
                          className="px-2.5 py-1 text-xs font-medium text-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 rounded border border-indigo-200 dark:border-indigo-800 transition-colors"
                          title="View & Print Slip"
                        >
                          Payslip
                        </button>

                        {isAdminOrHR && payroll.status === "PENDING" && (
                          <>
                            <button
                              onClick={() => handleApprove(payroll.id)}
                              className="px-2.5 py-1 text-xs font-medium text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 rounded border border-emerald-200 dark:border-emerald-800 transition-colors"
                              title="Approve & Post GL"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => handleDelete(payroll.id)}
                              className="p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Run Payroll */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-indigo-600" />
                Run Payroll Calculation
              </h2>
              <button
                onClick={() => setIsCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreatePayroll} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Select Employee *
                  </label>
                  <select
                    value={formData.employeeId}
                    onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                    required
                    className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">-- Choose Employee --</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.user?.fullName} ({emp.employeeCode} - {emp.designation || "Staff"})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Month *
                    </label>
                    <select
                      value={formData.month}
                      onChange={(e) => setFormData({ ...formData, month: Number(e.target.value) })}
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                    >
                      {MONTH_NAMES.map((name, idx) => (
                        <option key={idx} value={idx + 1}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                      Year *
                    </label>
                    <input
                      type="number"
                      value={formData.year}
                      onChange={(e) => setFormData({ ...formData, year: Number(e.target.value) })}
                      className="w-full text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Earnings Breakdown */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Earnings Components
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Basic Salary (₹) *</label>
                    <input
                      type="number"
                      value={formData.basicSalary}
                      onChange={(e) => setFormData({ ...formData, basicSalary: Number(e.target.value) })}
                      required
                      className="w-full text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">HRA (₹)</label>
                    <input
                      type="number"
                      value={formData.hra}
                      onChange={(e) => setFormData({ ...formData, hra: Number(e.target.value) })}
                      className="w-full text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Allowances (₹)</label>
                    <input
                      type="number"
                      value={formData.allowances}
                      onChange={(e) => setFormData({ ...formData, allowances: Number(e.target.value) })}
                      className="w-full text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Overtime Hours</label>
                    <input
                      type="number"
                      value={formData.overtimeHours}
                      onChange={(e) => setFormData({ ...formData, overtimeHours: Number(e.target.value) })}
                      className="w-full text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Overtime Pay (₹)</label>
                    <input
                      type="number"
                      value={formData.overtimeAmount}
                      onChange={(e) => setFormData({ ...formData, overtimeAmount: Number(e.target.value) })}
                      className="w-full text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Incentives (₹)</label>
                    <input
                      type="number"
                      value={formData.incentives}
                      onChange={(e) => setFormData({ ...formData, incentives: Number(e.target.value) })}
                      className="w-full text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2"
                    />
                  </div>
                </div>
              </div>

              {/* Deductions Breakdown */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-rose-500">
                  Deductions & Statutory Taxes (Auto Computed)
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-2.5 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400">PF (12%):</span>
                    <p className="font-bold text-slate-800 dark:text-white mt-1">₹{formCalculations.pf}</p>
                  </div>
                  <div className="p-2.5 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400">ESI (0.75%):</span>
                    <p className="font-bold text-slate-800 dark:text-white mt-1">₹{formCalculations.esi}</p>
                  </div>
                  <div className="p-2.5 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-400">TDS (10%):</span>
                    <p className="font-bold text-slate-800 dark:text-white mt-1">₹{formCalculations.tds}</p>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">Other Deductions (₹)</label>
                    <input
                      type="number"
                      value={formData.deductions}
                      onChange={(e) => setFormData({ ...formData, deductions: Number(e.target.value) })}
                      className="w-full text-sm bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-1.5"
                    />
                  </div>
                </div>
              </div>

              {/* Live Preview Totals */}
              <div className="bg-indigo-50 dark:bg-indigo-950/40 p-4 rounded-xl border border-indigo-100 dark:border-indigo-900 flex items-center justify-between">
                <div>
                  <p className="text-xs text-indigo-700 dark:text-indigo-300 font-medium">Calculated Gross Salary</p>
                  <p className="text-lg font-bold text-indigo-950 dark:text-white">
                    ₹{formCalculations.gross.toLocaleString("en-IN")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-emerald-600 font-medium">Net Take-Home Salary</p>
                  <p className="text-2xl font-black text-emerald-600">
                    ₹{formCalculations.net.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg text-sm shadow-md transition-colors"
                >
                  Generate Payroll
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Official Printable Payslip */}
      {selectedPayslip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-slate-200 dark:border-slate-800 shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 print:hidden">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 dark:text-white">Official Salary Payslip</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium shadow-sm transition-colors"
                >
                  <Printer className="w-4 h-4" />
                  Print / Save PDF
                </button>
                <button
                  onClick={() => setSelectedPayslip(null)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-lg font-bold ml-2"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Printable Area */}
            <div ref={payslipPrintRef} className="p-4 print:p-0 space-y-6">
              {/* Payslip Header */}
              <div className="text-center pb-4 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                  ENTERPRISE SALARY DISBURSEMENT SLIP
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Pay Period: {MONTH_NAMES[selectedPayslip.month - 1]} {selectedPayslip.year} • Payslip No:{" "}
                  <span className="font-mono font-bold text-indigo-600">{selectedPayslip.payslipNo}</span>
                </p>
              </div>

              {/* Employee Metadata */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-slate-400">Employee Name</p>
                  <p className="font-bold text-slate-900 dark:text-white text-sm">
                    {selectedPayslip.employee?.user?.fullName}
                  </p>
                  <p className="text-slate-400 mt-2">Employee ID / Code</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {selectedPayslip.employee?.employeeCode}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">Designation & Dept</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {selectedPayslip.employee?.designation || "Staff"} •{" "}
                    {selectedPayslip.employee?.department || "General"}
                  </p>
                  <p className="text-slate-400 mt-2">Disbursement Status</p>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-700">
                    {selectedPayslip.status}
                  </span>
                </div>
              </div>

              {/* Earnings & Deductions Dual-Table */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {/* Earnings */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="bg-slate-100 dark:bg-slate-800 px-3 py-2 font-bold text-slate-700 dark:text-slate-200 uppercase">
                    Earnings
                  </div>
                  <div className="p-3 space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Basic Salary</span>
                      <span className="font-medium">₹{Number(selectedPayslip.basicSalary).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">House Rent Allowance (HRA)</span>
                      <span className="font-medium">₹{Number(selectedPayslip.hra).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Allowances</span>
                      <span className="font-medium">₹{Number(selectedPayslip.allowances).toLocaleString("en-IN")}</span>
                    </div>
                    {Number(selectedPayslip.overtimeAmount) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Overtime ({selectedPayslip.overtimeHours} hrs)</span>
                        <span className="font-medium">
                          ₹{Number(selectedPayslip.overtimeAmount).toLocaleString("en-IN")}
                        </span>
                      </div>
                    )}
                    {Number(selectedPayslip.incentives) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Incentives / Bonus</span>
                        <span className="font-medium">₹{Number(selectedPayslip.incentives).toLocaleString("en-IN")}</span>
                      </div>
                    )}
                    <div className="border-t border-slate-200 dark:border-slate-800 pt-2 flex justify-between font-bold text-slate-900 dark:text-white">
                      <span>Total Gross Salary</span>
                      <span>₹{Number(selectedPayslip.grossSalary).toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                </div>

                {/* Deductions */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="bg-slate-100 dark:bg-slate-800 px-3 py-2 font-bold text-rose-600 uppercase">
                    Deductions & Taxes
                  </div>
                  <div className="p-3 space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Provident Fund (PF 12%)</span>
                      <span className="font-medium">₹{Number(selectedPayslip.pf).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Employee State Ins. (ESI)</span>
                      <span className="font-medium">₹{Number(selectedPayslip.esi).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">TDS / Income Tax</span>
                      <span className="font-medium">₹{Number(selectedPayslip.tds).toLocaleString("en-IN")}</span>
                    </div>
                    {Number(selectedPayslip.deductions) > 0 && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Other Deductions</span>
                        <span className="font-medium">₹{Number(selectedPayslip.deductions).toLocaleString("en-IN")}</span>
                      </div>
                    )}
                    <div className="border-t border-slate-200 dark:border-slate-800 pt-2 flex justify-between font-bold text-rose-600">
                      <span>Total Deductions</span>
                      <span>-₹{Number(selectedPayslip.totalDeduction).toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Net Pay Callout */}
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase font-bold tracking-wider text-emerald-700 dark:text-emerald-400">
                    Net Salary Payable
                  </p>
                  <p className="text-xs text-slate-500">Direct Bank Transfer / Account Credit</p>
                </div>
                <div className="text-2xl font-black text-emerald-600">
                  ₹{Number(selectedPayslip.netSalary).toLocaleString("en-IN")}
                </div>
              </div>

              {/* Footer Note */}
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-center text-[10px] text-slate-400">
                This document is a computer-generated salary slip and does not require a physical signature.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PayrollPage;
