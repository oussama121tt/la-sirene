import {
  BadRequestException,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  PayloadTooLargeException,
  Post,
  Query,
  Req,
  StreamableFile,
  UseInterceptors,
} from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import { CacheInvalidationService } from '../cache-invalidation/cache-invalidation.service.js';
import type { AdminRequest } from '../auth/http.js';
import { actorOf } from '../common/audit.js';
import { ImportThrottle } from '../common/throttle.js';
import { ReconcileAlertsInterceptor } from '../stock/stock-alerts.service.js';
import { MovementsQueryDto } from '../stock/stock.dto.js';
import { fileName } from './cells.js';
import { CatalogExportDto, ConfirmDto, TemplateDto } from './excel.dto.js';
import { ExportsService } from './exports.service.js';
import { Author, ImportsService, Upload } from './imports.service.js';
import { MAX_FILE_BYTES, TOO_BIG } from './zip-guard.js';

const XLSX =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const download = (content: Buffer, name: string) =>
  new StreamableFile(content, {
    type: XLSX,
    disposition: `attachment; filename="${name}"`,
    length: content.length,
  });

@Roles('ADMIN', 'CATALOG', 'PREPARATION', 'SUPPORT')
@Controller('admin/exports')
export class ExportsController {
  constructor(private readonly exports: ExportsService) {}

  @Get('catalog')
  async catalog(
    @Query() query: CatalogExportDto,
    @Req() request: AdminRequest,
  ) {
    return download(
      await this.exports.catalog(query, request.auth!.user.role),
      fileName('catalogue'),
    );
  }

  @Get('stock')
  async stock(@Req() request: AdminRequest) {
    return download(
      await this.exports.stockState(request.auth!.user.role),
      fileName('stock'),
    );
  }

  @Get('movements')
  @Roles('ADMIN', 'CATALOG', 'PREPARATION')
  async movements(
    @Query() query: MovementsQueryDto,
    @Req() request: AdminRequest,
  ) {
    return download(
      await this.exports.movements(query, request.auth!.user.role),
      fileName('mouvements'),
    );
  }
}

interface UploadRequest {
  isMultipart(): boolean;
  file(options: {
    limits: { fileSize: number; files: number };
  }): Promise<{ filename: string; toBuffer(): Promise<Buffer> } | undefined>;
  raw: { resume(): unknown };
}

const NEEDED = 'Envoyez un fichier .xlsx.';
const refuse = (message: string) => ({ message, errors: { file: message } });

/** Un seul fichier, 5 Mo au maximum, gardé en mémoire (jamais sur disque). */
async function readUpload(request: UploadRequest): Promise<Upload> {
  if (!request.isMultipart()) {
    throw new BadRequestException(refuse(NEEDED));
  }
  try {
    const part = await request.file({
      limits: { fileSize: MAX_FILE_BYTES, files: 1 },
    });
    if (!part) {
      throw new BadRequestException(refuse(NEEDED));
    }
    const content = await part.toBuffer();
    // Le nom sert à l'affichage seulement.
    const name = part.filename
      // oxlint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001F\u007F<>"\\/]+/g, ' ')
      .trim()
      .slice(0, 120);
    if (!name.toLowerCase().endsWith('.xlsx')) {
      throw new BadRequestException(refuse(NEEDED));
    }
    return { name, content };
  } catch (error) {
    request.raw.resume();
    if ((error as { code?: string }).code === 'FST_REQ_FILE_TOO_LARGE') {
      throw new PayloadTooLargeException(refuse(TOO_BIG));
    }
    throw error;
  }
}

const author = (request: AdminRequest): Author => ({
  actor: actorOf(request),
  role: request.auth!.user.role,
  name: request.auth!.user.name,
});

@Roles('ADMIN', 'CATALOG')
@Controller('admin/imports')
export class ImportsController {
  constructor(
    private readonly imports: ImportsService,
    private readonly cache: CacheInvalidationService,
  ) {}

  @Get()
  history() {
    return this.imports.history();
  }

  @Get('template')
  async template(@Query() query: TemplateDto, @Req() request: AdminRequest) {
    const { family, content } = await this.imports.template(
      query.familyId,
      request.auth!.user.role,
    );
    return download(content, fileName(`modele-${family}`));
  }

  @Post('preview')
  @ImportThrottle()
  @HttpCode(HttpStatus.OK)
  async preview(@Req() request: AdminRequest & UploadRequest) {
    const file = await readUpload(request);
    return this.imports.preview(file, author(request));
  }

  @Post(':id/confirm')
  @UseInterceptors(ReconcileAlertsInterceptor)
  @ImportThrottle()
  @HttpCode(HttpStatus.OK)
  async confirm(
    @Param('id') id: string,
    @Query() query: ConfirmDto,
    @Req() request: AdminRequest & UploadRequest,
  ) {
    const file = await readUpload(request);
    const result = await this.imports.confirm(
      id,
      file,
      query.updateStock === 'true',
      author(request),
    );
    if (result.status === 'APPLIED') this.cache.invalidate();
    return result;
  }

  @Get(':id/errors.xlsx')
  async errors(@Param('id') id: string, @Req() request: AdminRequest) {
    return download(
      await this.imports.errorsFile(id, author(request)),
      fileName('erreurs'),
    );
  }
}
