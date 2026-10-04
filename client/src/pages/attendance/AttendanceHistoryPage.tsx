import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";

import DashboardLayout from "../../layouts/DashboardLayout";
import AttendanceTable from "../../components/attendance/AttendanceTable";
import ExportDropdown from "../../components/common/ExportDropdown";
import { useAuthStore } from "../../stores/auth.store";

import {
  getAttendanceHistory,
} from "../../services/attendance.service";

import type { Attendance } from "../../types/attendance";

function AttendanceHistoryPage() {
  const user = useAuthStore((state) => state.user);
  const isEmployee = user?.role === "EMPLOYEE";
  const [attendance, setAttendance] = useState<Attendance[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const [currentPage, setCurrentPage] = useState(1);

  const rowsPerPage = 10;

  useEffect(() => {
    loadHistory();
  }, []);

  useEffect(() => {
    setCurrentPage(1);
  }, [
    search,
    statusFilter,
    fromDate,
    toDate,
  ]);

  const loadHistory = async () => {
    try {
      const data = await getAttendanceHistory();

      setAttendance(
        Array.isArray(data)
          ? data
          : []
      );
    } catch (err) {
      console.error(err);

      toast.error(
        "Failed to load attendance history."
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredAttendance = useMemo(() => {
    return attendance.filter((item) => {
      if (isEmployee && item.employee?.user?.id !== user?.id) {
        return false;
      }

      const employeeName =
        item.employee?.user?.fullName?.toLowerCase() || "";

      const employeeCode =
        item.employee?.employeeCode?.toLowerCase() || "";

      const matchesSearch =
        employeeName.includes(
          search.toLowerCase()
        ) ||
        employeeCode.includes(
          search.toLowerCase()
        );

      const matchesStatus =
        statusFilter === "" ||
        item.status === statusFilter;

      const attendanceDate = new Date(
        item.date
      );

      const matchesFromDate =
        fromDate === "" ||
        attendanceDate >= new Date(fromDate);

      const matchesToDate =
        toDate === "" ||
        attendanceDate <=
          new Date(`${toDate}T23:59:59`);

      return (
        matchesSearch &&
        matchesStatus &&
        matchesFromDate &&
        matchesToDate
      );
    });
  }, [
    attendance,
    search,
    statusFilter,
    fromDate,
    toDate,
    isEmployee,
    user?.id,
  ]);

  const totalPages = Math.ceil(
    filteredAttendance.length /
      rowsPerPage
  );

  const paginatedAttendance =
    filteredAttendance.slice(
      (currentPage - 1) *
        rowsPerPage,
      currentPage *
        rowsPerPage
    );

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
    return filteredAttendance.map((item) => {
      let hoursStr = "-";
      if (item.checkIn && item.checkOut) {
        const diffMs =
          new Date(item.checkOut).getTime() - new Date(item.checkIn).getTime();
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
  }, [filteredAttendance]);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <h1 className="text-3xl font-bold">
            {isEmployee ? "My Attendance History" : "Attendance History"}
          </h1>

          <ExportDropdown
            title={isEmployee ? "My Attendance History" : "Attendance History"}
            filename={`attendance-history-${new Date().toISOString().split("T")[0]}`}
            headers={exportHeaders}
            rows={exportRows}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">

          <input
            type="text"
            placeholder="Search Employee..."
            value={search}
            onChange={(e) =>
              setSearch(e.target.value)
            }
            className="border rounded-lg px-4 py-3"
          />

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(
                e.target.value
              )
            }
            className="border rounded-lg px-4 py-3"
          >
            <option value="">
              All Status
            </option>

            <option value="PRESENT">
              PRESENT
            </option>

            <option value="ABSENT">
              ABSENT
            </option>

            <option value="HALF_DAY">
              HALF DAY
            </option>

            <option value="LEAVE">
              LEAVE
            </option>

          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) =>
              setFromDate(
                e.target.value
              )
            }
            className="border rounded-lg px-4 py-3"
          />

          <input
            type="date"
            value={toDate}
            onChange={(e) =>
              setToDate(
                e.target.value
              )
            }
            className="border rounded-lg px-4 py-3"
          />

        </div>

        {loading ? (

          <div className="flex justify-center py-16">

            <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>

          </div>

        ) : (

          <>
            <AttendanceTable
              attendance={paginatedAttendance}
            />

            {totalPages > 1 && (

              <div className="flex justify-center items-center gap-2 mt-6">

                <button
                  disabled={
                    currentPage === 1
                  }
                  onClick={() =>
                    setCurrentPage(
                      (page) =>
                        page - 1
                    )
                  }
                  className="px-4 py-2 border rounded-lg disabled:opacity-50"
                >
                  Previous
                </button>

                <span className="font-medium">
                  Page {currentPage} of {totalPages}
                </span>

                <button
                  disabled={
                    currentPage ===
                    totalPages
                  }
                  onClick={() =>
                    setCurrentPage(
                      (page) =>
                        page + 1
                    )
                  }
                  className="px-4 py-2 border rounded-lg disabled:opacity-50"
                >
                  Next
                </button>

              </div>

            )}

          </>

        )}

      </div>

    </DashboardLayout>
  );
}

export default AttendanceHistoryPage;