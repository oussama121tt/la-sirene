import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Roles } from '../auth/decorators.js';
import type { AdminRequest } from '../auth/http.js';
import { actorOf } from '../common/audit.js';
import { StockOperationsService } from './stock-operations.service.js';
import { StockReadsService } from './stock-reads.service.js';
import {
  AdjustmentDto,
  LookupDto,
  MovementsQueryDto,
  ReceptionDto,
  ReturnDto,
  StockQueryDto,
} from './stock.dto.js';

/** Lecture pour tous ; SUPPORT ne fait aucune opération. */
const Operators = () => Roles('ADMIN', 'CATALOG', 'PREPARATION');

const author = (request: AdminRequest, key: string | undefined) => ({
  actor: actorOf(request),
  role: request.auth!.user.role,
  key,
});

@Roles('ADMIN', 'CATALOG', 'PREPARATION', 'SUPPORT')
@Controller('admin/stock')
export class StockController {
  constructor(
    private readonly reads: StockReadsService,
    private readonly operations: StockOperationsService,
  ) {}

  @Get('variants')
  variants(@Query() query: StockQueryDto, @Req() request: AdminRequest) {
    return this.reads.variants(query, request.auth!.user.role);
  }

  @Get('variants/:id')
  variant(@Param('id') id: string, @Req() request: AdminRequest) {
    return this.reads.variant(id, request.auth!.user.role);
  }

  @Get('lookup')
  lookup(@Query() query: LookupDto, @Req() request: AdminRequest) {
    return this.reads.lookup(query.code, request.auth!.user.role);
  }

  @Get('movements')
  movements(@Query() query: MovementsQueryDto, @Req() request: AdminRequest) {
    return this.reads.movements(query, request.auth!.user.role);
  }

  @Get('value')
  @Roles('ADMIN')
  value() {
    return this.reads.value();
  }

  @Post('receptions')
  @Operators()
  @HttpCode(HttpStatus.OK)
  reception(
    @Body() body: ReceptionDto,
    @Req() request: AdminRequest,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.operations.reception(body, author(request, key));
  }

  @Post('adjustments')
  @Operators()
  @HttpCode(HttpStatus.OK)
  adjustment(
    @Body() body: AdjustmentDto,
    @Req() request: AdminRequest,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.operations.adjustment(body, author(request, key));
  }

  @Post('returns')
  @Operators()
  @HttpCode(HttpStatus.OK)
  customerReturn(
    @Body() body: ReturnDto,
    @Req() request: AdminRequest,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.operations.customerReturn(body, author(request, key));
  }
}
