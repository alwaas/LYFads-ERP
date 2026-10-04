import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Prisma } from '@prisma/client';

import { PrismaService } from '../../database/prisma.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

import { CreateLeadDto } from './dto/create-lead.dto';
import { UpdateLeadDto } from './dto/update-lead.dto';
import { GetLeadsDto } from './dto/get-leads.dto';

@Injectable()
export class CrmService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  async create(dto: CreateLeadDto, userTenantId: string) {
    // Validate that dto.tenantId (if provided) matches authenticated user's tenant
    if (dto.tenantId && dto.tenantId !== userTenantId) {
      throw new ForbiddenException('Cannot create lead for a different tenant');
    }

    if (dto.email) {
      const existingLead = await this.prisma.lead.findFirst({
        where: {
          email: dto.email.toLowerCase(),
          tenantId: userTenantId,
        },
      });

      if (existingLead) {
        throw new ConflictException('Lead already exists.');
      }
    }

    if (dto.assignedToId) {
      const employee = await this.prisma.employee.findUnique({
        where: {
          id: dto.assignedToId,
        },
        select: {
          id: true,
          tenantId: true,
        },
      });

      if (!employee) {
        throw new NotFoundException('Assigned employee not found.');
      }

      // Validate employee belongs to the same tenant
      if (employee.tenantId !== userTenantId) {
        throw new ForbiddenException(
          'Cannot assign lead to employee from different tenant',
        );
      }
    }

    const lead = await this.prisma.lead.create({
      data: {
        companyName: dto.companyName,
        contactPerson: dto.contactPerson,
        email: dto.email?.toLowerCase(),
        phone: dto.phone,
        status: dto.status,
        source: dto.source,
        estimatedValue: dto.estimatedValue,
        remarks: dto.remarks,
        assignedToId: dto.assignedToId || null,
        tenantId: userTenantId,
      },
      include: {
        assignedTo: true,
        followUps: true,
      },
    });

    await this.activityLogsService.log({
      action: 'CREATE',
      module: 'CRM',
      description: `Lead "${lead.companyName}" created successfully.`,
      userId: lead.assignedToId ?? undefined,
      tenantId: userTenantId,
    });

