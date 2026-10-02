import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { GlService } from './gl.service';
import { CreateJournalEntryDto } from './dto/create-journal-entry.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { IdempotencyGuard } from '../../common/idempotency/idempotency.guard';
import { CurrentUser } from '../../common/decorators/tenant.decorator';
import type { AuthenticatedUser } from '../../common/types/auth-user.type';

@Controller('gl')
@UseGuards(JwtAuthGuard)
export class GlController {
  constructor(private readonly glService: GlService) {}

  @Post('journal-entries')
  @UseGuards(IdempotencyGuard)
  createJournalEntry(
    @Body() dto: CreateJournalEntryDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.glService.createJournalEntry(dto, user.tenantId, user.id);
  }

  @Get('journal-entries')
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.glService.findAll(user.tenantId);
  }

  @Get('journal-entries/:id')
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.glService.findOne(id, user.tenantId);
  }
}
