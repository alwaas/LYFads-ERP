import { Module } from "@nestjs/common";
import { PrismaModule } from "../../database/prisma.module";
import { ActivityLogsModule } from "../activity-logs/activity-logs.module";
import { ManufacturingService } from "./manufacturing.service";
import { ManufacturingController } from "./manufacturing.controller";

@Module({
  imports: [PrismaModule, ActivityLogsModule],
  controllers: [ManufacturingController],
  providers: [ManufacturingService],
  exports: [ManufacturingService],
})
export class ManufacturingModule {}