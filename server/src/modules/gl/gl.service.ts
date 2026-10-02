import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { CreateJournalEntryDto } from './dto/create-journal-entry.dto';
import { JournalEntryStatus } from '@prisma/client';

@Injectable()
export class GlService {
  constructor(private readonly prisma: PrismaService) {}

  async createJournalEntry(
    dto: CreateJournalEntryDto,
    tenantId: string,
    userId?: string,
  ) {
    if (!dto.lines || dto.lines.length === 0) {
      throw new BadRequestException('Journal entry must have at least one line');
    }

    const totalDebit = dto.lines.reduce((sum, line) => sum + (line.debit || 0), 0);
    const totalCredit = dto.lines.reduce((sum, line) => sum + (line.credit || 0), 0);

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      throw new BadRequestException(
        `Journal entry is out of balance. Total debits (${totalDebit}) must equal total credits (${totalCredit})`,
      );
    }

    const count = await this.prisma.journalEntry.count({
      where: { tenantId },
    });
    const entryNumber = `JE-${new Date().getFullYear()}-${String(count + 1).padStart(5, '0')}`;

    const entry = await this.prisma.journalEntry.create({
      data: {
        entryNumber,
        tenantId,
        date: dto.date ? new Date(dto.date) : new Date(),
        description: dto.description,
        reference: dto.reference,
        status: JournalEntryStatus.POSTED,
        createdById: userId,
        lines: {
          create: dto.lines.map((l) => ({
            accountCode: l.accountCode,
            accountName: l.accountName,
            debit: l.debit,
            credit: l.credit,
            description: l.description,
          })),
        },
      },
      include: {
        lines: true,
      },
    });

    return entry;
  }

  async findAll(tenantId: string) {
    return this.prisma.journalEntry.findMany({
      where: { tenantId },
      include: { lines: true },
      orderBy: { date: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const entry = await this.prisma.journalEntry.findFirst({
      where: { id, tenantId },
      include: { lines: true },
    });

    if (!entry) {
      throw new NotFoundException('Journal entry not found');
    }

    return entry;
  }
}
