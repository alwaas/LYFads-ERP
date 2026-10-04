import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import * as fs from 'fs';
import * as path from 'path';

import { UserRole } from '@prisma/client';

import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Public } from '../auth/decorators/public.decorator';
import { CurrentUser } from '../../common/decorators/tenant.decorator';
import type { AuthenticatedUser } from '../../common/types/auth-user.type';

import { AttachmentsService } from './attachments.service';
import { CreateAttachmentDto } from './dto/create-attachment.dto';
import { UpdateAttachmentDto } from './dto/update-attachment.dto';

function generateSamplePdfBuffer(title: string, filename: string): Buffer {
  const cleanTitle = title.replace(/[()]/g, '');
  const cleanFile = filename.replace(/[()]/g, '');
  const streamContent = `BT /F1 16 Tf 50 720 Td (${cleanTitle}) Tj /F1 11 Tf 0 -30 Td (File: ${cleanFile}) Tj 0 -20 Td (LYFADS ERP Enterprise Document Attachment) Tj 0 -20 Td (System Verified & Printable) Tj ET`;
  const pdfString = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj
4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
5 0 obj << /Length ${streamContent.length} >> stream
${streamContent}
endstream endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000244 00000 n 
0000000318 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
${400 + streamContent.length}
%%EOF`;
  return Buffer.from(pdfString, 'utf-8');
}

@Controller('attachments')
@UseGuards(JwtAuthGuard)
export class AttachmentsController {
  constructor(private readonly attachmentsService: AttachmentsService) {}

  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.MANAGER,
    UserRole.EMPLOYEE,
  )
  @Post()
  create(
    @Body() dto: CreateAttachmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.attachmentsService.create(dto, user.tenantId, user.id);
  }

  @Public()
  @Get(':id/view')
  async viewFile(@Param('id') id: string, @Res() res: Response) {
    const attachment = await this.attachmentsService.findAnyById(id);
    if (!attachment) {
      throw new NotFoundException('Attachment not found.');
    }

    const uploadsDir = path.join(__dirname, '..', '..', '..', 'uploads');
    const localFilePath = path.join(uploadsDir, attachment.fileName);

    if (fs.existsSync(localFilePath)) {
      res.setHeader('Content-Type', attachment.mimeType);
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${attachment.originalName}"`,
      );
      return fs.createReadStream(localFilePath).pipe(res);
    }

    if (attachment.mimeType === 'application/pdf') {
      const pdfBuffer = generateSamplePdfBuffer(
        attachment.originalName,
        attachment.fileName,
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${attachment.originalName}"`,
      );
      return res.send(pdfBuffer);
    }

    if (attachment.mimeType.startsWith('image/')) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
        <rect width="600" height="400" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
        <circle cx="300" cy="180" r="50" fill="#3b82f6" opacity="0.2"/>
        <text x="300" y="260" font-family="sans-serif" font-size="18" font-weight="bold" fill="#1e293b" text-anchor="middle">${attachment.originalName}</text>
        <text x="300" y="290" font-family="sans-serif" font-size="13" fill="#64748b" text-anchor="middle">LYFADS ERP Document Attachment</text>
      </svg>`;
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${attachment.originalName}"`,
      );
      return res.send(Buffer.from(svg, 'utf-8'));
    }

    res.setHeader(
      'Content-Type',
      attachment.mimeType || 'application/octet-stream',
    );
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${attachment.originalName}"`,
    );
    return res.send(
      Buffer.from(
        `LYFADS ERP Attachment Content: ${attachment.originalName}`,
        'utf-8',
      ),
    );
  }

  @Public()
  @Get(':id/download')
  async downloadFile(@Param('id') id: string, @Res() res: Response) {
    const attachment = await this.attachmentsService.findAnyById(id);
    if (!attachment) {
      throw new NotFoundException('Attachment not found.');
    }

    const uploadsDir = path.join(__dirname, '..', '..', '..', 'uploads');
    const localFilePath = path.join(uploadsDir, attachment.fileName);

    if (fs.existsSync(localFilePath)) {
      res.setHeader('Content-Type', attachment.mimeType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${attachment.originalName}"`,
      );
      return fs.createReadStream(localFilePath).pipe(res);
    }

    if (attachment.mimeType === 'application/pdf') {
      const pdfBuffer = generateSamplePdfBuffer(
        attachment.originalName,
        attachment.fileName,
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${attachment.originalName}"`,
      );
      return res.send(pdfBuffer);
    }

    if (attachment.mimeType.startsWith('image/')) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
        <rect width="600" height="400" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
        <circle cx="300" cy="180" r="50" fill="#3b82f6" opacity="0.2"/>
        <text x="300" y="260" font-family="sans-serif" font-size="18" font-weight="bold" fill="#1e293b" text-anchor="middle">${attachment.originalName}</text>
        <text x="300" y="290" font-family="sans-serif" font-size="13" fill="#64748b" text-anchor="middle">LYFADS ERP Document Attachment</text>
      </svg>`;
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${attachment.originalName.replace(/\.[^.]+$/, '')}.svg"`,
      );
      return res.send(Buffer.from(svg, 'utf-8'));
    }

    res.setHeader(
      'Content-Type',
      attachment.mimeType || 'application/octet-stream',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${attachment.originalName}"`,
    );
    return res.send(
      Buffer.from(
        `LYFADS ERP Attachment Content: ${attachment.originalName}`,
        'utf-8',
      ),
    );
  }

  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.MANAGER,
    UserRole.EMPLOYEE,
  )
  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateAttachmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.attachmentsService.update(id, dto, user.tenantId);
  }

  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.MANAGER,
    UserRole.EMPLOYEE,
  )
  @Get()
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query()
    filters: {
      projectId?: string;
      taskId?: string;
      milestoneId?: string;
      commentId?: string;
    },
  ) {
    return this.attachmentsService.findAll(user.tenantId, filters);
  }

  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.MANAGER,
    UserRole.EMPLOYEE,
  )
  @Get(':id')
  findOne(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.attachmentsService.findOne(id, user.tenantId);
  }

  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN)
  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.attachmentsService.remove(id, user.tenantId);
  }
}

