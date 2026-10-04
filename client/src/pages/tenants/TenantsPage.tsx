import { useState, useEffect, useMemo } from "react";
import {
  Building2,
  Users,
  Plus,
  Search,
  CheckCircle2,
  Ban,
  Trash2,
  ShieldAlert,
  Sparkles,
  Lock,
  Mail,
  User,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";

import DashboardLayout from "../../layouts/DashboardLayout";
import ExportDropdown from "../../components/common/ExportDropdown";
import {
  getTenants,
  createTenant,
  suspendTenant,
  activateTenant,
  deleteTenant,
  type Tenant,
  type CreateTenantDto,
} from "../../services/tenant.service";

export function TenantsPage() {
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED">("ALL");

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formData, setFormData] = useState<CreateTenantDto>({
    name: "",
    slug: "",
    companyType: "STARTUP",
    maxUsers: 15,
    maxStorage: 2048,
    adminFullName: "",
    adminEmail: "",
    adminPassword: "",
  });

  useEffect(() => {
    loadTenants();
  }, []);

  const loadTenants = async () => {
    try {
      setLoading(true);
      const data = await getTenants();
      setTenants(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load tenant organizations.");
    } finally {
      setLoading(false);
    }
  };

  const filteredTenants = useMemo(() => {
    return tenants.filter((t) => {
      const matchesSearch =
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        t.slug.toLowerCase().includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "ALL" || t.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [tenants, search, statusFilter]);

  // Statistics
  const totalTenants = tenants.length;
  const activeTenants = tenants.filter((t) => t.status === "ACTIVE").length;
  const suspendedTenants = tenants.filter((t) => t.status === "SUSPENDED").length;
  const totalUsersCount = tenants.reduce(
    (acc, t) => acc + (t._count?.users ?? 0),
    0
  );

  const handleNameChange = (name: string) => {
    const slug = name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    setFormData((prev: CreateTenantDto) => ({ ...prev, name, slug }));
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.slug.trim()) {
      toast.error("Please enter Organization Name and Slug.");
      return;
    }
    try {
      setSubmitting(true);
      const res = await createTenant(formData);
      toast.success(
        "Organization provisioned successfully! Admin created: " +
          (res.adminUser?.email || "Yes")
      );
      setModalOpen(false);
      setFormData({
        name: "",
        slug: "",
        companyType: "STARTUP",
        maxUsers: 15,
        maxStorage: 2048,
        adminFullName: "",
        adminEmail: "",
        adminPassword: "",
      });
      await loadTenants();
    } catch (error: any) {
      console.error(error);
      toast.error(
        error.response?.data?.message || "Failed to create organization."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (tenant: Tenant) => {
    try {
      if (tenant.status === "ACTIVE") {
        if (!confirm("Suspend " + tenant.name + "? Users won\'t be able to log in.")) return;
        await suspendTenant(tenant.id);
        toast.success("Organization suspended.");
      } else {
        await activateTenant(tenant.id);
        toast.success("Organization activated.");
      }
      await loadTenants();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Action failed.");
    }
  };

  const handleDelete = async (tenant: Tenant) => {
    if (
      !confirm(
        "Are you sure you want to permanently delete " + tenant.name + "? This deletes all associated company data."
      )
    ) {
      return;
    }
    try {
      await deleteTenant(tenant.id);
      toast.success("Organization deleted.");
      await loadTenants();
    } catch (error: any) {
      toast.error(error.response?.data?.message || "Failed to delete tenant.");
    }
  };

  const exportHeaders = [
    "Organization Name",
    "Slug / Subdomain",
    "Status",
    "Users Count",
    "Max Users Quota",
    "Max Storage (MB)",
    "Created Date",
  ];

  const exportRows = useMemo(() => {
    return filteredTenants.map((t) => [
      t.name,
      t.slug,
      t.status,
      t._count?.users ?? 0,
      t.maxUsers,
      t.maxStorage,
      new Date(t.createdAt).toLocaleDateString(),
    ]);
  }, [filteredTenants]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800 border border-purple-200">
                <ShieldCheck size={13} className="text-purple-600" />
                <span>Super Admin Portal</span>
              </span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 mt-1">
              Multi-Tenant Organizations
            </h1>
            <p className="text-slate-600 mt-0.5 text-sm">
              Provision, isolate, and manage client companies, startups, and vendor ERP environments.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ExportDropdown
              title="Multi-Tenant Organizations Report"
              filename="tenants-directory"
              headers={exportHeaders}
              rows={exportRows}
            />

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
            >
              <Plus size={14} />
              <span>Provision Organization</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Companies
              </p>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-1">
                {totalTenants}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Isolated ERP instances</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Building2 size={20} />
            </div>
          </div>

          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Active Organizations
              </p>
              <h3 className="text-2xl font-extrabold text-emerald-600 mt-1">
                {activeTenants}
              </h3>
              <p className="text-[11px] text-emerald-600 mt-0.5 font-medium">100% Operational</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 size={20} />
            </div>
          </div>

          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Suspended Companies
              </p>
              <h3 className="text-2xl font-extrabold text-amber-600 mt-1">
                {suspendedTenants}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Access disabled</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Ban size={20} />
            </div>
          </div>

          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Total Tenant Users
              </p>
              <h3 className="text-2xl font-extrabold text-indigo-600 mt-1">
                {totalUsersCount}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">Across all tenants</p>
            </div>
            <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users size={20} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-4 border border-slate-200 shadow-2xs flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search companies by name or slug..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-2">
            {(["ALL", "ACTIVE", "SUSPENDED"] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={"px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer " +
                  (statusFilter === st
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200")}
              >
                {st === "ALL" ? "All Status" : st}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Company Name</th>
                  <th className="py-3 px-4">Slug / Subdomain</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Users / Limit</th>
                  <th className="py-3 px-4">Storage (MB)</th>
                  <th className="py-3 px-4">Created On</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-500">
                      Loading organizations...
                    </td>
                  </tr>
                ) : filteredTenants.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center py-8 text-slate-500">
                      No organizations found matching criteria.
                    </td>
                  </tr>
                ) : (
                  filteredTenants.map((tenant) => (
                    <tr key={tenant.id} className="hover:bg-slate-50/60 transition">
                      <td className="py-3 px-4 font-semibold text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 font-bold text-xs">
                            {tenant.name.substring(0, 2).toUpperCase()}
                          </div>
                          <div>
                            <div>{tenant.name}</div>
                            <div className="text-[11px] text-slate-400 font-normal">
                              ID: {tenant.id.substring(0, 8)}...
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">
                        {tenant.slug}.lyfads.com
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={"inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border " +
                            (tenant.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-red-50 text-red-700 border-red-200")}
                        >
                          {tenant.status === "ACTIVE" ? (
                            <CheckCircle2 size={12} />
                          ) : (
                            <ShieldAlert size={12} />
                          )}
                          <span>{tenant.status}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-900">
                          {tenant._count?.users ?? 0}
                        </span>{" "}
                        <span className="text-slate-400">/ {tenant.maxUsers}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-medium">
                        {tenant.maxStorage} MB
                      </td>
                      <td className="py-3 px-4 text-slate-500">
                        {new Date(tenant.createdAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(tenant)}
                            className={"p-1.5 rounded-lg border text-xs transition cursor-pointer " +
                              (tenant.status === "ACTIVE"
                                ? "border-amber-200 text-amber-700 hover:bg-amber-50"
                                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50")}
                            title={tenant.status === "ACTIVE" ? "Suspend Organization" : "Activate Organization"}
                          >
                            {tenant.status === "ACTIVE" ? (
                              <Ban size={14} />
                            ) : (
                              <CheckCircle2 size={14} />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(tenant)}
                            className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs transition cursor-pointer"
                            title="Delete Organization"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-2xs p-4 animate-in fade-in">
            <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Provision New Organization
                    </h3>
                    <p className="text-xs text-slate-500">
                      Create an isolated tenant with dedicated admin credentials.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleCreateTenant} className="space-y-4">
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    1. Company Profile
                  </h4>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Organization / Company Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Acme Tech Startup"
                      value={formData.name}
                      onChange={(e) => handleNameChange(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Subdomain Slug *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. acme-tech"
                        value={formData.slug}
                        onChange={(e) =>
                          setFormData({ ...formData, slug: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 focus:outline-hidden focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Company Type
                      </label>
                      <select
                        value={formData.companyType}
                        onChange={(e) =>
                          setFormData({ ...formData, companyType: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-hidden focus:border-blue-500"
                      >
                        <option value="STARTUP">Startup Company</option>
                        <option value="CLIENT">Client Company</option>
                        <option value="VENDOR">Supplier / Vendor</option>
                        <option value="ENTERPRISE">Enterprise Organization</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        User Seats Quota
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={formData.maxUsers}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            maxUsers: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-hidden focus:border-blue-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Storage Limit (MB)
                      </label>
                      <input
                        type="number"
                        min={100}
                        value={formData.maxStorage}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            maxStorage: Number(e.target.value),
                          })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-hidden focus:border-blue-500"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    2. Initial Tenant Administrator Credentials
                  </h4>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Admin Full Name
                    </label>
                    <div className="relative">
                      <User size={14} className="absolute left-3 top-2.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder="e.g. John Doe"
                        value={formData.adminFullName}
                        onChange={(e) =>
                          setFormData({ ...formData, adminFullName: e.target.value })
                        }
                        className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-hidden focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Admin Email *
                      </label>
                      <div className="relative">
                        <Mail size={14} className="absolute left-3 top-2.5 text-slate-400" />
                        <input
                          type="email"
                          required
                          placeholder="admin@company.com"
                          value={formData.adminEmail}
                          onChange={(e) =>
                            setFormData({ ...formData, adminEmail: e.target.value })
                          }
                          className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-hidden focus:border-blue-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Admin Password *
                      </label>
                      <div className="relative">
                        <Lock size={14} className="absolute left-3 top-2.5 text-slate-400" />
                        <input
                          type="password"
                          required
                          minLength={6}
                          placeholder="Min 6 characters"
                          value={formData.adminPassword}
                          onChange={(e) =>
                            setFormData({ ...formData, adminPassword: e.target.value })
                          }
                          className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-hidden focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-2xs transition cursor-pointer"
                  >
                    {submitting ? "Provisioning..." : "Provision Organization"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default TenantsPage;
