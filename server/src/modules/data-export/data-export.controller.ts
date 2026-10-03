import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  Headers,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { DataExportService } from './data-export.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Public } from '../auth/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/tenant.decorator';
import type { AuthenticatedUser } from '../../common/types/auth-user.type';

@Controller()
export class DataExportController {
  constructor(private readonly dataExportService: DataExportService) {}

  /**
   * Request data export for a tenant
   */
  @Post('tenants/:id/export')
  @UseGuards(JwtAuthGuard)
  async requestExport(
    @Param('id') tenantId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('sync') sync?: string,
  ) {
    return this.dataExportService.createExportJob(
      tenantId,
      user,
      sync === 'true',
    );
  }

  /**
   * Check status and progress of an export job
   */
  @Get('exports/:jobId/status')
  @UseGuards(JwtAuthGuard)
  async getStatus(
    @Param('jobId') jobId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.dataExportService.getJobStatus(jobId, user);
  }

  /**
   * Request download URL or directly stream archive
   */
  @Get('exports/:jobId/download')
  @UseGuards(JwtAuthGuard)
  async downloadExport(
    @Param('jobId') jobId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Query('direct') direct: string | undefined,
    @Headers('accept') accept: string | undefined,
    @Res() res: Response,
  ) {
    if (direct === 'true' || accept?.includes('application/zip')) {
      const { filePath, fileName } =
        await this.dataExportService.getExportFilePath(jobId, user);
      return res.download(filePath, fileName);
    }

    const downloadInfo = await this.dataExportService.getJobDownload(
      jobId,
      user,
    );
    return res.json({
      success: true,
      timestamp: new Date().toISOString(),
      data: downloadInfo,
    });
  }

  /**
   * Direct download endpoint accepting signed token or session
   */
  @Public()
  @Get('exports/:jobId/file')
  async downloadFile(
    @Param('jobId') jobId: string,
    @Query('token') token: string | undefined,
    @Res() res: Response,
  ) {
    const { filePath, fileName } =
      await this.dataExportService.getExportFilePath(
        jobId,
        undefined,
        token,
      );
    return res.download(filePath, fileName);
  }
}

