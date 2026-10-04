import { useQuery } from "@tanstack/react-query";

import DashboardLayout from "../../layouts/DashboardLayout";

import DashboardHeader from "../../components/dashboard/DashboardHeader";
import RoleDepartmentHub from "../../components/dashboard/RoleDepartmentHub";
import DashboardStats from "../../components/dashboard/DashboardStats";
import DashboardCharts from "../../components/dashboard/DashboardCharts";

import EmployeeWorkload from "../../components/dashboard/analytics/EmployeeWorkload";
import PriorityChart from "../../components/dashboard/analytics/PriorityChart";
import UpcomingDeadlines from "../../components/dashboard/analytics/UpcomingDeadlines";

import RecentProjects from "../../components/dashboard/RecentProjects";
import RecentTasks from "../../components/dashboard/RecentTasks";
import PendingTasks from "../../components/dashboard/PendingTasks";
import ActivityFeed from "../../components/dashboard/ActivityFeed";

import { getDashboardStats } from "../../services/dashboard.service";
import { getTodayAttendance } from "../../services/attendance.service";
import { getLeaves } from "../../services/leave.service";
import { getDailyWorkReports } from "../../services/daily-work-report.service";
import { getNotifications } from "../../services/notification.service";

function DashboardPage() {
  const {
    data: dashboard,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: getDashboardStats,
  });

  const { data: attendanceData } = useQuery({
    queryKey: ["dashboard-attendance"],
    queryFn: getTodayAttendance,
    staleTime: 60000,
  });

  const { data: leavesData } = useQuery({
    queryKey: ["dashboard-leaves"],
    queryFn: getLeaves,
    staleTime: 60000,
  });

  const { data: reportsData } = useQuery({
    queryKey: ["dashboard-reports"],
    queryFn: getDailyWorkReports,
    staleTime: 60000,
  });

  const { data: notificationsData } = useQuery({
    queryKey: ["dashboard-notifications"],
    queryFn: () => getNotifications(),
    staleTime: 60000,
  });

  // Calculate live values
  const totalEmployees = dashboard?.employees?.total ?? 1;
  const checkedInCount = Array.isArray(attendanceData)
    ? attendanceData.filter((a) => a.checkIn).length
    : 0;
  const attendanceRate = totalEmployees > 0
    ? Math.min(100, Math.round((checkedInCount / totalEmployees) * 100))
    : 0;

  const pendingLeaves = Array.isArray(leavesData)
    ? leavesData.filter((l) => l.status === "PENDING").length
    : 0;

  const reportsCount = Array.isArray(reportsData) ? reportsData.length : 0;

  const unreadNotifications = Array.isArray(notificationsData)
    ? notificationsData.filter((n: any) => !n.isRead).length
    : 0;

  const stats = {
    employees: dashboard?.employees?.total ?? 0,
    clients: dashboard?.clients ?? 0,
    projects: dashboard?.projects?.total ?? 0,
    tasks: dashboard?.tasks?.pending ?? 0,
    attendance: attendanceRate,
    leaves: pendingLeaves,
    notifications: unreadNotifications,
    reports: reportsCount,
  };

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="p-8 text-center text-slate-500 font-medium">
          Loading enterprise dashboard...
        </div>
      </DashboardLayout>
    );
  }

  if (isError) {
    return (
      <DashboardLayout>
        <div className="p-8 text-center text-red-500 font-medium">
          Failed to load dashboard statistics.
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Enterprise Dashboard
          </h1>
        </div>

        {/* Personalized Header based on user role & department */}
        <DashboardHeader />

        {/* Dedicated Role & Department Operational Command Center */}
        <RoleDepartmentHub />

        {/* High-level ERP KPI Stats */}
        <DashboardStats stats={stats} />

        {/* Analytics Charts */}
        <DashboardCharts />

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <EmployeeWorkload />
          <PriorityChart />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <UpcomingDeadlines />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <RecentProjects />
          <RecentTasks />
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <PendingTasks />
          <ActivityFeed />
        </div>
      </div>
    </DashboardLayout>
  );
}

export default DashboardPage;