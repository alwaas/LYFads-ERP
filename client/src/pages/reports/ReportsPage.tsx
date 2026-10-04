import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  Briefcase,
  Users,
  Warehouse,
  ArrowLeft,
  LayoutDashboard,
  RefreshCw,
  Activity,
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import PageContainer from "../../components/layout/PageContainer";
import ExportDropdown from "../../components/common/ExportDropdown";
import {
  getExecutiveBiReport,
  getProjectProfitability,
} from "../../services/report.service";
import type {
  ExecutiveBiReport,
  ProjectProfitabilityReport,
} from "../../services/report.service";

function ReportsPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"executive" | "trends" | "profitability">("executive");
  const [biReport, setBiReport] = useState<ExecutiveBiReport | null>(null);
  const [profitabilityReport, setProfitabilityReport] = useState<ProjectProfitabilityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [profitFilter, setProfitFilter] = useState("ALL");

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const [biData, profData] = await Promise.all([
        getExecutiveBiReport(),
        getProjectProfitability(),
      ]);
      setBiReport(biData);
      setProfitabilityReport(profData);
    } catch (err) {
      console.error(err);
      toast.error("Failed to load Executive BI telemetry.");
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      const [biData, profData] = await Promise.all([
        getExecutiveBiReport(),
        getProjectProfitability(),
      ]);
      setBiReport(biData);
      setProfitabilityReport(profData);
      toast.success("Executive BI refreshed.");
    } catch (err) {
      console.error(err);
      toast.error("Refresh failed.");
    } finally {
      setRefreshing(false);
    }
  };

  const filteredProjects = (profitabilityReport?.projects || []).filter((p: any) => {
    if (profitFilter === "ALL") return true;
    return p.health === profitFilter;
  });

  return (
    <DashboardLayout>
      <PageContainer>
        <div className="w-full space-y-6">

          {/* Header Banner */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs p-5 sm:p-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => navigate(-1)}
                  className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition shadow-2xs"
                  title="Go Back"
                >
                  <ArrowLeft size={18} />
                </button>
                <button
                  onClick={() => navigate("/dashboard")}
                  className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition shadow-2xs"
                  title="Direct to Dashboard"
                >
                  <LayoutDashboard size={18} />
                </button>
                <div>
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                      Executive BI & Cross-Functional Analytics
                    </h1>
                    <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700 border border-blue-200">
                      <Activity size={12} /> Real-Time Telemetry
                    </span>
                  </div>
                  <p className="text-sm text-slate-500 font-medium mt-0.5">
                    Enterprise KPI monitoring, project profitability margins, and cross-functional performance.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <ExportDropdown
                  title="Executive BI Report"
                  filename={`executive-bi-${new Date().toISOString().split("T")[0]}`}
                  headers={[
                    "Project Code",
                    "Project Name",
                    "Client",
                    "Revenue",
                    "Labor Cost",
                    "Gross Profit",
                    "Margin %",
                    "Health",
                  ]}
                  rows={(profitabilityReport?.projects || []).map((p: any) => [
                    p.code,
                    p.name,
                    p.clientName,
                    `$${p.invoicedRevenue.toFixed(2)}`,
                    `$${p.laborCost.toFixed(2)}`,
                    `$${p.grossProfit.toFixed(2)}`,
                    `${p.marginPercent}%`,
                    p.health,
                  ])}
                />

                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-slate-700 hover:bg-slate-50 transition font-medium text-sm shadow-2xs disabled:opacity-50"
                >
                  <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                  <span>Refresh Telemetry</span>
                </button>
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex border-b border-slate-200 mt-6 gap-6">
              <button
                onClick={() => setActiveTab("executive")}
                className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${
                  activeTab === "executive"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <BarChart3 size={16} /> Multi-Pillar Executive Cockpit
              </button>
              <button
                onClick={() => setActiveTab("profitability")}
                className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${
                  activeTab === "profitability"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <DollarSign size={16} /> Project Profitability & Cost Analysis
              </button>
              <button
                onClick={() => setActiveTab("trends")}
                className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${
                  activeTab === "trends"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <TrendingUp size={16} /> 6-Month Financial & Cash Flow Trends
              </button>
            </div>
          </div>

          {loading || !biReport ? (
            <div className="p-16 text-center bg-white rounded-2xl border border-slate-200 shadow-2xs">
              <p className="text-slate-500 animate-pulse font-medium">Aggregating cross-functional enterprise telemetry...</p>
            </div>
          ) : (
            <>
              {/* TAB 1: EXECUTIVE COCKPIT */}
              {activeTab === "executive" && (
                <div className="space-y-6">
                  {/* Core Pillar Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    {/* Finance */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-2">
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="text-xs font-bold uppercase tracking-wider">Gross Invoiced</span>
                        <DollarSign size={16} className="text-emerald-500" />
                      </div>
                      <p className="text-xl font-black text-slate-900">${biReport.financials.totalRevenue.toLocaleString()}</p>
                      <div className="text-2xs text-slate-500 flex justify-between">
                        <span>Net Margin:</span>
                        <span className="font-bold text-emerald-600">${biReport.financials.netOperatingMargin.toLocaleString()}</span>
                      </div>
                    </div>

                    {/* Sales Pipeline */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-2">
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="text-xs font-bold uppercase tracking-wider">Sales Pipeline</span>
                        <TrendingUp size={16} className="text-blue-500" />
                      </div>
                      <p className="text-xl font-black text-slate-900">${biReport.sales.pipelineValue.toLocaleString()}</p>
                      <div className="text-2xs text-slate-500 flex justify-between">
                        <span>Win Rate:</span>
                        <span className="font-bold text-blue-600">{biReport.sales.conversionRate}%</span>
                      </div>
                    </div>

                    {/* Project Operations */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-2">
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="text-xs font-bold uppercase tracking-wider">Delivery Velocity</span>
                        <Briefcase size={16} className="text-indigo-500" />
                      </div>
                      <p className="text-xl font-black text-slate-900">{biReport.operations.deliveryRate}%</p>
                      <div className="text-2xs text-slate-500 flex justify-between">
                        <span>Active Projects:</span>
                        <span className="font-bold text-indigo-600">{biReport.operations.activeProjects} active</span>
                      </div>
                    </div>

                    {/* Workforce & HR */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-2">
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="text-xs font-bold uppercase tracking-wider">Workforce Health</span>
                        <Users size={16} className="text-amber-500" />
                      </div>
                      <p className="text-xl font-black text-slate-900">{biReport.workforce.attendanceRate}%</p>
                      <div className="text-2xs text-slate-500 flex justify-between">
                        <span>Headcount:</span>
                        <span className="font-bold text-amber-600">{biReport.workforce.headcount} employees</span>
                      </div>
                    </div>

                    {/* Supply Chain */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-2">
                      <div className="flex items-center justify-between text-slate-400">
                        <span className="text-xs font-bold uppercase tracking-wider">Stock Valuation</span>
                        <Warehouse size={16} className="text-purple-500" />
                      </div>
                      <p className="text-xl font-black text-slate-900">${biReport.supplyChain.inventoryValuation.toLocaleString()}</p>
                      <div className="text-2xs text-slate-500 flex justify-between">
                        <span>Low Stock SKUs:</span>
                        <span className="font-bold text-rose-600">{biReport.supplyChain.lowStockItems} alerts</span>
                      </div>
                    </div>
                  </div>

                  {/* Cross-Functional Detail Cards */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Cash Flow Balance Sheet */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
                      <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                        <DollarSign size={18} className="text-emerald-600" /> Cash Liquidity & Working Capital
                      </h3>
                      <div className="space-y-3">
                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-sm">
                          <span className="text-slate-600">Total Cash Collected</span>
                          <span className="font-bold text-emerald-600">${biReport.financials.cashCollected.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-sm">
                          <span className="text-slate-600">Outstanding Receivables (AR)</span>
                          <span className="font-bold text-blue-600">${biReport.financials.accountsReceivable.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-sm">
                          <span className="text-slate-600">Vendor Commitments (AP POs)</span>
                          <span className="font-bold text-amber-600">${biReport.financials.accountsPayable.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-sm">
                          <span className="text-slate-600">Operating Expenses & Overhead</span>
                          <span className="font-bold text-rose-600">${biReport.financials.totalExpenses.toLocaleString()}</span>
                        </div>
                      </div>
                    </div>

                    {/* Operational Velocity & Risk Summary */}
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-4">
                      <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
                        <Activity size={18} className="text-blue-600" /> Operational Health & Governance
                      </h3>
                      <div className="space-y-3">
                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-sm">
                          <span className="text-slate-600">Portfolio Gross Profit</span>
                          <span className="font-bold text-emerald-600">
                            ${profitabilityReport?.summary.portfolioProfit.toLocaleString() || "0"} ({profitabilityReport?.summary.portfolioMarginPercent || "0"}%)
                          </span>
                        </div>
                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-sm">
                          <span className="text-slate-600">Total Billed Labor Hours</span>
                          <span className="font-bold text-indigo-600">{profitabilityReport?.summary.totalLoggedHours || 0} hrs</span>
                        </div>
                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-sm">
                          <span className="text-slate-600">Monthly Payroll Burn Rate</span>
                          <span className="font-bold text-slate-800">${biReport.workforce.monthlyPayrollBurn.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-sm">
                          <span className="text-slate-600">Inventory Stock Reorder Pressure</span>
                          <span className="font-bold text-rose-600">{biReport.supplyChain.lowStockItems} items require PO</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PROJECT PROFITABILITY */}
              {activeTab === "profitability" && (
                <div className="space-y-6">
                  {/* Portfolio KPI Summary */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                      <p className="text-xs font-bold text-slate-400 uppercase">Portfolio Revenue</p>
                      <p className="text-2xl font-black text-slate-900 mt-1">
                        ${profitabilityReport?.summary.portfolioRevenue.toLocaleString() || "0"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                      <p className="text-xs font-bold text-slate-400 uppercase">Total Labor & Costs</p>
                      <p className="text-2xl font-black text-rose-600 mt-1">
                        ${profitabilityReport?.summary.portfolioCost.toLocaleString() || "0"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                      <p className="text-xs font-bold text-slate-400 uppercase">Net Portfolio Profit</p>
                      <p className="text-2xl font-black text-emerald-600 mt-1">
                        ${profitabilityReport?.summary.portfolioProfit.toLocaleString() || "0"}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                      <p className="text-xs font-bold text-slate-400 uppercase">Average Gross Margin</p>
                      <p className="text-2xl font-black text-blue-600 mt-1">
                        {profitabilityReport?.summary.portfolioMarginPercent || "0"}%
                      </p>
                    </div>
                  </div>

                  {/* Filter Pills */}
                  <div className="flex items-center gap-2">
                    {["ALL", "HIGH_MARGIN", "HEALTHY", "BREAK_EVEN", "LOSS_MAKING"].map((status) => (
                      <button
                        key={status}
                        onClick={() => setProfitFilter(status)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                          profitFilter === status
                            ? "bg-slate-900 text-white shadow-2xs"
                            : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {status.replace("_", " ")}
                      </button>
                    ))}
                  </div>

                  {/* Profitability Table */}
                  <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-slate-50 text-slate-500 font-semibold text-xs border-b border-slate-100">
                          <tr>
                            <th className="py-3 px-4">Project</th>
                            <th className="py-3 px-4">Client</th>
                            <th className="py-3 px-4 text-right">Revenue</th>
                            <th className="py-3 px-4 text-center">Labor Hours</th>
                            <th className="py-3 px-4 text-right">Labor Cost</th>
                            <th className="py-3 px-4 text-right">Gross Profit</th>
                            <th className="py-3 px-4 text-center">Margin %</th>
                            <th className="py-3 px-4 text-center">Health Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredProjects.length === 0 ? (
                            <tr>
                              <td colSpan={8} className="py-12 text-center text-slate-400 text-sm">
                                No projects match this margin filter.
                              </td>
                            </tr>
                          ) : (
                            filteredProjects.map((p) => (
                              <tr key={p.id} className="hover:bg-slate-50/50">
                                <td className="py-3 px-4">
                                  <p className="font-bold text-slate-900">{p.name}</p>
                                  <p className="text-2xs font-mono text-slate-400">{p.code}</p>
                                </td>
                                <td className="py-3 px-4 text-slate-600 font-medium">{p.clientName}</td>
                                <td className="py-3 px-4 text-right font-semibold text-slate-900">
                                  ${p.invoicedRevenue.toFixed(2)}
                                </td>
                                <td className="py-3 px-4 text-center text-slate-600">{p.loggedHours} hrs</td>
                                <td className="py-3 px-4 text-right text-rose-600 font-medium">
                                  ${p.laborCost.toFixed(2)}
                                </td>
                                <td className="py-3 px-4 text-right font-black text-emerald-600">
                                  ${p.grossProfit.toFixed(2)}
                                </td>
                                <td className="py-3 px-4 text-center font-bold">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-xs ${
                                      p.marginPercent >= 35
                                        ? "text-emerald-700 bg-emerald-50 border border-emerald-200"
                                        : p.marginPercent >= 15
                                        ? "text-blue-700 bg-blue-50 border border-blue-200"
                                        : p.marginPercent >= 0
                                        ? "text-amber-700 bg-amber-50 border border-amber-200"
                                        : "text-rose-700 bg-rose-50 border border-rose-200"
                                    }`}
                                  >
                                    {p.marginPercent}%
                                  </span>
                                </td>
                                <td className="py-3 px-4 text-center">
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-2xs font-bold ${
                                      p.health === "HIGH_MARGIN"
                                        ? "bg-emerald-100 text-emerald-800"
                                        : p.health === "HEALTHY"
                                        ? "bg-blue-100 text-blue-800"
                                        : p.health === "BREAK_EVEN"
                                        ? "bg-amber-100 text-amber-800"
                                        : "bg-rose-100 text-rose-800"
                                    }`}
                                  >
                                    {p.health.replace("_", " ")}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: 6-MONTH FINANCIAL TRENDS */}
              {activeTab === "trends" && (
                <div className="space-y-6">
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs space-y-6">
                    <div>
                      <h3 className="font-bold text-slate-900 text-lg">6-Month Cross-Functional P&L Progression</h3>
                      <p className="text-xs text-slate-500">Visual comparison of Invoiced Revenue vs Operating Costs vs Net Margin</p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
                      {biReport.monthlyTrends.map((t: any, idx: number) => (
                        <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3">
                          <p className="text-xs font-bold text-slate-500 uppercase">{t.month}</p>
                          <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between">
                              <span className="text-slate-500">Revenue:</span>
                              <span className="font-bold text-slate-900">${t.revenue.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-500">OPEX:</span>
                              <span className="font-bold text-rose-600">${t.expenses.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between border-t border-slate-200 pt-1">
                              <span className="text-slate-700 font-bold">Margin:</span>
                              <span className="font-black text-emerald-600">${t.margin.toLocaleString()}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

        </div>
      </PageContainer>
    </DashboardLayout>
  );
}

export default ReportsPage;