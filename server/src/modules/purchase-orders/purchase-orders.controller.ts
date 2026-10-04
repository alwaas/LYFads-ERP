import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';

import { PaginationDto } from '../../common/dto/pagination.dto';
import { SearchDto } from '../../common/dto/search.dto';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/tenant.decorator';
import type { AuthenticatedUser } from '../../common/types/auth-user.type';

import { PurchaseOrdersService } from './purchase-orders.service';
import { CreatePurchaseOrderDto } from './dto/create-purchase-order.dto';
import { UpdatePurchaseOrderDto } from './dto/update-purchase-order.dto';
import { ReceiveItemDto } from './dto/receive-item.dto';

@Controller('purchase-orders')
@UseGuards(JwtAuthGuard)
@Roles(
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.MANAGER,
  UserRole.EMPLOYEE,
)
export class PurchaseOrdersController {
  constructor(private readonly purchaseOrdersService: PurchaseOrdersService) {}

  @Post()
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  create(
    @Body() dto: CreatePurchaseOrderDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.purchaseOrdersService.create(dto, user.tenantId, user.id);
  }

  @Get()
  findAll(
    @Query() pagination: PaginationDto,
    @Query() search: SearchDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.purchaseOrdersService.findAll(pagination, search, user.tenantId);
  }

  @Get('analytics')
  getAnalytics(@CurrentUser() user: AuthenticatedUser) {
    return this.purchaseOrdersService.getProcurementAnalytics(user.tenantId);
  }

  @Get('rfqs')
  getRfqList(@CurrentUser() user: AuthenticatedUser) {
    return this.purchaseOrdersService.getRfqList(user.tenantId);
  }

  @Post('rfqs')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  createRfq(
    @Body()
    body: {
      title: string;
      deadlineDate: string;
      items: { name: string; quantity: number; targetPrice?: number; description?: string }[];
    },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.purchaseOrdersService.createRfq(user.tenantId, body, user.id);
  }

  @Post('rfqs/:id/bids')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  addBid(
    @Param('id') id: string,
    @Body()
    body: {
      vendorId: string;
      vendorName: string;
      unitPrice: number;
      totalPrice: number;
      deliveryDays: number;
      paymentTerms: string;
      warrantyPeriod: string;
      notes?: string;
    },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.purchaseOrdersService.addVendorBid(user.tenantId, id, body, user.id);
  }

  @Post('rfqs/:id/award')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  awardRfq(
    @Param('id') id: string,
    @Body() body: { vendorId: string },
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.purchaseOrdersService.awardRfq(user.tenantId, id, body.vendorId, user.id);
  }

  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.purchaseOrdersService.findOne(id, user.tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePurchaseOrderDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.purchaseOrdersService.update(id, dto, user.tenantId, user.id);
  }

  @Delete(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.purchaseOrdersService.remove(id, user.tenantId, user.id);
  }

  @Post(':id/submit')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  submit(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.purchaseOrdersService.submit(id, user.tenantId, user.id);
  }

  @Post(':id/approve')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  approve(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.purchaseOrdersService.approve(id, user.tenantId, user.id);
  }

  @Post(':id/reject')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  reject(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.purchaseOrdersService.reject(id, user.tenantId, user.id);
  }

  @Post(':id/cancel')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  cancel(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.purchaseOrdersService.cancel(id, user.tenantId, user.id);
  }

  @Post(':id/receive')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.MANAGER)
  receive(
    @Param('id') id: string,
    @Body() dto: ReceiveItemDto[],
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.purchaseOrdersService.receive(id, dto, user.tenantId, user.id);
  }
}
