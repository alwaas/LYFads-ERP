import { useState } from "react";
import toast from "react-hot-toast";
import { LogOut, CheckCircle2, Loader2 } from "lucide-react";

import { useAuthStore } from "../../stores/auth.store";
import { checkOut } from "../../services/attendance.service";
import type { Attendance } from "../../types/attendance";

type Props = {
  attendance: Attendance[];
  onRefresh?: () => void;
};

function AttendanceTable({
  attendance,
  onRefresh,
}: Props) {
  const user = useAuthStore((state) => state.user);
  const [checkingOutId, setCheckingOutId] = useState<string | null>(null);

  const handleCheckOut = async (employeeId: string, employeeName: string) => {
    try {
      setCheckingOutId(employeeId);
      await checkOut(employeeId);
      toast.success(`${employeeName} checked out successfully.`);
      if (onRefresh) {
        onRefresh();
      }
    } catch (err: any) {
      console.error(err);
      toast.error(
        err?.response?.data?.message ||
          "Failed to check out. Please try again."
      );
    } finally {
      setCheckingOutId(null);
    }
  };

  const getWorkingHoursDisplay = (
    checkIn?: string | Date | null,
    checkOut?: string | Date | null,
    workingHours?: number | null,
  ) => {
    if (!checkIn) return <span className="text-slate-400">-</span>;
    const start = new Date(checkIn).getTime();
    if (isNaN(start)) return <span className="text-slate-400">-</span>;

    if (!checkOut) {
      const elapsedMs = Math.max(0, Date.now() - start);
      const hours = Math.floor(elapsedMs / (1000 * 60 * 60));
      const mins = Math.floor((elapsedMs % (1000 * 60 * 60)) / (1000 * 60));
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse"></span>
          {hours}h {mins}m (In Progress)
        </span>
      );
    }

    const end = new Date(checkOut).getTime();
    if (isNaN(end) || end < start) {
      if (workingHours != null) {
        return <span className="text-slate-700 font-medium">{workingHours} hrs</span>;
      }
      return <span className="text-slate-400">-</span>;
    }

    const diffMs = end - start;
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const mins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    const totalDec = (diffMs / (1000 * 60 * 60)).toFixed(1);

    return (
      <span className="font-semibold text-slate-800">
        {hours}h {mins}m <span className="text-xs font-normal text-slate-500">({totalDec} hrs)</span>
      </span>
    );
  };

  return (
    <div className="bg-white rounded-xl shadow overflow-x-auto border border-slate-200">
      <table className="min-w-full">
        <thead className="bg-gray-100">
          <tr>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
              Employee
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
              Employee Code
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
              Check In
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
              Check Out
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
              Working Hours
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
              Status
            </th>
            <th className="px-6 py-4 text-center text-xs font-semibold uppercase tracking-wider text-gray-600">
              Actions
            </th>
          </tr>
        </thead>

        <tbody>
          {attendance.length === 0 ? (
            <tr>
              <td
                colSpan={7}
                className="text-center py-10 text-gray-500 font-medium"
              >
                No Attendance Found
              </td>
            </tr>
          ) : (
            attendance.map((item) => {
              const isUserEmployee =
                item.employee?.user?.id === user?.id;
              const canCheckOut =
                ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(user?.role || "") ||
                isUserEmployee;
              const isCheckingOut = checkingOutId === item.employeeId;

              return (
                <tr
                  key={item.id}
                  className="border-b last:border-b-0 hover:bg-gray-50 transition-colors"
                >
                  <td className="px-6 py-4 font-semibold text-slate-800">
                    {item.employee?.user?.fullName || "Unknown"}
                  </td>

                  <td className="px-6 py-4 text-slate-600">
                    {item.employee?.employeeCode || "-"}
                  </td>

                  <td className="px-6 py-4 font-medium text-slate-700">
                    {item.checkIn
                      ? new Date(item.checkIn).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "-"}
                  </td>

                  <td className="px-6 py-4 font-medium text-slate-700">
                    {item.checkOut
                      ? new Date(item.checkOut).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : (
                        <span className="text-amber-600 text-xs font-semibold bg-amber-50 px-2 py-0.5 rounded">
                          Not Checked Out
                        </span>
                      )}
                  </td>

                  <td className="px-6 py-4 text-slate-600">
                    {getWorkingHoursDisplay(item.checkIn, item.checkOut, item.workingHours)}
                  </td>

                  <td className="px-6 py-4">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        item.status === "PRESENT"
                          ? "bg-green-100 text-green-700"
                          : item.status === "ABSENT"
                          ? "bg-red-100 text-red-700"
                          : item.status === "HALF_DAY"
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-blue-100 text-blue-700"
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>

                  <td className="px-6 py-4 text-center">
                    {!item.checkOut ? (
                      canCheckOut ? (
                        <button
                          type="button"
                          disabled={isCheckingOut}
                          onClick={() =>
                            handleCheckOut(
                              item.employeeId,
                              item.employee?.user?.fullName || "Employee"
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-2xs transition disabled:opacity-50 cursor-pointer"
                        >
                          {isCheckingOut ? (
                            <>
                              <Loader2 size={13} className="animate-spin" />
                              Checking out...
                            </>
                          ) : (
                            <>
                              <LogOut size={13} />
                              Check Out
                            </>
                          )}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">In Progress</span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                        <CheckCircle2 size={13} />
                        Completed
                      </span>
                    )}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export default AttendanceTable;