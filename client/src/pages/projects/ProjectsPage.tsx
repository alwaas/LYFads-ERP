import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Plus,
  Search,
  RefreshCw,
  ArrowLeft,
  LayoutDashboard,
  FolderKanban,
  DollarSign,
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import PageContainer from "../../components/layout/PageContainer";
import ProjectTable from "../../components/projects/ProjectTable";
import ProjectStats from "../../components/projects/ProjectStats";
import ExportDropdown from "../../components/common/ExportDropdown";

import { getProjects, deleteProject } from "../../services/project.service";
import { getProjectProfitability } from "../../services/report.service";
import type { ProjectProfitabilityReport } from "../../services/report.service";
import { usePermission } from "../../hooks/usePermission";
import type { Project } from "../../types/project";

function ProjectsPage() {
  const navigate = useNavigate();
  const { hasPermission } = usePermission();

  const [activeTab, setActiveTab] = useState<"register" | "profitability">("register");
  const [projects, setProjects] = useState<Project[]>([]);
  const [profitability, setProfitability] = useState<ProjectProfitabilityReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [profitFilter, setProfitFilter] = useState("ALL");

  useEffect(() => {
    loadAll();
  }, []);

  const loadAll = async () => {
    try {
      setLoading(true);
      const [pData, profData] = await Promise.all([
        getProjects(),
        getProjectProfitability(),
      ]);
      setProjects(pData);
      setProfitability(profData);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load projects.");
    } finally {
      setLoading(false);
    }
  };

  const refresh = async () => {
    try {
      setRefreshing(true);
      const [pData, profData] = await Promise.all([
        getProjects(),
        getProjectProfitability(),
      ]);
      setProjects(pData);
      setProfitability(profData);
      toast.success("Projects data refreshed.");
    } catch (error) {
      console.error(error);
      toast.error("Refresh failed.");
    } finally {
      setRefreshing(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this project?")) return;
    try {
      await deleteProject(id);
      setProjects((prev) => prev.filter((x) => x.id !== id));
      toast.success("Project deleted successfully.");
    } catch (error) {
      console.error(error);
      toast.error("Delete failed.");
    }
  };

  const filteredProjects = projects.filter((project) => {
    const keyword = search.toLowerCase();
    return (
      project.name.toLowerCase().includes(keyword) ||
      (project.description ?? "").toLowerCase().includes(keyword)
    );
  });

  const filteredProfProjects = (profitability?.projects || []).filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.code.toLowerCase().includes(search.toLowerCase()) ||
      p.clientName.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = profitFilter === "ALL" || p.health === profitFilter;
    return matchesSearch && matchesFilter;
  });

  return (
    <DashboardLayout>
      <PageContainer>
        <div className="w-full space-y-6">

          {/* Header Section */}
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
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    Projects & Services Portfolio
                  </h1>
                  <p className="text-sm text-slate-500 font-medium mt-0.5">
                    Project planning, milestone delivery, labor cost tracking, and profitability analysis.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto">
                {activeTab === "register" ? (
                  <ExportDropdown
                    title="Projects Register"
                    filename={`projects-${new Date().toISOString().split("T")[0]}`}
                    headers={["Project Name", "Client", "Status", "Start Date", "End Date", "Budget"]}
                    rows={filteredProjects.map((p) => [
                      p.name,
                      p.client?.companyName || "-",
                      p.status,
                      p.startDate ? new Date(p.startDate).toLocaleDateString() : "-",
                      p.endDate ? new Date(p.endDate).toLocaleDateString() : "-",
                      p.budget || "-",
                    ])}
                  />
                ) : (
                  <ExportDropdown
                    title="Project Profitability Report"
                    filename={`profitability-${new Date().toISOString().split("T")[0]}`}
                    headers={["Code", "Project", "Client", "Revenue", "Labor Cost", "Gross Profit", "Margin %", "Health"]}
                    rows={filteredProfProjects.map((p) => [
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
                )}

                <button
                  onClick={refresh}
                  disabled={refreshing}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-slate-700 hover:bg-slate-50 transition font-medium text-sm shadow-2xs disabled:opacity-50"
                >
                  <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                  <span>Refresh</span>
                </button>

                {hasPermission("projects", "create") && (
                  <button
                    onClick={() => navigate("/projects/add")}
                    className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-white hover:bg-blue-700 transition font-medium text-sm shadow-sm whitespace-nowrap"
                  >
                    <Plus size={18} />
                    <span>Add Project</span>
                  </button>
                )}
              </div>
            </div>

            {/* Tab Selector */}
            <div className="flex border-b border-slate-200 mt-6 gap-6">
              <button
                onClick={() => setActiveTab("register")}
                className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${
                  activeTab === "register"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <FolderKanban size={16} /> Projects Register ({projects.length})
              </button>
              <button
                onClick={() => setActiveTab("profitability")}
                className={`pb-3 font-semibold text-sm transition-all border-b-2 flex items-center gap-2 ${
                  activeTab === "profitability"
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <DollarSign size={16} /> Profitability & Cost Analysis
              </button>
            </div>
          </div>

          {/* TAB 1: PROJECTS REGISTER */}
          {activeTab === "register" && (
            <>
              {/* Stats Section */}
              <div className="w-full">
                <ProjectStats projects={projects} />
              </div>

              {/* Search Bar */}
              <div className="relative w-full">
                <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by project name or description..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 py-3 text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none shadow-2xs transition"
                />
              </div>

              {/* Table Content */}
              {loading ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-16 text-center shadow-2xs">
                  <p className="text-slate-500 text-base animate-pulse font-medium">Loading Projects...</p>
                </div>
              ) : filteredProjects.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 sm:p-16 text-center shadow-2xs space-y-3">
                  <h3 className="text-lg sm:text-xl font-bold text-slate-800">No Projects Found</h3>
                  <p className="text-slate-500 text-sm max-w-sm mx-auto">
                    {search ? "No projects match your search criteria." : "Start by adding your first project."}
                  </p>
                  {!search && hasPermission("projects", "create") && (
                    <button
                      onClick={() => navigate("/projects/add")}
                      className="mt-3 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-white hover:bg-blue-700 transition font-medium text-sm shadow-sm"
                    >
                      <Plus size={16} /> Add Project
                    </button>
                  )}
                </div>
              ) : (
                <div className="w-full bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
                  <div className="w-full overflow-x-auto">
                    <ProjectTable projects={filteredProjects} onDelete={handleDelete} />
                  </div>
                </div>
              )}
            </>
          )}

          {/* TAB 2: PROFITABILITY ANALYSIS */}
          {activeTab === "profitability" && (
            <div className="space-y-6">
              {/* Profitability Metric Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-1">
                  <span className="text-xs font-bold text-slate-400 uppercase">Portfolio Revenue</span>
                  <p className="text-2xl font-black text-slate-900">
                    ${profitability?.summary.portfolioRevenue.toLocaleString() || "0"}
                  </p>
                  <p className="text-2xs text-slate-500">Contract & Invoiced Billed</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-1">
                  <span className="text-xs font-bold text-slate-400 uppercase">Total Labor & Costs</span>
                  <p className="text-2xl font-black text-rose-600">
                    ${profitability?.summary.portfolioCost.toLocaleString() || "0"}
                  </p>
                  <p className="text-2xs text-slate-500">Timesheets & Direct Labor Burn</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-1">
                  <span className="text-xs font-bold text-slate-400 uppercase">Portfolio Gross Margin</span>
                  <p className="text-2xl font-black text-emerald-600">
                    ${profitability?.summary.portfolioProfit.toLocaleString() || "0"}
                  </p>
                  <p className="text-2xs text-emerald-600 font-bold">
                    {profitability?.summary.portfolioMarginPercent || "0"}% net margin
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs space-y-1">
                  <span className="text-xs font-bold text-slate-400 uppercase">Total Logged Labor</span>
                  <p className="text-2xl font-black text-indigo-600">
                    {profitability?.summary.totalLoggedHours || 0} hrs
                  </p>
                  <p className="text-2xs text-slate-500">Tracked billable timesheets</p>
                </div>
              </div>

              {/* Search & Health Filter */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="relative w-full sm:w-80">
                  <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search by code, project or client..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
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
                        <th className="py-3 px-4 text-center">Health</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredProfProjects.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="py-12 text-center text-slate-400 text-sm">
                            No project profitability records found.
                          </td>
                        </tr>
                      ) : (
                        filteredProfProjects.map((p) => (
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

        </div>
      </PageContainer>
    </DashboardLayout>
  );
}

export default ProjectsPage;