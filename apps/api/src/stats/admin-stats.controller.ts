import { Controller, Get, Query, Req, StreamableFile } from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import type { AdminRequest } from '../auth/http.js';
import { fileName } from '../excel/cells.js';
import { AdminStatsService } from './admin-stats.service.js';
import { StatsQueryDto } from './admin-stats.dto.js';
import { StatsExportService } from './stats-export.service.js';

const XLSX =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Toute l'équipe consulte le tableau de bord ; EMPLOYE n'y voit jamais la
 *  marge ni la valeur du stock (voir AdminStatsService.breakdown). */
@Roles('ADMIN', 'EMPLOYE')
@Controller('admin/stats')
export class AdminStatsController {
  constructor(
    private readonly stats: AdminStatsService,
    private readonly exportService: StatsExportService,
  ) {}

  @Get()
  report(@Query() query: StatsQueryDto, @Req() request: AdminRequest) {
    return this.stats.report(query, request.auth!.user.role);
  }

  @Get('export.xlsx')
  async export(@Query() query: StatsQueryDto, @Req() request: AdminRequest) {
    const report = await this.stats.report(query, request.auth!.user.role);
    const buffer = await this.exportService.workbook(report, query);
    return new StreamableFile(buffer, {
      type: XLSX,
      disposition: `attachment; filename="${fileName('statistiques')}"`,
      length: buffer.length,
    });
  }
}