    return lead;
  }

  async findAll(query: GetLeadsDto, userTenantId: string) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where: Prisma.LeadWhereInput = {
      tenantId: userTenantId,
      ...(query.search
        ? {
            OR: [
              {
                companyName: {
                  contains: query.search,
                  mode: Prisma.QueryMode.insensitive,
                },
              },
              {
                contactPerson: {
                  contains: query.search,
                  mode: Prisma.QueryMode.insensitive,
                },
              },
              {
                email: {
                  contains: query.search,
                  mode: Prisma.QueryMode.insensitive,
                },
              },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.lead.findMany({
        where,
        skip,
        take: limit,
        include: {
          assignedTo: true,
          followUps: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.lead.count({
        where,
      }),
    ]);

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      data,
    };
  }

  async findOne(id: string, userTenantId: string) {
    const lead = await this.prisma.lead.findUnique({
      where: {
        id,
      },
      include: {
        assignedTo: true,
        followUps: true,
      },
    });

    if (!lead) {
      throw new NotFoundException('Lead not found.');
    }

    // Verify tenant ownership
    if (lead.tenantId !== userTenantId) {
      throw new ForbiddenException('Access denied to this lead');
    }

    return lead;
  }

  async update(id: string, dto: UpdateLeadDto, userTenantId: string) {
    await this.findOne(id, userTenantId);

    // Prevent tenantId spoofing - ignore any tenantId in the update DTO
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { tenantId, ...updateData } = dto;

    if (updateData.assignedToId) {
      const employee = await this.prisma.employee.findUnique({
        where: {
          id: updateData.assignedToId,
        },
        select: {
          id: true,
          tenantId: true,
        },
      });

      if (!employee) {
        throw new NotFoundException('Assigned employee not found.');
      }

      // Validate employee belongs to the same tenant
      if (employee.tenantId !== userTenantId) {
        throw new ForbiddenException(
          'Cannot assign lead to employee from different tenant',
        );
      }
    }

    const updatedLead = await this.prisma.lead.update({
      where: {
        id,
      },
      data: {
        companyName: updateData.companyName,
        contactPerson: updateData.contactPerson,
        email: updateData.email?.toLowerCase(),
        phone: updateData.phone,
        status: updateData.status,
        source: updateData.source,
        estimatedValue: updateData.estimatedValue,
        remarks: updateData.remarks,
        assignedToId: updateData.assignedToId,
      },
      include: {
        assignedTo: true,
        followUps: true,
      },
    });

    await this.activityLogsService.log({
      action: 'UPDATE',
      module: 'CRM',
      description: `Lead "${updatedLead.companyName}" updated successfully.`,
      userId: updatedLead.assignedToId ?? undefined,
      tenantId: userTenantId,
    });

    return updatedLead;
  }

  async remove(id: string, userTenantId: string) {
    const lead = await this.findOne(id, userTenantId);

    await this.prisma.lead.delete({
      where: {
        id,
      },
    });

    await this.activityLogsService.log({
      action: 'DELETE',
      module: 'CRM',
      description: `Lead "${lead.companyName}" deleted successfully.`,
      userId: lead.assignedToId ?? undefined,
      tenantId: userTenantId,
    });

    return {
      success: true,
      message: 'Lead deleted successfully.',
    };
  }

  async getPipeline(userTenantId: string) {
    const leads = await this.prisma.lead.findMany({
      where: { tenantId: userTenantId },
      select: {
        id: true,
        companyName: true,
        status: true,
        estimatedValue: true,
      },
    });

    const stages = {
      NEW: { count: 0, totalValue: 0, winProbability: 0.1 },
      CONTACTED: { count: 0, totalValue: 0, winProbability: 0.2 },
      QUALIFIED: { count: 0, totalValue: 0, winProbability: 0.4 },
      PROPOSAL_SENT: { count: 0, totalValue: 0, winProbability: 0.6 },
      NEGOTIATION: { count: 0, totalValue: 0, winProbability: 0.8 },
      WON: { count: 0, totalValue: 0, winProbability: 1.0 },
      LOST: { count: 0, totalValue: 0, winProbability: 0.0 },
    };

    let totalPipelineValue = 0;
    let weightedForecastValue = 0;

    leads.forEach((l) => {
      const val = Number(l.estimatedValue ?? 0);
      totalPipelineValue += val;
      const stage = (stages as any)[l.status] || stages.NEW;
      stage.count += 1;
      stage.totalValue += val;
      weightedForecastValue += val * stage.winProbability;
    });

    const closedDeals = stages.WON.count + stages.LOST.count;
    const winRate =
      closedDeals > 0
        ? Math.round((stages.WON.count / closedDeals) * 100)
        : 0;

    return {
      totalLeads: leads.length,
      totalPipelineValue,
      weightedForecastValue: Math.round(weightedForecastValue),
      winRate,
      stages,
    };
  }

  async convertLeadToClient(id: string, userTenantId: string, userId?: string) {
    const lead = await this.findOne(id, userTenantId);

    const emailToUse =
      lead.email ||
      `${lead.companyName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')}@client.local`;

    let client = await this.prisma.client.findFirst({
      where: {
        tenantId: userTenantId,
        OR: [{ email: emailToUse }, { companyName: lead.companyName }],
      },
    });

    if (!client) {
      client = await this.prisma.client.create({
        data: {
          companyName: lead.companyName,
          contactPerson: lead.contactPerson,
          email: emailToUse,
          phone: lead.phone,
          tenantId: userTenantId,
          isActive: true,
        },
      });
    }

    const updatedLead = await this.prisma.lead.update({
      where: { id },
      data: { status: 'WON' },
    });

    await this.activityLogsService.log({
      action: 'UPDATE',
      module: 'CRM',
      description: `Lead "${lead.companyName}" successfully converted to Client "${client.companyName}".`,
      userId,
      tenantId: userTenantId,
    });

    return {
      success: true,
      client,
      lead: updatedLead,
    };
  }
}
