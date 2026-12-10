// Compte client (4.4) : e-mail et mot de passe (argon2id). Toujours
// facultatif : commander reste possible sans compte (invité), voir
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
import { CustomerAuthService } from './customer-auth.service.js';
import {
  AddressDto,
  ChangeCustomerPasswordDto,
  ConfirmEmailChangeDto,
  CustomerLoginDto,
  DeleteAccountDto,
  ForgotPasswordDto,
  RegisterDto,
  RequestEmailChangeDto,
  ResendCodeDto,
  ResetPasswordDto,
  UpdateProfileDto,
  VerifyEmailDto,
} from './account.dto.js';
import { CustomerAuth } from './decorators.js';
import { CustomerAuthGuard } from './customer-auth.guard.js';
import { CustomerSessionService } from './customer-session.service.js';

/** 5 requêtes par minute et par IP : un code ou un envoi coûte de l'argent. */
const Strict = () => Throttle({ default: { limit: 5, ttl: 60_000 } });

const money = (value: { toFixed(n: number): string }) => value.toFixed(3);

@Public()
@Controller('account')
export class AccountController {
  private readonly production: boolean;
  private readonly siteUrl: string;

  constructor(
    private readonly account: AccountService,
    private readonly customerAuth: CustomerAuthService,
    private readonly sessions: CustomerSessionService,
    config: ConfigService<Env, true>,
  ) {
    this.production = config.get('NODE_ENV', { infer: true }) === 'production';
    this.siteUrl = config.get('SITE_PUBLIC_URL', { infer: true });
  }

  @Strict()
  @Post('register')
  @HttpCode(HttpStatus.NO_CONTENT)
  async register(@Body() dto: RegisterDto) {
    await this.customerAuth.register(dto, `${this.siteUrl}/connexion`);
  }

  @Strict()
  @Post('verify-email')
  @HttpCode(HttpStatus.NO_CONTENT)
  async verifyEmail(@Body() dto: VerifyEmailDto) {
    await this.customerAuth.verifyEmail(dto);
  }

  @Strict()
  @Post('verify-email/resend')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resendCode(@Body() { email }: ResendCodeDto) {
    await this.customerAuth.sendVerificationCode(email);
  }

  @Strict()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: CustomerLoginDto,
    @Req() request: AdminRequest,
    @Res({ passthrough: true }) reply: AdminReply,
  ) {
    const { token, profile } = await this.customerAuth.login(
      dto,
      clientInfo(request),
    );
    reply.setCookie(CUSTOMER_SESSION_COOKIE, token, {
      ...cookieOptions(this.production, { maxAge: this.sessions.maxAgeSeconds }),
      sameSite: 'lax',
    });
    return profile;
  }

  @Strict()
  @Post('forgot-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    await this.customerAuth.forgotPassword(
      dto,
      `${this.siteUrl}/reinitialiser-mot-de-passe?jeton=`,
    );
  }

  @Strict()
  @Post('reset-password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    await this.customerAuth.resetPassword(dto);
  }

  @UseGuards(CustomerAuthGuard)
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @CustomerAuth() auth: CustomerAuthContext,
    @Res({ passthrough: true }) reply: AdminReply,
  ) {
    await this.sessions.revoke(auth.sessionId);
    reply.clearCookie(CUSTOMER_SESSION_COOKIE, {
      ...cookieOptions(this.production),
      sameSite: 'lax',
    });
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
  @Post('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CustomerAuth() auth: CustomerAuthContext,
    @Body() dto: ChangeCustomerPasswordDto,
  ) {
    await this.customerAuth.changePassword(
      auth.customer.id,
      auth.sessionId,
      dto,
    );
  }

  @UseGuards(CustomerAuthGuard)
  @Post('email')
  @HttpCode(HttpStatus.NO_CONTENT)
  async requestEmailChange(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Body() dto: RequestEmailChangeDto,
  ) {
    await this.customerAuth.requestEmailChange(customer.id, dto);
  }

  @UseGuards(CustomerAuthGuard)
  @Post('email/confirm')
  async confirmEmailChange(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Body() dto: ConfirmEmailChangeDto,
  ) {
    return this.customerAuth.confirmEmailChange(customer.id, dto);
  }

  @UseGuards(CustomerAuthGuard)
  @Delete('me')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteAccount(
    @CustomerAuth() auth: CustomerAuthContext,
    @Body() dto: DeleteAccountDto,
    @Res({ passthrough: true }) reply: AdminReply,
  ) {
    await this.customerAuth.deleteAccount(auth.customer.id, dto);
    reply.clearCookie(CUSTOMER_SESSION_COOKIE, {
      ...cookieOptions(this.production),
      sameSite: 'lax',
    });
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
  @Get('wishlist')
  wishlist(@CustomerAuth() { customer }: CustomerAuthContext) {
    return this.account.listWishlist(customer.id);
  }

  @UseGuards(CustomerAuthGuard)
  @Post('wishlist/:productId')
  @HttpCode(HttpStatus.NO_CONTENT)
  addToWishlist(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Param('productId') productId: string,
  ) {
    return this.account.addToWishlist(customer.id, productId);
  }

  @UseGuards(CustomerAuthGuard)
  @Delete('wishlist/:productId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeFromWishlist(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Param('productId') productId: string,
  ) {
    return this.account.removeFromWishlist(customer.id, productId);
  }

  @UseGuards(CustomerAuthGuard)
  @Get('orders')
  async orders(@CustomerAuth() { customer }: CustomerAuthContext) {
    const orders = await this.account.listOrders(customer.id);
    return orders.map((order) => ({
      href: `/compte/commandes/${orderNumber(order.createdAt, order.seq)}`,
      number: orderNumber(order.createdAt, order.seq),
      createdAt: order.createdAt.toISOString(),
      status: order.status,
      itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
      total: money(order.total),
    }));
  }

  @UseGuards(CustomerAuthGuard)
  @Get('orders/:number')
  async orderDetail(
    @CustomerAuth() { customer }: CustomerAuthContext,
    @Param('number') number: string,
  ) {
    const order = await this.account.getOrderDetail(customer.id, number);
    return {
      status: order.status,
      createdAt: order.createdAt.toISOString(),
      total: money(order.total),
      items: order.items.map((item) => ({
        name: item.productName,
        quantity: item.quantity,
        unitPrice: money(item.unitPrice),
      })),
      statusEvents: order.events.map((event) => ({
        status: event.status,
        createdAt: event.createdAt.toISOString(),
        note: event.note,
      })),
    };
  }
}
