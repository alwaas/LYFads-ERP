import api from "./api";

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  status: "ACTIVE" | "SUSPENDED";
  maxUsers: number;
  maxStorage: number;
  createdAt: string;
  updatedAt: string;
  _count?: {
    users: number;
    employees?: number;
    clients?: number;
    projects?: number;
    invoices?: number;
  };
  users?: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    isActive: boolean;
  }[];
}

export interface CreateTenantDto {
  name: string;
  slug: string;
  companyType?: string;
  maxUsers?: number;
  maxStorage?: number;
  adminFullName?: string;
  adminEmail?: string;
  adminPassword?: string;
}

export interface UpdateTenantDto {
  name?: string;
  slug?: string;
  maxUsers?: number;
  maxStorage?: number;
}

export const getTenants = async (): Promise<Tenant[]> => {
  const response = await api.get("/tenants");
  return response.data?.data ?? response.data;
};

export const getTenantById = async (id: string): Promise<Tenant> => {
  const response = await api.get("/tenants/" + id);
  return response.data?.data ?? response.data;
};

export const createTenant = async (
  dto: CreateTenantDto
): Promise<Tenant & { adminUser?: any }> => {
  const response = await api.post("/tenants", dto);
  return response.data?.data ?? response.data;
};

export const updateTenant = async (
  id: string,
  dto: UpdateTenantDto
): Promise<Tenant> => {
  const response = await api.patch("/tenants/" + id, dto);
  return response.data?.data ?? response.data;
};

export const suspendTenant = async (id: string): Promise<Tenant> => {
  const response = await api.patch("/tenants/" + id + "/suspend");
  return response.data?.data ?? response.data;
};

export const activateTenant = async (id: string): Promise<Tenant> => {
  const response = await api.patch("/tenants/" + id + "/activate");
  return response.data?.data ?? response.data;
};

export const deleteTenant = async (
  id: string
): Promise<{ message: string; id: string }> => {
  const response = await api.delete("/tenants/" + id);
  return response.data?.data ?? response.data;
};
