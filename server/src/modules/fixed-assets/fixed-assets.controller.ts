import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { FixedAssetsService } from './fixed-assets.service';
import { CreateFixedAssetDto } from './dto/create-fixed-asset.dto';
import { DisposeFixedAssetDto } from './dto/dispose-fixed-asset.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../../common/decorators/tenant.decorator';
import type { AuthenticatedUser } from '../../common/types/auth-user.type';

@Controller('fixed-assets')
@UseGuards(JwtAuthGuard)
export class FixedAssetsController {
  constructor(private readonly fixedAssetsService: FixedAssetsService) {}

  @Post()
  create(
    @Body() dto: CreateFixedAssetDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.fixedAssetsService.createAsset(dto, user.tenantId);
  }

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.fixedAssetsService.findAll(user.tenantId);
  }

  @Post('depreciation/run')
  runDepreciation(
    @Query('month') month: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.fixedAssetsService.runDepreciationForMonth(
      user.tenantId,
      month,
      user.id,
    );
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.fixedAssetsService.findOne(id, user.tenantId);
  }

  @Post(':id/dispose')
  dispose(
    @Param('id') id: string,
    @Body() dto: DisposeFixedAssetDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.fixedAssetsService.disposeAsset(
      id,
      dto,
      user.tenantId,
      user.id,
    );
  }
}

@Controller('reports/fixed-assets')
@UseGuards(JwtAuthGuard)
export class FixedAssetsReportsController {
  constructor(private readonly fixedAssetsService: FixedAssetsService) {}

  @Get('register')
  getAssetRegister(@CurrentUser() user: AuthenticatedUser) {
    return this.fixedAssetsService.getAssetRegisterReport(user.tenantId);
  }

  @Get('depreciation')
  getDepreciationSchedule(
    @Query('month') month: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.fixedAssetsService.getDepreciationScheduleReport(
      user.tenantId,
      month,
    );
  }
}
