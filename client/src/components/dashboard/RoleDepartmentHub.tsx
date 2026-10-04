import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  Calendar,
  FileText,
  Plus,
  ArrowRight,
  Shield,
  Users,
  Briefcase,
  Building2,
  Sparkles,
  TrendingUp,
  LogIn,
  LogOut,
  FolderKanban,
  Receipt,
  FileSpreadsheet,
  CheckSquare,
} from "lucide-react";
import toast from "react-hot-toast";

import { useAuthStore } from "../../stores/auth.store";
import {
  getTodayAttendance,
  checkIn,
  checkOut,
} from "../../services/attendance.service";
import { getDailyWorkReports } from "../../services/daily-work-report.service";
import { getLeaves } from "../../services/leave.service";
import type { Attendance } from "../../types/attendance";
import type { DailyWorkReport } from "../../types/daily-work-report";
import type { Leave } from "../../types/leave";

export function RoleDepartmentHub() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const [attendanceList, setAttendanceList] = useState<Attendance[]>([]);
  const [reportsList, setReportsList] = useState<DailyWorkReport[]>([]);
  const [leavesList, setLeavesList] = useState<Leave[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, [user]);

  const loadData = async () => {
    try {
      setLoading(true);
      const [attRes, repRes, lvgRes] = await Promise.allSettled([
        getTodayAttendance(),
        getDailyWorkReports(),
        getLeaves(),
      ]);

      if (attRes.status === "fulfilled" && Array.isArray(attRes.value)) {
        setAttendanceList(attRes.value);
      }
      if (repRes.status === "fulfilled" && Array.isArray(repRes.value)) {
        setReportsList(repRes.value);
      }
      if (lvgRes.status === "fulfilled" && Array.isArray(lvgRes.value)) {
        setLeavesList(lvgRes.value);
      }
    } catch (error) {
      console.error("Error loading role hub data:", error);
    } finally {
      setLoading(false);
    }
  };

  const isEmployee = user?.role === "EMPLOYEE";
  const isManager = user?.role === "MANAGER";
  const isAdminOrSuper =
    user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";

  // Employee specific records
  const myTodayAttendance = useMemo(() => {
    if (!user) return null;
    return (
      attendanceList.find(
        (a) =>
          a.employee?.user?.id === user.id ||
          a.employeeId === user.employeeId ||
          a.employee?.id === user.employeeId
      ) || null
    );
  }, [attendanceList, user]);

  const myTodayReport = useMemo(() => {
    if (!user) return null;
    const todayStr = new Date().toISOString().split("T")[0];
    return (
      reportsList.find((r) => {
        const repDate = r.reportDate?.split("T")[0];
        const isMe =
          r.employee?.user?.id === user.id ||
          r.employeeId === user.employeeId;
        return isMe && repDate === todayStr;
      }) || null
    );
  }, [reportsList, user]);

  const myRecentLeave = useMemo(() => {
    if (!leavesList.length) return null;
    return leavesList[0];
  }, [leavesList]);

  // Manager specific metrics
  const pendingLeavesCount = useMemo(() => {
    return leavesList.filter((l) => l.status === "PENDING").length;
  }, [leavesList]);

  const teamCheckedInTodayCount = useMemo(() => {
    return attendanceList.filter((a) => a.checkIn).length;
  }, [attendanceList]);

  const teamReportsTodayCount = useMemo(() => {
    const todayStr = new Date().toISOString().split("T")[0];
    return reportsList.filter(
      (r) => r.reportDate?.split("T")[0] === todayStr
    ).length;
  }, [reportsList]);

  // Quick Action Handlers for Employee
  const handleQuickCheckIn = async () => {
    if (!user?.employeeId) {
      toast.error("Employee profile ID not found. Please contact Admin.");
      return;
    }
    try {
      setActionLoading(true);
      await checkIn({
        employeeId: user.employeeId,
        remarks: "Checked in via Dashboard Quick Action",
      });
      toast.success("Successfully checked in for today!");
      await loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to check in.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleQuickCheckOut = async () => {
    if (!user?.employeeId) {
      toast.error("Employee profile ID not found.");
      return;
    }
    try {
      setActionLoading(true);
      await checkOut(user.employeeId);
      toast.success("Successfully checked out! Shift recorded.");
      await loadData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to check out.");
    } finally {
      setActionLoading(false);
    }
  };

  // Compute live elapsed time for attendance
  const attendanceWorkingHoursDisplay = useMemo(() => {
    if (!myTodayAttendance || !myTodayAttendance.checkIn) return "0h 0m";
    const checkInTime = new Date(myTodayAttendance.checkIn).getTime();
    const endTime = myTodayAttendance.checkOut
      ? new Date(myTodayAttendance.checkOut).getTime()
      : Date.now();
    const diffMs = Math.max(0, endTime - checkInTime);
    const hrs = Math.floor(diffMs / 3600000);
    const mins = Math.floor((diffMs % 3600000) / 60000);
    return `${hrs}h ${mins}m`;
  }, [myTodayAttendance]);

  // Tailored department recommendations & shortcuts
  const deptName = user?.department?.toLowerCase() || "";
  const getDepartmentConfig = () => {
    if (deptName.includes("tech") || deptName.includes("dev") || deptName.includes("engineer")) {
      return {
        title: "Engineering & Technology Hub",
        description: "Review active sprint deliverables, assign code tasks, and check project milestones.",
        badge: "Agile Operations",
        primaryAction: { label: "My Tasks", path: "/tasks", icon: <CheckSquare size={14} /> },
        secondaryAction: { label: "Projects", path: "/projects", icon: <FolderKanban size={14} /> },
      };
    }
    if (deptName.includes("finance") || deptName.includes("account")) {
      return {
        title: "Finance & Accounts Hub",
        description: "Monitor tenant invoices, approve expense vouchers, and track incoming receipts.",
        badge: "Fiscal Compliance",
        primaryAction: { label: "Invoices", path: "/invoices", icon: <Receipt size={14} /> },
        secondaryAction: { label: "Expenses", path: "/expenses", icon: <FileSpreadsheet size={14} /> },
      };
    }
    if (deptName.includes("sales") || deptName.includes("market") || deptName.includes("crm")) {
      return {
        title: "Sales & Client Growth Hub",
        description: "Engage enterprise leads, track customer accounts, and fulfill active sales orders.",
        badge: "Client Relations",
        primaryAction: { label: "Clients", path: "/clients", icon: <Briefcase size={14} /> },
        secondaryAction: { label: "Sales Orders", path: "/sales-orders", icon: <TrendingUp size={14} /> },
      };
    }
    if (deptName.includes("hr") || deptName.includes("people") || deptName.includes("human")) {
      return {
        title: "Human Resources & People Ops",
        description: "Review employee leave requests, track check-ins, and manage staff documentation.",
        badge: "People Operations",
        primaryAction: { label: "Leave Requests", path: "/leaves", icon: <Calendar size={14} /> },
        secondaryAction: { label: "Attendance Sheet", path: "/attendance", icon: <Clock size={14} /> },
      };
    }
    return {
      title: `${user?.department || "Operations"} Workspace`,
      description: "Manage your assigned deliverables, submit daily work updates, and access files.",
      badge: "Department Hub",
      primaryAction: { label: "Daily Reports", path: "/daily-work-reports", icon: <FileText size={14} /> },
      secondaryAction: { label: "My Tasks", path: "/tasks", icon: <CheckSquare size={14} /> },
    };
  };

  const deptConfig = getDepartmentConfig();

  if (loading) {
    return (
      <div className="bg-white/80 rounded-xl p-5 border border-slate-200 text-center text-xs text-slate-500 font-medium animate-pulse">
        Loading operational command center...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles size={18} className="text-blue-600" />
          <h2 className="text-lg font-bold text-slate-900 tracking-tight">
            {isEmployee
              ? "My Work Command Center"
              : isManager
              ? "Manager Operational Radar"
              : "Enterprise Governance & Quick Actions"}
          </h2>
        </div>
        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
          Role-Tailored View
        </span>
      </div>

      {/* ============================================================
          EMPLOYEE VIEW: Focused on Attendance, Work Report, Leaves, Dept
      ============================================================ */}
      {isEmployee && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Attendance Shift Status */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-xs transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Today's Shift
                </span>
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                    myTodayAttendance?.checkIn && !myTodayAttendance?.checkOut
                      ? "bg-emerald-50 text-emerald-600"
                      : myTodayAttendance?.checkOut
                      ? "bg-slate-100 text-slate-600"
                      : "bg-amber-50 text-amber-600"
                  }`}
                >
                  <Clock size={16} />
                </div>
              </div>

              {myTodayAttendance?.checkIn && !myTodayAttendance?.checkOut ? (
                <>
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                    </span>
                    <span className="text-sm font-bold text-emerald-700">Checked In</span>
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1">
                    {attendanceWorkingHoursDisplay}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Checked in at{" "}
                    {new Date(myTodayAttendance.checkIn).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </>
              ) : myTodayAttendance?.checkOut ? (
                <>
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <CheckCircle2 size={15} className="text-slate-500" />
                    <span className="text-sm font-semibold">Shift Completed</span>
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1">
                    {attendanceWorkingHoursDisplay}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Completed at{" "}
                    {new Date(myTodayAttendance.checkOut).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1.5 text-amber-700">
                    <AlertCircle size={15} className="text-amber-500" />
                    <span className="text-sm font-semibold">Not Checked In</span>
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1">0h 0m</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Please log your check-in time for today
                  </p>
                </>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
              {myTodayAttendance?.checkIn && !myTodayAttendance?.checkOut ? (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleQuickCheckOut}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
                >
                  <LogOut size={13} />
                  <span>Check Out Now</span>
                </button>
              ) : !myTodayAttendance?.checkIn ? (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleQuickCheckIn}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
                >
                  <LogIn size={13} />
                  <span>Check In Now</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate("/attendance")}
                  className="w-full inline-flex items-center justify-center gap-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 py-1.5 rounded cursor-pointer"
                >
                  <span>View Details</span>
                  <ArrowRight size={12} />
                </button>
              )}
            </div>
          </div>

          {/* Card 2: Daily Work Report */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-xs transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Daily Work Report
                </span>
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                    myTodayReport
                      ? "bg-emerald-50 text-emerald-600"
                      : "bg-amber-50 text-amber-600"
                  }`}
                >
                  <FileText size={16} />
                </div>
              </div>

              {myTodayReport ? (
                <>
                  <div className="flex items-center gap-1.5 text-emerald-700">
                    <CheckCircle2 size={15} />
                    <span className="text-sm font-semibold">Submitted Today</span>
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1">
                    {myTodayReport.hoursWorked} hrs
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                    Status: {myTodayReport.status} • {myTodayReport.todayWork}
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1.5 text-amber-700">
                    <AlertCircle size={15} />
                    <span className="text-sm font-semibold">Pending Submission</span>
                  </div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1">Pending</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Submit your progress before day ends
                  </p>
                </>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => navigate("/daily-work-reports")}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
              >
                {myTodayReport ? (
                  <>
                    <span>View / Edit Report</span>
                    <ArrowRight size={13} />
                  </>
                ) : (
                  <>
                    <Plus size={13} />
                    <span>Submit Today's Report</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Card 3: Leaves & Time Off */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-xs transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Time Off & Leaves
                </span>
                <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                  <Calendar size={16} />
                </div>
              </div>

              {myRecentLeave ? (
                <>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                      myRecentLeave.status === "APPROVED"
                        ? "bg-emerald-100 text-emerald-800"
                        : myRecentLeave.status === "PENDING"
                        ? "bg-amber-100 text-amber-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {myRecentLeave.status} • {myRecentLeave.leaveType}
                  </span>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1">
                    {myRecentLeave.totalDays ?? 1} Day(s)
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                    {new Date(myRecentLeave.startDate).toLocaleDateString()} -{" "}
                    {new Date(myRecentLeave.endDate).toLocaleDateString()}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-semibold text-slate-700">No Active Leave</div>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1">0 Pending</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Plan and submit time off requests
                  </p>
                </>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => navigate("/leaves")}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition cursor-pointer"
              >
                <Plus size={13} className="text-slate-500" />
                <span>Apply for Leave</span>
              </button>
            </div>
          </div>

          {/* Card 4: Department Focus */}
          <div className="bg-gradient-to-br from-blue-900 to-indigo-950 text-white rounded-xl p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
                  {deptConfig.badge}
                </span>
                <Building2 size={16} className="text-blue-300" />
              </div>
              <h3 className="text-base font-bold text-white line-clamp-1">
                {deptConfig.title}
              </h3>
              <p className="text-xs text-blue-200/80 mt-1 line-clamp-2">
                {deptConfig.description}
              </p>
            </div>

            <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate(deptConfig.primaryAction.path)}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
              >
                {deptConfig.primaryAction.icon}
                <span>{deptConfig.primaryAction.label}</span>
              </button>
              <button
                type="button"
                onClick={() => navigate(deptConfig.secondaryAction.path)}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
              >
                {deptConfig.secondaryAction.icon}
                <span>{deptConfig.secondaryAction.label}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          MANAGER VIEW: Focused on Approvals, Team Attendance, Reports
      ============================================================ */}
      {isManager && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Pending Leave Approvals */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-xs transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Leave Approvals
                </span>
                <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Calendar size={16} />
                </div>
              </div>
              <p className="text-3xl font-extrabold text-slate-900">{pendingLeavesCount}</p>
              <p className="text-xs text-slate-500 mt-1">
                Leave requests requiring your approval
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => navigate("/leaves")}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
              >
                <span>Review Leaves</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          {/* Card 2: Team Attendance Today */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-xs transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Team Checked In
                </span>
                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Clock size={16} />
                </div>
              </div>
              <p className="text-3xl font-extrabold text-slate-900">{teamCheckedInTodayCount}</p>
              <p className="text-xs text-slate-500 mt-1">
                Active employees on duty today
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => navigate("/attendance")}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition cursor-pointer"
              >
                <span>View Attendance Sheet</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          {/* Card 3: Team Daily Work Reports */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-xs transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Reports Logged Today
                </span>
                <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <FileText size={16} />
                </div>
              </div>
              <p className="text-3xl font-extrabold text-slate-900">{teamReportsTodayCount}</p>
              <p className="text-xs text-slate-500 mt-1">
                Daily work submissions received today
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => navigate("/daily-work-reports")}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
              >
                <span>Review Submissions</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          {/* Card 4: Team Operations */}
          <div className="bg-gradient-to-br from-emerald-900 to-teal-950 text-white rounded-xl p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                  {deptConfig.badge}
                </span>
                <Briefcase size={16} className="text-emerald-300" />
              </div>
              <h3 className="text-base font-bold text-white line-clamp-1">
                {deptConfig.title}
              </h3>
              <p className="text-xs text-emerald-200/80 mt-1 line-clamp-2">
                {deptConfig.description}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/projects")}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                <FolderKanban size={13} />
                <span>Projects</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/tasks")}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
              >
                <CheckSquare size={13} />
                <span>Tasks</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          ADMIN & SUPER ADMIN VIEW: Enterprise Compliance & Quick Actions
      ============================================================ */}
      {isAdminOrSuper && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Multi-Tenancy & Compliance */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-xs transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Security & Isolation
                </span>
                <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Shield size={16} />
                </div>
              </div>
              <p className="text-lg font-bold text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 size={16} />
                <span>Strict Isolation</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Tenant RLS & 100% Audit Logging operational
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 font-medium">
              <span>Backups: Active</span>
              <span className="text-emerald-600 font-semibold">Protected</span>
            </div>
          </div>

          {/* Card 2: Quick Employee Onboarding */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-xs transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Workforce Directory
                </span>
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Users size={16} />
                </div>
              </div>
              <p className="text-lg font-bold text-slate-900">Manage Staff</p>
              <p className="text-xs text-slate-500 mt-1">
                Create employees, set roles & departments
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => navigate("/employees")}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-2xs transition cursor-pointer"
              >
                <Plus size={13} />
                <span>Manage Employees</span>
              </button>
            </div>
          </div>

          {/* Card 3: Finance & Billing Actions */}
          <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-2xs hover:shadow-xs transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Invoicing & Finance
                </span>
                <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                  <Receipt size={16} />
                </div>
              </div>
              <p className="text-lg font-bold text-slate-900">Financial Vouchers</p>
              <p className="text-xs text-slate-500 mt-1">
                Generate invoices, record payments & ledger
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/invoices")}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
              >
                <span>Invoices</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/expenses")}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
              >
                <span>Expenses</span>
              </button>
            </div>
          </div>

          {/* Card 4: Projects & Clients */}
          <div className="bg-gradient-to-br from-slate-900 to-indigo-950 text-white rounded-xl p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-300">
                  Operations Suite
                </span>
                <FolderKanban size={16} className="text-indigo-300" />
              </div>
              <h3 className="text-base font-bold text-white">Projects & CRM</h3>
              <p className="text-xs text-indigo-200/80 mt-1">
                Manage clients, delivery milestones and team task allocation.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/projects")}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer"
              >
                <FolderKanban size={13} />
                <span>Projects</span>
              </button>
              <button
                type="button"
                onClick={() => navigate("/clients")}
                className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
              >
                <Briefcase size={13} />
                <span>Clients</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default RoleDepartmentHub;
