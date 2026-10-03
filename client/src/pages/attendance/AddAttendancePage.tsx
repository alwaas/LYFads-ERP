import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { LogIn, LogOut, Loader2, ArrowLeft } from "lucide-react";

import DashboardLayout from "../../layouts/DashboardLayout";
import { checkIn, checkOut } from "../../services/attendance.service";
import { getEmployees } from "../../services/employee.service";
import { useAuthStore } from "../../stores/auth.store";
import type { Employee } from "../../types/employee";

function AddAttendancePage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const user = useAuthStore((state) => state.user);
  const isEmployeeRole = user?.role === "EMPLOYEE";

  const initialMode = searchParams.get("mode") === "checkout" ? "checkout" : "checkin";
  const [mode, setMode] = useState<"checkin" | "checkout">(initialMode);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employeeId, setEmployeeId] = useState("");
  const [remarks, setRemarks] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loadEmployees = async () => {
      try {
        const data = await getEmployees();
        setEmployees(data);

        // Preselect current logged in user's employee record
        if (user) {
          const matched = data.find(
            (e) =>
              e.user?.id === user.id ||
              e.user?.email === user.email ||
              (e as any).userId === user.id
          );
          if (matched) {
            setEmployeeId(matched.id);
          }
        }
      } catch (error) {
        console.error(error);
        toast.error("Failed to load employees.");
      } finally {
        setLoading(false);
      }
    };

    loadEmployees();
  }, [user]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!employeeId) {
      toast.error("Please select an employee.");
      return;
    }

    try {
      setSubmitting(true);

      if (mode === "checkin") {
        await checkIn({
          employeeId,
          remarks: remarks.trim() || undefined,
        });
        toast.success("Check-in recorded successfully.");
      } else {
        await checkOut(employeeId);
        toast.success("Check-out recorded successfully.");
      }

      navigate("/attendance");
    } catch (error: any) {
      console.error(error);

      const message =
        error?.response?.data?.message?.[0] ??
        error?.response?.data?.message ??
        (mode === "checkin"
          ? "Failed to record check-in."
          : "Failed to record check-out.");

      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate("/attendance")}
            className="p-2.5 border border-slate-200 bg-white rounded-xl hover:bg-slate-50 transition text-slate-600 shadow-2xs shrink-0"
            title="Back to Attendance"
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
              Record Attendance
            </h1>
            <p className="text-slate-500 text-sm mt-0.5">
              Record daily employee check-in or check-out times.
            </p>
          </div>
        </div>

        {/* Mode Selector Tabs */}
        <div className="bg-slate-100 p-1.5 rounded-2xl flex gap-2 border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setMode("checkin");
              setSearchParams({ mode: "checkin" });
            }}
            className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
              mode === "checkin"
                ? "bg-white text-blue-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <LogIn size={18} />
            Check In
          </button>

          <button
            type="button"
            onClick={() => {
              setMode("checkout");
              setSearchParams({ mode: "checkout" });
            }}
            className={`flex-1 py-3 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
              mode === "checkout"
                ? "bg-white text-amber-600 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <LogOut size={18} />
            Check Out
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl shadow-2xs border border-slate-200 p-6 sm:p-8 space-y-5"
        >
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Employee {isEmployeeRole && "(Self)"}
            </label>

            <select
              value={employeeId}
              onChange={(event) => setEmployeeId(event.target.value)}
              disabled={loading || submitting || isEmployeeRole}
              className={`w-full border rounded-xl px-4 py-3 text-sm font-medium ${
                isEmployeeRole
                  ? "bg-slate-50 text-slate-700 border-slate-200 cursor-not-allowed"
                  : "bg-white text-slate-900 border-slate-300 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              }`}
              required
            >
              <option value="">
                {loading ? "Loading employees..." : "Select Employee"}
              </option>

              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.employeeCode} - {employee.user?.fullName}
                </option>
              ))}
            </select>
            {isEmployeeRole && (
              <p className="text-xs text-slate-500 mt-1.5">
                Automatically selected for your logged-in account.
              </p>
            )}
          </div>

          {mode === "checkin" && (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Remarks (Optional)
              </label>

              <textarea
                rows={3}
                value={remarks}
                onChange={(event) => setRemarks(event.target.value)}
                disabled={submitting}
                placeholder="Optional check-in notes or work location..."
                className="w-full border border-slate-300 rounded-xl px-4 py-3 text-sm text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>
          )}

          {mode === "checkout" && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-sm">
              <p className="font-semibold">Ready to Check Out?</p>
              <p className="text-xs text-amber-700 mt-0.5">
                This will record the current timestamp as the check-out time and compute the total working hours for today.
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={loading || submitting || !employeeId}
              className={`flex-1 py-3 px-6 rounded-xl text-white font-semibold text-sm shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer ${
                mode === "checkin"
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "bg-amber-600 hover:bg-amber-700"
              }`}
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Recording...
                </>
              ) : mode === "checkin" ? (
                <>
                  <LogIn size={16} />
                  Record Check In
                </>
              ) : (
                <>
                  <LogOut size={16} />
                  Record Check Out
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate("/attendance")}
              disabled={submitting}
              className="px-6 py-3 border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 text-sm font-medium transition cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}

export default AddAttendancePage;