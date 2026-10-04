import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Plus,
  Search,
  RefreshCw,
  TrendingUp,
  Target,
  Trophy,
} from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import PageContainer from "../../components/layout/PageContainer";
import LeadTable from "../../components/crm/LeadTable";
import LeadStats from "../../components/crm/LeadStats";
import ExportDropdown from "../../components/common/ExportDropdown";

import {
  getLeads,
  deleteLead,
  getPipeline,
  convertLeadToClient,
} from "../../services/crm.service";

import type { Lead } from "../../types/lead";

function LeadsPage() {
  const navigate = useNavigate();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [pipelineData, setPipelineData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadLeads();
  }, []);

  const loadLeads = async () => {
    try {
      setLoading(true);
      const [leadsData, pipeData] = await Promise.allSettled([
        getLeads(),
        getPipeline(),
      ]);
      if (leadsData.status === "fulfilled") {
        setLeads(leadsData.value);
      }
      if (pipeData.status === "fulfilled") {
        setPipelineData(pipeData.value);
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to load leads.");
    } finally {
      setLoading(false);
    }
  };

  const refresh = async () => {
    try {
      setRefreshing(true);
      await loadLeads();
      toast.success("CRM refreshed successfully.");
    } catch (error) {
      console.error(error);
      toast.error("Refresh failed.");
    } finally {
      setRefreshing(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this lead?")) return;

    try {
      await deleteLead(id);
      setLeads((prev) => prev.filter((x) => x.id !== id));
      toast.success("Lead deleted successfully.");
    } catch (error) {
      console.error(error);
      toast.error("Delete failed.");
    }
  };

  const handleConvert = async (id: string, name: string) => {
    if (
      !window.confirm(
        `Convert "${name}" to an active Client? This marks the deal as WON and creates a Client account.`
      )
    )
      return;

    try {
      await convertLeadToClient(id);
      toast.success(`Lead "${name}" successfully converted to Client!`);
      await loadLeads();
    } catch (err: any) {
      console.error(err);
      toast.error(err.response?.data?.message || "Failed to convert lead.");
    }
  };

  const filteredLeads = useMemo(() => {
    const keyword = search.toLowerCase();

    return leads.filter((lead) => {
      return (
        lead.companyName.toLowerCase().includes(keyword) ||
        lead.contactPerson.toLowerCase().includes(keyword) ||
        (lead.email ?? "").toLowerCase().includes(keyword)
      );
    });
  }, [search, leads]);

  const exportHeaders = [
    "Company Name",
    "Contact Person",
    "Email",
    "Phone",
    "Source",
    "Status",
    "Estimated Value (INR)",
    "Created Date",
  ];

  const exportRows = useMemo(() => {
    return filteredLeads.map((l) => [
      l.companyName,
      l.contactPerson,
      l.email || "-",
      l.phone || "-",
      l.source,
      l.status,
      l.estimatedValue ?? 0,
      new Date(l.createdAt).toLocaleDateString(),
    ]);
  }, [filteredLeads]);

  return (
    <DashboardLayout>
      <PageContainer>
        <div className="w-full space-y-6">
          {/* Header Section */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs p-5 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Sales & CRM Opportunities
                </h1>
                <p className="text-sm text-slate-500 font-medium">
                  Track lead lifecycle, sales pipeline forecasts, and convert won deals to clients.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                <ExportDropdown
                  title="Sales & CRM Leads Report"
                  filename="crm-leads-pipeline"
                  headers={exportHeaders}
                  rows={exportRows}
                />

                <button
                  onClick={refresh}
                  disabled={refreshing}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-slate-700 hover:bg-slate-50 transition font-medium text-xs shadow-2xs disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    size={14}
                    className={refreshing ? "animate-spin" : ""}
                  />
                  <span>Refresh</span>
                </button>

                <button
                  onClick={() => navigate("/crm/add")}
                  className="flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-white hover:bg-blue-700 transition font-semibold text-xs shadow-sm cursor-pointer"
                >
                  <Plus size={16} />
                  <span>Add Lead</span>
                </button>
              </div>
            </div>
          </div>

          {/* Pipeline Forecasting Banner */}
          {pipelineData && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-xl p-5 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-blue-200">
                    Gross Pipeline Value
                  </p>
                  <h3 className="text-2xl font-extrabold text-white mt-1">
                    ₹{Number(pipelineData.totalPipelineValue ?? 0).toLocaleString("en-IN")}
                  </h3>
                  <p className="text-[11px] text-blue-200/80 mt-0.5">
                    Across {pipelineData.totalLeads} active opportunities
                  </p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center text-white">
                  <TrendingUp size={20} />
                </div>
              </div>

              <div className="bg-gradient-to-r from-purple-900 to-indigo-950 text-white rounded-xl p-5 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-purple-200">
                    Weighted Forecast
                  </p>
                  <h3 className="text-2xl font-extrabold text-white mt-1">
                    ₹{Number(pipelineData.weightedForecastValue ?? 0).toLocaleString("en-IN")}
                  </h3>
                  <p className="text-[11px] text-purple-200/80 mt-0.5">
                    Probability-adjusted revenue
                  </p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center text-white">
                  <Target size={20} />
                </div>
              </div>

              <div className="bg-gradient-to-r from-emerald-900 to-teal-950 text-white rounded-xl p-5 shadow-xs flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                    Win Conversion Rate
                  </p>
                  <h3 className="text-2xl font-extrabold text-emerald-400 mt-1">
                    {pipelineData.winRate}%
                  </h3>
                  <p className="text-[11px] text-emerald-200/80 mt-0.5">
                    {pipelineData.stages?.WON?.count ?? 0} Won / {pipelineData.stages?.LOST?.count ?? 0} Lost
                  </p>
                </div>
                <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center text-emerald-400">
                  <Trophy size={20} />
                </div>
              </div>
            </div>
          )}

          {/* Stats Section */}
          <div className="w-full">
            <LeadStats leads={leads} />
          </div>

          {/* Search Bar Section */}
          <div className="relative w-full">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by company, contact person or email..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-11 pr-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none shadow-2xs transition"
            />
          </div>

          {/* Table & Content Section */}
          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-16 text-center shadow-2xs">
              <p className="text-slate-500 text-base animate-pulse font-medium">
                Loading CRM Leads & Pipeline...
              </p>
            </div>
          ) : filteredLeads.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 sm:p-16 text-center shadow-2xs space-y-3">
              <h3 className="text-lg sm:text-xl font-bold text-slate-800">
                No Leads Found
              </h3>
              <p className="text-slate-500 text-sm max-w-sm mx-auto">
                {search
                  ? "No leads match your search keyword."
                  : "Start by adding your first business lead to the CRM."}
              </p>
              {!search && (
                <button
                  onClick={() => navigate("/crm/add")}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-white hover:bg-blue-700 transition font-medium text-sm shadow-sm cursor-pointer"
                >
                  <Plus size={16} /> Add Lead
                </button>
              )}
            </div>
          ) : (
            <div className="w-full bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="w-full overflow-x-auto">
                <LeadTable
                  leads={filteredLeads}
                  onDelete={handleDelete}
                  onConvert={handleConvert}
                />
              </div>
            </div>
          )}
        </div>
      </PageContainer>
    </DashboardLayout>
  );
}

export default LeadsPage;