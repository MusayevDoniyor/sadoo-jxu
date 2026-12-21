import { Body, Controller, Get, Param, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { AuthService } from './auth.service';
import { WebLoginService } from './web-login.service';
import { BotApiKeyGuard } from '../common/bot-api-key.guard';

class TelegramLoginDto { @IsString() telegramId!: string; @IsOptional() @IsString() phone?: string; @IsOptional() @IsString() username?: string; @IsOptional() @IsString() fullName?: string; @IsOptional() @IsString() referralCode?: string; }
class GoogleLoginDto { @IsString() idToken!: string; }
class AdminLoginDto { @IsEmail() email!: string; @IsString() @MinLength(8) password!: string; }
class RefreshDto { @IsOptional() @IsString() refreshToken?: string; }

const secure = () => process.env.NODE_ENV === 'production';

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService, private webLogin: WebLoginService) {}

  /** Trusted clients only (external bot workers, integrations). The embedded bot does not use HTTP. */
  @UseGuards(BotApiKeyGuard)
  @Post('telegram')
  async login(@Body() dto: TelegramLoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.telegramLogin(dto);
    this.userCookies(res, result);
    return { user: result.user, accessToken: result.accessToken };
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('refresh')
  async refresh(@Body() dto: RefreshDto, @Req() req: { cookies?: Record<string, string> }, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.refresh(dto.refreshToken ?? req.cookies?.refresh_token ?? '');
    this.userCookies(res, result);
    return { accessToken: result.accessToken };
  }

  @Post('logout')
  async logout(@Body() dto: RefreshDto, @Req() req: { cookies?: Record<string, string> }, @Res({ passthrough: true }) res: Response) {
    await this.auth.revoke(dto.refreshToken ?? req.cookies?.refresh_token ?? '');
    res.clearCookie('access_token').clearCookie('refresh_token');
    return { ok: true };
  }

  /** Website sign-in through the bot: the browser gets a one-time code and a t.me link; the user confirms in the bot. */
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('web/start')
  webStart() {
    const { code, pin, expiresIn } = this.webLogin.start();
    const bot = (process.env.BOT_USERNAME ?? 'sadoouzBot').replace(/^@/, '');
    return { code, pin, expiresIn, botUrl: `https://t.me/${bot}?start=web_${code}` };
  }

  @Throttle({ default: { limit: 90, ttl: 60_000 } })
  @Get('web/poll/:code')
  async webPoll(@Param('code') code: string, @Res({ passthrough: true }) res: Response) {
    const result = this.webLogin.poll(code);
    if (result.status !== 'approved') return { status: result.status };
    const { accessToken } = await this.auth.webSession(result.userId);
    res.cookie('user_token', accessToken, { httpOnly: true, sameSite: 'lax', secure: secure(), maxAge: 7 * 86_400_000, path: '/' });
    return { status: 'approved' };
  }

  @Post('web/logout')
  webLogout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('user_token', { path: '/' });
    return { ok: true };
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('admin/google')
  async adminGoogle(@Body() dto: GoogleLoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.adminGoogleLogin(dto.idToken);
    this.adminCookie(res, result.accessToken);
    return { admin: result.admin };
  }

  /** Brute-force protected: 5 attempts per minute per IP, plus a per-account lockout in AuthService. */
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('admin/login')
  async adminLogin(@Body() dto: AdminLoginDto, @Req() req: { ip?: string }, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.adminLogin(dto.email, dto.password, req.ip);
    this.adminCookie(res, result.accessToken);
    return { admin: result.admin };
  }

  @Post('admin/logout')
  async adminLogout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie('access_token', { path: '/' });
    return { ok: true };
  }

  private adminCookie(res: Response, token: string) {
    res.cookie('access_token', token, { httpOnly: true, sameSite: 'lax', secure: secure(), maxAge: 12 * 3_600_000, path: '/' });
  }

  private userCookies(res: Response, result: { accessToken: string; refreshToken: string; refreshExpiresAt: Date }) {
    res.cookie('access_token', result.accessToken, { httpOnly: true, sameSite: 'lax', secure: secure(), maxAge: 86_400_000 });
    res.cookie('refresh_token', result.refreshToken, { httpOnly: true, sameSite: 'lax', secure: secure(), maxAge: result.refreshExpiresAt.getTime() - Date.now() });
  }
}
