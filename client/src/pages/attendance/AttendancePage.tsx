import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { History, Plus } from "lucide-react";
import toast from "react-hot-toast";

import DashboardLayout from "../../layouts/DashboardLayout";
import AttendanceStats from "../../components/attendance/AttendanceStats";
import AttendanceTable from "../../components/attendance/AttendanceTable";
import ExportDropdown from "../../components/common/ExportDropdown";
import { useAuthStore } from "../../stores/auth.store";

import { getTodayAttendance } from "../../services/attendance.service";
import type { Attendance } from "../../types/attendance";

function AttendancePage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);

  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAttendance();
  }, []);

  const loadAttendance = async () => {
    try {
      setLoading(true);
      const data = await getTodayAttendance();
      setAttendance(data);
    } catch (error) {
      console.error(error);
      toast.error("Failed to load attendance.");
    } finally {
      setLoading(false);
    }
  };

  // Role-based filtering: Employee sees only their own attendance
  const displayedAttendance = useMemo(() => {
    if (user?.role === "EMPLOYEE") {
      return attendance.filter(
        (item) => item.employee?.user?.id === user.id
      );
    }
    return attendance;
  }, [attendance, user]);

  const exportHeaders = [
    "Employee Name",
    "Employee Code",
    "Date",
    "Check In",
    "Check Out",
    "Working Hours",
    "Status",
  ];

  const exportRows = useMemo(() => {
    return displayedAttendance.map((item) => {
      let hoursStr = "-";
      if (item.checkIn && item.checkOut) {
        const diffMs = new Date(item.checkOut).getTime() - new Date(item.checkIn).getTime();
        const hrs = Math.floor(diffMs / 3600000);
        const mins = Math.floor((diffMs % 3600000) / 60000);
        hoursStr = `${hrs}h ${mins}m (${(diffMs / 3600000).toFixed(1)} hrs)`;
      } else if (item.checkIn) {
        hoursStr = "In Progress";
      }

      return [
        item.employee?.user?.fullName || "Unknown",
        item.employee?.employeeCode || "-",
        new Date(item.date).toLocaleDateString(),
        item.checkIn
          ? new Date(item.checkIn).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "-",
        item.checkOut
          ? new Date(item.checkOut).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          : "Not Checked Out",
        hoursStr,
        item.status,
      ];
    });
  }, [displayedAttendance]);

  const isEmployee = user?.role === "EMPLOYEE";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              {isEmployee ? "My Attendance" : "Attendance Dashboard"}
            </h1>
            <p className="text-slate-600 mt-1 text-sm">
              {isEmployee
                ? "Track your daily check-in, check-out and total working hours."
                : "Manage and monitor today's employee attendance."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <ExportDropdown
              title={isEmployee ? "My Daily Attendance" : "Company Daily Attendance"}
              filename={`attendance-today-${new Date().toISOString().split("T")[0]}`}
              headers={exportHeaders}
              rows={exportRows}
            />

            <button
              type="button"
              onClick={() => navigate("/attendance/history")}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition cursor-pointer"
            >
              <History size={14} className="text-slate-500" />
              <span>Attendance History</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/attendance/add")}
              className="inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg text-xs font-semibold shadow-2xs transition cursor-pointer"
            >
              <Plus size={14} />
              <span>Check In / Add</span>
            </button>
          </div>
        </div>

        <AttendanceStats attendance={displayedAttendance} />

        {loading ? (
          <div className="flex justify-center py-16">
            <div className="animate-spin rounded-full h-10 w-10 border-4 border-blue-600 border-t-transparent" />
          </div>
        ) : (
          <AttendanceTable
            attendance={displayedAttendance}
            onRefresh={loadAttendance}
          />
        )}
      </div>
    </DashboardLayout>
  );
}

export default AttendancePage;