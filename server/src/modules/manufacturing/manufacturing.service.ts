import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../../database/prisma.service";
import { ActivityLogsService } from "../activity-logs/activity-logs.service";
import { Prisma, StockMovementType } from "@prisma/client";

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

@Injectable()
export class ManufacturingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLogs: ActivityLogsService,
  ) {}

  private async getManufacturingData(tenantId: string): Promise<{
    boms: BillOfMaterials[];
    workOrders: WorkOrder[];
  }> {
    const config = await this.prisma.tenantConfig.findUnique({
      where: { tenantId },
    });
    if (!config || !config.config) {
      return { boms: [], workOrders: [] };
    }
    const raw = config.config as any;
    return {
      boms: Array.isArray(raw.manufacturing?.boms) ? raw.manufacturing.boms : [],
      workOrders: Array.isArray(raw.manufacturing?.workOrders)
        ? raw.manufacturing.workOrders
        : [],
    };
  }

  private async saveManufacturingData(
    tenantId: string,
    data: { boms: BillOfMaterials[]; workOrders: WorkOrder[] },
  ) {
    const config = await this.prisma.tenantConfig.findUnique({
      where: { tenantId },
    });
    const currentConfig = (config?.config || {}) as any;
    const updatedConfig = {
      ...currentConfig,
      manufacturing: data,
    };

    await this.prisma.tenantConfig.upsert({
      where: { tenantId },
      create: {
        tenantId,
        config: updatedConfig as any,
      },
      update: {
        config: updatedConfig as any,
      },
    });
  }

  async getBoms(tenantId: string): Promise<BillOfMaterials[]> {
    const { boms } = await this.getManufacturingData(tenantId);
    return boms;
  }

  async createBom(
    tenantId: string,
    dto: {
      name: string;
      finishedProductId: string;
      outputQuantity: number;
      routingLaborCost: number;
      overheadCost: number;
      items: { productId: string; quantity: number }[];
    },
    userId?: string,
  ): Promise<BillOfMaterials> {
    const finishedProduct = await this.prisma.product.findFirst({
      where: { id: dto.finishedProductId, tenantId },
    });
    if (!finishedProduct) {
      throw new NotFoundException("Finished product not found.");
    }

    const { boms, workOrders } = await this.getManufacturingData(tenantId);

    let totalComponentCost = 0;
    const resolvedItems: BomItem[] = [];

    for (const item of dto.items) {
      const comp = await this.prisma.product.findFirst({
        where: { id: item.productId, tenantId },
      });
      if (!comp) {
        throw new NotFoundException(`Component product with id ${item.productId} not found.`);
      }
      const unitCost = Number(comp.purchasePrice || 0);
      const totalCost = unitCost * Number(item.quantity);
      totalComponentCost += totalCost;

      resolvedItems.push({
        id: "BOMI-" + Math.random().toString(36).substring(2, 9),
        productId: comp.id,
        productName: comp.name,
        productSku: comp.sku,
        quantity: Number(item.quantity),
        unitCost,
        totalCost,
      });
    }

    const totalUnitCost =
      (totalComponentCost + Number(dto.routingLaborCost || 0) + Number(dto.overheadCost || 0)) /
      Math.max(1, Number(dto.outputQuantity || 1));

    const newBom: BillOfMaterials = {
      id: "BOM-" + Math.random().toString(36).substring(2, 9).toUpperCase(),
      tenantId,
      bomCode: "BOM-" + (boms.length + 1).toString().padStart(3, "0"),
      name: dto.name,
      finishedProductId: finishedProduct.id,
      finishedProductName: finishedProduct.name,
      finishedProductSku: finishedProduct.sku,
      outputQuantity: Number(dto.outputQuantity || 1),
      routingLaborCost: Number(dto.routingLaborCost || 0),
      overheadCost: Number(dto.overheadCost || 0),
      totalComponentCost,
      totalUnitCost,
      status: "ACTIVE",
      items: resolvedItems,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    boms.unshift(newBom);
    await this.saveManufacturingData(tenantId, { boms, workOrders });

    await this.activityLogs.create({
      action: "CREATE",
      module: "MANUFACTURING",
      description: `Created Bill of Materials "${newBom.name}" for product "${finishedProduct.name}"`,
      userId,
      tenantId,
    });

    return newBom;
  }

  async deleteBom(tenantId: string, id: string, userId?: string) {
    const { boms, workOrders } = await this.getManufacturingData(tenantId);
    const filtered = boms.filter((b) => b.id !== id);
    if (filtered.length === boms.length) {
      throw new NotFoundException("Bill of Materials not found.");
    }
    await this.saveManufacturingData(tenantId, { boms: filtered, workOrders });

    await this.activityLogs.create({
      action: "DELETE",
      module: "MANUFACTURING",
      description: `Deleted Bill of Materials ID "${id}"`,
      userId,
      tenantId,
    });

    return { success: true, message: "BOM deleted successfully." };
  }

  async getWorkOrders(tenantId: string): Promise<WorkOrder[]> {
    const { workOrders } = await this.getManufacturingData(tenantId);
    return workOrders;
  }

  async createWorkOrder(
    tenantId: string,
    dto: {
      bomId: string;
      plannedQuantity: number;
      startDate: string;
      dueDate: string;
      priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    },
    userId?: string,
  ): Promise<WorkOrder> {
    const { boms, workOrders } = await this.getManufacturingData(tenantId);
    const bom = boms.find((b) => b.id === dto.bomId);
    if (!bom) {
      throw new NotFoundException("Selected Bill of Materials not found.");
    }

    const totalCost = bom.totalUnitCost * Number(dto.plannedQuantity);

    const newOrder: WorkOrder = {
      id: "WO-" + Math.random().toString(36).substring(2, 9).toUpperCase(),
      tenantId,
      orderNumber: "WO-" + (workOrders.length + 1).toString().padStart(4, "0"),
      bomId: bom.id,
      bomName: bom.name,
      finishedProductId: bom.finishedProductId,
      finishedProductName: bom.finishedProductName,
      finishedProductSku: bom.finishedProductSku,
      plannedQuantity: Number(dto.plannedQuantity),
      completedQuantity: 0,
      scrapQuantity: 0,
      startDate: dto.startDate || new Date().toISOString(),
      dueDate: dto.dueDate || new Date().toISOString(),
      status: "PLANNED",
      priority: dto.priority || "MEDIUM",
      totalCost,
      qualityCheck: {
        status: "PENDING",
        defectCount: 0,
        toleranceScore: 100,
        notes: "Awaiting production assembly inspection",
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    workOrders.unshift(newOrder);
    await this.saveManufacturingData(tenantId, { boms, workOrders });

    await this.activityLogs.create({
      action: "CREATE",
      module: "MANUFACTURING",
      description: `Created Work Order "${newOrder.orderNumber}" for ${dto.plannedQuantity} units of "${bom.finishedProductName}"`,
      userId,
      tenantId,
    });

    return newOrder;
  }

  async startWorkOrder(tenantId: string, id: string, userId?: string): Promise<WorkOrder> {
    const { boms, workOrders } = await this.getManufacturingData(tenantId);
    const orderIndex = workOrders.findIndex((w) => w.id === id);
    if (orderIndex === -1) {
      throw new NotFoundException("Work Order not found.");
    }

    const order = workOrders[orderIndex];
    if (order.status !== "PLANNED") {
      throw new BadRequestException("Work order is already started or completed.");
    }

    order.status = "IN_PROGRESS";
    order.updatedAt = new Date().toISOString();
    workOrders[orderIndex] = order;

    await this.saveManufacturingData(tenantId, { boms, workOrders });

    await this.activityLogs.create({
      action: "UPDATE",
      module: "MANUFACTURING",
      description: `Started production on Work Order "${order.orderNumber}"`,
      userId,
      tenantId,
    });

    return order;
  }

  async updateQualityCheck(
    tenantId: string,
    id: string,
    dto: {
      status: "PASSED" | "FAILED" | "REWORK";
      defectCount: number;
      toleranceScore: number;
      notes: string;
    },
    userId?: string,
  ): Promise<WorkOrder> {
    const { boms, workOrders } = await this.getManufacturingData(tenantId);
    const orderIndex = workOrders.findIndex((w) => w.id === id);
    if (orderIndex === -1) {
      throw new NotFoundException("Work Order not found.");
    }

    const order = workOrders[orderIndex];
    order.qualityCheck = {
      inspectedAt: new Date().toISOString(),
      inspectedBy: userId || "Quality Manager",
      status: dto.status,
      defectCount: Number(dto.defectCount || 0),
      toleranceScore: Number(dto.toleranceScore || 100),
      notes: dto.notes,
    };
    order.status = "QUALITY_CHECK";
    order.updatedAt = new Date().toISOString();
    workOrders[orderIndex] = order;

    await this.saveManufacturingData(tenantId, { boms, workOrders });

    await this.activityLogs.create({
      action: "UPDATE",
      module: "MANUFACTURING",
      description: `Quality Inspection for Work Order "${order.orderNumber}" marked as ${dto.status}`,
      userId,
      tenantId,
    });

    return order;
  }

  async completeWorkOrder(
    tenantId: string,
    id: string,
    completedQuantity: number,
    scrapQuantity: number,
    userId?: string,
  ): Promise<WorkOrder> {
    const { boms, workOrders } = await this.getManufacturingData(tenantId);
    const orderIndex = workOrders.findIndex((w) => w.id === id);
    if (orderIndex === -1) {
      throw new NotFoundException("Work Order not found.");
    }

    const order = workOrders[orderIndex];
    const bom = boms.find((b) => b.id === order.bomId);

    await this.prisma.$transaction(async (tx) => {
      if (bom && bom.items) {
        for (const item of bom.items) {
          const qtyToDeduct = (item.quantity / bom.outputQuantity) * completedQuantity;
          let compInv = await tx.inventory.findFirst({
            where: { productId: item.productId, tenantId },
          });

          if (!compInv) {
            compInv = await tx.inventory.create({
              data: {
                productId: item.productId,
                tenantId,
                quantity: new Prisma.Decimal(0),
                reservedQuantity: new Prisma.Decimal(0),
              },
            });
          }

          const curQty = Number(compInv.quantity);
          const newQty = Math.max(0, curQty - qtyToDeduct);

          await tx.inventory.update({
            where: { id: compInv.id },
            data: { quantity: new Prisma.Decimal(newQty) },
          });

          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              tenantId,
              type: StockMovementType.ADJUSTMENT_OUT,
              quantity: new Prisma.Decimal(qtyToDeduct),
              referenceType: "MANUFACTURING_CONSUMPTION",
              referenceId: order.orderNumber,
              note: `Consumed for Work Order ${order.orderNumber} (BOM: ${bom.name})`,
              createdById: userId,
            },
          });
        }
      }

      let finishedInv = await tx.inventory.findFirst({
        where: { productId: order.finishedProductId, tenantId },
      });

      if (!finishedInv) {
        finishedInv = await tx.inventory.create({
          data: {
            productId: order.finishedProductId,
            tenantId,
            quantity: new Prisma.Decimal(0),
            reservedQuantity: new Prisma.Decimal(0),
          },
        });
      }

      const currentFinishedQty = Number(finishedInv.quantity);
      const newFinishedQty = currentFinishedQty + completedQuantity;

      await tx.inventory.update({
        where: { id: finishedInv.id },
        data: { quantity: new Prisma.Decimal(newFinishedQty) },
      });

      await tx.stockMovement.create({
        data: {
          productId: order.finishedProductId,
          tenantId,
          type: StockMovementType.ADJUSTMENT_IN,
          quantity: new Prisma.Decimal(completedQuantity),
          referenceType: "MANUFACTURING_PRODUCTION",
          referenceId: order.orderNumber,
          note: `Completed production output for Work Order ${order.orderNumber}`,
          createdById: userId,
        },
      });
    });

    order.status = "COMPLETED";
    order.completedQuantity = Number(completedQuantity);
    order.scrapQuantity = Number(scrapQuantity || 0);
    order.qualityCheck.status = "PASSED";
    order.updatedAt = new Date().toISOString();
    workOrders[orderIndex] = order;

    await this.saveManufacturingData(tenantId, { boms, workOrders });

    await this.activityLogs.create({
      action: "UPDATE",
      module: "MANUFACTURING",
      description: `Completed Work Order "${order.orderNumber}" (+${completedQuantity} finished goods added to stock)`,
      userId,
      tenantId,
    });

    return order;
  }

  async getStats(tenantId: string) {
    const { boms, workOrders } = await this.getManufacturingData(tenantId);
    const totalBoms = boms.length;
    const totalOrders = workOrders.length;
    const inProgressCount = workOrders.filter((w) => w.status === "IN_PROGRESS").length;
    const completedCount = workOrders.filter((w) => w.status === "COMPLETED").length;
    const plannedCount = workOrders.filter((w) => w.status === "PLANNED").length;
    const passedQuality = workOrders.filter((w) => w.qualityCheck?.status === "PASSED").length;
    const qualityPassRate =
      totalOrders > 0 ? Math.round((passedQuality / totalOrders) * 100) : 100;

    return {
      totalBoms,
      totalOrders,
      inProgressCount,
      completedCount,
      plannedCount,
      qualityPassRate,
    };
  }
}