import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Plus, Search, RefreshCw } from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import PageContainer from "../../components/layout/PageContainer";
import ProjectTable from "../../components/projects/ProjectTable";
import ProjectStats from "../../components/projects/ProjectStats";
import ExportDropdown from "../../components/common/ExportDropdown";

import { getProjects, deleteProject } from "../../services/project.service";
import { usePermission } from "../../hooks/usePermission";
import type { Project } from "../../types/project";

function ProjectsPage() {
  const navigate = useNavigate();
  const { hasPermission } = usePermission();

  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      setLoading(true);
      const data = await getProjects();
      setProjects(data);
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
      const data = await getProjects();
      setProjects(data);
      toast.success("Projects refreshed successfully.");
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

  return (
    <DashboardLayout>
      <PageContainer>
        <div className="w-full space-y-6">

          {/* Header Section */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-2xs p-5 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  Projects Management
                </h1>
                <p className="text-sm text-slate-500 font-medium">
                  Monitor, organize and track your company projects smoothly.
                </p>
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto">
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

                <button
                  onClick={refresh}
                  disabled={refreshing}
                  className="flex-1 md:flex-none flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-slate-700 hover:bg-slate-50 transition font-medium text-sm shadow-2xs disabled:opacity-50"
                >
                  <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                  <span>Refresh</span>
                </button>

                {hasPermission("projects", "create") && (
                  <button
                    onClick={() => navigate("/projects/add")}
                    className="flex-1 md:flex-none flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-white hover:bg-blue-700 transition font-medium text-sm shadow-sm"
                  >
                    <Plus size={18} />
                    <span>Add Project</span>
                  </button>
                )}
              </div>
            </div>
          </div>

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
              {!search && (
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

        </div>
      </PageContainer>
    </DashboardLayout>
  );
}

export default ProjectsPage;