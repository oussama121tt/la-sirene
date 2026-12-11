import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { Env, parseOrigins } from '../config/env.validation.js';
import {
  ChangePasswordDto,
  ForgotAdminPasswordDto,
  LoginDto,
  RequestPasswordChangeCodeDto,
  ResetAdminPasswordDto,
} from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { randomToken } from './crypto.js';
import { Auth, Public } from './decorators.js';
import {
  clientInfo,
  cookieOptions,
  CSRF_COOKIE,
  SESSION_COOKIE,
} from './http.js';
import type { AdminReply, AdminRequest, AuthContext } from './http.js';
import { authLimit } from './auth-limit.js';
import { SessionService } from './session.service.js';

/** 5 requêtes par minute et par IP, pour chaque route marquée (voir auth-limit.ts). */
const Strict = () => Throttle({ default: { limit: authLimit(), ttl: 60_000 } });

@Controller('admin/auth')
export class AuthController {
  private readonly production: boolean;
  private readonly adminUrl: string;

  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    config: ConfigService<Env, true>,
  ) {
    this.production = config.get('NODE_ENV', { infer: true }) === 'production';
    const origins = parseOrigins(config.get('ADMIN_ORIGINS', { infer: true }));
    [this.adminUrl] = origins;
  }

  @Public()
  @Strict()
  @Get('csrf')
  csrf(@Res({ passthrough: true }) reply: AdminReply) {
    const csrfToken = randomToken();
    reply.setCookie(
      CSRF_COOKIE,
      csrfToken,
      cookieOptions(this.production, { httpOnly: false }),
    );
    // Aussi dans le corps : un front sur un autre sous-domaine ne peut pas
    // lire le cookie de l'API.
    return { csrfToken };
  }

  @Public()
  @Strict()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: LoginDto,
    @Req() request: AdminRequest,
    @Res({ passthrough: true }) reply: AdminReply,
  ) {
    const { token, profile } = await this.auth.login(body, clientInfo(request));
    reply.setCookie(
      SESSION_COOKIE,
      token,
      cookieOptions(this.production, { maxAge: this.sessions.maxAgeSeconds }),
    );
    return profile;
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Auth() auth: AuthContext,
    @Res({ passthrough: true }) reply: AdminReply,
  ) {
    await this.sessions.revoke(auth.sessionId);
    reply.clearCookie(SESSION_COOKIE, cookieOptions(this.production));
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logoutAll(
    @Auth() auth: AuthContext,
    @Req() request: AdminRequest,
    @Res({ passthrough: true }) reply: AdminReply,
  ) {
    await this.auth.logoutAll(auth, clientInfo(request));
    reply.clearCookie(SESSION_COOKIE, cookieOptions(this.production));
  }

  @Get('me')
  me(@Auth() { user }: AuthContext) {
    return user;
  }

  @Strict()
  @Post('password/code')
  @HttpCode(HttpStatus.NO_CONTENT)
  async requestPasswordChangeCode(
    @Auth() auth: AuthContext,
    @Body() body: RequestPasswordChangeCodeDto,
    @Req() request: AdminRequest,
  ) {
    await this.auth.requestPasswordChangeCode(auth, body, clientInfo(request));
  }

  @Post('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @Auth() auth: AuthContext,
    @Body() body: ChangePasswordDto,
    @Req() request: AdminRequest,
  ) {
    await this.auth.changePassword(auth, body, clientInfo(request));
  }

  @Public()
  @Strict()
  @Post('mot-de-passe-oublie')
  @HttpCode(HttpStatus.NO_CONTENT)
  async forgotPassword(@Body() body: ForgotAdminPasswordDto) {
    await this.auth.forgotPassword(
      body,
      `${this.adminUrl}/reinitialiser-mot-de-passe?jeton=`,
    );
  }

  @Public()
  @Strict()
  @Post('reinitialiser-mot-de-passe')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(@Body() body: ResetAdminPasswordDto) {
    await this.auth.resetPassword(body);
  }
}
