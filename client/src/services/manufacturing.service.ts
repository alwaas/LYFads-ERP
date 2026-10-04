import api from "./api";

export interface BomItem {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
}

export interface BillOfMaterials {
  id: string;
  tenantId: string;
  bomCode: string;
  name: string;
  finishedProductId: string;
  finishedProductName: string;
  finishedProductSku: string;
  outputQuantity: number;
  routingLaborCost: number;
  overheadCost: number;
  totalComponentCost: number;
  totalUnitCost: number;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  items: BomItem[];
  createdAt: string;
  updatedAt: string;
}

export interface QualityCheck {
  inspectedAt?: string;
  inspectedBy?: string;
  status: "PENDING" | "PASSED" | "FAILED" | "REWORK";
  defectCount: number;
  toleranceScore: number;
  notes: string;
}

export interface WorkOrder {
  id: string;
  tenantId: string;
  orderNumber: string;
  bomId: string;
  bomName: string;
  finishedProductId: string;
  finishedProductName: string;
  finishedProductSku: string;
  plannedQuantity: number;
  completedQuantity: number;
  scrapQuantity: number;
  startDate: string;
  dueDate: string;
  status: "PLANNED" | "IN_PROGRESS" | "QUALITY_CHECK" | "COMPLETED" | "CANCELLED";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  totalCost: number;
  qualityCheck: QualityCheck;
  createdAt: string;
  updatedAt: string;
}

export interface ManufacturingStats {
  totalBoms: number;
  totalOrders: number;
  inProgressCount: number;
  completedCount: number;
  plannedCount: number;
  qualityPassRate: number;
}

export const manufacturingService = {
  getStats: async (): Promise<ManufacturingStats> => {
    const res = await api.get("/manufacturing/stats");
    return res.data?.data ?? res.data;
  },

  getBoms: async (): Promise<BillOfMaterials[]> => {
    const res = await api.get("/manufacturing/boms");
    return res.data?.data ?? res.data;
  },

  createBom: async (dto: {
    name: string;
    finishedProductId: string;
    outputQuantity: number;
    routingLaborCost: number;
    overheadCost: number;
    items: { productId: string; quantity: number }[];
  }): Promise<BillOfMaterials> => {
    const res = await api.post("/manufacturing/boms", dto);
    return res.data?.data ?? res.data;
  },

  deleteBom: async (id: string): Promise<void> => {
    await api.delete("/manufacturing/boms/" + id);
  },

  getWorkOrders: async (): Promise<WorkOrder[]> => {
    const res = await api.get("/manufacturing/work-orders");
    return res.data?.data ?? res.data;
  },

  createWorkOrder: async (dto: {
    bomId: string;
    plannedQuantity: number;
    startDate: string;
    dueDate: string;
    priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  }): Promise<WorkOrder> => {
    const res = await api.post("/manufacturing/work-orders", dto);
    return res.data?.data ?? res.data;
  },

  startWorkOrder: async (id: string): Promise<WorkOrder> => {
    const res = await api.post("/manufacturing/work-orders/" + id + "/start");
    return res.data?.data ?? res.data;
  },

  updateQualityCheck: async (
    id: string,
    dto: {
      status: "PASSED" | "FAILED" | "REWORK";
      defectCount: number;
      toleranceScore: number;
      notes: string;
    }
  ): Promise<WorkOrder> => {
    const res = await api.post("/manufacturing/work-orders/" + id + "/quality-check", dto);
    return res.data?.data ?? res.data;
  },

  completeWorkOrder: async (
    id: string,
    dto: { completedQuantity: number; scrapQuantity?: number }
  ): Promise<WorkOrder> => {
    const res = await api.post("/manufacturing/work-orders/" + id + "/complete", dto);
    return res.data?.data ?? res.data;
  },
};