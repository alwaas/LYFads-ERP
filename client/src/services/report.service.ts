import api from "./api";

export interface ProjectProfitabilityItem {
  id: string;
  code: string;
  name: string;
  clientName: string;
  status: string;
  progress: number;
  budget: number;
  invoicedRevenue: number;
  collectedRevenue: number;
  loggedHours: number;
  laborCost: number;
  totalCost: number;
  grossProfit: number;
  marginPercent: number;
  health: "HIGH_MARGIN" | "HEALTHY" | "BREAK_EVEN" | "LOSS_MAKING";
  tasksSummary: string;
}

export interface ProjectProfitabilitySummary {
  totalProjects: number;
  portfolioRevenue: number;
  portfolioCost: number;
  portfolioProfit: number;
  portfolioMarginPercent: number;
  totalLoggedHours: number;
}

export interface ProjectProfitabilityReport {
  summary: ProjectProfitabilitySummary;
  projects: ProjectProfitabilityItem[];
}

export interface ExecutiveBiReport {
  financials: {
    totalRevenue: number;
    cashCollected: number;
    accountsReceivable: number;
    accountsPayable: number;
    totalExpenses: number;
    totalPayroll: number;
    netOperatingMargin: number;
  };
  sales: {
    totalLeads: number;
    wonDeals: number;
    conversionRate: number;
    pipelineValue: number;
  };
  operations: {
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    deliveryRate: number;
  };
  workforce: {
    headcount: number;
    attendanceRate: number;
    monthlyPayrollBurn: number;
  };
  supplyChain: {
    inventoryValuation: number;
    lowStockItems: number;
    openPurchaseOrders: number;
  };
  monthlyTrends: {
    month: string;
    revenue: number;
    expenses: number;
    payroll: number;
    margin: number;
  }[];
}

export const getDashboardReport = async () => {
  const { data } = await api.get("/reports/dashboard");
  return data.data;
};

export const getProjectProfitability = async (): Promise<ProjectProfitabilityReport> => {
  const { data } = await api.get("/reports/profitability");
  return data.data;
};

export const getExecutiveBiReport = async (): Promise<ExecutiveBiReport> => {
  const { data } = await api.get("/reports/executive-bi");
  return data.data;
};