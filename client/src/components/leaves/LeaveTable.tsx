import { useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { Check, X, Loader2 } from "lucide-react";

import { useAuthStore } from "../../stores/auth.store";
import { usePermission } from "../../hooks/usePermission";
import { updateLeaveStatus } from "../../services/leave.service";
import type { Leave, LeaveStatus } from "../../types/leave";

type Props = {
  leaves: Leave[];
  onDelete: (id: string) => void;
  onStatusChange?: () => void;
};

function LeaveTable({
  leaves,
  onDelete,
  onStatusChange,
}: Props) {
  const user = useAuthStore((state) => state.user);
  const { hasPermission } = usePermission();
  const canUpdateStatus = ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(user?.role || "");

  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const handleStatusChange = async (id: string, newStatus: LeaveStatus) => {
    try {
      setUpdatingId(id);
      await updateLeaveStatus(id, newStatus);
      toast.success(`Leave status updated to ${newStatus}`);
      if (onStatusChange) {
        onStatusChange();
      }
    } catch (err: any) {
      console.error(err);
      toast.error(err?.response?.data?.message || "Failed to update leave status.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="overflow-x-auto rounded-xl border bg-white shadow-sm">
      <table className="min-w-full">
        <thead className="bg-gray-100">
          <tr>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
              Employee
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
              Leave Type
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
              From
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
              To
            </th>
            <th className="px-6 py-4 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">
              Days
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
          {leaves.length === 0 ? (
            <tr>
              <td
                colSpan={7}
                className="text-center py-12 text-gray-500 font-medium"
              >
                No Leave Requests Found
              </td>
            </tr>
          ) : (
            leaves.map((leave) => {
              const isUpdating = updatingId === leave.id;

              return (
                <tr
                  key={leave.id}
                  className="border-b hover:bg-gray-50 transition-colors"
                >
                  <td className="px-6 py-4">
                    <p className="font-semibold text-slate-800">
                      {leave.employee?.user?.fullName || "Unknown"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {leave.employee?.employeeCode || ""}
                    </p>
                  </td>

                  <td className="px-6 py-4 font-medium text-slate-700">
                    {leave.leaveType}
                  </td>

                  <td className="px-6 py-4 text-slate-600">
                    {new Date(leave.startDate).toLocaleDateString()}
                  </td>

                  <td className="px-6 py-4 text-slate-600">
                    {new Date(leave.endDate).toLocaleDateString()}
                  </td>

                  <td className="px-6 py-4 font-semibold text-slate-700">
                    {Math.ceil(
                      (new Date(leave.endDate).getTime() -
                        new Date(leave.startDate).getTime()) /
                        (1000 * 60 * 60 * 24)
                    ) + 1}
                  </td>

                  <td className="px-6 py-4">
                    {canUpdateStatus ? (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isUpdating ? (
                          <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 font-medium">
                            <Loader2 size={12} className="animate-spin" /> Updating...
                          </span>
                        ) : (
                          <>
                            <select
                              value={leave.status}
                              disabled={isUpdating}
                              onChange={(e) =>
                                handleStatusChange(leave.id, e.target.value as LeaveStatus)
                              }
                              className={`text-xs font-semibold px-2.5 py-1 rounded-full border shadow-2xs cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500 transition ${
                                leave.status === "APPROVED"
                                  ? "bg-green-100 text-green-700 border-green-300"
                                  : leave.status === "REJECTED"
                                  ? "bg-red-100 text-red-700 border-red-300"
                                  : leave.status === "CANCELLED"
                                  ? "bg-gray-200 text-gray-700 border-gray-300"
                                  : "bg-yellow-100 text-yellow-800 border-yellow-300"
                              }`}
                            >
                              <option value="PENDING">PENDING</option>
                              <option value="APPROVED">APPROVED</option>
                              <option value="REJECTED">REJECTED</option>
                              <option value="CANCELLED">CANCELLED</option>
                            </select>

                            {leave.status === "PENDING" && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  title="Quick Approve"
                                  disabled={isUpdating}
                                  onClick={() => handleStatusChange(leave.id, "APPROVED")}
                                  className="p-1 rounded-full bg-green-500 text-white hover:bg-green-600 transition shadow-2xs"
                                >
                                  <Check size={12} />
                                </button>
                                <button
                                  type="button"
                                  title="Quick Reject"
                                  disabled={isUpdating}
                                  onClick={() => handleStatusChange(leave.id, "REJECTED")}
                                  className="p-1 rounded-full bg-red-500 text-white hover:bg-red-600 transition shadow-2xs"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    ) : (
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-semibold ${
                          leave.status === "APPROVED"
                            ? "bg-green-100 text-green-700"
                            : leave.status === "REJECTED"
                            ? "bg-red-100 text-red-700"
                            : leave.status === "CANCELLED"
                            ? "bg-gray-200 text-gray-700"
                            : "bg-yellow-100 text-yellow-700"
                        }`}
                      >
                        {leave.status}
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4">
                    <div className="flex justify-center items-center gap-2">
                      <Link
                        to={`/leaves/view/${leave.id}`}
                        className="px-3 py-1 bg-blue-600 text-white text-xs font-medium rounded hover:bg-blue-700 transition"
                      >
                        View
                      </Link>

                      {hasPermission("leaves", "edit") && (
                        <Link
                          to={`/leaves/edit/${leave.id}`}
                          className="px-3 py-1 bg-green-600 text-white text-xs font-medium rounded hover:bg-green-700 transition"
                        >
                          Edit
                        </Link>
                      )}

                      {hasPermission("leaves", "delete") && (
                        <button
                          onClick={() => onDelete(leave.id)}
                          className="px-3 py-1 bg-red-600 text-white text-xs font-medium rounded hover:bg-red-700 transition"
                        >
                          Delete
                        </button>
                      )}
                    </div>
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

export default LeaveTable;