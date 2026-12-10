// Compte client (4.4) : connexion par SMS (code à usage unique), jamais de
// mot de passe. Commander reste toujours possible sans compte (invité), voir
// orders.controller.ts.
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import {
  clientInfo,
  cookieOptions,
  CUSTOMER_SESSION_COOKIE,
} from '../auth/http.js';
import type { AdminReply, AdminRequest, CustomerAuthContext } from '../auth/http.js';
import { Public } from '../auth/decorators.js';
import { orderNumber } from '../common/order-number.js';
import { Env } from '../config/env.validation.js';
import { AccountService } from './account.service.js';
import { AddressDto, StartOtpDto, UpdateProfileDto, VerifyOtpDto } from './account.dto.js';
import { CustomerAuth } from './decorators.js';
import { CustomerAuthGuard } from './customer-auth.guard.js';
import { CustomerSessionService } from './customer-session.service.js';
import { OtpService } from './otp.service.js';

/** 5 requêtes par minute et par IP : un code par SMS coûte de l'argent. */
const Strict = () => Throttle({ default: { limit: 5, ttl: 60_000 } });

const money = (value: { toFixed(n: number): string }) => value.toFixed(3);

@Public()
@Controller('account')
export class AccountController {
  private readonly production: boolean;

  constructor(
    private readonly account: AccountService,
    private readonly otp: OtpService,
    private readonly sessions: CustomerSessionService,
    config: ConfigService<Env, true>,
  ) {
    this.production = config.get('NODE_ENV', { infer: true }) === 'production';
  }

  @Strict()
  @Post('otp/start')
  @HttpCode(HttpStatus.NO_CONTENT)
  async startOtp(@Body() { phone }: StartOtpDto) {
    await this.otp.start(phone);
  }

  @Strict()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() { phone, code }: VerifyOtpDto,
    @Req() request: AdminRequest,
    @Res({ passthrough: true }) reply: AdminReply,
  ) {
    await this.otp.verify(phone, code);
    const customer = await this.account.findOrCreateByPhone(phone);
    const token = await this.sessions.create(customer.id, clientInfo(request));
    reply.setCookie(
      CUSTOMER_SESSION_COOKIE,
      token,
      cookieOptions(this.production, { maxAge: this.sessions.maxAgeSeconds }),
    );
    return customer;
  }

  @UseGuards(CustomerAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CustomerAuth() auth: CustomerAuthContext,
    @Res({ passthrough: true }) reply: AdminReply,
  ) {
    await this.sessions.revoke(auth.sessionId);
    reply.clearCookie(CUSTOMER_SESSION_COOKIE, cookieOptions(this.production));
  }

  @UseGuards(CustomerAuthGuard)
  @Get('me')
  me(@CustomerAuth() { customer }: CustomerAuthContext) {
    return customer;
  }

  @UseGuards(CustomerAuthGuard)
  @Patch('me')
  updateMe(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.account.updateProfile(customer.id, dto);
  }

  @UseGuards(CustomerAuthGuard)
  @Get('addresses')
  addresses(@CustomerAuth() { customer }: CustomerAuthContext) {
    return this.account.listAddresses(customer.id);
  }

  @UseGuards(CustomerAuthGuard)
  @Post('addresses')
  createAddress(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Body() dto: AddressDto,
  ) {
    return this.account.createAddress(customer.id, dto);
  }

  @UseGuards(CustomerAuthGuard)
  @Patch('addresses/:id')
  updateAddress(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Param('id') id: string,
    @Body() dto: AddressDto,
  ) {
    return this.account.updateAddress(customer.id, id, dto);
  }

  @UseGuards(CustomerAuthGuard)
  @Delete('addresses/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  deleteAddress(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Param('id') id: string,
  ) {
    return this.account.deleteAddress(customer.id, id);
  }

  @UseGuards(CustomerAuthGuard)
  @Post('addresses/:id/default')
  @HttpCode(HttpStatus.NO_CONTENT)
  setDefaultAddress(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Param('id') id: string,
  ) {
    return this.account.setDefaultAddress(customer.id, id);
  }

  @UseGuards(CustomerAuthGuard)
  @Get('orders')
  async orders(@CustomerAuth() { customer }: CustomerAuthContext) {
    const orders = await this.account.listOrders(customer.id);
    return orders.map((order) => ({
      href: `/commande/confirmation/${orderNumber(order.createdAt, order.seq)}`,
      number: orderNumber(order.createdAt, order.seq),
      createdAt: order.createdAt.toISOString(),
      status: order.status,
      itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
      total: money(order.total),
    }));
  }
}
