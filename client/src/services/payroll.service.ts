import api from "./api";

export interface Payroll {
  id: string;
  employeeId: string;
  month: number;
  year: number;
  basicSalary: number;
  hra: number;
  allowances: number;
  overtimeHours: number;
  overtimeAmount: number;
  incentives: number;
  grossSalary: number;
  pf: number;
  esi: number;
  tds: number;
  deductions: number;
  totalDeduction: number;
  netSalary: number;
  status: "PENDING" | "APPROVED" | "PAID";
  payslipNo: string;
  generatedAt?: string;
  paidAt?: string;
  createdAt: string;
  employee: {
    id: string;
    employeeCode: string;
    designation?: string;
    department?: string;
    user: {
      id: string;
      fullName: string;
      email: string;
    };
  };
}

export interface CreatePayrollDto {
  employeeId: string;
  month: number;
  year: number;
  basicSalary: number;
  hra?: number;
  allowances?: number;
  overtimeHours?: number;
  overtimeAmount?: number;
  incentives?: number;
  deductions?: number;
}

export const getPayrolls = async (page = 1, limit = 50, search = ""): Promise<{ data: Payroll[]; total: number }> => {
  const response = await api.get("/payroll", {
    params: { page, limit, search },
  });
  return response.data?.data ?? response.data;
};

export const getPayrollById = async (id: string): Promise<Payroll> => {
  const response = await api.get("/payroll/" + id);
  return response.data?.data ?? response.data;
};

export const createPayroll = async (dto: CreatePayrollDto): Promise<Payroll> => {
  const response = await api.post("/payroll", dto);
  return response.data?.data ?? response.data;
};

export const approvePayroll = async (id: string): Promise<Payroll> => {
  const response = await api.post("/payroll/" + id + "/approve");
  return response.data?.data ?? response.data;
};

export const deletePayroll = async (id: string): Promise<{ success: boolean; message: string }> => {
  const response = await api.delete("/payroll/" + id);
  return response.data?.data ?? response.data;
};
