import { useEffect, useState } from "react";
import {
  Calendar,
  Building2,
  Briefcase,
  ShieldCheck,
  User,
  Sparkles,
  IdCard,
} from "lucide-react";
import { useAuthStore } from "../../stores/auth.store";
import { getCurrentUser } from "../../services/auth.service";
import { getDashboardStats } from "../../services/dashboard.service";

function DashboardHeader() {
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    loadDashboard();
    // Refresh user profile if department or employeeCode is missing
    if (user && (!user.department || !user.employeeCode || !user.employeeId)) {
      getCurrentUser()
        .then((profile) => {
          if (profile) {
            updateUser({
              department: profile.department,
              designation: profile.designation,
              employeeCode: profile.employeeCode,
              employeeId: profile.employeeId,
            });
          }
        })
        .catch((err) => console.error("Error refreshing profile:", err));
    }
  }, []);

  async function loadDashboard() {
    try {
      const data = await getDashboardStats();
      setStats(data.data ?? data);
    } catch (error) {
      console.error(error);
    }
  }

  // Time-based personalized greeting
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? "Good morning"
      : hour < 17
      ? "Good afternoon"
      : "Good evening";

  const today = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case "SUPER_ADMIN":
        return {
          label: "Super Admin",
          className: "bg-purple-100 text-purple-800 border-purple-200",
          icon: <ShieldCheck size={14} className="text-purple-600" />,
        };
      case "ADMIN":
        return {
          label: "Administrator",
          className: "bg-blue-100 text-blue-800 border-blue-200",
          icon: <ShieldCheck size={14} className="text-blue-600" />,
        };
      case "MANAGER":
        return {
          label: "Manager",
          className: "bg-emerald-100 text-emerald-800 border-emerald-200",
          icon: <Briefcase size={14} className="text-emerald-600" />,
        };
      case "EMPLOYEE":
      default:
        return {
          label: "Team Member",
          className: "bg-sky-100 text-sky-800 border-sky-200",
          icon: <User size={14} className="text-sky-600" />,
        };
    }
  };

  const roleInfo = getRoleBadge(user?.role);
  const departmentName = user?.department || "General Operations";
  const designation = user?.designation || (user?.role === "EMPLOYEE" ? "Associate" : "Management");

  return (
    <div className="bg-gradient-to-r from-white via-slate-50 to-blue-50/40 rounded-2xl border border-slate-200/80 shadow-xs p-6">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        {/* Left Side: Greeting, Name & Role/Dept Details */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border shadow-2xs bg-white text-slate-700 border-slate-200">
              <Sparkles size={13} className="text-amber-500" />
              <span>{greeting}</span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border shadow-2xs ${roleInfo.className}`}
            >
              {roleInfo.icon}
              <span>{roleInfo.label}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-2xs">
              <Building2 size={13} className="text-indigo-600" />
              <span>{departmentName}</span>
            </span>

            {user?.employeeCode && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200">
                <IdCard size={13} className="text-slate-500" />
                <span>{user.employeeCode}</span>
              </span>
            )}
          </div>

          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {user?.fullName || "Welcome Back"} 👋
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-slate-500 text-xs sm:text-sm mt-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                <Briefcase size={14} className="text-slate-400" />
                {designation}
              </span>
              <span>•</span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={14} className="text-slate-400" />
                {today}
              </span>
            </div>
          </div>
        </div>

        {/* Right Side: Quick Stats or Status Pill */}
        <div className="flex items-center gap-4 bg-white/90 backdrop-blur-xs px-5 py-3.5 rounded-xl border border-slate-200/90 shadow-2xs self-stretch lg:self-auto justify-between lg:justify-end">
          <div className="text-left lg:text-right">
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">
              {user?.role === "EMPLOYEE" ? "Personal Portal" : "Active Workforce"}
            </p>
            <h3 className="text-2xl font-bold text-slate-900 mt-0.5">
              {user?.role === "EMPLOYEE"
                ? "Active"
                : stats?.employees?.total ?? 0}
            </h3>
            <p className="text-[11px] text-emerald-600 font-medium">
              {user?.role === "EMPLOYEE" ? "Online & Synchronized" : "All Systems Operational"}
            </p>
          </div>
          <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
            <User size={20} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardHeader;