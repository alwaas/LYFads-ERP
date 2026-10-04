import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  UseGuards,
} from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { CurrentUser } from "../../common/decorators/tenant.decorator";
import type { AuthenticatedUser } from "../../common/types/auth-user.type";
import { ManufacturingService } from "./manufacturing.service";

@Controller("manufacturing")
@UseGuards(JwtAuthGuard)
@Roles(
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.MANAGER,
  UserRole.EMPLOYEE,
)
export class ManufacturingController {
  constructor(private readonly manufacturingService: ManufacturingService) {}

  @Get("stats")
  getStats(@CurrentUser() user: AuthenticatedUser) {
    return this.manufacturingService.getStats(user.tenantId);
  }

  @Get("boms")
  getBoms(@CurrentUser() user: AuthenticatedUser) {
    return this.manufacturingService.getBoms(user.tenantId);
  }

  @Post("boms")
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  createBom(
    @Body()
    body: {
      name: string;
      finishedProductId: string;
      outputQuantity: number;
      routingLaborCost: number;
      overheadCost: number;
      items: { productId: string; quantity: number }[];
    },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.manufacturingService.createBom(user.tenantId, body, user.id);
  }

  @Delete("boms/:id")
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  deleteBom(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.manufacturingService.deleteBom(user.tenantId, id, user.id);
  }

  @Get("work-orders")
  getWorkOrders(@CurrentUser() user: AuthenticatedUser) {
    return this.manufacturingService.getWorkOrders(user.tenantId);
  }

  @Post("work-orders")
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  createWorkOrder(
    @Body()
    body: {
      bomId: string;
      plannedQuantity: number;
      startDate: string;
      dueDate: string;
      priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
    },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.manufacturingService.createWorkOrder(user.tenantId, body, user.id);
  }

  @Post("work-orders/:id/start")
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  startWorkOrder(
    @Param("id") id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.manufacturingService.startWorkOrder(user.tenantId, id, user.id);
  }

  @Post("work-orders/:id/quality-check")
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  updateQualityCheck(
    @Param("id") id: string,
    @Body()
    body: {
      status: "PASSED" | "FAILED" | "REWORK";
      defectCount: number;
      toleranceScore: number;
      notes: string;
    },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.manufacturingService.updateQualityCheck(user.tenantId, id, body, user.id);
  }

  @Post("work-orders/:id/complete")
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  completeWorkOrder(
    @Param("id") id: string,
    @Body() body: { completedQuantity: number; scrapQuantity?: number },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.manufacturingService.completeWorkOrder(
      user.tenantId,
      id,
      body.completedQuantity,
      body.scrapQuantity || 0,
      user.id,
    );
  }
}